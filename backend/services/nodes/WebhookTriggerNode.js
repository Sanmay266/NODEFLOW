/**
 * Webhook Trigger Node
 * Triggers workflows when HTTP requests are received
 */

const TriggerNode = require('../TriggerNode');
const express = require('express');
const { v4: uuidv4 } = require('uuid');

class WebhookTriggerNode extends TriggerNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    // Ensure webhookId is in config for route lookup
    if (!config.webhookId) {
      config.webhookId = uuidv4();
    }
    this.webhookId = config.webhookId;
    this.webhookPath = `/webhook/${this.webhookId}`;
    this.allowedMethods = config.allowedMethods || ['POST', 'GET'];
    this.authentication = config.authentication || 'none';
    this.authToken = config.authToken || null;
    this.basicUsername = config.basicUsername || null;
    this.basicPassword = config.basicPassword || null;
    this.signatureProvider = config.signatureProvider || null;
    this.signatureSecret = config.signatureSecret || null;
    this.responseMode = config.responseMode || 'immediate';
    
    // Store webhook data for workflow execution
    this.lastWebhookData = null;
    this.webhookHistory = [];
    this.maxHistorySize = 100;
  }

  async performTrigger(inputs, context) {
    // This is called when the webhook receives a request
    return {
      webhookId: this.webhookId,
      path: this.webhookPath,
      data: this.lastWebhookData,
      timestamp: new Date().toISOString(),
    };
  }

  async startTrigger() {
    // Register webhook endpoint with the server
    this.logger.log('Starting webhook trigger', {
      webhookId: this.webhookId,
      path: this.webhookPath,
      methods: this.allowedMethods,
    });
    
    // This would integrate with the main Express app
    // For now, we'll store the webhook configuration
    this.isListening = true;
  }

  async stopTrigger() {
    this.logger.log('Stopping webhook trigger', { webhookId: this.webhookId });
    this.isListening = false;
  }

  // Handle incoming webhook request
  async handleWebhookRequest(req, res) {
    try {
      // Check if method is allowed
      if (!this.allowedMethods.includes(req.method)) {
        return res.status(405).json({
          error: 'Method not allowed',
          allowed: this.allowedMethods,
        });
      }

      // Check authentication if required
      if (this.requireAuth) {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.split(' ')[1];
        
        if (!token || token !== this.authToken) {
          return res.status(401).json({ error: 'Unauthorized' });
        }
      }

      // Extract webhook data
      const webhookData = {
        method: req.method,
        headers: req.headers,
        query: req.query,
        body: req.body,
        params: req.params,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString(),
      };

      // Store webhook data
      this.lastWebhookData = webhookData;
      this.addToHistory(webhookData);

      this.logger.log('Webhook received', {
        method: req.method,
        contentType: req.get('Content-Type'),
        bodySize: JSON.stringify(req.body || {}).length,
      });

      // Trigger the workflow execution
      // This would be handled by the workflow engine
      const triggerResult = await this.execute({}, { 
        workflowId: this.config?.workflowId,
        webhookData, 
      });

      // Respond to webhook
      res.status(200).json({
        success: true,
        message: 'Webhook received and processed',
        webhookId: this.webhookId,
        timestamp: webhookData.timestamp,
      });

      return triggerResult;

    } catch (error) {
      this.logger.error('Webhook processing failed', error);
      
      res.status(500).json({
        success: false,
        error: 'Webhook processing failed',
        webhookId: this.webhookId,
      });
      
      throw error;
    }
  }

  // Add webhook data to history
  addToHistory(data) {
    this.webhookHistory.unshift(data);
    if (this.webhookHistory.length > this.maxHistorySize) {
      this.webhookHistory = this.webhookHistory.slice(0, this.maxHistorySize);
    }
  }

  // Get webhook history
  getWebhookHistory(limit = 10) {
    return this.webhookHistory.slice(0, limit);
  }

  // Get webhook URL for display in UI
  getWebhookUrl(baseUrl = null) {
    const { SERVER_CONFIG } = require('../../config');
    const url = baseUrl || SERVER_CONFIG.apiBaseUrl || 'http://localhost:4000';
    // Append /api to the base URL (which is usually http://localhost:4000)
    // before appending the webhookPath which starts with /webhook/
    const sanitizedUrl = url.endsWith('/') ? url.slice(0, -1) : url;
    return `${sanitizedUrl}/api${this.webhookPath}`;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Webhook Trigger',
      description: 'Triggers workflow when HTTP request is received',
      icon: '🔗',
      color: '#10B981',
      outputs: [
        {
          id: 'webhook',
          name: 'Webhook Data',
          type: 'object',
        },
      ],
      configSchema: {
        webhookId: {
          type: 'string',
          label: 'Webhook ID',
          description: 'Unique identifier for this webhook',
          readOnly: true,
        },
        allowedMethods: {
          type: 'multiselect',
          label: 'Allowed Methods',
          options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
          default: ['POST', 'GET'],
        },
        authentication: {
          type: 'select',
          label: 'Authentication',
          options: [
            { value: 'none', label: 'None (Public)' },
            { value: 'header', label: 'Header Token' },
            { value: 'basic', label: 'Basic Auth' },
            { value: 'signature', label: 'Webhook Signature' }
          ],
          default: 'none',
        },
        authToken: {
          type: 'password',
          label: 'Auth Token',
          description: 'Bearer token for authentication',
          showIf: { authentication: 'header' },
        },
        basicUsername: {
          type: 'string',
          label: 'Username',
          showIf: { authentication: 'basic' },
        },
        basicPassword: {
          type: 'password',
          label: 'Password',
          showIf: { authentication: 'basic' },
        },
        signatureProvider: {
          type: 'select',
          label: 'Signature Provider',
          options: [
            { value: 'github', label: 'GitHub' },
            { value: 'stripe', label: 'Stripe' },
            { value: 'slack', label: 'Slack' },
            { value: 'shopify', label: 'Shopify' },
            { value: 'custom', label: 'Custom HMAC' }
          ],
          showIf: { authentication: 'signature' },
        },
        signatureSecret: {
          type: 'password',
          label: 'Webhook Secret',
          description: 'Secret for signature verification',
          showIf: { authentication: 'signature' },
        },
        responseMode: {
          type: 'select',
          label: 'Response Mode',
          options: [
            { value: 'immediate', label: 'Respond Immediately' },
            { value: 'lastNode', label: 'Wait for Workflow Completion' }
          ],
          default: 'immediate',
          description: 'When to send the HTTP response back to the caller',
        },
      },
    };
  }

  validateConfig(config) {
    if (config.allowedMethods && !Array.isArray(config.allowedMethods)) {
      throw new Error('allowedMethods must be an array');
    }

    const authType = config.authentication || 'none';
    
    if (authType === 'header' && !config.authToken) {
      throw new Error('authToken is required when authentication is "header"');
    }
    
    if (authType === 'basic' && (!config.basicUsername || !config.basicPassword)) {
      throw new Error('basicUsername and basicPassword are required when authentication is "basic"');
    }
    
    if (authType === 'signature' && (!config.signatureProvider || !config.signatureSecret)) {
      throw new Error('signatureProvider and signatureSecret are required when authentication is "signature"');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      webhookId: this.webhookId,
      webhookPath: this.webhookPath,
      isListening: this.isListening || false,
      lastWebhook: this.lastWebhookData?.timestamp || null,
      webhookCount: this.webhookHistory.length,
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      webhookId: this.webhookId,
      webhookPath: this.webhookPath,
      webhookHistory: this.webhookHistory.slice(0, 10), // Only serialize recent history
    };
  }
}

module.exports = WebhookTriggerNode;
