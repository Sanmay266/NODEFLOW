/**
 * Slack Node - Enhanced (n8n-style)
 * Full Slack API integration with channels, messages, files, reactions, users, and user groups
 * 
 * Resources:
 * - Channel: archive, close, create, get, getMany, history, invite, join, kick, leave, members, open, rename, replies, setPurpose, setTopic, unarchive
 * - File: get, getMany, upload
 * - Message: delete, getPermalink, search, send, update
 * - Reaction: add, get, remove
 * - Star: add, remove, getMany
 * - User: get, getMany, getProfile, getStatus, updateProfile
 * - UserGroup: create, disable, enable, getMany, update
 */

const ActionNode = require('../ActionNode');

let fetch;

class SlackNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    
    this.apiUrl = 'https://slack.com/api';
    
    // Statistics
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'message';
    this.operation = config.operation || 'send';
    this.webhookUrl = config.webhookUrl || '';
    this.accessToken = config.accessToken || '';
    this.channel = config.channel || '';
    this.message = config.message || '';
    this.username = config.username || 'NodeFlow Bot';
    this.iconEmoji = config.iconEmoji || ':robot_face:';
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
    let accessToken = this.accessToken;
    let webhookUrl = this.webhookUrl;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.accessToken || credentials?.data?.token) {
      accessToken = credentials.data.accessToken || credentials.data.token;
    }
    if (credentials?.data?.webhookUrl) {
      webhookUrl = credentials.data.webhookUrl;
    }

    try {
      let result;

      switch (this.resource) {
        case 'channel':
          result = await this.executeChannelOperation(inputData, context, accessToken);
          break;
        case 'file':
          result = await this.executeFileOperation(inputData, context, accessToken);
          break;
        case 'message':
          result = await this.executeMessageOperation(inputData, context, accessToken, webhookUrl);
          break;
        case 'reaction':
          result = await this.executeReactionOperation(inputData, context, accessToken);
          break;
        case 'star':
          result = await this.executeStarOperation(inputData, context, accessToken);
          break;
        case 'user':
          result = await this.executeUserOperation(inputData, context, accessToken);
          break;
        case 'userGroup':
          result = await this.executeUserGroupOperation(inputData, context, accessToken);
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
      this.logger.error('Slack operation failed', error);
      throw new Error(`Slack ${this.resource}.${this.operation} failed: ${error.message}`);
    }
  }

  // ==================== CHANNEL OPERATIONS ====================
  async executeChannelOperation(inputData, context, accessToken) {
    const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
    
    switch (this.operation) {
      case 'archive':
        return this.makeApiCall('conversations.archive', { channel }, accessToken);
      
      case 'close':
        return this.makeApiCall('conversations.close', { channel }, accessToken);
      
      case 'create': {
        const name = this.config.channelName || inputData.channelName;
        const isPrivate = this.config.isPrivate || false;
        return this.makeApiCall('conversations.create', { 
          name, 
          is_private: isPrivate, 
        }, accessToken);
      }
      
      case 'get':
        return this.makeApiCall('conversations.info', { channel }, accessToken);
      
      case 'getMany': {
        const types = this.config.channelTypes || 'public_channel,private_channel';
        const limit = this.config.limit || 100;
        return this.makeApiCall('conversations.list', { types, limit }, accessToken);
      }
      
      case 'history': {
        const limit = this.config.limit || 100;
        const oldest = this.config.oldest;
        const latest = this.config.latest;
        const params = { channel, limit };
        if (oldest) params.oldest = oldest;
        if (latest) params.latest = latest;
        return this.makeApiCall('conversations.history', params, accessToken);
      }
      
      case 'invite': {
        const users = this.config.users || inputData.users;
        return this.makeApiCall('conversations.invite', { channel, users }, accessToken);
      }
      
      case 'join':
        return this.makeApiCall('conversations.join', { channel }, accessToken);
      
      case 'kick': {
        const user = this.config.user || inputData.user;
        return this.makeApiCall('conversations.kick', { channel, user }, accessToken);
      }
      
      case 'leave':
        return this.makeApiCall('conversations.leave', { channel }, accessToken);
      
      case 'members': {
        const limit = this.config.limit || 100;
        return this.makeApiCall('conversations.members', { channel, limit }, accessToken);
      }
      
      case 'open': {
        const users = this.config.users || inputData.users;
        return this.makeApiCall('conversations.open', { users }, accessToken);
      }
      
      case 'rename': {
        const name = this.config.newName || inputData.newName;
        return this.makeApiCall('conversations.rename', { channel, name }, accessToken);
      }
      
      case 'replies': {
        const ts = this.config.threadTs || inputData.threadTs;
        return this.makeApiCall('conversations.replies', { channel, ts }, accessToken);
      }
      
      case 'setPurpose': {
        const purpose = this.config.purpose || inputData.purpose;
        return this.makeApiCall('conversations.setPurpose', { channel, purpose }, accessToken);
      }
      
      case 'setTopic': {
        const topic = this.config.topic || inputData.topic;
        return this.makeApiCall('conversations.setTopic', { channel, topic }, accessToken);
      }
      
      case 'unarchive':
        return this.makeApiCall('conversations.unarchive', { channel }, accessToken);
      
      default:
        throw new Error(`Unsupported channel operation: ${this.operation}`);
    }
  }

  // ==================== FILE OPERATIONS ====================
  async executeFileOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'get': {
        const file = this.config.fileId || inputData.fileId;
        return this.makeApiCall('files.info', { file }, accessToken);
      }
      
      case 'getMany': {
        const channel = this.config.channel || inputData.channel;
        const limit = this.config.limit || 100;
        const params = { count: limit };
        if (channel) params.channel = channel;
        return this.makeApiCall('files.list', params, accessToken);
      }
      
      case 'upload': {
        const channels = this.config.channels || inputData.channels;
        const content = this.config.content || inputData.content;
        const filename = this.config.filename || inputData.filename || 'file.txt';
        const title = this.config.title || inputData.title;
        const params = { channels, content, filename };
        if (title) params.title = title;
        return this.makeApiCall('files.upload', params, accessToken);
      }
      
      default:
        throw new Error(`Unsupported file operation: ${this.operation}`);
    }
  }

  // ==================== MESSAGE OPERATIONS ====================
  async executeMessageOperation(inputData, context, accessToken, webhookUrl) {
    switch (this.operation) {
      case 'send': {
        // Support both webhook and API
        if (webhookUrl && !accessToken) {
          return this.sendViaWebhook(inputData, context, webhookUrl);
        }
        
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const text = this.processTemplate(this.message || inputData.message || '', inputData, context);
        
        const params = {
          channel,
          text,
          username: this.username,
          icon_emoji: this.iconEmoji,
        };
        
        // Thread support
        if (this.config.threadTs || inputData.threadTs) {
          params.thread_ts = this.config.threadTs || inputData.threadTs;
        }
        
        // Blocks support
        if (this.config.blocks || inputData.blocks) {
          params.blocks = JSON.stringify(this.config.blocks || inputData.blocks);
        }
        
        // Attachments support
        if (this.config.attachments || inputData.attachments) {
          params.attachments = JSON.stringify(this.config.attachments || inputData.attachments);
        }
        
        return this.makeApiCall('chat.postMessage', params, accessToken);
      }
      
      case 'update': {
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const ts = this.config.messageTs || inputData.messageTs;
        const text = this.processTemplate(this.message || inputData.message || '', inputData, context);
        return this.makeApiCall('chat.update', { channel, ts, text }, accessToken);
      }
      
      case 'delete': {
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const ts = this.config.messageTs || inputData.messageTs;
        return this.makeApiCall('chat.delete', { channel, ts }, accessToken);
      }
      
      case 'getPermalink': {
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const message_ts = this.config.messageTs || inputData.messageTs;
        return this.makeApiCall('chat.getPermalink', { channel, message_ts }, accessToken);
      }
      
      case 'search': {
        const query = this.config.query || inputData.query;
        const count = this.config.limit || 20;
        return this.makeApiCall('search.messages', { query, count }, accessToken);
      }
      
      case 'schedule': {
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const text = this.processTemplate(this.message || inputData.message || '', inputData, context);
        const post_at = this.config.postAt || inputData.postAt;
        return this.makeApiCall('chat.scheduleMessage', { channel, text, post_at }, accessToken);
      }
      
      default:
        throw new Error(`Unsupported message operation: ${this.operation}`);
    }
  }

  async sendViaWebhook(inputData, context, webhookUrl) {
    const text = this.processTemplate(this.message || inputData.message || '', inputData, context);
    const channel = this.channel ? this.processTemplate(this.channel, inputData, context) : null;
    
    const payload = {
      text,
      username: this.username,
      icon_emoji: this.iconEmoji,
    };
    
    if (channel) payload.channel = channel;
    if (inputData.blocks) payload.blocks = inputData.blocks;
    if (inputData.attachments) payload.attachments = inputData.attachments;

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();
    if (!response.ok || responseText !== 'ok') {
      throw new Error(`Webhook error: ${responseText}`);
    }

    return { ...inputData, success: true, message: text, channel: channel || 'default' };
  }

  // ==================== REACTION OPERATIONS ====================
  async executeReactionOperation(inputData, context, accessToken) {
    const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
    const timestamp = this.config.messageTs || inputData.messageTs;
    const name = this.config.emoji || inputData.emoji;

    switch (this.operation) {
      case 'add':
        return this.makeApiCall('reactions.add', { channel, timestamp, name }, accessToken);
      
      case 'get':
        return this.makeApiCall('reactions.get', { channel, timestamp }, accessToken);
      
      case 'remove':
        return this.makeApiCall('reactions.remove', { channel, timestamp, name }, accessToken);
      
      default:
        throw new Error(`Unsupported reaction operation: ${this.operation}`);
    }
  }

  // ==================== STAR OPERATIONS ====================
  async executeStarOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'add': {
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const timestamp = this.config.messageTs || inputData.messageTs;
        return this.makeApiCall('stars.add', { channel, timestamp }, accessToken);
      }
      
      case 'remove': {
        const channel = this.processTemplate(this.channel || inputData.channel || '', inputData, context);
        const timestamp = this.config.messageTs || inputData.messageTs;
        return this.makeApiCall('stars.remove', { channel, timestamp }, accessToken);
      }
      
      case 'getMany': {
        const limit = this.config.limit || 100;
        return this.makeApiCall('stars.list', { limit }, accessToken);
      }
      
      default:
        throw new Error(`Unsupported star operation: ${this.operation}`);
    }
  }

  // ==================== USER OPERATIONS ====================
  async executeUserOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'get': {
        const user = this.config.userId || inputData.userId;
        return this.makeApiCall('users.info', { user }, accessToken);
      }
      
      case 'getMany': {
        const limit = this.config.limit || 100;
        return this.makeApiCall('users.list', { limit }, accessToken);
      }
      
      case 'getProfile': {
        const user = this.config.userId || inputData.userId;
        return this.makeApiCall('users.profile.get', { user }, accessToken);
      }
      
      case 'getStatus': {
        const user = this.config.userId || inputData.userId;
        return this.makeApiCall('users.getPresence', { user }, accessToken);
      }
      
      case 'updateProfile': {
        const profile = this.config.profile || inputData.profile;
        return this.makeApiCall('users.profile.set', { profile: JSON.stringify(profile) }, accessToken);
      }
      
      default:
        throw new Error(`Unsupported user operation: ${this.operation}`);
    }
  }

  // ==================== USER GROUP OPERATIONS ====================
  async executeUserGroupOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'create': {
        const name = this.config.groupName || inputData.groupName;
        const handle = this.config.handle || inputData.handle;
        const description = this.config.description || inputData.description;
        const params = { name };
        if (handle) params.handle = handle;
        if (description) params.description = description;
        return this.makeApiCall('usergroups.create', params, accessToken);
      }
      
      case 'disable': {
        const usergroup = this.config.userGroupId || inputData.userGroupId;
        return this.makeApiCall('usergroups.disable', { usergroup }, accessToken);
      }
      
      case 'enable': {
        const usergroup = this.config.userGroupId || inputData.userGroupId;
        return this.makeApiCall('usergroups.enable', { usergroup }, accessToken);
      }
      
      case 'getMany':
        return this.makeApiCall('usergroups.list', {}, accessToken);
      
      case 'update': {
        const usergroup = this.config.userGroupId || inputData.userGroupId;
        const params = { usergroup };
        if (this.config.groupName) params.name = this.config.groupName;
        if (this.config.handle) params.handle = this.config.handle;
        if (this.config.description) params.description = this.config.description;
        return this.makeApiCall('usergroups.update', params, accessToken);
      }
      
      default:
        throw new Error(`Unsupported userGroup operation: ${this.operation}`);
    }
  }

  async makeApiCall(method, params, accessToken) {
    if (!accessToken) {
      throw new Error('Slack access token is required for API calls');
    }

    const url = `${this.apiUrl}/${method}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    const data = await response.json();
    
    if (!data.ok) {
      throw new Error(data.error || 'Slack API error');
    }

    return {
      success: true,
      operation: `${this.resource}.${this.operation}`,
      ...data,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Slack',
      description: 'Full Slack integration: channels, messages, files, reactions, users',
      icon: '💬',
      color: '#4A154B',
      category: 'messaging',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'slack',
          label: 'Connect Credential',
          description: 'Select your saved slack credential',
          required: false
        },
        resource: {
          type: 'select',
          label: 'Resource',
          options: [
            { value: 'channel', label: 'Channel' },
            { value: 'file', label: 'File' },
            { value: 'message', label: 'Message' },
            { value: 'reaction', label: 'Reaction' },
            { value: 'star', label: 'Star' },
            { value: 'user', label: 'User' },
            { value: 'userGroup', label: 'User Group' },
          ],
          default: 'message',
        },
        operation: {
          type: 'select',
          label: 'Operation',
          options: this.getOperationOptions(),
          default: 'send',
        },
        accessToken: {
          type: 'password',
          label: 'Access Token (Bot Token)',
          description: 'Slack Bot OAuth Token (xoxb-...)',
        },
        webhookUrl: {
          type: 'password',
          label: 'Webhook URL',
          description: 'For simple message sending without API',
        },
        channel: {
          type: 'string',
          label: 'Channel',
          placeholder: '#general or C1234567890',
          showIf: { resource: ['channel', 'message', 'reaction', 'star'] },
        },
        message: {
          type: 'textarea',
          label: 'Message',
          placeholder: 'Hello from NodeFlow! {{$json.name}}',
          showIf: { resource: 'message', operation: ['send', 'update', 'schedule'] },
        },
        username: {
          type: 'string',
          label: 'Bot Username',
          default: 'NodeFlow Bot',
        },
        iconEmoji: {
          type: 'string',
          label: 'Icon Emoji',
          default: ':robot_face:',
        },
        // Channel operations
        channelName: { type: 'string', label: 'Channel Name', showIf: { operation: 'create' } },
        isPrivate: { type: 'boolean', label: 'Private Channel', showIf: { operation: 'create' } },
        newName: { type: 'string', label: 'New Name', showIf: { operation: 'rename' } },
        purpose: { type: 'string', label: 'Purpose', showIf: { operation: 'setPurpose' } },
        topic: { type: 'string', label: 'Topic', showIf: { operation: 'setTopic' } },
        // Message operations
        messageTs: { type: 'string', label: 'Message Timestamp', showIf: { operation: ['update', 'delete', 'getPermalink', 'add', 'remove', 'get'] } },
        threadTs: { type: 'string', label: 'Thread Timestamp', showIf: { operation: ['send', 'replies'] } },
        query: { type: 'string', label: 'Search Query', showIf: { operation: 'search' } },
        postAt: { type: 'number', label: 'Post At (Unix timestamp)', showIf: { operation: 'schedule' } },
        // Reaction operations
        emoji: { type: 'string', label: 'Emoji Name', placeholder: 'thumbsup', showIf: { resource: 'reaction' } },
        // User operations
        userId: { type: 'string', label: 'User ID', showIf: { resource: 'user' } },
        users: { type: 'string', label: 'User IDs (comma-separated)', showIf: { operation: ['invite', 'open'] } },
        // User Group operations
        userGroupId: { type: 'string', label: 'User Group ID', showIf: { resource: 'userGroup' } },
        groupName: { type: 'string', label: 'Group Name', showIf: { resource: 'userGroup' } },
        handle: { type: 'string', label: 'Handle', showIf: { resource: 'userGroup' } },
        description: { type: 'string', label: 'Description', showIf: { resource: 'userGroup' } },
        // File operations
        fileId: { type: 'string', label: 'File ID', showIf: { operation: 'get' } },
        filename: { type: 'string', label: 'Filename', showIf: { operation: 'upload' } },
        content: { type: 'textarea', label: 'File Content', showIf: { operation: 'upload' } },
        title: { type: 'string', label: 'File Title', showIf: { operation: 'upload' } },
        // Common
        limit: { type: 'number', label: 'Limit', default: 100 },
      },
      credentials: {
        required: false,
        type: 'oauth2',
        provider: 'slack',
      },
    };
  }

  getOperationOptions() {
    return [
      // Channel
      { value: 'archive', label: 'Archive Channel' },
      { value: 'close', label: 'Close Channel' },
      { value: 'create', label: 'Create Channel' },
      { value: 'get', label: 'Get Channel/File/User' },
      { value: 'getMany', label: 'Get Many' },
      { value: 'history', label: 'Get History' },
      { value: 'invite', label: 'Invite to Channel' },
      { value: 'join', label: 'Join Channel' },
      { value: 'kick', label: 'Kick from Channel' },
      { value: 'leave', label: 'Leave Channel' },
      { value: 'members', label: 'Get Members' },
      { value: 'open', label: 'Open Conversation' },
      { value: 'rename', label: 'Rename Channel' },
      { value: 'replies', label: 'Get Replies' },
      { value: 'setPurpose', label: 'Set Purpose' },
      { value: 'setTopic', label: 'Set Topic' },
      { value: 'unarchive', label: 'Unarchive Channel' },
      // Message
      { value: 'send', label: 'Send Message' },
      { value: 'update', label: 'Update Message' },
      { value: 'delete', label: 'Delete Message' },
      { value: 'getPermalink', label: 'Get Permalink' },
      { value: 'search', label: 'Search Messages' },
      { value: 'schedule', label: 'Schedule Message' },
      // Reaction
      { value: 'add', label: 'Add Reaction/Star' },
      { value: 'remove', label: 'Remove Reaction/Star' },
      // User
      { value: 'getProfile', label: 'Get Profile' },
      { value: 'getStatus', label: 'Get Status' },
      { value: 'updateProfile', label: 'Update Profile' },
      // User Group
      { value: 'disable', label: 'Disable User Group' },
      { value: 'enable', label: 'Enable User Group' },
      // File
      { value: 'upload', label: 'Upload File' },
    ];
  }

  getStatus() {
    return {
      ...super.getStatus(),
      resource: this.resource,
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
      successRate: this.operationsCount > 0 ? 
        ((this.operationsSuccessful / this.operationsCount) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = SlackNode;
