/**
 * Google Forms Node
 * Interact with Google Forms API
 */

const ActionNode = require('../ActionNode');

class GoogleFormsNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'getForm';
    this.formId = config.formId || '';
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);

    // Get credentials
    const credentials = context.getNodeCredentials?.(this.id);
    const accessToken = credentials?.data?.accessToken;

    if (!accessToken) {
      throw new Error('Google OAuth access token is required. Please connect your Google account.');
    }

    const formId = this.processTemplate(this.formId || inputData.formId, inputs, context);

    try {
      let result;

      switch (this.operation) {
        case 'getForm':
          if (!formId) throw new Error('Form ID is required');
          result = await this.getForm(accessToken, formId);
          break;

        case 'getResponses':
          if (!formId) throw new Error('Form ID is required');
          result = await this.getResponses(accessToken, formId);
          break;

        case 'createForm':
          const title = this.processTemplate(inputData.title || this.config.title, inputs, context);
          result = await this.createForm(accessToken, title);
          break;

        case 'updateForm':
          if (!formId) throw new Error('Form ID is required');
          const updates = inputData.updates || this.config.updates;
          result = await this.updateForm(accessToken, formId, updates);
          break;

        default:
          throw new Error(`Unknown operation: ${this.operation}`);
      }

      return {
        success: true,
        operation: this.operation,
        formId,
        data: result,
      };
    } catch (error) {
      throw new Error(`Google Forms API error: ${error.message}`);
    }
  }

  async makeRequest(accessToken, method, url, body = null) {
    const https = require('https');
    const urlObj = new URL(url);

    return new Promise((resolve, reject) => {
      const options = {
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (res.statusCode >= 400) {
              reject(new Error(json.error?.message || `HTTP ${res.statusCode}`));
            } else {
              resolve(json);
            }
          } catch (e) {
            if (res.statusCode >= 400) {
              reject(new Error(`HTTP ${res.statusCode}: ${data}`));
            }
            resolve({ raw: data });
          }
        });
      });

      req.on('error', reject);
      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  async getForm(accessToken, formId) {
    return this.makeRequest(
      accessToken,
      'GET',
      `https://forms.googleapis.com/v1/forms/${formId}`,
    );
  }

  async getResponses(accessToken, formId) {
    return this.makeRequest(
      accessToken,
      'GET',
      `https://forms.googleapis.com/v1/forms/${formId}/responses`,
    );
  }

  async createForm(accessToken, title) {
    if (!title) throw new Error('Form title is required');

    return this.makeRequest(
      accessToken,
      'POST',
      'https://forms.googleapis.com/v1/forms',
      {
        info: {
          title,
          documentTitle: title,
        },
      },
    );
  }

  async updateForm(accessToken, formId, updates) {
    return this.makeRequest(
      accessToken,
      'POST',
      `https://forms.googleapis.com/v1/forms/${formId}:batchUpdate`,
      { requests: updates },
    );
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Forms',
      description: 'Get form data and responses',
      icon: '📋',
      color: '#673AB7',
      category: 'integrations',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'getForm', label: 'Get Form' },
            { value: 'getResponses', label: 'Get Responses' },
            { value: 'createForm', label: 'Create Form' },
            { value: 'updateForm', label: 'Update Form' },
          ],
          default: 'getForm',
        },
        formId: {
          type: 'string',
          label: 'Form ID',
          placeholder: '1FAIpQLSc...',
          description: 'The ID from the form URL',
          showIf: { operation: ['getForm', 'getResponses', 'updateForm'] },
        },
        title: {
          type: 'string',
          label: 'Form Title',
          placeholder: 'My New Form',
          showIf: { operation: 'createForm' },
        },
      },
    };
  }
}

module.exports = GoogleFormsNode;
