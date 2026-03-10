/**
 * HTTP Response Node
 * Send custom HTTP responses for webhook workflows
 */

const ActionNode = require('../ActionNode');

class HttpResponseNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.statusCode = config.statusCode || 200;
    this.contentType = config.contentType || 'application/json';
    this.headers = config.headers || {};
    this.body = config.body || null;
    this.bodyType = config.bodyType || 'json';
  }

  reset() {
    super.reset && super.reset();
  }

  async performExecution(inputs, context) {
    try {
      const inputData = this.extractInputData(inputs);
      
      this.logger.log('HTTP Response node performExecution', {
        statusCode: this.statusCode,
        contentType: this.contentType,
        bodyType: this.bodyType,
        hasInputData: !!inputData,
      });

      // Build response body
      let responseBody = this.buildResponseBody(inputData);

      // Build headers
      const responseHeaders = this.buildHeaders();

      // Create response object
      const response = {
        statusCode: parseInt(this.statusCode, 10),
        headers: responseHeaders,
        body: responseBody,
        contentType: this.contentType,
      };

      // If we have access to the webhook response object, send it
      if (context.webhookResponse) {
        await this.sendResponse(context.webhookResponse, response);
        return {
          success: true,
          sent: true,
          statusCode: response.statusCode,
          contentType: response.contentType,
          bodySize: typeof responseBody === 'string' 
            ? responseBody.length 
            : JSON.stringify(responseBody).length,
        };
      }

      // Otherwise, return the response object for the workflow to handle
      return {
        success: true,
        sent: false,
        response,
        message: 'Response prepared but not sent (no webhook context)',
      };

    } catch (error) {
      this.logger.error('HTTP Response operation failed', error);
      throw new Error(`HTTP Response operation failed: ${error.message}`);
    }
  }

  buildResponseBody(inputData) {
    // If body is explicitly configured, use it
    if (this.body !== null && this.body !== undefined && this.body !== '') {
      // Process templates in body
      if (typeof this.body === 'string') {
        return this.processTemplate(this.body, inputData);
      }
      return this.body;
    }

    // Otherwise, use input data as body
    switch (this.bodyType) {
      case 'json':
        return inputData || {};
      
      case 'text':
        if (typeof inputData === 'string') return inputData;
        if (inputData && typeof inputData === 'object') {
          return JSON.stringify(inputData, null, 2);
        }
        return String(inputData || '');
      
      case 'html':
        if (typeof inputData === 'string') return inputData;
        return this.generateHtmlResponse(inputData);
      
      case 'xml':
        return this.generateXmlResponse(inputData);
      
      case 'empty':
        return '';
      
      default:
        return inputData || {};
    }
  }

  buildHeaders() {
    const headers = {
      'Content-Type': this.contentType,
      ...this.headers,
    };

    // Set appropriate content type based on body type
    if (!this.headers['Content-Type']) {
      switch (this.bodyType) {
        case 'json':
          headers['Content-Type'] = 'application/json';
          break;
        case 'text':
          headers['Content-Type'] = 'text/plain';
          break;
        case 'html':
          headers['Content-Type'] = 'text/html';
          break;
        case 'xml':
          headers['Content-Type'] = 'application/xml';
          break;
      }
    }

    return headers;
  }

  async sendResponse(res, response) {
    // Set status code
    res.status(response.statusCode);

    // Set headers
    for (const [key, value] of Object.entries(response.headers)) {
      res.setHeader(key, value);
    }

    // Send body
    if (response.body === '' || response.body === null) {
      res.end();
    } else if (typeof response.body === 'object') {
      res.json(response.body);
    } else {
      res.send(response.body);
    }
  }

  generateHtmlResponse(data) {
    if (!data) return '<html><body></body></html>';

    let html = '<!DOCTYPE html>\n<html>\n<head>\n<title>Response</title>\n</head>\n<body>\n';

    if (typeof data === 'object') {
      html += '<pre>' + this.escapeHtml(JSON.stringify(data, null, 2)) + '</pre>';
    } else {
      html += this.escapeHtml(String(data));
    }

    html += '\n</body>\n</html>';
    return html;
  }

  generateXmlResponse(data) {
    if (!data) return '<?xml version="1.0" encoding="UTF-8"?>\n<response></response>';

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += this.objectToXml(data, 'response');
    return xml;
  }

  objectToXml(obj, rootName = 'root') {
    if (obj === null || obj === undefined) {
      return `<${rootName}></${rootName}>`;
    }

    if (typeof obj !== 'object') {
      return `<${rootName}>${this.escapeXml(String(obj))}</${rootName}>`;
    }

    if (Array.isArray(obj)) {
      return obj.map((item, i) => this.objectToXml(item, 'item')).join('\n');
    }

    let xml = `<${rootName}>`;
    for (const [key, value] of Object.entries(obj)) {
      const safeName = key.replace(/[^a-zA-Z0-9_]/g, '_');
      xml += this.objectToXml(value, safeName);
    }
    xml += `</${rootName}>`;
    return xml;
  }

  escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  escapeXml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&apos;',
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  extractInputData(inputs) {
    if (!inputs) return null;

    if (inputs.main && Array.isArray(inputs.main)) {
      if (inputs.main.length === 0) return null;
      const firstItem = inputs.main[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return firstItem.json;
      }
      return firstItem;
    }

    if (Array.isArray(inputs) && inputs.length > 0) {
      const firstItem = inputs[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return firstItem.json;
      }
      return firstItem;
    }

    if (typeof inputs === 'object' && 'json' in inputs) {
      return inputs.json;
    }

    return inputs;
  }

  processTemplate(template, inputs) {
    if (!template || typeof template !== 'string' || !template.includes('{{')) {
      return template;
    }

    let result = template;
    const inputPattern = /\{\{inputs\.([^}]+)\}\}/g;
    
    result = result.replace(inputPattern, (match, path) => {
      const value = this.getNestedValue(inputs, path);
      return value !== undefined ? String(value) : match;
    });

    return result;
  }

  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'HTTP Response',
      description: 'Send custom HTTP responses',
      icon: '📤',
      color: '#059669',
      category: 'actions',
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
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
            { value: '500', label: '500 Internal Server Error' },
          ],
          default: '200',
        },
        bodyType: {
          type: 'select',
          label: 'Body Type',
          options: [
            { value: 'json', label: 'JSON' },
            { value: 'text', label: 'Plain Text' },
            { value: 'html', label: 'HTML' },
            { value: 'xml', label: 'XML' },
            { value: 'empty', label: 'Empty' },
          ],
          default: 'json',
        },
        body: {
          type: 'code',
          label: 'Response Body',
          language: 'json',
          placeholder: '{"message": "Success"}',
          description: 'Custom response body. Leave empty to use input data. Use {{inputs.field}} for dynamic values.',
        },
        headers: {
          type: 'json',
          label: 'Custom Headers',
          placeholder: '{"X-Custom-Header": "value"}',
          description: 'Additional response headers',
        },
      },
    };
  }

  validateConfig(config) {
    const validStatusCodes = [200, 201, 202, 204, 301, 302, 400, 401, 403, 404, 500];
    const statusCode = parseInt(config.statusCode, 10);
    
    if (config.statusCode && !validStatusCodes.includes(statusCode)) {
      // Allow any valid HTTP status code
      if (statusCode < 100 || statusCode > 599) {
        throw new Error(`Invalid status code: ${config.statusCode}`);
      }
    }

    return super.validateConfig(config);
  }
}

module.exports = HttpResponseNode;
