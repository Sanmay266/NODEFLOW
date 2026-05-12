/**
 * Gmail Node
 * Send, read, and manage Gmail messages
 * 
 * Features automatic token refresh via GoogleApiHelper
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GmailNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'send';

    // Send options
    this.to = config.to || '';
    this.cc = config.cc || '';
    this.bcc = config.bcc || '';
    this.subject = config.subject || '';
    this.body = config.body || '';
    this.bodyType = config.bodyType || 'text'; // text or html
    this.replyTo = config.replyTo || '';

    // Read options
    this.query = config.query || '';
    this.maxResults = config.maxResults || 10;
    this.labelIds = config.labelIds || ['INBOX'];
    this.messageId = config.messageId || '';

    // Label options
    this.labelName = config.labelName || '';

    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    this._storeExecutionContext(inputs, context);

    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required. Please connect your Google account.');
    }

    // Store full credentials for token refresh support
    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'send':
        return await this.sendEmail(inputData);
      case 'reply':
        return await this.replyToEmail(inputData);
      case 'list':
        return await this.listMessages(inputData);
      case 'get':
        return await this.getMessage(inputData);
      case 'search':
        return await this.searchMessages(inputData);
      case 'markRead':
        return await this.markAsRead(inputData);
      case 'markUnread':
        return await this.markAsUnread(inputData);
      case 'trash':
        return await this.trashMessage(inputData);
      case 'addLabel':
        return await this.addLabel(inputData);
      case 'removeLabel':
        return await this.removeLabel(inputData);
      case 'getLabels':
        return await this.getLabels();
      default:
        throw new Error(`Unknown operation: ${this.operation}`);
    }
  }

  extractInputData(inputs) {
    if (inputs?.main?.[0]?.json) {
      return inputs.main[0].json;
    }
    return inputs || {};
  }

  async sendEmail(inputData) {
    if (Array.isArray(inputData)) {
      const sendResults = [];

      for (const item of inputData) {
        const to = item.to || this.processTemplate(this.to, item, this._execContext);
        const cc = item.cc || this.processTemplate(this.cc, item, this._execContext);
        const bcc = item.bcc || this.processTemplate(this.bcc, item, this._execContext);
        const subject = item.subject || this.processTemplate(this.subject, item, this._execContext);
        const body = item.body || this.processTemplate(this.body, item, this._execContext);
        const bodyType = item.bodyType || this.bodyType;

        if (!to) {
          throw new Error('Recipient (to) is required');
        }
        if (!subject) {
          throw new Error('Subject is required');
        }

        this.validateEmailList(to, 'recipient (to)');
        if (cc) this.validateEmailList(cc, 'CC');
        if (bcc) this.validateEmailList(bcc, 'BCC');

        const message = this.createMimeMessage({ to, cc, bcc, subject, body, bodyType });
        const encodedMessage = Buffer.from(message).toString('base64')
          .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

        const response = await this.makeGoogleRequest(
          'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
          'POST',
          { raw: encodedMessage },
        );

        sendResults.push({
          messageId: response.id,
          threadId: response.threadId,
          to,
          subject,
          sent: true,
        });
      }

      this.operationCount += sendResults.length;

      return {
        sent: true,
        recipientCount: sendResults.length,
        messages: sendResults,
      };
    }

    let to = inputData.to || this.resolveConfigValue(this.to);
    let cc = inputData.cc || this.resolveConfigValue(this.cc);
    let bcc = inputData.bcc || this.resolveConfigValue(this.bcc);
    const subject = inputData.subject || this.resolveConfigValue(this.subject);
    const body = inputData.body || this.resolveConfigValue(this.body);
    const bodyType = inputData.bodyType || this.bodyType;

    if (!to) throw new Error('Recipient (to) is required');
    if (!subject) throw new Error('Subject is required');

    this.validateEmailList(to, 'recipient (to)');
    if (cc) this.validateEmailList(cc, 'CC');
    if (bcc) this.validateEmailList(bcc, 'BCC');

    const message = this.createMimeMessage({ to, cc, bcc, subject, body, bodyType });
    const encodedMessage = Buffer.from(message).toString('base64')
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    const response = await this.makeGoogleRequest(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      'POST',
      { raw: encodedMessage },
    );

    this.operationCount++;
    return {
      messageId: response.id,
      threadId: response.threadId,
      to,
      subject,
      sent: true,
    };
  }

  async replyToEmail(inputData) {
    const messageId = inputData.messageId || this.resolveConfigValue(this.messageId);
    const body = inputData.body || this.resolveConfigValue(this.body);

    // Get original message for thread info
    const original = await this.getMessage({ messageId });

    // FIXED: Validate original message has sender
    if (!original.from) {
      throw new Error('Cannot reply: original message has no sender (from field)');
    }

    const subject = original.subject.startsWith('Re:') ? original.subject : `Re: ${original.subject}`;
    const to = original.from;
    const threadId = original.threadId;

    const message = this.createMimeMessage({
      to,
      subject,
      body,
      bodyType: this.bodyType,
      inReplyTo: original.messageId,
      references: original.messageId,
    });

    const encodedMessage = Buffer.from(message).toString('base64')
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    const response = await this.makeGoogleRequest(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      'POST',
      { raw: encodedMessage, threadId },
    );

    this.operationCount++;
    return {
      messageId: response.id,
      threadId: response.threadId,
      to,
      subject,
      isReply: true,
    };
  }

  async listMessages(inputData) {
    const maxResults = inputData.maxResults || this.maxResults;
    const labelIds = inputData.labelIds || this.labelIds;

    const params = new URLSearchParams({
      maxResults: maxResults.toString(),
      labelIds: labelIds.join(','),
    });

    const response = await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`,
      'GET',
    );

    const messages = await Promise.all(
      (response.messages || []).map(m => this.getMessage({ messageId: m.id })),
    );

    return {
      resultCount: messages.length,
      messages,
    };
  }

  async getMessage(inputData) {
    const messageId = inputData.messageId || this.resolveConfigValue(this.messageId);

    const response = await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
      'GET',
    );

    const headers = response.payload?.headers || [];
    const getHeader = (name) => headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';

    let body = '';
    if (response.payload?.body?.data) {
      body = Buffer.from(response.payload.body.data, 'base64').toString('utf-8');
    } else if (response.payload?.parts) {
      const textPart = response.payload.parts.find(p => p.mimeType === 'text/plain');
      if (textPart?.body?.data) {
        body = Buffer.from(textPart.body.data, 'base64').toString('utf-8');
      }
    }

    return {
      messageId: response.id,
      threadId: response.threadId,
      from: getHeader('From'),
      to: getHeader('To'),
      cc: getHeader('Cc'),
      subject: getHeader('Subject'),
      date: getHeader('Date'),
      snippet: response.snippet,
      body,
      labelIds: response.labelIds || [],
      isUnread: response.labelIds?.includes('UNREAD'),
    };
  }

  async searchMessages(inputData) {
    const query = inputData.query || this.resolveConfigValue(this.query);
    const maxResults = inputData.maxResults || this.maxResults;

    const params = new URLSearchParams({
      q: query,
      maxResults: maxResults.toString(),
    });

    const response = await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`,
      'GET',
    );

    const messages = await Promise.all(
      (response.messages || []).map(m => this.getMessage({ messageId: m.id })),
    );

    return {
      query,
      resultCount: messages.length,
      messages,
    };
  }

  async markAsRead(inputData) {
    const messageId = inputData.messageId || this.resolveConfigValue(this.messageId);

    await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
      'POST',
      { removeLabelIds: ['UNREAD'] },
    );

    return { messageId, markedAsRead: true };
  }

  async markAsUnread(inputData) {
    const messageId = inputData.messageId || this.resolveConfigValue(this.messageId);

    await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
      'POST',
      { addLabelIds: ['UNREAD'] },
    );

    return { messageId, markedAsUnread: true };
  }

  async trashMessage(inputData) {
    const messageId = inputData.messageId || this.resolveConfigValue(this.messageId);

    await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`,
      'POST',
    );

    return { messageId, trashed: true };
  }

  async addLabel(inputData) {
    const messageId = inputData.messageId || this.messageId;
    const labelIds = inputData.labelIds || [this.labelName];

    await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
      'POST',
      { addLabelIds: labelIds },
    );

    return { messageId, addedLabels: labelIds };
  }

  async removeLabel(inputData) {
    const messageId = inputData.messageId || this.messageId;
    const labelIds = inputData.labelIds || [this.labelName];

    await this.makeGoogleRequest(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
      'POST',
      { removeLabelIds: labelIds },
    );

    return { messageId, removedLabels: labelIds };
  }

  async getLabels() {
    const response = await this.makeGoogleRequest(
      'https://gmail.googleapis.com/gmail/v1/users/me/labels',
      'GET',
    );

    return {
      labels: response.labels.map(l => ({
        id: l.id,
        name: l.name,
        type: l.type,
      })),
    };
  }

  createMimeMessage({ to, cc, bcc, subject, body, bodyType, inReplyTo, references }) {
    const boundary = `boundary_${Date.now()}`;
    const contentType = bodyType === 'html' ? 'text/html' : 'text/plain';

    let message = '';
    message += `To: ${to}\r\n`;
    if (cc) message += `Cc: ${cc}\r\n`;
    if (bcc) message += `Bcc: ${bcc}\r\n`;
    message += `Subject: ${subject}\r\n`;
    message += 'MIME-Version: 1.0\r\n';
    message += `Content-Type: ${contentType}; charset=utf-8\r\n`;
    if (inReplyTo) message += `In-Reply-To: ${inReplyTo}\r\n`;
    if (references) message += `References: ${references}\r\n`;
    message += '\r\n';
    message += body;

    return message;
  }

  extractRecipientsFromArray(items, fieldNames = ['email']) {
    const recipients = [];

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;

      for (const fieldName of fieldNames) {
        const value = item[fieldName];
        if (typeof value === 'string' && value.trim()) {
          recipients.push(value.trim());
          break;
        }
      }
    }

    return [...new Set(recipients)];
  }

  parseEmailList(value) {
    return String(value)
      .split(',')
      .map(email => email.trim())
      .filter(Boolean);
  }

  validateEmailList(value, label) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const emails = this.parseEmailList(value);

    if (emails.length === 0) {
      throw new Error(`Invalid email format for ${label}: ${value}`);
    }

    for (const email of emails) {
      if (!emailRegex.test(email)) {
        throw new Error(`Invalid email format for ${label}: ${value}`);
      }
    }
  }

  async makeGoogleRequest(url, method, body = null) {
    // Use GoogleApiHelper for automatic token refresh
    return await googleApiHelper.makeRequest(url, method, this.credentials, body);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Gmail',
      description: 'Send, read, and manage Gmail messages',
      category: 'integrations',
      icon: '📧',
      color: '#EA4335',
      inputs: [{ id: 'main', name: 'Input', type: 'object' }],
      outputs: [{ id: 'success', name: 'Success', type: 'object' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: ['send', 'reply', 'list', 'get', 'search', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel', 'getLabels'],
          default: 'send',
        },
        to: {
          type: 'string',
          label: 'To',
          placeholder: 'recipient@example.com',
          showIf: { operation: 'send' },
        },
        cc: {
          type: 'string',
          label: 'CC',
          showIf: { operation: 'send' },
        },
        bcc: {
          type: 'string',
          label: 'BCC',
          showIf: { operation: 'send' },
        },
        subject: {
          type: 'string',
          label: 'Subject',
          showIf: { operation: 'send' },
        },
        body: {
          type: 'textarea',
          label: 'Body',
          showIf: { operation: ['send', 'reply'] },
        },
        bodyType: {
          type: 'select',
          label: 'Body Type',
          options: ['text', 'html'],
          default: 'text',
          showIf: { operation: ['send', 'reply'] },
        },
        messageId: {
          type: 'string',
          label: 'Message ID',
          showIf: { operation: ['get', 'reply', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel'] },
        },
        query: {
          type: 'string',
          label: 'Search Query',
          placeholder: 'from:example@gmail.com subject:important',
          showIf: { operation: 'search' },
        },
        maxResults: {
          type: 'number',
          label: 'Max Results',
          default: 10,
          showIf: { operation: ['list', 'search'] },
        },
        labelName: {
          type: 'string',
          label: 'Label',
          showIf: { operation: ['addLabel', 'removeLabel'] },
        },
      },
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.readonly'],
      },
    };
  }

  validateConfig(config) {
    const validOperations = ['send', 'reply', 'list', 'get', 'search', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel', 'getLabels'];

    // Validate operation
    if (config.operation && !validOperations.includes(config.operation)) {
      throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
    }

    // Validate send operation
    if (config.operation === 'send') {
      if (!config.to) {
        throw new Error('Recipient (to) is required for send operation');
      }
      // Basic email validation
      if (config.to && !config.to.includes('{{')) {
        this.validateEmailList(config.to, 'recipient (to)');
      }
      if (!config.subject) {
        throw new Error('Subject is required for send operation');
      }
    }

    // Validate messageId for operations that require it
    const messageIdRequiredOps = ['get', 'reply', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel'];
    if (messageIdRequiredOps.includes(config.operation) && !config.messageId) {
      throw new Error(`Message ID is required for ${config.operation} operation`);
    }

    // Validate reply operation
    if (config.operation === 'reply' && !config.body) {
      throw new Error('Body is required for reply operation');
    }

    // Validate search operation
    if (config.operation === 'search' && !config.query) {
      throw new Error('Search query is required for search operation');
    }

    // Validate label operations
    if ((config.operation === 'addLabel' || config.operation === 'removeLabel') && !config.labelName) {
      throw new Error(`Label name is required for ${config.operation} operation`);
    }

    // Validate maxResults
    if (config.maxResults !== undefined) {
      if (typeof config.maxResults !== 'number' || isNaN(config.maxResults)) {
        throw new Error('maxResults must be a valid number');
      }
      if (config.maxResults < 1 || config.maxResults > 500) {
        throw new Error('maxResults must be between 1 and 500');
      }
    }

    // Validate bodyType
    const validBodyTypes = ['text', 'html'];
    if (config.bodyType && !validBodyTypes.includes(config.bodyType)) {
      throw new Error(`Invalid bodyType: ${config.bodyType}. Must be one of: ${validBodyTypes.join(', ')}`);
    }

    // Validate CC and BCC email formats
    if (config.cc && !config.cc.includes('{{')) {
      this.validateEmailList(config.cc, 'CC');
    }

    if (config.bcc && !config.bcc.includes('{{')) {
      this.validateEmailList(config.bcc, 'BCC');
    }

    return super.validateConfig(config);
  }
}

module.exports = GmailNode;
