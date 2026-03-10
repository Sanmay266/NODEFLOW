const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleAnalyticsNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'getReport';
    this.propertyId = config.propertyId || '';
    this.startDate = config.startDate || '7daysAgo';
    this.endDate = config.endDate || 'today';
    this.metrics = config.metrics || ['activeUsers'];
    this.dimensions = config.dimensions || ['date'];
  }

  async performExecution(inputs, context) {
    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth required');
    }
    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'getReport': return await this.getReport(inputData);
      case 'listAccounts': return await this.listAccounts();
      case 'listProperties': return await this.listProperties(inputData);
      default: throw new Error(`Unknown operation: ${this.operation}`);
    }
  }

  extractInputData(inputs) {
    return inputs?.main?.[0]?.json || inputs || {};
  }

  async getReport(inputData) {
    const propertyId = inputData.propertyId || this.propertyId;
    const requestBody = {
      dateRanges: [{ startDate: this.startDate, endDate: this.endDate }],
      metrics: this.metrics.map(m => ({ name: m })),
      dimensions: this.dimensions.map(d => ({ name: d })),
    };

    const response = await googleApiHelper.makeRequest(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
      'POST',
      this.credentials,
      requestBody,
    );

    return { rows: response.rows || [] };
  }

  async listAccounts() {
    const response = await googleApiHelper.makeRequest(
      'https://analyticsadmin.googleapis.com/v1beta/accounts',
      'GET',
      this.credentials,
    );
    return { accounts: response.accounts || [] };
  }

  async listProperties(inputData) {
    const response = await googleApiHelper.makeRequest(
      'https://analyticsadmin.googleapis.com/v1beta/properties',
      'GET',
      this.credentials,
    );
    return { properties: response.properties || [] };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Analytics',
      description: 'Access Google Analytics data',
      category: 'integrations',
      icon: '📊',
      color: '#F9AB00',
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/analytics.readonly'],
      },
    };
  }
}

module.exports = GoogleAnalyticsNode;
