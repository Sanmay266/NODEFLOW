/**
 * Microsoft Teams Node - Messaging and channel management
 */

const ActionNode = require('../ActionNode');

let fetch;

class MicrosoftTeamsNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    this.graphApiUrl = 'https://graph.microsoft.com/v1.0';
  }

  updateConfig(config = {}) {
    this.config = config;
    this.authType = config.authType || 'webhook';
    this.resource = config.resource || 'message';
    this.operation = config.messageOperation || config.channelOperation || 
                     config.chatOperation || config.teamOperation || 'send';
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
    
    let webhookUrl = this.config.webhookUrl;
    let accessToken = this.config.accessToken;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.webhookUrl) webhookUrl = credentials.data.webhookUrl;
    if (credentials?.data?.accessToken) accessToken = credentials.data.accessToken;

    try {
      if (this.authType === 'webhook') {
        return await this.executeWebhookMessage(inputData, context, webhookUrl);
      }

      if (!accessToken) {
        throw new Error('Microsoft Graph access token is required for OAuth operations');
      }

      let result;
      switch (this.resource) {
        case 'message':
          result = await this.executeMessageOperation(inputData, context, accessToken);
          break;
        case 'channel':
          result = await this.executeChannelOperation(inputData, context, accessToken);
          break;
        case 'chat':
          result = await this.executeChatOperation(inputData, context, accessToken);
          break;
        case 'team':
          result = await this.executeTeamOperation(inputData, context, accessToken);
          break;
        default:
          throw new Error(`Unsupported resource: ${this.resource}`);
      }
      return result;
    } catch (error) {
      this.logger.error('Microsoft Teams operation failed', error);
      throw new Error(`Teams ${this.resource}.${this.operation} failed: ${error.message}`);
    }
  }

  async executeWebhookMessage(inputData, context, webhookUrl) {
    if (!webhookUrl) {
      throw new Error('Webhook URL is required');
    }

    const message = this.processTemplate(this.config.message || inputData.message || '', {}, context);
    
    if (this.operation === 'sendCard' && this.config.adaptiveCard) {
      let card;
      try { card = JSON.parse(this.config.adaptiveCard); } catch (e) { card = this.config.adaptiveCard; }
      
      const payload = {
        type: 'message',
        attachments: [{
          contentType: 'application/vnd.microsoft.card.adaptive',
          content: card,
        }],
      };
      
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      
      if (!response.ok) throw new Error(`Webhook error: ${response.status}`);
      return { success: true, operation: 'message.sendCard' };
    }

    // Standard message card
    const payload = {
      '@type': 'MessageCard',
      '@context': 'http://schema.org/extensions',
      summary: this.config.title || 'Notification',
      themeColor: this.config.themeColor || '0076D7',
      title: this.config.title,
      text: message,
    };

    if (this.config.sections) {
      try { payload.sections = JSON.parse(this.config.sections); } catch (e) {}
    }
    if (this.config.potentialActions) {
      try { payload.potentialAction = JSON.parse(this.config.potentialActions); } catch (e) {}
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) throw new Error(`Webhook error: ${response.status}`);
    return { success: true, operation: 'message.send', message };
  }

  async executeMessageOperation(inputData, context, accessToken) {
    const teamId = this.config.teamId || inputData.teamId;
    const channelId = this.config.channelId || inputData.channelId;

    switch (this.operation) {
      case 'send': {
        const message = this.processTemplate(this.config.message || inputData.message || '', {}, context);
        const body = { body: { content: message, contentType: 'html' } };
        return this.makeGraphCall('POST', `/teams/${teamId}/channels/${channelId}/messages`, body, accessToken);
      }
      case 'reply': {
        const messageId = this.config.messageId || inputData.messageId;
        const message = this.processTemplate(this.config.message || inputData.message || '', {}, context);
        const body = { body: { content: message, contentType: 'html' } };
        return this.makeGraphCall('POST', `/teams/${teamId}/channels/${channelId}/messages/${messageId}/replies`, body, accessToken);
      }
      case 'getAll': {
        return this.makeGraphCall('GET', `/teams/${teamId}/channels/${channelId}/messages`, null, accessToken);
      }
      case 'delete': {
        const messageId = this.config.messageId || inputData.messageId;
        return this.makeGraphCall('DELETE', `/teams/${teamId}/channels/${channelId}/messages/${messageId}`, null, accessToken);
      }
      default:
        throw new Error(`Unsupported message operation: ${this.operation}`);
    }
  }

  async executeChannelOperation(inputData, context, accessToken) {
    const teamId = this.config.teamId || inputData.teamId;

    switch (this.operation) {
      case 'create': {
        const body = {
          displayName: this.config.channelName || inputData.channelName,
          description: this.config.channelDescription || inputData.channelDescription,
          membershipType: this.config.membershipType || 'standard',
        };
        return this.makeGraphCall('POST', `/teams/${teamId}/channels`, body, accessToken);
      }
      case 'get': {
        const channelId = this.config.channelId || inputData.channelId;
        return this.makeGraphCall('GET', `/teams/${teamId}/channels/${channelId}`, null, accessToken);
      }
      case 'getAll': {
        return this.makeGraphCall('GET', `/teams/${teamId}/channels`, null, accessToken);
      }
      case 'update': {
        const channelId = this.config.channelId || inputData.channelId;
        const body = {};
        if (this.config.channelName) body.displayName = this.config.channelName;
        if (this.config.channelDescription) body.description = this.config.channelDescription;
        return this.makeGraphCall('PATCH', `/teams/${teamId}/channels/${channelId}`, body, accessToken);
      }
      case 'delete': {
        const channelId = this.config.channelId || inputData.channelId;
        return this.makeGraphCall('DELETE', `/teams/${teamId}/channels/${channelId}`, null, accessToken);
      }
      default:
        throw new Error(`Unsupported channel operation: ${this.operation}`);
    }
  }

  async executeChatOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'create': {
        const members = (this.config.members || inputData.members || '').split(',').map(email => ({
          '@odata.type': '#microsoft.graph.aadUserConversationMember',
          roles: ['owner'],
          'user@odata.bind': `https://graph.microsoft.com/v1.0/users('${email.trim()}')`,
        }));
        const body = {
          chatType: this.config.chatType || 'oneOnOne',
          members,
        };
        return this.makeGraphCall('POST', '/chats', body, accessToken);
      }
      case 'get': {
        const chatId = this.config.chatId || inputData.chatId;
        return this.makeGraphCall('GET', `/chats/${chatId}`, null, accessToken);
      }
      case 'getAll': {
        return this.makeGraphCall('GET', '/me/chats', null, accessToken);
      }
      case 'sendMessage': {
        const chatId = this.config.chatId || inputData.chatId;
        const message = this.processTemplate(this.config.message || inputData.message || '', {}, context);
        const body = { body: { content: message } };
        return this.makeGraphCall('POST', `/chats/${chatId}/messages`, body, accessToken);
      }
      default:
        throw new Error(`Unsupported chat operation: ${this.operation}`);
    }
  }

  async executeTeamOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'get': {
        const teamId = this.config.teamId || inputData.teamId;
        return this.makeGraphCall('GET', `/teams/${teamId}`, null, accessToken);
      }
      case 'getAll': {
        return this.makeGraphCall('GET', '/me/joinedTeams', null, accessToken);
      }
      case 'getMembers': {
        const teamId = this.config.teamId || inputData.teamId;
        return this.makeGraphCall('GET', `/teams/${teamId}/members`, null, accessToken);
      }
      default:
        throw new Error(`Unsupported team operation: ${this.operation}`);
    }
  }

  async makeGraphCall(method, endpoint, body, accessToken) {
    const url = `${this.graphApiUrl}${endpoint}`;
    const options = {
      method,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    };
    if (body) options.body = JSON.stringify(body);

    const response = await fetch(url, options);
    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { data = text; }

    if (!response.ok) {
      throw new Error(data?.error?.message || `Graph API error: ${response.status}`);
    }
    return { success: true, ...data };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Microsoft Teams',
      description: 'Send messages and manage Teams channels',
      icon: '👥',
      color: '#6264A7',
      category: 'messaging',
      credentials: { required: false, type: 'oauth2', provider: 'microsoft' },
    };
  }
}

module.exports = MicrosoftTeamsNode;
