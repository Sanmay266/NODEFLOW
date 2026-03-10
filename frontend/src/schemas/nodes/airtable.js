/**
 * Airtable Node Schema
 * Full Airtable API integration for bases, tables, records, and automations
 */

import { COMMON_FIELDS } from '../common-fields.js';

const airtableSchema = {
  type: 'airtable',
  category: 'integrations',
  name: 'Airtable',
  description: 'Create, read, update records in Airtable with full API support',
  icon: '📊',
  color: '#FCB400',
  hasErrorPort: true,
  credentialType: 'airtable',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'airtable',
      label: 'Connect Credential',
      description: 'Select your saved airtable credential',
      required: false
    },
    // Authentication
    apiKey: {
      type: 'password',
      label: 'API Key / Personal Access Token',
      required: true,
      description: 'Airtable API key or Personal Access Token',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'record', label: 'Record' },
        { value: 'table', label: 'Table' },
        { value: 'base', label: 'Base' },
        { value: 'field', label: 'Field' },
        { value: 'view', label: 'View' },
        { value: 'webhook', label: 'Webhook' }
      ],
      default: 'record',
      group: 'operation'
    },

    // Record Operations
    recordOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Record' },
        { value: 'get', label: 'Get Record' },
        { value: 'update', label: 'Update Record' },
        { value: 'upsert', label: 'Upsert Record' },
        { value: 'delete', label: 'Delete Record' },
        { value: 'list', label: 'List Records' },
        { value: 'search', label: 'Search Records' },
        { value: 'batchCreate', label: 'Batch Create' },
        { value: 'batchUpdate', label: 'Batch Update' },
        { value: 'batchUpsert', label: 'Batch Upsert' },
        { value: 'batchDelete', label: 'Batch Delete' }
      ],
      default: 'list',
      showIf: { resource: 'record' },
      group: 'operation'
    },
    
    // Table Operations
    tableOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Tables' },
        { value: 'get', label: 'Get Table Schema' },
        { value: 'create', label: 'Create Table' },
        { value: 'update', label: 'Update Table' }
      ],
      default: 'list',
      showIf: { resource: 'table' },
      group: 'operation'
    },
    
    // Base Operations
    baseOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Bases' },
        { value: 'get', label: 'Get Base Schema' }
      ],
      default: 'list',
      showIf: { resource: 'base' },
      group: 'operation'
    },
    
    // Field Operations
    fieldOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Fields' },
        { value: 'create', label: 'Create Field' },
        { value: 'update', label: 'Update Field' }
      ],
      default: 'list',
      showIf: { resource: 'field' },
      group: 'operation'
    },
    
    // View Operations
    viewOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Views' },
        { value: 'get', label: 'Get View' }
      ],
      default: 'list',
      showIf: { resource: 'view' },
      group: 'operation'
    },
    
    // Webhook Operations
    webhookOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Webhooks' },
        { value: 'create', label: 'Create Webhook' },
        { value: 'delete', label: 'Delete Webhook' },
        { value: 'refresh', label: 'Refresh Webhook' },
        { value: 'listPayloads', label: 'List Payloads' }
      ],
      default: 'list',
      showIf: { resource: 'webhook' },
      group: 'operation'
    },
    
    // Base & Table Selection
    baseId: {
      type: 'string',
      label: 'Base ID',
      required: true,
      placeholder: 'appXXXXXXXXXXXXXX',
      description: 'Found in Airtable URL or API docs',
      group: 'base'
    },
    
    tableName: {
      type: 'string',
      label: 'Table Name or ID',
      placeholder: 'Table 1 or tblXXXXXXXXXXXXXX',
      showIf: { 
        resource: ['record', 'field', 'view', 'webhook'],
        tableOperation: ['get', 'update']
      },
      group: 'base'
    },
    
    // Record Fields
    recordId: {
      type: 'string',
      label: 'Record ID',
      placeholder: 'recXXXXXXXXXXXXXX',
      showIf: { resource: 'record', recordOperation: ['get', 'update', 'delete'] },
      group: 'record'
    },
    
    recordIds: {
      type: 'textarea',
      label: 'Record IDs',
      placeholder: 'recXXX,recYYY,recZZZ',
      description: 'Comma-separated record IDs for batch operations',
      showIf: { resource: 'record', recordOperation: 'batchDelete' },
      group: 'record'
    },
    
    fields: {
      type: 'code',
      label: 'Fields',
      language: 'json',
      placeholder: '{"Name": "John", "Email": "john@example.com", "Status": "Active"}',
      description: 'Field values as JSON object',
      showIf: { resource: 'record', recordOperation: ['create', 'update', 'upsert'] },
      group: 'record'
    },
    
    records: {
      type: 'code',
      label: 'Records',
      language: 'json',
      placeholder: '[{"fields": {"Name": "John"}}, {"fields": {"Name": "Jane"}}]',
      description: 'Array of record objects for batch operations',
      showIf: { resource: 'record', recordOperation: ['batchCreate', 'batchUpdate', 'batchUpsert'] },
      group: 'record'
    },

    // Upsert Options
    fieldsToMergeOn: {
      type: 'string',
      label: 'Fields to Merge On',
      placeholder: 'Email,Name',
      description: 'Comma-separated field names for matching existing records',
      showIf: { resource: 'record', recordOperation: ['upsert', 'batchUpsert'] },
      group: 'upsert'
    },
    
    // Filter & Sort
    filterFormula: {
      type: 'textarea',
      label: 'Filter Formula',
      placeholder: 'AND({Status} = "Active", {Priority} = "High")',
      description: 'Airtable formula to filter records',
      showIf: { resource: 'record', recordOperation: ['list', 'search'] },
      group: 'filter'
    },
    
    sort: {
      type: 'code',
      label: 'Sort',
      language: 'json',
      placeholder: '[{"field": "Created", "direction": "desc"}]',
      description: 'Array of sort objects',
      showIf: { resource: 'record', recordOperation: ['list', 'search'] },
      group: 'filter'
    },
    
    view: {
      type: 'string',
      label: 'View',
      placeholder: 'Grid view',
      description: 'Name or ID of the view to use',
      showIf: { resource: 'record', recordOperation: ['list', 'search'] },
      group: 'filter'
    },
    
    fieldsToReturn: {
      type: 'string',
      label: 'Fields to Return',
      placeholder: 'Name,Email,Status',
      description: 'Comma-separated field names (empty for all)',
      showIf: { resource: 'record', recordOperation: ['list', 'search', 'get'] },
      group: 'filter'
    },
    
    // Pagination
    maxRecords: {
      type: 'number',
      label: 'Max Records',
      default: 100,
      min: 1,
      max: 100000,
      showIf: { resource: 'record', recordOperation: ['list', 'search'] },
      group: 'pagination'
    },
    
    pageSize: {
      type: 'number',
      label: 'Page Size',
      default: 100,
      min: 1,
      max: 100,
      showIf: { resource: 'record', recordOperation: ['list', 'search'] },
      group: 'pagination'
    },
    
    offset: {
      type: 'string',
      label: 'Offset',
      placeholder: 'Offset from previous response',
      showIf: { resource: 'record', recordOperation: ['list', 'search'] },
      group: 'pagination'
    },
    
    // Options
    typecast: {
      type: 'boolean',
      label: 'Typecast',
      default: false,
      description: 'Automatically convert field values to appropriate types',
      showIf: { resource: 'record', recordOperation: ['create', 'update', 'upsert', 'batchCreate', 'batchUpdate', 'batchUpsert'] },
      group: 'options'
    },
    
    returnFieldsByFieldId: {
      type: 'boolean',
      label: 'Return Fields by ID',
      default: false,
      description: 'Return field IDs instead of names',
      showIf: { resource: 'record', recordOperation: ['list', 'search', 'get'] },
      group: 'options'
    },
    
    cellFormat: {
      type: 'select',
      label: 'Cell Format',
      options: [
        { value: 'json', label: 'JSON' },
        { value: 'string', label: 'String' }
      ],
      default: 'json',
      showIf: { resource: 'record', recordOperation: ['list', 'search', 'get'] },
      group: 'options'
    },
    
    timeZone: {
      type: 'string',
      label: 'Time Zone',
      placeholder: 'America/New_York',
      description: 'Time zone for date/time fields',
      showIf: { resource: 'record', recordOperation: ['list', 'search', 'get'] },
      group: 'options'
    },
    
    userLocale: {
      type: 'string',
      label: 'User Locale',
      placeholder: 'en-US',
      description: 'Locale for formatting',
      showIf: { resource: 'record', recordOperation: ['list', 'search', 'get'] },
      group: 'options'
    },

    // Table Creation
    newTableName: {
      type: 'string',
      label: 'Table Name',
      showIf: { resource: 'table', tableOperation: ['create', 'update'] },
      group: 'table'
    },
    
    tableDescription: {
      type: 'textarea',
      label: 'Description',
      showIf: { resource: 'table', tableOperation: ['create', 'update'] },
      group: 'table'
    },
    
    tableFields: {
      type: 'code',
      label: 'Fields Definition',
      language: 'json',
      placeholder: '[{"name": "Name", "type": "singleLineText"}, {"name": "Status", "type": "singleSelect", "options": {"choices": [{"name": "Active"}]}}]',
      description: 'Array of field definitions',
      showIf: { resource: 'table', tableOperation: 'create' },
      group: 'table'
    },
    
    // Field Creation
    fieldName: {
      type: 'string',
      label: 'Field Name',
      showIf: { resource: 'field', fieldOperation: ['create', 'update'] },
      group: 'field'
    },
    
    fieldId: {
      type: 'string',
      label: 'Field ID',
      placeholder: 'fldXXXXXXXXXXXXXX',
      showIf: { resource: 'field', fieldOperation: 'update' },
      group: 'field'
    },
    
    fieldType: {
      type: 'select',
      label: 'Field Type',
      options: [
        { value: 'singleLineText', label: 'Single Line Text' },
        { value: 'multilineText', label: 'Long Text' },
        { value: 'email', label: 'Email' },
        { value: 'url', label: 'URL' },
        { value: 'phoneNumber', label: 'Phone Number' },
        { value: 'number', label: 'Number' },
        { value: 'currency', label: 'Currency' },
        { value: 'percent', label: 'Percent' },
        { value: 'duration', label: 'Duration' },
        { value: 'rating', label: 'Rating' },
        { value: 'singleSelect', label: 'Single Select' },
        { value: 'multipleSelects', label: 'Multiple Select' },
        { value: 'checkbox', label: 'Checkbox' },
        { value: 'date', label: 'Date' },
        { value: 'dateTime', label: 'Date & Time' },
        { value: 'multipleAttachments', label: 'Attachments' },
        { value: 'multipleRecordLinks', label: 'Linked Records' },
        { value: 'multipleCollaborators', label: 'Collaborators' },
        { value: 'barcode', label: 'Barcode' },
        { value: 'richText', label: 'Rich Text' }
      ],
      showIf: { resource: 'field', fieldOperation: 'create' },
      group: 'field'
    },
    
    fieldOptions: {
      type: 'code',
      label: 'Field Options',
      language: 'json',
      placeholder: '{"choices": [{"name": "Option 1"}, {"name": "Option 2"}]}',
      description: 'Type-specific options (e.g., choices for select fields)',
      showIf: { resource: 'field', fieldOperation: ['create', 'update'] },
      group: 'field'
    },
    
    fieldDescription: {
      type: 'textarea',
      label: 'Field Description',
      showIf: { resource: 'field', fieldOperation: ['create', 'update'] },
      group: 'field'
    },
    
    // View Fields
    viewId: {
      type: 'string',
      label: 'View ID',
      placeholder: 'viwXXXXXXXXXXXXXX',
      showIf: { resource: 'view', viewOperation: 'get' },
      group: 'view'
    },
    
    // Webhook Fields
    webhookId: {
      type: 'string',
      label: 'Webhook ID',
      showIf: { resource: 'webhook', webhookOperation: ['delete', 'refresh', 'listPayloads'] },
      group: 'webhook'
    },
    
    webhookUrl: {
      type: 'string',
      label: 'Notification URL',
      placeholder: 'https://your-server.com/webhook',
      showIf: { resource: 'webhook', webhookOperation: 'create' },
      group: 'webhook'
    },
    
    webhookSpecification: {
      type: 'code',
      label: 'Webhook Specification',
      language: 'json',
      placeholder: '{"options": {"filters": {"dataTypes": ["tableData"]}}}',
      description: 'Webhook configuration',
      showIf: { resource: 'webhook', webhookOperation: 'create' },
      group: 'webhook'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'base', label: 'Base & Table', defaultOpen: true },
    { id: 'record', label: 'Record', defaultOpen: true },
    { id: 'upsert', label: 'Upsert Options', defaultOpen: true },
    { id: 'filter', label: 'Filter & Sort', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false },
    { id: 'options', label: 'Options', defaultOpen: false },
    { id: 'table', label: 'Table', defaultOpen: true },
    { id: 'field', label: 'Field', defaultOpen: true },
    { id: 'view', label: 'View', defaultOpen: true },
    { id: 'webhook', label: 'Webhook', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Create Record',
      config: {
        resource: 'record',
        recordOperation: 'create',
        baseId: 'appXXXXXXXXXXXXXX',
        tableName: 'Contacts',
        fields: '{"Name": "John Doe", "Email": "john@example.com", "Status": "Active"}',
        typecast: true
      }
    },
    {
      name: 'List Records with Filter',
      config: {
        resource: 'record',
        recordOperation: 'list',
        baseId: 'appXXXXXXXXXXXXXX',
        tableName: 'Tasks',
        filterFormula: 'AND({Status} = "In Progress", {Assignee} = "John")',
        sort: '[{"field": "Due Date", "direction": "asc"}]',
        maxRecords: 50
      }
    },
    {
      name: 'Upsert Record',
      config: {
        resource: 'record',
        recordOperation: 'upsert',
        baseId: 'appXXXXXXXXXXXXXX',
        tableName: 'Contacts',
        fields: '{"Email": "john@example.com", "Name": "John Doe", "Phone": "+1234567890"}',
        fieldsToMergeOn: 'Email',
        typecast: true
      }
    },
    {
      name: 'Batch Create Records',
      config: {
        resource: 'record',
        recordOperation: 'batchCreate',
        baseId: 'appXXXXXXXXXXXXXX',
        tableName: 'Products',
        records: '[{"fields": {"Name": "Product A", "Price": 29.99}}, {"fields": {"Name": "Product B", "Price": 49.99}}]',
        typecast: true
      }
    },
    {
      name: 'Create Table',
      config: {
        resource: 'table',
        tableOperation: 'create',
        baseId: 'appXXXXXXXXXXXXXX',
        newTableName: 'Projects',
        tableDescription: 'Track all company projects',
        tableFields: '[{"name": "Project Name", "type": "singleLineText"}, {"name": "Status", "type": "singleSelect", "options": {"choices": [{"name": "Planning"}, {"name": "Active"}, {"name": "Complete"}]}}]'
      }
    },
    {
      name: 'Create Webhook',
      config: {
        resource: 'webhook',
        webhookOperation: 'create',
        baseId: 'appXXXXXXXXXXXXXX',
        webhookUrl: 'https://your-server.com/airtable-webhook',
        webhookSpecification: '{"options": {"filters": {"dataTypes": ["tableData"], "recordChangeScope": "tblXXXXXXXXXXXXXX"}}}'
      }
    }
  ]
};

export default airtableSchema;
