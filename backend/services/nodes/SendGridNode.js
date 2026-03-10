/**
 * SendGrid Node - Email sending and contact management
 */

const ActionNode = require('../ActionNode');

let fetch;

class SendGridNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    this.apiUrl = 'https://api.sendgrid.com/v3';
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'email';
    this.operation = config.emailOperation || config.contactOperation || 
                     config.listOperation || config.templateOperation || 'send';
    this.apiKey = config.apiKey || '';
  }

  async ensureFetch() {
    if (!fetch) {
      const nodeFetch = await import('node-fetch');
      fetch = nodeFetch.default;
    }
  }

  async performExecution(inputs, context) {
    await this.ensureFetch();
    const inputData = this.extractInputData(inputs);
    
    let apiKey = this.apiKey;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.apiKey) {
      apiKey = credentials.data.apiKey;
    }

    if (!apiKey) {
      throw new Error('SendGrid API key is required');
    }

    try {
      let result;
      switch (this.resource) {
        case 'email':
          result = await this.executeEmailOperation(inputData, context, apiKey);
          break;
        case 'contact':
          result = await this.executeContactOperation(inputData, context, apiKey);
          break;
        case 'list':
          result = await this.executeListOperation(inputData, context, apiKey);
          break;
        case 'template':
          result = await this.executeTemplateOperation(inputData, context, apiKey);
          break;
        default:
          throw new Error(`Unsupported resource: ${this.resource}`);
      }
      return result;
    } catch (error) {
      this.logger.error('SendGrid operation failed', error);
      throw new Error(`SendGrid ${this.resource}.${this.operation} failed: ${error.message}`);
    }
  }

  async executeEmailOperation(inputData, context, apiKey) {
    const toEmail = this.processTemplate(this.config.toEmail || inputData.toEmail || '', {}, context);
    const fromEmail = this.processTemplate(this.config.fromEmail || inputData.fromEmail || '', {}, context);
    const fromName = this.config.fromName || inputData.fromName || '';

    const toEmails = toEmail.split(',').map(e => ({ email: e.trim() }));
    const personalizations = [{ to: toEmails }];

    if (this.config.ccEmail) {
      personalizations[0].cc = this.config.ccEmail.split(',').map(e => ({ email: e.trim() }));
    }
    if (this.config.bccEmail) {
      personalizations[0].bcc = this.config.bccEmail.split(',').map(e => ({ email: e.trim() }));
    }

    const payload = {
      personalizations,
      from: { email: fromEmail, name: fromName || undefined },
    };

    if (this.config.replyTo) {
      payload.reply_to = { email: this.config.replyTo };
    }

    if (this.operation === 'sendTemplate') {
      payload.template_id = this.config.templateId || inputData.templateId;
      if (this.config.dynamicTemplateData) {
        try {
          personalizations[0].dynamic_template_data = JSON.parse(this.config.dynamicTemplateData);
        } catch (e) {
          personalizations[0].dynamic_template_data = this.config.dynamicTemplateData;
        }
      }
    } else {
      const subject = this.processTemplate(this.config.subject || inputData.subject || '', {}, context);
      const content = this.processTemplate(this.config.content || inputData.content || '', {}, context);
      payload.subject = subject;
      payload.content = [{ type: this.config.contentType || 'text/html', value: content }];
    }

    const response = await this.makeApiCall('POST', '/mail/send', payload, apiKey);
    return { success: true, operation: 'email.send', messageId: response.headers?.['x-message-id'] };
  }

  async executeContactOperation(inputData, context, apiKey) {
    switch (this.operation) {
      case 'create': {
        const contact = {
          email: this.config.contactEmail || inputData.email,
          first_name: this.config.firstName || inputData.firstName,
          last_name: this.config.lastName || inputData.lastName,
        };
        if (this.config.customFields) {
          try {
            contact.custom_fields = JSON.parse(this.config.customFields);
          } catch (e) {}
        }
        return this.makeApiCall('PUT', '/marketing/contacts', { contacts: [contact] }, apiKey);
      }
      case 'get': {
        const id = this.config.contactId || inputData.contactId;
        return this.makeApiCall('GET', `/marketing/contacts/${id}`, null, apiKey);
      }
      case 'getAll': {
        return this.makeApiCall('GET', '/marketing/contacts', null, apiKey);
      }
      case 'delete': {
        const ids = (this.config.contactId || inputData.contactId).split(',');
        return this.makeApiCall('DELETE', `/marketing/contacts?ids=${ids.join(',')}`, null, apiKey);
      }
      default:
        throw new Error(`Unsupported contact operation: ${this.operation}`);
    }
  }

  async executeListOperation(inputData, context, apiKey) {
    switch (this.operation) {
      case 'create': {
        const name = this.config.listName || inputData.listName;
        return this.makeApiCall('POST', '/marketing/lists', { name }, apiKey);
      }
      case 'get': {
        const id = this.config.listId || inputData.listId;
        return this.makeApiCall('GET', `/marketing/lists/${id}`, null, apiKey);
      }
      case 'getAll': {
        return this.makeApiCall('GET', '/marketing/lists', null, apiKey);
      }
      case 'delete': {
        const id = this.config.listId || inputData.listId;
        return this.makeApiCall('DELETE', `/marketing/lists/${id}`, null, apiKey);
      }
      case 'addContacts': {
        const listId = this.config.listId || inputData.listId;
        const contactIds = (this.config.contactIds || inputData.contactIds).split(',');
        return this.makeApiCall('PUT', '/marketing/contacts', { list_ids: [listId], contacts: contactIds.map(id => ({ id })) }, apiKey);
      }
      case 'removeContacts': {
        const listId = this.config.listId || inputData.listId;
        const contactIds = (this.config.contactIds || inputData.contactIds).split(',');
        return this.makeApiCall('DELETE', `/marketing/lists/${listId}/contacts?contact_ids=${contactIds.join(',')}`, null, apiKey);
      }
      default:
        throw new Error(`Unsupported list operation: ${this.operation}`);
    }
  }

  async executeTemplateOperation(inputData, context, apiKey) {
    switch (this.operation) {
      case 'get': {
        const id = this.config.templateId || inputData.templateId;
        return this.makeApiCall('GET', `/templates/${id}`, null, apiKey);
      }
      case 'getAll': {
        return this.makeApiCall('GET', '/templates?generations=dynamic', null, apiKey);
      }
      default:
        throw new Error(`Unsupported template operation: ${this.operation}`);
    }
  }

  async makeApiCall(method, endpoint, body, apiKey) {
    const url = `${this.apiUrl}${endpoint}`;
    const options = {
      method,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    };
    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    
    if (method === 'POST' && endpoint === '/mail/send' && response.status === 202) {
      return { success: true, headers: Object.fromEntries(response.headers) };
    }

    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { data = text; }

    if (!response.ok) {
      throw new Error(data?.errors?.[0]?.message || data?.message || `API error: ${response.status}`);
    }
    return { success: true, ...data };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'SendGrid',
      description: 'Send emails and manage contacts via SendGrid',
      icon: '📧',
      color: '#1A82E2',
      category: 'messaging',
      credentials: { required: true, type: 'apiKey', provider: 'sendgrid' },
    };
  }
}

module.exports = SendGridNode;
