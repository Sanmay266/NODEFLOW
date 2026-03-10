/**
 * HTTP Response Node Schema
 * Send custom HTTP responses for webhook workflows
 */

import { COMMON_FIELDS } from '../common-fields.js';

const httpResponseSchema = {
  type: 'http-response',
  category: 'actions',
  name: 'HTTP Response',
  description: 'Send custom HTTP responses for webhook workflows',
  icon: '📤',
  color: '#059669',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    statusCode: {
      type: 'select',
      label: 'Status Code',
      options: [
        { value: '200', label: '200 OK' },
        { value: '201', label: '201 Created' },
        { value: '202', label: '202 Accepted' },
        { value: '204', label: '204 No Content' },
        { value: '301', label: '301 Moved Permanently' },
        { value: '302', label: '302 Found (Redirect)' },
        { value: '400', label: '400 Bad Request' },
        { value: '401', label: '401 Unauthorized' },
        { value: '403', label: '403 Forbidden' },
        { value: '404', label: '404 Not Found' },
        { value: '422', label: '422 Unprocessable Entity' },
        { value: '500', label: '500 Internal Server Error' }
      ],
      default: '200',
      group: 'response'
    },
    
    bodyType: {
      type: 'select',
      label: 'Body Type',
      options: [
        { value: 'json', label: 'JSON' },
        { value: 'text', label: 'Plain Text' },
        { value: 'html', label: 'HTML' },
        { value: 'xml', label: 'XML' },
        { value: 'empty', label: 'Empty (no body)' }
      ],
      default: 'json',
      group: 'response'
    },
    
    body: {
      type: 'code',
      label: 'Response Body',
      language: 'json',
      placeholder: '{"success": true, "message": "Operation completed"}',
      description: 'Custom response body. Leave empty to pass through input data. Use {{inputs.field}} for dynamic values.',
      showIf: { bodyType: ['json', 'text', 'html', 'xml'] },
      group: 'body'
    },
    
    headers: {
      type: 'json',
      label: 'Custom Headers',
      placeholder: '{"X-Custom-Header": "value", "Cache-Control": "no-cache"}',
      description: 'Additional HTTP headers to include in response',
      group: 'headers'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'response', label: 'Response Settings', defaultOpen: true },
    { id: 'body', label: 'Response Body', defaultOpen: true },
    { id: 'headers', label: 'Headers', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Success Response',
      config: {
        statusCode: '200',
        bodyType: 'json',
        body: '{"success": true, "message": "Request processed successfully"}'
      }
    },
    {
      name: 'Created Response',
      config: {
        statusCode: '201',
        bodyType: 'json',
        body: '{"id": "{{inputs.id}}", "created": true}'
      }
    },
    {
      name: 'Error Response',
      config: {
        statusCode: '400',
        bodyType: 'json',
        body: '{"error": "Bad Request", "message": "{{inputs.errorMessage}}"}'
      }
    },
    {
      name: 'Redirect',
      config: {
        statusCode: '302',
        bodyType: 'empty',
        headers: '{"Location": "https://example.com/new-page"}'
      }
    },
    {
      name: 'HTML Response',
      config: {
        statusCode: '200',
        bodyType: 'html',
        body: '<html><body><h1>Success</h1><p>Your request was processed.</p></body></html>',
        headers: '{"Content-Type": "text/html"}'
      }
    }
  ]
};

export default httpResponseSchema;
