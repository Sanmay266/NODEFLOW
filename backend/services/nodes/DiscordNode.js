/**
 * Discord Node - Enhanced (n8n-style)
 * Full Discord integration with webhooks and bot API support
 * 
 * Resources:
 * - Message: send, sendAndWait, edit, delete
 * - Channel: get, getMany, create, update, delete
 * - Member: get, getMany, addRole, removeRole, kick, ban
 * - Reaction: add, remove, getMany
 */

const ActionNode = require('../ActionNode');

let fetch;

class DiscordNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    
    this.apiUrl = 'https://discord.com/api/v10';
    
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'message';
    this.operation = config.operation || 'send';
    this.webhookUrl = config.webhookUrl || '';
    this.botToken = config.botToken || '';
    this.guildId = config.guildId || '';
    this.channelId = config.channelId || '';
    this.content = config.content || '';
    this.username = config.username || '';
    this.avatarUrl = config.avatarUrl || '';
    
    // Embed configuration
    this.embedTitle = config.embedTitle || '';
    this.embedDescription = config.embedDescription || '';
    this.embedColor = config.embedColor || '#5865F2';
    this.embedUrl = config.embedUrl || '';
    this.embedThumbnail = config.embedThumbnail || '';
    this.embedImage = config.embedImage || '';
    this.embedFooter = config.embedFooter || '';
    this.embedAuthor = config.embedAuthor || '';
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
    
    // Get credentials
    let botToken = this.botToken;
    let webhookUrl = this.webhookUrl;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.botToken || credentials?.data?.token) {
      botToken = credentials.data.botToken || credentials.data.token;
    }
    if (credentials?.data?.webhookUrl) {
      webhookUrl = credentials.data.webhookUrl;
    }

    try {
      let result;

      switch (this.resource) {
        case 'message':
          result = await this.executeMessageOperation(inputData, context, botToken, webhookUrl);
          break;
        case 'channel':
          result = await this.executeChannelOperation(inputData, botToken);
          break;
        case 'member':
          result = await this.executeMemberOperation(inputData, botToken);
          break;
        case 'reaction':
          result = await this.executeReactionOperation(inputData, botToken);
          break;
        default:
          throw new Error(`Unsupported resource: ${this.resource}`);
      }

      this.operationsCount++;
      this.operationsSuccessful++;
      return result;

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      this.logger.error('Discord operation failed', error);
      throw new Error(`Discord ${this.resource}.${this.operation} failed: ${error.message}`);
    }
  }

  // ==================== MESSAGE OPERATIONS ====================
  async executeMessageOperation(inputData, context, botToken, webhookUrl) {
    switch (this.operation) {
      case 'send': {
        // Use webhook if available, otherwise use bot API
        if (webhookUrl && !botToken) {
          return this.sendViaWebhook(inputData, context, webhookUrl);
        }
        
        const channelId = this.channelId || inputData.channelId;
        if (!channelId) throw new Error('Channel ID is required');
        
        const payload = this.buildMessagePayload(inputData, context);
        return this.makeApiCall(`/channels/${channelId}/messages`, 'POST', payload, botToken);
      }
      
      case 'edit': {
        const channelId = this.channelId || inputData.channelId;
        const messageId = this.config.messageId || inputData.messageId;
        if (!channelId || !messageId) throw new Error('Channel ID and Message ID are required');
        
        const payload = this.buildMessagePayload(inputData, context);
        return this.makeApiCall(`/channels/${channelId}/messages/${messageId}`, 'PATCH', payload, botToken);
      }
      
      case 'delete': {
        const channelId = this.channelId || inputData.channelId;
        const messageId = this.config.messageId || inputData.messageId;
        if (!channelId || !messageId) throw new Error('Channel ID and Message ID are required');
        
        await this.makeApiCall(`/channels/${channelId}/messages/${messageId}`, 'DELETE', null, botToken);
        return { success: true, deleted: messageId };
      }
      
      case 'get': {
        const channelId = this.channelId || inputData.channelId;
        const messageId = this.config.messageId || inputData.messageId;
        if (!channelId || !messageId) throw new Error('Channel ID and Message ID are required');
        
        return this.makeApiCall(`/channels/${channelId}/messages/${messageId}`, 'GET', null, botToken);
      }
      
      case 'getMany': {
        const channelId = this.channelId || inputData.channelId;
        if (!channelId) throw new Error('Channel ID is required');
        
        const limit = this.config.limit || 50;
        const params = new URLSearchParams({ limit: Math.min(limit, 100) });
        if (this.config.before) params.append('before', this.config.before);
        if (this.config.after) params.append('after', this.config.after);
        
        return this.makeApiCall(`/channels/${channelId}/messages?${params}`, 'GET', null, botToken);
      }
      
      case 'reply': {
        const channelId = this.channelId || inputData.channelId;
        const messageId = this.config.messageId || inputData.messageId;
        if (!channelId || !messageId) throw new Error('Channel ID and Message ID are required');
        
        const payload = this.buildMessagePayload(inputData, context);
        payload.message_reference = { message_id: messageId };
        return this.makeApiCall(`/channels/${channelId}/messages`, 'POST', payload, botToken);
      }
      
      default:
        throw new Error(`Unsupported message operation: ${this.operation}`);
    }
  }

  async sendViaWebhook(inputData, context, webhookUrl) {
    const payload = this.buildMessagePayload(inputData, context);
    
    if (this.username) payload.username = this.processTemplate(this.username, {}, context);
    if (this.avatarUrl) payload.avatar_url = this.processTemplate(this.avatarUrl, {}, context);

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Webhook error: ${response.status} - ${errorText}`);
    }

    return { success: true, content: payload.content, hasEmbed: !!payload.embeds };
  }

  buildMessagePayload(inputData, context) {
    const content = this.processTemplate(this.content || inputData.content || '', {}, context);
    const payload = { content };

    // Build embed if configured
    if (this.embedTitle || this.embedDescription || inputData.embedTitle || inputData.embedDescription) {
      const embed = {};
      
      const title = this.embedTitle || inputData.embedTitle;
      if (title) embed.title = this.processTemplate(title, {}, context);
      
      const description = this.embedDescription || inputData.embedDescription;
      if (description) embed.description = this.processTemplate(description, {}, context);
      
      const color = this.embedColor || inputData.embedColor;
      if (color) embed.color = parseInt(color.replace('#', ''), 16);
      
      if (this.embedUrl) embed.url = this.processTemplate(this.embedUrl, {}, context);
      if (this.embedThumbnail) embed.thumbnail = { url: this.processTemplate(this.embedThumbnail, {}, context) };
      if (this.embedImage) embed.image = { url: this.processTemplate(this.embedImage, {}, context) };
      if (this.embedFooter) embed.footer = { text: this.processTemplate(this.embedFooter, {}, context) };
      if (this.embedAuthor) embed.author = { name: this.processTemplate(this.embedAuthor, {}, context) };
      
      embed.timestamp = new Date().toISOString();
      payload.embeds = [embed];
    }

    // Custom embeds from input
    if (inputData.embeds && Array.isArray(inputData.embeds)) {
      payload.embeds = inputData.embeds;
    }

    // Components (buttons, select menus)
    if (this.config.components || inputData.components) {
      payload.components = this.config.components || inputData.components;
    }

    return payload;
  }

  // ==================== CHANNEL OPERATIONS ====================
  async executeChannelOperation(inputData, botToken) {
    const channelId = this.channelId || inputData.channelId;
    const guildId = this.guildId || inputData.guildId;

    switch (this.operation) {
      case 'get': {
        if (!channelId) throw new Error('Channel ID is required');
        return this.makeApiCall(`/channels/${channelId}`, 'GET', null, botToken);
      }
      
      case 'getMany': {
        if (!guildId) throw new Error('Guild ID is required');
        return this.makeApiCall(`/guilds/${guildId}/channels`, 'GET', null, botToken);
      }
      
      case 'create': {
        if (!guildId) throw new Error('Guild ID is required');
        const name = this.config.channelName || inputData.channelName;
        if (!name) throw new Error('Channel name is required');
        
        const payload = {
          name,
          type: this.config.channelType || 0, // 0 = text, 2 = voice
        };
        if (this.config.topic) payload.topic = this.config.topic;
        if (this.config.parentId) payload.parent_id = this.config.parentId;
        
        return this.makeApiCall(`/guilds/${guildId}/channels`, 'POST', payload, botToken);
      }
      
      case 'update': {
        if (!channelId) throw new Error('Channel ID is required');
        const payload = {};
        if (this.config.channelName) payload.name = this.config.channelName;
        if (this.config.topic) payload.topic = this.config.topic;
        if (this.config.nsfw !== undefined) payload.nsfw = this.config.nsfw;
        
        return this.makeApiCall(`/channels/${channelId}`, 'PATCH', payload, botToken);
      }
      
      case 'delete': {
        if (!channelId) throw new Error('Channel ID is required');
        await this.makeApiCall(`/channels/${channelId}`, 'DELETE', null, botToken);
        return { success: true, deleted: channelId };
      }
      
      default:
        throw new Error(`Unsupported channel operation: ${this.operation}`);
    }
  }

  // ==================== MEMBER OPERATIONS ====================
  async executeMemberOperation(inputData, botToken) {
    const guildId = this.guildId || inputData.guildId;
    const userId = this.config.userId || inputData.userId;

    if (!guildId) throw new Error('Guild ID is required');

    switch (this.operation) {
      case 'get': {
        if (!userId) throw new Error('User ID is required');
        return this.makeApiCall(`/guilds/${guildId}/members/${userId}`, 'GET', null, botToken);
      }
      
      case 'getMany': {
        const limit = this.config.limit || 100;
        const params = new URLSearchParams({ limit: Math.min(limit, 1000) });
        if (this.config.after) params.append('after', this.config.after);
        return this.makeApiCall(`/guilds/${guildId}/members?${params}`, 'GET', null, botToken);
      }
      
      case 'addRole': {
        if (!userId) throw new Error('User ID is required');
        const roleId = this.config.roleId || inputData.roleId;
        if (!roleId) throw new Error('Role ID is required');
        await this.makeApiCall(`/guilds/${guildId}/members/${userId}/roles/${roleId}`, 'PUT', null, botToken);
        return { success: true, userId, roleId, action: 'added' };
      }
      
      case 'removeRole': {
        if (!userId) throw new Error('User ID is required');
        const roleId = this.config.roleId || inputData.roleId;
        if (!roleId) throw new Error('Role ID is required');
        await this.makeApiCall(`/guilds/${guildId}/members/${userId}/roles/${roleId}`, 'DELETE', null, botToken);
        return { success: true, userId, roleId, action: 'removed' };
      }
      
      case 'kick': {
        if (!userId) throw new Error('User ID is required');
        await this.makeApiCall(`/guilds/${guildId}/members/${userId}`, 'DELETE', null, botToken);
        return { success: true, userId, action: 'kicked' };
      }
      
      case 'ban': {
        if (!userId) throw new Error('User ID is required');
        const reason = this.config.reason || inputData.reason;
        const deleteMessageDays = this.config.deleteMessageDays || 0;
        await this.makeApiCall(`/guilds/${guildId}/bans/${userId}`, 'PUT', {
          delete_message_days: deleteMessageDays,
        }, botToken);
        return { success: true, userId, action: 'banned', reason };
      }
      
      case 'unban': {
        if (!userId) throw new Error('User ID is required');
        await this.makeApiCall(`/guilds/${guildId}/bans/${userId}`, 'DELETE', null, botToken);
        return { success: true, userId, action: 'unbanned' };
      }
      
      default:
        throw new Error(`Unsupported member operation: ${this.operation}`);
    }
  }

  // ==================== REACTION OPERATIONS ====================
  async executeReactionOperation(inputData, botToken) {
    const channelId = this.channelId || inputData.channelId;
    const messageId = this.config.messageId || inputData.messageId;
    const emoji = this.config.emoji || inputData.emoji;

    if (!channelId || !messageId) throw new Error('Channel ID and Message ID are required');

    switch (this.operation) {
      case 'add': {
        if (!emoji) throw new Error('Emoji is required');
        const encodedEmoji = encodeURIComponent(emoji);
        await this.makeApiCall(`/channels/${channelId}/messages/${messageId}/reactions/${encodedEmoji}/@me`, 'PUT', null, botToken);
        return { success: true, messageId, emoji, action: 'added' };
      }
      
      case 'remove': {
        if (!emoji) throw new Error('Emoji is required');
        const encodedEmoji = encodeURIComponent(emoji);
        const userId = this.config.userId || inputData.userId || '@me';
        await this.makeApiCall(`/channels/${channelId}/messages/${messageId}/reactions/${encodedEmoji}/${userId}`, 'DELETE', null, botToken);
        return { success: true, messageId, emoji, action: 'removed' };
      }
      
      case 'getMany': {
        if (!emoji) throw new Error('Emoji is required');
        const encodedEmoji = encodeURIComponent(emoji);
        const limit = this.config.limit || 100;
        return this.makeApiCall(`/channels/${channelId}/messages/${messageId}/reactions/${encodedEmoji}?limit=${limit}`, 'GET', null, botToken);
      }
      
      case 'removeAll': {
        await this.makeApiCall(`/channels/${channelId}/messages/${messageId}/reactions`, 'DELETE', null, botToken);
        return { success: true, messageId, action: 'all_removed' };
      }
      
      default:
        throw new Error(`Unsupported reaction operation: ${this.operation}`);
    }
  }

  async makeApiCall(endpoint, method, body = null, botToken) {
    if (!botToken) {
      throw new Error('Discord bot token is required for API calls');
    }

    const url = `${this.apiUrl}${endpoint}`;
    
    const options = {
      method,
      headers: {
        'Authorization': `Bot ${botToken}`,
        'Content-Type': 'application/json',
      },
    };

    if (body && method !== 'GET' && method !== 'DELETE') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    
    if (method === 'DELETE' && response.status === 204) {
      return { success: true };
    }
    
    if (method === 'PUT' && response.status === 204) {
      return { success: true };
    }

    const data = await response.json().catch(() => ({}));
    
    if (!response.ok) {
      throw new Error(data.message || `Discord API error: ${response.status}`);
    }

    return { success: true, operation: `${this.resource}.${this.operation}`, ...data };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Discord',
      description: 'Full Discord integration: messages, channels, members, reactions',
      icon: '🎮',
      color: '#5865F2',
      category: 'messaging',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'discord',
          label: 'Connect Credential',
          description: 'Select your saved discord credential',
          required: false
        },
        resource: {
          type: 'select', label: 'Resource',
          options: [
            { value: 'message', label: 'Message' },
            { value: 'channel', label: 'Channel' },
            { value: 'member', label: 'Member' },
            { value: 'reaction', label: 'Reaction' },
          ],
          default: 'message',
        },
        operation: {
          type: 'select', label: 'Operation',
          options: [
            { value: 'send', label: 'Send Message' },
            { value: 'edit', label: 'Edit Message' },
            { value: 'delete', label: 'Delete' },
            { value: 'get', label: 'Get' },
            { value: 'getMany', label: 'Get Many' },
            { value: 'reply', label: 'Reply to Message' },
            { value: 'create', label: 'Create Channel' },
            { value: 'update', label: 'Update Channel' },
            { value: 'addRole', label: 'Add Role' },
            { value: 'removeRole', label: 'Remove Role' },
            { value: 'kick', label: 'Kick Member' },
            { value: 'ban', label: 'Ban Member' },
            { value: 'unban', label: 'Unban Member' },
            { value: 'add', label: 'Add Reaction' },
            { value: 'remove', label: 'Remove Reaction' },
            { value: 'removeAll', label: 'Remove All Reactions' },
          ],
          default: 'send',
        },
        botToken: { type: 'password', label: 'Bot Token', description: 'Discord bot token' },
        webhookUrl: { type: 'password', label: 'Webhook URL', description: 'For simple message sending' },
        guildId: { type: 'string', label: 'Server (Guild) ID', showIf: { resource: ['channel', 'member'] } },
        channelId: { type: 'string', label: 'Channel ID', showIf: { resource: ['message', 'channel', 'reaction'] } },
        messageId: { type: 'string', label: 'Message ID', showIf: { operation: ['edit', 'delete', 'get', 'reply', 'add', 'remove', 'getMany', 'removeAll'] } },
        userId: { type: 'string', label: 'User ID', showIf: { resource: 'member' } },
        roleId: { type: 'string', label: 'Role ID', showIf: { operation: ['addRole', 'removeRole'] } },
        content: { type: 'textarea', label: 'Message Content', placeholder: 'Hello from NodeFlow!', showIf: { resource: 'message' } },
        username: { type: 'string', label: 'Username Override' },
        avatarUrl: { type: 'string', label: 'Avatar URL' },
        embedTitle: { type: 'string', label: 'Embed Title' },
        embedDescription: { type: 'textarea', label: 'Embed Description' },
        embedColor: { type: 'string', label: 'Embed Color', default: '#5865F2' },
        embedUrl: { type: 'string', label: 'Embed URL' },
        embedThumbnail: { type: 'string', label: 'Embed Thumbnail URL' },
        embedImage: { type: 'string', label: 'Embed Image URL' },
        embedFooter: { type: 'string', label: 'Embed Footer' },
        embedAuthor: { type: 'string', label: 'Embed Author' },
        channelName: { type: 'string', label: 'Channel Name', showIf: { operation: ['create', 'update'] } },
        channelType: { type: 'select', label: 'Channel Type', options: [{ value: 0, label: 'Text' }, { value: 2, label: 'Voice' }, { value: 4, label: 'Category' }], showIf: { operation: 'create' } },
        topic: { type: 'string', label: 'Channel Topic', showIf: { operation: ['create', 'update'] } },
        emoji: { type: 'string', label: 'Emoji', placeholder: '👍 or custom:123456', showIf: { resource: 'reaction' } },
        reason: { type: 'string', label: 'Reason', showIf: { operation: ['kick', 'ban'] } },
        limit: { type: 'number', label: 'Limit', default: 50 },
      },
      credentials: { required: false, type: 'oauth2', provider: 'discord' },
    };
  }

  getStatus() {
    return {
      ...super.getStatus(),
      resource: this.resource,
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
      successRate: this.operationsCount > 0 ? ((this.operationsSuccessful / this.operationsCount) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = DiscordNode;
