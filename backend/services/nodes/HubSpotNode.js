/**
 * HubSpot Node - CRM & Marketing Integration
 * Full HubSpot API integration for contacts, companies, deals, tickets, and marketing
 * 
 * Resources:
 * - Contact: create, update, get, getAll, delete, search
 * - Company: create, update, get, getAll, delete, search
 * - Deal: create, update, get, getAll, delete, search
 * - Ticket: create, update, get, getAll, delete
 * - Engagement: create, get, getAll
 * - Form: getAll, getSubmissions
 * - Email: send
 */

const ActionNode = require('../ActionNode');

let fetch;

class HubSpotNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    
    this.apiUrl = 'https://api.hubapi.com';
    
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'contact';
    this.operation = config.operation || 'getAll';
    this.apiKey = config.apiKey || '';
    this.accessToken = config.accessToken || '';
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
    
    let accessToken = this.accessToken;
    let apiKey = this.apiKey;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.accessToken) {
      accessToken = credentials.data.accessToken;
    }
    if (credentials?.data?.apiKey) {
      apiKey = credentials.data.apiKey;
    }

    if (!accessToken && !apiKey) {
      throw new Error('HubSpot access token or API key is required');
    }

    try {
      let result;

      switch (this.resource) {
        case 'contact':
          result = await this.executeContactOperation(inputData, context, accessToken, apiKey);
          break;
        case 'company':
          result = await this.executeCompanyOperation(inputData, context, accessToken, apiKey);
          break;
        case 'deal':
          result = await this.executeDealOperation(inputData, context, accessToken, apiKey);
          break;
        case 'ticket':
          result = await this.executeTicketOperation(inputData, context, accessToken, apiKey);
          break;
        case 'engagement':
          result = await this.executeEngagementOperation(inputData, context, accessToken, apiKey);
          break;
        case 'form':
          result = await this.executeFormOperation(inputData, context, accessToken, apiKey);
          break;
        case 'email':
          result = await this.executeEmailOperation(inputData, context, accessToken, apiKey);
          break;
        default:
          throw new Error(`Unsupported resource: ${this.resource}`);
      }

      this.operationsCount++;
      this.operationsSuccessful++;
      return result;

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      this.logger.error('HubSpot operation failed', error);
      throw new Error(`HubSpot ${this.resource}.${this.operation} failed: ${error.message}`);
    }
  }

  async executeContactOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'create': {
        const properties = this.buildProperties(inputData, ['email', 'firstname', 'lastname', 'phone', 'company', 'website', 'lifecyclestage']);
        return this.makeApiCall('crm/v3/objects/contacts', 'POST', { properties }, accessToken, apiKey);
      }

      case 'update': {
        const contactId = this.config.contactId || inputData.contactId;
        const properties = this.buildProperties(inputData, ['email', 'firstname', 'lastname', 'phone', 'company', 'website', 'lifecyclestage']);
        return this.makeApiCall(`crm/v3/objects/contacts/${contactId}`, 'PATCH', { properties }, accessToken, apiKey);
      }

      case 'get': {
        const contactId = this.config.contactId || inputData.contactId;
        const properties = this.config.properties || 'email,firstname,lastname,phone,company';
        return this.makeApiCall(`crm/v3/objects/contacts/${contactId}?properties=${properties}`, 'GET', null, accessToken, apiKey);
      }

      case 'getAll': {
        const limit = this.config.limit || 100;
        const properties = this.config.properties || 'email,firstname,lastname,phone,company';
        return this.makeApiCall(`crm/v3/objects/contacts?limit=${limit}&properties=${properties}`, 'GET', null, accessToken, apiKey);
      }

      case 'delete': {
        const contactId = this.config.contactId || inputData.contactId;
        return this.makeApiCall(`crm/v3/objects/contacts/${contactId}`, 'DELETE', null, accessToken, apiKey);
      }

      case 'search': {
        const query = this.config.searchQuery || inputData.searchQuery;
        const filterGroups = this.config.filterGroups || inputData.filterGroups || [];
        return this.makeApiCall('crm/v3/objects/contacts/search', 'POST', {
          query,
          filterGroups,
          limit: this.config.limit || 100,
        }, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported contact operation: ${this.operation}`);
    }
  }

  async executeCompanyOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'create': {
        const properties = this.buildProperties(inputData, ['name', 'domain', 'industry', 'phone', 'city', 'state', 'country']);
        return this.makeApiCall('crm/v3/objects/companies', 'POST', { properties }, accessToken, apiKey);
      }

      case 'update': {
        const companyId = this.config.companyId || inputData.companyId;
        const properties = this.buildProperties(inputData, ['name', 'domain', 'industry', 'phone', 'city', 'state', 'country']);
        return this.makeApiCall(`crm/v3/objects/companies/${companyId}`, 'PATCH', { properties }, accessToken, apiKey);
      }

      case 'get': {
        const companyId = this.config.companyId || inputData.companyId;
        const properties = this.config.properties || 'name,domain,industry';
        return this.makeApiCall(`crm/v3/objects/companies/${companyId}?properties=${properties}`, 'GET', null, accessToken, apiKey);
      }

      case 'getAll': {
        const limit = this.config.limit || 100;
        const properties = this.config.properties || 'name,domain,industry';
        return this.makeApiCall(`crm/v3/objects/companies?limit=${limit}&properties=${properties}`, 'GET', null, accessToken, apiKey);
      }

      case 'delete': {
        const companyId = this.config.companyId || inputData.companyId;
        return this.makeApiCall(`crm/v3/objects/companies/${companyId}`, 'DELETE', null, accessToken, apiKey);
      }

      case 'search': {
        const query = this.config.searchQuery || inputData.searchQuery;
        return this.makeApiCall('crm/v3/objects/companies/search', 'POST', {
          query,
          limit: this.config.limit || 100,
        }, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported company operation: ${this.operation}`);
    }
  }

  async executeDealOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'create': {
        const properties = this.buildProperties(inputData, ['dealname', 'amount', 'dealstage', 'pipeline', 'closedate', 'hubspot_owner_id']);
        return this.makeApiCall('crm/v3/objects/deals', 'POST', { properties }, accessToken, apiKey);
      }

      case 'update': {
        const dealId = this.config.dealId || inputData.dealId;
        const properties = this.buildProperties(inputData, ['dealname', 'amount', 'dealstage', 'pipeline', 'closedate']);
        return this.makeApiCall(`crm/v3/objects/deals/${dealId}`, 'PATCH', { properties }, accessToken, apiKey);
      }

      case 'get': {
        const dealId = this.config.dealId || inputData.dealId;
        const properties = this.config.properties || 'dealname,amount,dealstage,pipeline';
        return this.makeApiCall(`crm/v3/objects/deals/${dealId}?properties=${properties}`, 'GET', null, accessToken, apiKey);
      }

      case 'getAll': {
        const limit = this.config.limit || 100;
        const properties = this.config.properties || 'dealname,amount,dealstage,pipeline';
        return this.makeApiCall(`crm/v3/objects/deals?limit=${limit}&properties=${properties}`, 'GET', null, accessToken, apiKey);
      }

      case 'delete': {
        const dealId = this.config.dealId || inputData.dealId;
        return this.makeApiCall(`crm/v3/objects/deals/${dealId}`, 'DELETE', null, accessToken, apiKey);
      }

      case 'search': {
        const query = this.config.searchQuery || inputData.searchQuery;
        return this.makeApiCall('crm/v3/objects/deals/search', 'POST', {
          query,
          limit: this.config.limit || 100,
        }, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported deal operation: ${this.operation}`);
    }
  }

  async executeTicketOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'create': {
        const properties = this.buildProperties(inputData, ['subject', 'content', 'hs_pipeline', 'hs_pipeline_stage', 'hs_ticket_priority']);
        return this.makeApiCall('crm/v3/objects/tickets', 'POST', { properties }, accessToken, apiKey);
      }

      case 'update': {
        const ticketId = this.config.ticketId || inputData.ticketId;
        const properties = this.buildProperties(inputData, ['subject', 'content', 'hs_pipeline_stage', 'hs_ticket_priority']);
        return this.makeApiCall(`crm/v3/objects/tickets/${ticketId}`, 'PATCH', { properties }, accessToken, apiKey);
      }

      case 'get': {
        const ticketId = this.config.ticketId || inputData.ticketId;
        return this.makeApiCall(`crm/v3/objects/tickets/${ticketId}`, 'GET', null, accessToken, apiKey);
      }

      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`crm/v3/objects/tickets?limit=${limit}`, 'GET', null, accessToken, apiKey);
      }

      case 'delete': {
        const ticketId = this.config.ticketId || inputData.ticketId;
        return this.makeApiCall(`crm/v3/objects/tickets/${ticketId}`, 'DELETE', null, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported ticket operation: ${this.operation}`);
    }
  }

  async executeEngagementOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'create': {
        const engagementType = this.config.engagementType || inputData.engagementType || 'NOTE';
        const body = {
          engagement: {
            type: engagementType,
            timestamp: Date.now(),
          },
          associations: {
            contactIds: this.config.contactIds || inputData.contactIds || [],
            companyIds: this.config.companyIds || inputData.companyIds || [],
            dealIds: this.config.dealIds || inputData.dealIds || [],
          },
          metadata: {},
        };

        if (engagementType === 'NOTE') {
          body.metadata.body = this.config.noteBody || inputData.noteBody || '';
        } else if (engagementType === 'TASK') {
          body.metadata.subject = this.config.taskSubject || inputData.taskSubject || '';
          body.metadata.body = this.config.taskBody || inputData.taskBody || '';
          body.metadata.status = this.config.taskStatus || 'NOT_STARTED';
        }

        return this.makeApiCall('engagements/v1/engagements', 'POST', body, accessToken, apiKey);
      }

      case 'get': {
        const engagementId = this.config.engagementId || inputData.engagementId;
        return this.makeApiCall(`engagements/v1/engagements/${engagementId}`, 'GET', null, accessToken, apiKey);
      }

      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`engagements/v1/engagements/paged?limit=${limit}`, 'GET', null, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported engagement operation: ${this.operation}`);
    }
  }

  async executeFormOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'getAll':
        return this.makeApiCall('forms/v2/forms', 'GET', null, accessToken, apiKey);

      case 'getSubmissions': {
        const formId = this.config.formId || inputData.formId;
        const limit = this.config.limit || 50;
        return this.makeApiCall(`form-integrations/v1/submissions/forms/${formId}?limit=${limit}`, 'GET', null, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported form operation: ${this.operation}`);
    }
  }

  async executeEmailOperation(inputData, context, accessToken, apiKey) {
    switch (this.operation) {
      case 'send': {
        const emailId = this.config.emailId || inputData.emailId;
        const contactEmail = this.config.contactEmail || inputData.contactEmail;
        
        return this.makeApiCall('marketing/v3/transactional/single-email/send', 'POST', {
          emailId,
          message: {
            to: contactEmail,
          },
        }, accessToken, apiKey);
      }

      default:
        throw new Error(`Unsupported email operation: ${this.operation}`);
    }
  }

  buildProperties(inputData, fields) {
    const properties = {};
    for (const field of fields) {
      const value = this.config[field] || inputData[field];
      if (value !== undefined && value !== '') {
        properties[field] = value;
      }
    }
    return properties;
  }

  async makeApiCall(endpoint, method, body, accessToken, apiKey) {
    let url = `${this.apiUrl}/${endpoint}`;
    
    // Add API key if using that auth method
    if (apiKey && !accessToken) {
      url += (url.includes('?') ? '&' : '?') + `hapikey=${apiKey}`;
    }

    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (accessToken) {
      options.headers['Authorization'] = `Bearer ${accessToken}`;
    }

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    
    if (method === 'DELETE' && response.status === 204) {
      return { success: true, operation: `${this.resource}.${this.operation}`, deleted: true };
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `HubSpot API error: ${response.status}`);
    }

    return {
      success: true,
      operation: `${this.resource}.${this.operation}`,
      ...data,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'HubSpot',
      description: 'HubSpot CRM: contacts, companies, deals, tickets, marketing',
      icon: '🧡',
      color: '#FF7A59',
      category: 'crm',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'hubspot',
      },
    };
  }

  getStatus() {
    return {
      ...super.getStatus(),
      resource: this.resource,
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
    };
  }
}

module.exports = HubSpotNode;
