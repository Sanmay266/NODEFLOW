/**
 * Google Contacts Node
 * Create, read, update, and manage Google Contacts (People API)
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleContactsNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'list';
    this.resourceName = config.resourceName || '';
    this.givenName = config.givenName || '';
    this.familyName = config.familyName || '';
    this.emailAddress = config.emailAddress || '';
    this.phoneNumber = config.phoneNumber || '';
    this.pageSize = config.pageSize || 100;
    this.query = config.query || '';
    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required.');
    }

    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'list': return await this.listContacts(inputData);
      case 'get': return await this.getContact(inputData);
      case 'create': return await this.createContact(inputData);
      case 'update': return await this.updateContact(inputData);
      case 'delete': return await this.deleteContact(inputData);
      case 'search': return await this.searchContacts(inputData);
      case 'listGroups': return await this.listContactGroups();
      case 'createGroup': return await this.createContactGroup(inputData);
      default: throw new Error(`Unknown operation: ${this.operation}`);
    }
  }

  extractInputData(inputs) {
    return inputs?.main?.[0]?.json || inputs || {};
  }

  async listContacts(inputData) {
    const params = new URLSearchParams({
      pageSize: (inputData.pageSize || this.pageSize).toString(),
      personFields: 'names,emailAddresses,phoneNumbers,organizations',
    });

    const response = await googleApiHelper.makeRequest(
      `https://people.googleapis.com/v1/people/me/connections?${params}`,
      'GET',
      this.credentials,
    );

    this.operationCount++;
    return {
      contactCount: response.connections?.length || 0,
      contacts: (response.connections || []).map(this.formatContact),
    };
  }

  async getContact(inputData) {
    const resourceName = inputData.resourceName || this.resourceName;
    if (!resourceName) throw new Error('Resource name required');

    const response = await googleApiHelper.makeRequest(
      `https://people.googleapis.com/v1/${resourceName}?personFields=names,emailAddresses,phoneNumbers`,
      'GET',
      this.credentials,
    );

    return this.formatContact(response);
  }

  async createContact(inputData) {
    const person = { names: [{ givenName: inputData.givenName || this.givenName }] };
    if (inputData.emailAddress || this.emailAddress) {
      person.emailAddresses = [{ value: inputData.emailAddress || this.emailAddress }];
    }

    const response = await googleApiHelper.makeRequest(
      'https://people.googleapis.com/v1/people:createContact?personFields=names,emailAddresses',
      'POST',
      this.credentials,
      person,
    );

    this.operationCount++;
    return this.formatContact(response);
  }

  async updateContact(inputData) {
    const resourceName = inputData.resourceName || this.resourceName;
    const existing = await this.getContact({ resourceName });
    
    const person = {
      resourceName,
      etag: existing.etag,
      names: [{ givenName: inputData.givenName || this.givenName }],
    };

    const response = await googleApiHelper.makeRequest(
      `https://people.googleapis.com/v1/${resourceName}:updateContact?updatePersonFields=names&personFields=names`,
      'PATCH',
      this.credentials,
      person,
    );

    this.operationCount++;
    return this.formatContact(response);
  }

  async deleteContact(inputData) {
    const resourceName = inputData.resourceName || this.resourceName;
    await googleApiHelper.makeRequest(
      `https://people.googleapis.com/v1/${resourceName}:deleteContact`,
      'DELETE',
      this.credentials,
    );

    this.operationCount++;
    return { resourceName, deleted: true };
  }

  async searchContacts(inputData) {
    const query = inputData.query || this.query;
    const response = await googleApiHelper.makeRequest(
      `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(query)}&readMask=names,emailAddresses`,
      'GET',
      this.credentials,
    );

    return {
      query,
      contacts: (response.results || []).map(r => this.formatContact(r.person)),
    };
  }

  async listContactGroups() {
    const response = await googleApiHelper.makeRequest(
      'https://people.googleapis.com/v1/contactGroups',
      'GET',
      this.credentials,
    );

    return { groups: response.contactGroups || [] };
  }

  async createContactGroup(inputData) {
    const response = await googleApiHelper.makeRequest(
      'https://people.googleapis.com/v1/contactGroups',
      'POST',
      this.credentials,
      { contactGroup: { name: inputData.groupName } },
    );

    return response;
  }

  formatContact(person) {
    const name = person.names?.[0] || {};
    const email = person.emailAddresses?.[0] || {};
    return {
      resourceName: person.resourceName,
      givenName: name.givenName,
      familyName: name.familyName,
      emailAddress: email.value,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Contacts',
      description: 'Manage Google Contacts',
      category: 'integrations',
      icon: '👤',
      color: '#4285F4',
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/contacts'],
      },
    };
  }
}

module.exports = GoogleContactsNode;
