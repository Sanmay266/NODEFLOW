/**
 * Airtable Node
 * Create, read, update records in Airtable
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

class AirtableNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.apiKey = config.apiKey || '';
    this.baseId = config.baseId || '';
    this.tableName = config.tableName || '';
    this.operation = config.operation || 'list';
    this.recordId = config.recordId || '';
    this.fields = config.fields || {};
    this.filterFormula = config.filterFormula || '';
    this.maxRecords = config.maxRecords || 100;
    
    this.apiUrl = 'https://api.airtable.com/v0';
    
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
      throw new Error('Airtable API key is required');
    }

    // Allow baseId and tableName from input data
    const baseId = inputData.baseId || this.baseId;
    const tableName = inputData.tableName || this.tableName;
    
    if (!baseId) {
      throw new Error('Base ID is required');
    }

    if (!tableName) {
      throw new Error('Table name is required');
    }

    try {
      await loadFetch();

      let result;

      switch (this.operation) {
        case 'list':
          result = await this.listRecords(inputData, context, apiKey, baseId, tableName);
          break;
        case 'get':
          result = await this.getRecord(inputData, context, apiKey, baseId, tableName);
          break;
        case 'create':
          result = await this.createRecord(inputData, context, apiKey, baseId, tableName);
          break;
        case 'update':
          result = await this.updateRecord(inputData, context, apiKey, baseId, tableName);
          break;
        case 'delete':
          result = await this.deleteRecord(inputData, context, apiKey, baseId, tableName);
          break;
        case 'append':
          result = await this.appendRecord(inputData, context, apiKey, baseId, tableName);
          break;
        case 'search':
          result = await this.searchRecords(inputData, context, apiKey, baseId, tableName);
          break;
        case 'batchCreate':
          result = await this.batchCreateRecords(inputData, context, apiKey, baseId, tableName);
          break;
        case 'batchUpdate':
          result = await this.batchUpdateRecords(inputData, context, apiKey, baseId, tableName);
          break;
        case 'batchDelete':
          result = await this.batchDeleteRecords(inputData, context, apiKey, baseId, tableName);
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
      
      this.logger.error('Airtable operation failed', error);
      throw new Error(`Airtable ${this.operation} failed: ${error.message}`);
    }
  }

  async listRecords(inputData, context, apiKey, baseId, tableName) {
    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;
    const params = new URLSearchParams();
    
    if (this.filterFormula || inputData.filterFormula) {
      params.append('filterByFormula', this.filterFormula || inputData.filterFormula);
    }
    
    if (this.maxRecords || inputData.maxRecords) {
      params.append('maxRecords', this.maxRecords || inputData.maxRecords);
    }

    const response = await fetch(`${url}?${params}`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    
    return {
      success: true,
      operation: 'list',
      records: data.records,
      count: data.records.length,
      offset: data.offset,
    };
  }

  async getRecord(inputData, context, apiKey, baseId, tableName) {
    const recordId = this.recordId || inputData.recordId;
    
    if (!recordId) {
      throw new Error('Record ID is required');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}/${recordId}`;

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const record = await response.json();
    
    return {
      success: true,
      operation: 'get',
      record,
    };
  }

  async createRecord(inputData, context, apiKey, baseId, tableName) {
    const fields = inputData.fields || this.fields;
    
    if (!fields || Object.keys(fields).length === 0) {
      throw new Error('Fields are required to create a record');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const record = await response.json();
    
    return {
      success: true,
      operation: 'create',
      record,
    };
  }

  async updateRecord(inputData, context, apiKey, baseId, tableName) {
    const recordId = this.recordId || inputData.recordId;
    const fields = inputData.fields || this.fields;
    
    if (!recordId) {
      throw new Error('Record ID is required');
    }
    
    if (!fields || Object.keys(fields).length === 0) {
      throw new Error('Fields are required to update a record');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}/${recordId}`;

    const response = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const record = await response.json();
    
    return {
      success: true,
      operation: 'update',
      record,
    };
  }

  async deleteRecord(inputData, context, apiKey, baseId, tableName) {
    const recordId = this.recordId || inputData.recordId;
    
    if (!recordId) {
      throw new Error('Record ID is required');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}/${recordId}`;

    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const result = await response.json();
    
    return {
      success: true,
      operation: 'delete',
      deleted: result.deleted,
      id: result.id,
    };
  }

  async appendRecord(inputData, context, apiKey, baseId, tableName) {
    // Append is similar to create but explicitly adds to the end
    const fields = inputData.fields || this.fields;
    
    if (!fields || Object.keys(fields).length === 0) {
      throw new Error('Fields are required to append a record');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        fields,
        typecast: inputData.typecast || false,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const record = await response.json();
    
    return {
      success: true,
      operation: 'append',
      record,
    };
  }

  async searchRecords(inputData, context, apiKey, baseId, tableName) {
    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;
    const params = new URLSearchParams();
    
    // Support multiple filter options
    if (this.filterFormula || inputData.filterFormula) {
      params.append('filterByFormula', this.filterFormula || inputData.filterFormula);
    }
    
    if (this.maxRecords || inputData.maxRecords) {
      params.append('maxRecords', this.maxRecords || inputData.maxRecords);
    }

    // Add sorting
    if (inputData.sort && Array.isArray(inputData.sort)) {
      inputData.sort.forEach((sortItem, index) => {
        params.append(`sort[${index}][field]`, sortItem.field);
        params.append(`sort[${index}][direction]`, sortItem.direction || 'asc');
      });
    }

    // Add view
    if (inputData.view) {
      params.append('view', inputData.view);
    }

    // Add fields to return
    if (inputData.fields && Array.isArray(inputData.fields)) {
      inputData.fields.forEach(field => {
        params.append('fields[]', field);
      });
    }

    const response = await fetch(`${url}?${params}`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    
    return {
      success: true,
      operation: 'search',
      records: data.records,
      count: data.records.length,
      offset: data.offset,
    };
  }

  /**
   * Batch create multiple records in a single API call
   * Airtable allows up to 10 records per batch
   */
  async batchCreateRecords(inputData, context, apiKey, baseId, tableName) {
    const records = inputData.records || []; // Array of {fields: {...}} objects
    
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('Batch create requires an array of records');
    }

    if (records.length > 10) {
      throw new Error('Airtable batch create supports maximum 10 records per request');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        records: records.map(r => ({ fields: r.fields || r })),
        typecast: inputData.typecast || false,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    
    return {
      success: true,
      operation: 'batchCreate',
      records: data.records,
      count: data.records.length,
    };
  }

  /**
   * Batch update multiple records in a single API call
   * Airtable allows up to 10 records per batch
   */
  async batchUpdateRecords(inputData, context, apiKey, baseId, tableName) {
    const records = inputData.records || []; // Array of {id, fields: {...}} objects
    
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('Batch update requires an array of records with id and fields');
    }

    if (records.length > 10) {
      throw new Error('Airtable batch update supports maximum 10 records per request');
    }

    // Validate all records have id
    const missingIds = records.filter(r => !r.id);
    if (missingIds.length > 0) {
      throw new Error('All records must have an id field for batch update');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;

    const response = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        records: records.map(r => ({ 
          id: r.id, 
          fields: r.fields 
        })),
        typecast: inputData.typecast || false,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    
    return {
      success: true,
      operation: 'batchUpdate',
      records: data.records,
      count: data.records.length,
    };
  }

  /**
   * Batch delete multiple records in a single API call
   * Airtable allows up to 10 records per batch
   */
  async batchDeleteRecords(inputData, context, apiKey, baseId, tableName) {
    const recordIds = inputData.recordIds || []; // Array of record IDs
    
    if (!Array.isArray(recordIds) || recordIds.length === 0) {
      throw new Error('Batch delete requires an array of record IDs');
    }

    if (recordIds.length > 10) {
      throw new Error('Airtable batch delete supports maximum 10 records per request');
    }

    const url = `${this.apiUrl}/${baseId}/${encodeURIComponent(tableName)}`;
    const params = new URLSearchParams();
    recordIds.forEach(id => params.append('records[]', id));

    const response = await fetch(`${url}?${params}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    
    return {
      success: true,
      operation: 'batchDelete',
      records: data.records,
      count: data.records.length,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Airtable',
      description: 'Create, read, update records in Airtable',
      icon: '📊',
      color: '#FCB400', // Airtable Yellow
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
          credentialType: 'airtable',
          label: 'Connect Credential',
          description: 'Select your saved airtable credential',
          required: false
        },
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'append', label: 'Append Record' },
            { value: 'create', label: 'Create Record' },
            { value: 'delete', label: 'Delete Record' },
            { value: 'get', label: 'Get Record' },
            { value: 'list', label: 'List Records' },
            { value: 'search', label: 'Search Records' },
            { value: 'update', label: 'Update Record' },
          ],
          default: 'list',
        },
        apiKey: {
          type: 'password',
          label: 'API Key',
          required: true,
          description: 'Airtable API key',
        },
        baseId: {
          type: 'string',
          label: 'Base ID',
          required: true,
          placeholder: 'appXXXXXXXXXXXXXX',
        },
        tableName: {
          type: 'string',
          label: 'Table Name',
          required: true,
          placeholder: 'Table 1',
        },
        recordId: {
          type: 'string',
          label: 'Record ID',
          showIf: { operation: ['get', 'update', 'delete'] },
        },
        fields: {
          type: 'json',
          label: 'Fields',
          placeholder: '{"Name": "John", "Email": "john@example.com"}',
          showIf: { operation: ['create', 'update'] },
        },
        filterFormula: {
          type: 'string',
          label: 'Filter Formula',
          placeholder: '{Status} = "Active"',
          showIf: { operation: 'list' },
        },
        maxRecords: {
          type: 'number',
          label: 'Max Records',
          default: 100,
          showIf: { operation: 'list' },
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.apiKey) {
      throw new Error('API key is required');
    }

    if (!config.baseId) {
      throw new Error('Base ID is required');
    }

    if (!config.tableName) {
      throw new Error('Table name is required');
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

module.exports = AirtableNode;
