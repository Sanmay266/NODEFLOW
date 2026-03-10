/**
 * Notion Node
 * Create and manage Notion pages and databases
 */

const ActionNode = require('../ActionNode');

let fetch;
const isTestEnv = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID != null;
fetch = isTestEnv ? null : (typeof globalThis.fetch === 'function' ? globalThis.fetch : null);

async function loadFetch() {
  if (fetch) return fetch;
  if (isTestEnv) {
    const nodeFetch = require('node-fetch');
    fetch = nodeFetch.default || nodeFetch;
    return fetch;
  }
  const nodeFetch = await import('node-fetch');
  fetch = nodeFetch.default;
  return fetch;
}

class NotionNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.apiKey = config.apiKey || '';
    this.operation = config.operation || 'createPage';
    this.databaseId = config.databaseId || '';
    this.pageId = config.pageId || '';
    this.title = config.title || '';
    this.content = config.content || '';
    
    this.apiUrl = 'https://api.notion.com/v1';
    this.notionVersion = '2022-06-28';
    
    // Statistics
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  async performExecution(inputs, context) {

    // Extract input data using standardized method from ActionNode
    const inputData = this.extractInputData(inputs);
    
    // Try to get credentials from credential service first
    let apiKey = this.apiKey;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.apiKey || credentials?.data?.token) {
      apiKey = credentials.data.apiKey || credentials.data.token;
    }
    
    if (!apiKey) {
      throw new Error('Notion integration token is required');
    }

    try {
      await loadFetch();

      let result;

      switch (this.operation) {
        case 'createPage':
          result = await this.createPage(inputData, context, apiKey);
          break;
        case 'updatePage':
          result = await this.updatePage(inputData, context, apiKey);
          break;
        case 'getPage':
          result = await this.getPage(inputData, context, apiKey);
          break;
        case 'queryDatabase':
          result = await this.queryDatabase(inputData, context, apiKey);
          break;
        case 'search':
          result = await this.search(inputData, context, apiKey);
          break;
        default:
          throw new Error(`Unsupported operation: ${this.operation}`);
      }

      this.operationsCount++;
      this.operationsSuccessful++;

      return result;

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      
      this.logger.error('Notion operation failed', error);
      throw new Error(`Notion ${this.operation} failed: ${error.message}`);
    }
  }

  async createPage(inputData, context, apiKey) {
    const parentId = this.databaseId || inputData.databaseId;
    const title = this.title || inputData.title || 'Untitled';
    
    if (!parentId) {
      throw new Error('Database ID is required');
    }

    const payload = {
      parent: { database_id: parentId },
      properties: {
        title: {
          title: [{ text: { content: title } }],
        },
      },
    };

    // Add custom properties from inputs
    if (inputData.properties) {
      payload.properties = { ...payload.properties, ...inputData.properties };
    }

    const response = await this.makeRequest('/pages', 'POST', payload, apiKey);
    
    return {
      success: true,
      operation: 'createPage',
      page: response,
    };
  }

  async updatePage(inputData, context, apiKey) {
    const pageId = this.pageId || inputData.pageId;
    
    if (!pageId) {
      throw new Error('Page ID is required');
    }

    const payload = {
      properties: inputData.properties || {},
    };

    const response = await this.makeRequest(`/pages/${pageId}`, 'PATCH', payload, apiKey);
    
    return {
      success: true,
      operation: 'updatePage',
      page: response,
    };
  }

  async getPage(inputData, context, apiKey) {
    const pageId = this.pageId || inputData.pageId;
    
    if (!pageId) {
      throw new Error('Page ID is required');
    }

    const response = await this.makeRequest(`/pages/${pageId}`, 'GET', null, apiKey);
    
    return {
      success: true,
      operation: 'getPage',
      page: response,
    };
  }

  async queryDatabase(inputData, context, apiKey) {
    const databaseId = this.databaseId || inputData.databaseId;
    
    if (!databaseId) {
      throw new Error('Database ID is required');
    }

    const payload = inputData.filter ? { filter: inputData.filter } : {};

    const response = await this.makeRequest(`/databases/${databaseId}/query`, 'POST', payload, apiKey);
    
    return {
      success: true,
      operation: 'queryDatabase',
      results: response.results,
      hasMore: response.has_more,
    };
  }

  async search(inputData, context, apiKey) {
    const query = inputData.query || '';
    
    const payload = query ? { query } : {};

    const response = await this.makeRequest('/search', 'POST', payload, apiKey);
    
    return {
      success: true,
      operation: 'search',
      results: response.results,
      hasMore: response.has_more,
    };
  }

  async makeRequest(endpoint, method, body = null, apiKey = null) {
    const url = `${this.apiUrl}${endpoint}`;
    const authKey = apiKey || this.apiKey;
    
    const options = {
      method,
      headers: {
        'Authorization': `Bearer ${authKey}`,
        'Notion-Version': this.notionVersion,
        'Content-Type': 'application/json',
      },
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || `HTTP ${response.status}`);
    }

    return await response.json();
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Notion',
      description: 'Create and manage Notion pages and databases',
      icon: '📝',
      color: '#000000', // Notion Black
      category: 'integrations',
      outputs: [
        {
          id: 'success',
          name: 'Success',
          type: 'object',
        },
        {
          id: 'error',
          name: 'Error',
          type: 'error',
        },
      ],
      configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'notion',
          label: 'Connect Credential',
          description: 'Select your saved notion credential',
          required: false
        },
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'createPage', label: 'Create Page' },
            { value: 'updatePage', label: 'Update Page' },
            { value: 'getPage', label: 'Get Page' },
            { value: 'queryDatabase', label: 'Query Database' },
            { value: 'search', label: 'Search' },
          ],
          default: 'createPage',
        },
        apiKey: {
          type: 'password',
          label: 'Integration Token',
          required: true,
          description: 'Notion integration token',
        },
        databaseId: {
          type: 'string',
          label: 'Database ID',
          showIf: { operation: ['createPage', 'queryDatabase'] },
        },
        pageId: {
          type: 'string',
          label: 'Page ID',
          showIf: { operation: ['getPage', 'updatePage'] },
        },
        title: {
          type: 'string',
          label: 'Page Title',
          showIf: { operation: 'createPage' },
        },
      },
    };
  }

  validateConfig(config) {
    const validOperations = ['createPage', 'updatePage', 'getPage', 'queryDatabase', 'search'];
    
    // Validate operation
    if (config.operation && !validOperations.includes(config.operation)) {
      throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
    }

    // Validate databaseId for operations that require it
    const databaseIdRequiredOps = ['createPage', 'queryDatabase'];
    if (databaseIdRequiredOps.includes(config.operation) && !config.databaseId) {
      throw new Error(`Database ID is required for ${config.operation} operation`);
    }

    // Validate pageId for operations that require it
    const pageIdRequiredOps = ['getPage', 'updatePage'];
    if (pageIdRequiredOps.includes(config.operation) && !config.pageId) {
      throw new Error(`Page ID is required for ${config.operation} operation`);
    }

    // Validate databaseId format (Notion IDs are 32 characters without dashes)
    if (config.databaseId && !config.databaseId.includes('{{')) {
      const idPattern = /^[a-f0-9]{32}$|^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
      if (!idPattern.test(config.databaseId)) {
        throw new Error('Invalid Database ID format. Must be a valid Notion ID');
      }
    }

    // Validate pageId format
    if (config.pageId && !config.pageId.includes('{{')) {
      const idPattern = /^[a-f0-9]{32}$|^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
      if (!idPattern.test(config.pageId)) {
        throw new Error('Invalid Page ID format. Must be a valid Notion ID');
      }
    }

    // Validate title length for createPage
    if (config.operation === 'createPage' && config.title) {
      if (config.title.length > 2000) {
        throw new Error('Page title cannot exceed 2000 characters');
      }
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
      successRate: this.operationsCount > 0 ? 
        ((this.operationsSuccessful / this.operationsCount) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = NotionNode;
