/**
 * HTTP Request Node Schema - Production Ready
 * Full n8n feature parity with per-item execution, pagination, and advanced body handling
 */

import { COMMON_FIELDS } from '../common-fields.js';

const httpRequestSchema = {
  type: 'http-request',
  category: 'actions',
  name: 'HTTP Request',
  description: 'Make HTTP API calls with pagination, batch execution, and full body type support',
  icon: '🌐',
  color: '#3B82F6',
  hasErrorPort: true,
  
  // Outputs
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // ═══════════════════════════════════════════════════════════════
    // CORE HTTP SETTINGS
    // ═══════════════════════════════════════════════════════════════
    
    url: {
      type: 'string',
      label: 'URL',
      required: true,
      placeholder: 'https://api.example.com/{{$json.endpoint}}',
      description: 'API endpoint URL. Supports expressions like {{$json.id}}',
      group: 'request'
    },
    
    method: {
      type: 'select',
      label: 'Method',
      options: [
        { value: 'GET', label: 'GET' },
        { value: 'POST', label: 'POST' },
        { value: 'PUT', label: 'PUT' },
        { value: 'DELETE', label: 'DELETE' },
        { value: 'PATCH', label: 'PATCH' },
        { value: 'HEAD', label: 'HEAD' },
        { value: 'OPTIONS', label: 'OPTIONS' }
      ],
      default: 'GET',
      required: true,
      group: 'request'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // QUERY PARAMETERS
    // ═══════════════════════════════════════════════════════════════
    
    queryParameters: {
      type: 'keyvalue',
      label: 'Query Parameters',
      description: 'URL query parameters. Values support expressions.',
      placeholder: 'Add parameter',
      group: 'request'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // HEADERS
    // ═══════════════════════════════════════════════════════════════
    
    headers: {
      type: 'keyvalue',
      label: 'Headers',
      description: 'Request headers. Values support expressions like {{$json.token}}',
      placeholder: 'Add header',
      group: 'request'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // AUTHENTICATION
    // ═══════════════════════════════════════════════════════════════
    
    authentication: {
      type: 'select',
      label: 'Authentication',
      options: [
        { value: 'none', label: 'None' },
        { value: 'basic', label: 'Basic Auth' },
        { value: 'bearer', label: 'Bearer Token' },
        { value: 'api-key', label: 'API Key' },
        { value: 'oauth2', label: 'OAuth 2.0 (Credential)' },
        { value: 'digest', label: 'Digest Auth' }
      ],
      default: 'none',
      group: 'authentication'
    },
    
    // Basic Auth fields
    authUsername: {
      type: 'string',
      label: 'Username',
      showIf: { authentication: ['basic', 'digest'] },
      group: 'authentication'
    },
    authPassword: {
      type: 'password',
      label: 'Password',
      showIf: { authentication: ['basic', 'digest'] },
      group: 'authentication'
    },
    
    // Bearer Token
    authToken: {
      type: 'password',
      label: 'Token',
      placeholder: 'Enter bearer token or {{$json.token}}',
      description: 'Supports expressions for dynamic tokens',
      showIf: { authentication: ['bearer'] },
      group: 'authentication'
    },
    
    // API Key
    apiKey: {
      type: 'password',
      label: 'API Key',
      showIf: { authentication: ['api-key'] },
      group: 'authentication'
    },
    apiKeyHeader: {
      type: 'string',
      label: 'Header Name',
      default: 'X-API-Key',
      showIf: { authentication: ['api-key'] },
      group: 'authentication'
    },
    apiKeyLocation: {
      type: 'select',
      label: 'Send In',
      options: [
        { value: 'header', label: 'Header' },
        { value: 'query', label: 'Query Parameter' }
      ],
      default: 'header',
      showIf: { authentication: ['api-key'] },
      group: 'authentication'
    },
    apiKeyParamName: {
      type: 'string',
      label: 'Parameter Name',
      default: 'api_key',
      showIf: { authentication: ['api-key'], apiKeyLocation: ['query'] },
      group: 'authentication'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // REQUEST BODY
    // ═══════════════════════════════════════════════════════════════
    
    bodyType: {
      type: 'select',
      label: 'Body Content Type',
      options: [
        { value: 'json', label: 'JSON' },
        { value: 'form-urlencoded', label: 'Form URL Encoded' },
        { value: 'form-data', label: 'Multipart Form Data' },
        { value: 'raw', label: 'Raw Text' },
        { value: 'xml', label: 'XML' },
        { value: 'binary', label: 'Binary (Base64)' }
      ],
      default: 'json',
      showIf: { method: ['POST', 'PUT', 'PATCH'] },
      group: 'body'
    },
    
    body: {
      type: 'code',
      label: 'Request Body',
      language: 'json',
      placeholder: '{\n  "key": "{{$json.value}}"\n}',
      description: 'Request body. Supports expressions in values.',
      showIf: { method: ['POST', 'PUT', 'PATCH'] },
      group: 'body'
    },
    
    contentType: {
      type: 'string',
      label: 'Content-Type',
      placeholder: 'text/plain; charset=utf-8',
      description: 'Custom content type for raw body',
      showIf: { bodyType: ['raw'] },
      group: 'body'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // RESPONSE HANDLING
    // ═══════════════════════════════════════════════════════════════
    
    responseType: {
      type: 'select',
      label: 'Response Format',
      options: [
        { value: 'auto', label: 'Auto-detect' },
        { value: 'json', label: 'JSON' },
        { value: 'text', label: 'Text' },
        { value: 'buffer', label: 'Binary/File' }
      ],
      default: 'auto',
      group: 'response'
    },
    
    responseDataPath: {
      type: 'string',
      label: 'Response Data Path',
      placeholder: 'data.items',
      description: 'Extract specific path from response (e.g., data.results[0].items)',
      group: 'response'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // EXECUTION SETTINGS
    // ═══════════════════════════════════════════════════════════════
    
    batchSize: {
      type: 'number',
      label: 'Batch Size',
      default: 1,
      min: 1,
      max: 50,
      description: 'Number of requests to execute in parallel per batch',
      group: 'execution'
    },
    
    continueOnFail: {
      type: 'toggle',
      label: 'Continue On Fail',
      default: false,
      description: 'When enabled, errors are sent to the error output instead of stopping the workflow',
      group: 'execution'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // PAGINATION
    // ═══════════════════════════════════════════════════════════════
    
    paginationEnabled: {
      type: 'toggle',
      label: 'Enable Pagination',
      default: false,
      description: 'Automatically fetch all pages from paginated APIs',
      group: 'pagination'
    },
    
    paginationType: {
      type: 'select',
      label: 'Pagination Type',
      options: [
        { value: 'offset', label: 'Offset/Limit' },
        { value: 'page', label: 'Page Number' },
        { value: 'cursor', label: 'Cursor Based' },
        { value: 'link-header', label: 'Link Header (RFC 5988)' }
      ],
      default: 'offset',
      showIf: { paginationEnabled: true },
      group: 'pagination'
    },
    
    pageSize: {
      type: 'number',
      label: 'Page Size',
      default: 100,
      min: 1,
      max: 1000,
      showIf: { paginationEnabled: true },
      group: 'pagination'
    },
    
    maxPages: {
      type: 'number',
      label: 'Max Pages',
      default: 10,
      min: 1,
      max: 100,
      description: 'Safety limit to prevent infinite loops',
      showIf: { paginationEnabled: true },
      group: 'pagination'
    },
    
    // Offset pagination params
    offsetParam: {
      type: 'string',
      label: 'Offset Parameter',
      default: 'offset',
      showIf: { paginationEnabled: true, paginationType: ['offset'] },
      group: 'pagination'
    },
    
    limitParam: {
      type: 'string',
      label: 'Limit Parameter',
      default: 'limit',
      showIf: { paginationEnabled: true },
      group: 'pagination'
    },
    
    // Page number pagination params
    pageParam: {
      type: 'string',
      label: 'Page Parameter',
      default: 'page',
      showIf: { paginationEnabled: true, paginationType: ['page'] },
      group: 'pagination'
    },
    
    // Cursor pagination params
    cursorParam: {
      type: 'string',
      label: 'Cursor Parameter',
      default: 'cursor',
      showIf: { paginationEnabled: true, paginationType: ['cursor'] },
      group: 'pagination'
    },
    
    cursorPath: {
      type: 'string',
      label: 'Cursor Path in Response',
      default: 'next_cursor',
      placeholder: 'meta.pagination.next_cursor',
      showIf: { paginationEnabled: true, paginationType: ['cursor'] },
      group: 'pagination'
    },
    
    // Response data extraction for pagination
    paginationDataPath: {
      type: 'string',
      label: 'Data Array Path',
      default: 'data',
      placeholder: 'results.items',
      description: 'Path to the array of items in response',
      showIf: { paginationEnabled: true },
      group: 'pagination'
    },
    
    totalCountPath: {
      type: 'string',
      label: 'Total Count Path',
      placeholder: 'meta.total',
      description: 'Path to total count (optional, for offset/page pagination)',
      showIf: { paginationEnabled: true, paginationType: ['offset', 'page'] },
      group: 'pagination'
    },
    
    hasMorePath: {
      type: 'string',
      label: 'Has More Path',
      placeholder: 'meta.has_more',
      description: 'Path to boolean indicating more pages exist',
      showIf: { paginationEnabled: true, paginationType: ['offset', 'page'] },
      group: 'pagination'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // ADVANCED OPTIONS
    // ═══════════════════════════════════════════════════════════════
    
    timeout: {
      ...COMMON_FIELDS.timeout,
      group: 'advanced'
    },
    
    followRedirects: {
      type: 'toggle',
      label: 'Follow Redirects',
      default: true,
      group: 'advanced'
    },
    
    validateSSL: {
      type: 'toggle',
      label: 'Validate SSL Certificate',
      default: true,
      description: 'Disable for self-signed certificates (not recommended for production)',
      group: 'advanced'
    },
    
    debug: {
      type: 'toggle',
      label: 'Debug Mode',
      default: false,
      description: 'Log detailed request and response information',
      group: 'advanced'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // RETRY CONFIGURATION
    // ═══════════════════════════════════════════════════════════════
    
    retryEnabled: {
      type: 'toggle',
      label: 'Enable Retry',
      default: true,
      group: 'retry'
    },
    
    maxRetries: {
      type: 'number',
      label: 'Max Retries',
      default: 3,
      min: 0,
      max: 10,
      showIf: { retryEnabled: true },
      group: 'retry'
    },
    
    retryBackoff: {
      type: 'number',
      label: 'Initial Backoff (ms)',
      default: 1000,
      min: 100,
      max: 30000,
      description: 'Delay before first retry (doubles each attempt)',
      showIf: { retryEnabled: true },
      group: 'retry'
    },
    
    retryOnStatus: {
      type: 'string',
      label: 'Retry On Status Codes',
      default: '429,500,502,503,504',
      placeholder: '429,500,502,503,504',
      description: 'Comma-separated HTTP status codes to retry',
      showIf: { retryEnabled: true },
      group: 'retry'
    }
  },
  
  // ═══════════════════════════════════════════════════════════════
  // FIELD GROUPS FOR UI ORGANIZATION
  // ═══════════════════════════════════════════════════════════════
  
  groups: [
    { id: 'request', label: 'Request', defaultOpen: true },
    { id: 'authentication', label: 'Authentication', defaultOpen: false },
    { id: 'body', label: 'Body', defaultOpen: true },
    { id: 'response', label: 'Response', defaultOpen: false },
    { id: 'execution', label: 'Execution', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false },
    { id: 'retry', label: 'Retry', defaultOpen: false },
    { id: 'advanced', label: 'Advanced', defaultOpen: false }
  ],
  
  // ═══════════════════════════════════════════════════════════════
  // VALIDATION RULES
  // ═══════════════════════════════════════════════════════════════
  
  validation: {
    url: {
      required: true,
      pattern: /^(https?:\/\/|{{)/,
      message: 'URL must start with http://, https://, or be an expression'
    },
    timeout: {
      min: 1000,
      max: 300000,
      message: 'Timeout must be between 1 and 300 seconds'
    },
    batchSize: {
      min: 1,
      max: 50,
      message: 'Batch size must be between 1 and 50'
    },
    maxPages: {
      min: 1,
      max: 100,
      message: 'Max pages must be between 1 and 100'
    }
  },
  
  // ═══════════════════════════════════════════════════════════════
  // EXAMPLES FOR DOCUMENTATION
  // ═══════════════════════════════════════════════════════════════
  
  examples: [
    {
      name: 'Simple GET Request',
      config: {
        url: 'https://api.example.com/users',
        method: 'GET'
      }
    },
    {
      name: 'POST with JSON Body',
      config: {
        url: 'https://api.example.com/users',
        method: 'POST',
        bodyType: 'json',
        body: '{"name": "{{$json.name}}", "email": "{{$json.email}}"}'
      }
    },
    {
      name: 'Paginated API',
      config: {
        url: 'https://api.example.com/items',
        method: 'GET',
        paginationEnabled: true,
        paginationType: 'offset',
        pageSize: 100,
        maxPages: 10,
        paginationDataPath: 'data.items'
      }
    },
    {
      name: 'File Upload',
      config: {
        url: 'https://api.example.com/upload',
        method: 'POST',
        bodyType: 'form-data',
        body: '{"file": {"binary": true, "data": "{{$json.fileBase64}}", "filename": "upload.pdf"}}'
      }
    }
  ]
};

export default httpRequestSchema;
