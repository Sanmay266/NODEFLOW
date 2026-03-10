/**
 * Email Trigger Node
 * Triggers workflows when emails are received (IMAP monitoring)
 */

const TriggerNode = require('../TriggerNode');

// Try to import ImapFlow with graceful degradation
let ImapFlow;
let imapAvailable = false;
try {
  const imapModule = require('imapflow');
  ImapFlow = imapModule.ImapFlow;
  imapAvailable = true;
} catch (error) {
  console.warn('ImapFlow not available - Email Trigger Node will not function. Install with: npm install imapflow');
}

class EmailTriggerNode extends TriggerNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    
    // IMAP configuration
    this.host = config.host || 'imap.gmail.com';
    this.port = config.port || 993;
    this.secure = config.secure !== false;
    this.username = config.username || '';
    this.password = config.password || '';
    
    // Email filtering
    this.mailbox = config.mailbox || 'INBOX';
    this.fromFilter = config.fromFilter || null; // Filter by sender
    this.subjectFilter = config.subjectFilter || null; // Filter by subject
    this.bodyFilter = config.bodyFilter || null; // Filter by body content
    this.markAsRead = config.markAsRead !== false;
    this.deleteAfterProcessing = config.deleteAfterProcessing || false;
    
    // Polling configuration
    this.pollInterval = config.pollInterval || 30000; // 30 seconds
    this.maxEmails = config.maxEmails || 10; // Max emails to process per check
    
    // State
    this.imapClient = null;
    this.isConnected = false;
    this.lastCheck = null;
    this.emailsProcessed = 0;
    this.emailHistory = [];
    this.maxHistorySize = 50;
    
    // Polling timer
    this.pollTimer = null;
  }

  async performTrigger(inputs, context) {
    // This is called when an email is received
    const emailData = context.emailData || this.lastEmailData;
    
    if (!emailData) {
      throw new Error('No email data available');
    }

    this.emailsProcessed++;
    this.addToHistory(emailData);

    this.logger.log('Email trigger activated', {
      from: emailData.from,
      subject: emailData.subject,
      messageId: emailData.messageId,
    });

    return {
      email: emailData,
      triggeredBy: 'email',
      timestamp: new Date().toISOString(),
    };
  }

  async startTrigger() {
    if (!imapAvailable) {
      throw new Error('ImapFlow module not available. Install with: npm install imapflow');
    }
    
    if (!this.username || !this.password) {
      throw new Error('Email credentials are required');
    }

    try {
      // Connect to IMAP server
      await this.connectToIMAP();
      
      // Start polling for new emails
      await this.startPolling();
      
      this.logger.log('Email trigger started', {
        host: this.host,
        username: this.username,
        mailbox: this.mailbox,
        pollInterval: this.pollInterval,
      });

    } catch (error) {
      this.logger.error('Failed to start email trigger', error);
      throw error;
    }
  }

  async stopTrigger() {
    // Stop polling
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }

    // Disconnect from IMAP
    await this.disconnectFromIMAP();
    
    this.logger.log('Email trigger stopped');
  }

  async connectToIMAP() {
    if (this.isConnected) {
      return;
    }

    this.imapClient = new ImapFlow({
      host: this.host,
      port: this.port,
      secure: this.secure,
      auth: {
        user: this.username,
        pass: this.password,
      },
      logger: false, // Disable IMAP logging
    });

    await this.imapClient.connect();
    this.isConnected = true;
    
    this.logger.log('Connected to IMAP server', { host: this.host });
  }

  async disconnectFromIMAP() {
    if (this.imapClient && this.isConnected) {
      await this.imapClient.logout();
      this.imapClient = null;
      this.isConnected = false;
      
      this.logger.log('Disconnected from IMAP server');
    }
  }

  async startPolling() {
    // Initial check
    await this.checkForNewEmails();
    
    // Set up polling interval
    this.pollTimer = setInterval(async () => {
      try {
        await this.checkForNewEmails();
      } catch (error) {
        this.logger.error('Error checking for emails', error);
        
        // Try to reconnect if connection lost
        if (!this.isConnected) {
          try {
            await this.connectToIMAP();
          } catch (reconnectError) {
            this.logger.error('Failed to reconnect to IMAP', reconnectError);
          }
        }
      }
    }, this.pollInterval);
  }

  async checkForNewEmails() {
    if (!this.isConnected) {
      await this.connectToIMAP();
    }

    try {
      // Select mailbox
      const mailbox = await this.imapClient.getMailboxLock(this.mailbox);
      
      try {
        // Search for unread emails
        const searchCriteria = ['UNSEEN'];
        
        // Add filters if specified
        if (this.fromFilter) {
          searchCriteria.push(['FROM', this.fromFilter]);
        }
        
        if (this.subjectFilter) {
          searchCriteria.push(['SUBJECT', this.subjectFilter]);
        }

        // Search for messages
        const messages = [];
        for await (const message of this.imapClient.fetch(searchCriteria, {
          envelope: true,
          bodyStructure: true,
          source: true,
        })) {
          messages.push(message);
          
          // Limit number of emails processed
          if (messages.length >= this.maxEmails) {
            break;
          }
        }

        this.lastCheck = new Date().toISOString();

        // Process each email
        for (const message of messages) {
          try {
            const emailData = await this.processEmail(message);
            
            // Check body filter if specified
            if (this.bodyFilter && !emailData.body.includes(this.bodyFilter)) {
              continue;
            }

            // Store email data for trigger
            this.lastEmailData = emailData;

            // Trigger the workflow
            await this.execute({}, {
              workflowId: this.workflowId,
              emailData,
              triggeredBy: 'email',
            });

            // Mark as read if configured
            if (this.markAsRead) {
              await this.imapClient.messageFlagsAdd(message.seq, ['\\Seen']);
            }

            // Delete if configured
            if (this.deleteAfterProcessing) {
              await this.imapClient.messageFlagsAdd(message.seq, ['\\Deleted']);
            }

          } catch (error) {
            this.logger.error('Error processing email', error);
          }
        }

        // Expunge deleted messages
        if (this.deleteAfterProcessing && messages.length > 0) {
          await this.imapClient.expunge();
        }

      } finally {
        mailbox.release();
      }

    } catch (error) {
      this.logger.error('Error checking mailbox', error);
      throw error;
    }
  }

  async processEmail(message) {
    const envelope = message.envelope;
    const source = message.source.toString();
    
    // Parse email content
    const emailData = {
      messageId: envelope.messageId,
      subject: envelope.subject,
      from: envelope.from?.[0] ? {
        name: envelope.from[0].name,
        address: envelope.from[0].address,
      } : null,
      to: envelope.to?.map(addr => ({
        name: addr.name,
        address: addr.address,
      })) || [],
      cc: envelope.cc?.map(addr => ({
        name: addr.name,
        address: addr.address,
      })) || [],
      date: envelope.date,
      body: this.extractEmailBody(source),
      attachments: await this.extractAttachments(message),
      headers: this.extractHeaders(source),
      size: source.length,
      uid: message.uid,
      seq: message.seq,
    };

    return emailData;
  }

  extractEmailBody(source) {
    // Simple email body extraction
    // In production, use a proper email parser like 'mailparser'
    
    const lines = source.split('\n');
    let bodyStartIndex = -1;
    
    // Find where headers end and body starts
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim() === '') {
        bodyStartIndex = i + 1;
        break;
      }
    }
    
    if (bodyStartIndex === -1) {
      return '';
    }
    
    return lines.slice(bodyStartIndex).join('\n').trim();
  }

  extractHeaders(source) {
    const headers = {};
    const lines = source.split('\n');
    
    for (const line of lines) {
      if (line.trim() === '') break; // End of headers
      
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.substring(0, colonIndex).trim().toLowerCase();
        const value = line.substring(colonIndex + 1).trim();
        headers[key] = value;
      }
    }
    
    return headers;
  }

  async extractAttachments(message) {
    // Extract attachment information
    const attachments = [];
    
    if (message.bodyStructure && message.bodyStructure.childNodes) {
      for (const part of message.bodyStructure.childNodes) {
        if (part.disposition === 'attachment' || part.type === 'application') {
          attachments.push({
            filename: part.dispositionParameters?.filename || part.parameters?.name || 'unknown',
            contentType: `${part.type}/${part.subtype}`,
            size: part.size,
            partId: part.part,
          });
        }
      }
    }
    
    return attachments;
  }

  addToHistory(emailData) {
    this.emailHistory.unshift({
      ...emailData,
      processedAt: new Date().toISOString(),
    });
    
    if (this.emailHistory.length > this.maxHistorySize) {
      this.emailHistory = this.emailHistory.slice(0, this.maxHistorySize);
    }
  }

  getEmailHistory(limit = 10) {
    return this.emailHistory.slice(0, limit);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Email Trigger',
      description: 'Trigger workflow when emails are received',
      icon: '📧',
      color: '#10B981',
      outputs: [
        {
          id: 'email',
          name: 'Email Data',
          type: 'object',
        },
      ],
      configSchema: {
        host: {
          type: 'string',
          label: 'IMAP Host',
          required: true,
          default: 'imap.gmail.com',
          placeholder: 'imap.gmail.com',
        },
        port: {
          type: 'number',
          label: 'IMAP Port',
          default: 993,
          min: 1,
          max: 65535,
        },
        secure: {
          type: 'boolean',
          label: 'Use SSL/TLS',
          default: true,
        },
        username: {
          type: 'string',
          label: 'Email Address',
          required: true,
          placeholder: 'your-email@gmail.com',
        },
        password: {
          type: 'password',
          label: 'Password / App Password',
          required: true,
          description: 'Use app-specific password for Gmail',
        },
        mailbox: {
          type: 'string',
          label: 'Mailbox',
          default: 'INBOX',
          placeholder: 'INBOX',
        },
        fromFilter: {
          type: 'string',
          label: 'From Filter',
          placeholder: 'sender@example.com',
          description: 'Only process emails from this sender',
        },
        subjectFilter: {
          type: 'string',
          label: 'Subject Filter',
          placeholder: 'Important',
          description: 'Only process emails with this in subject',
        },
        bodyFilter: {
          type: 'string',
          label: 'Body Filter',
          placeholder: 'keyword',
          description: 'Only process emails containing this text',
        },
        pollInterval: {
          type: 'number',
          label: 'Poll Interval (ms)',
          default: 30000,
          min: 5000,
          max: 3600000,
          description: 'How often to check for new emails',
        },
        maxEmails: {
          type: 'number',
          label: 'Max Emails Per Check',
          default: 10,
          min: 1,
          max: 100,
        },
        markAsRead: {
          type: 'boolean',
          label: 'Mark as Read',
          default: true,
          description: 'Mark processed emails as read',
        },
        deleteAfterProcessing: {
          type: 'boolean',
          label: 'Delete After Processing',
          default: false,
          description: 'Delete emails after processing (be careful!)',
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.host) {
      throw new Error('IMAP host is required');
    }

    if (!config.username) {
      throw new Error('Email address is required');
    }

    if (!config.password) {
      throw new Error('Password is required');
    }

    if (config.port && (config.port < 1 || config.port > 65535)) {
      throw new Error('Port must be between 1 and 65535');
    }

    if (config.pollInterval && (config.pollInterval < 5000 || config.pollInterval > 3600000)) {
      throw new Error('Poll interval must be between 5 seconds and 1 hour');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      host: this.host,
      username: this.username,
      mailbox: this.mailbox,
      isConnected: this.isConnected,
      lastCheck: this.lastCheck,
      emailsProcessed: this.emailsProcessed,
      pollInterval: this.pollInterval,
      isPolling: !!this.pollTimer,
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      emailsProcessed: this.emailsProcessed,
      lastCheck: this.lastCheck,
      emailHistory: this.emailHistory.slice(0, 5), // Only recent emails
    };
  }
}

module.exports = EmailTriggerNode;
