/**
 * Slack Node Schema - Full n8n Feature Parity
 * Comprehensive Slack API operations for messaging, channels, users, files, and reactions
 */

import { COMMON_FIELDS } from '../common-fields.js';

const slackSchema = {
  type: 'slack',
  category: 'messaging',
  name: 'Slack',
  description: 'Full Slack API: messages, channels, users, files, reactions, and more',
  icon: '💬',
  color: '#4A154B',
  
  hasErrorPort: true,
  credentialType: 'slack',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'slack',
      label: 'Connect Credential',
      description: 'Select your saved slack credential',
      required: false
    },
    // ═══════════════════════════════════════════════════════════════
    // AUTHENTICATION
    // ═══════════════════════════════════════════════════════════════
    
    authType: {
      type: 'select',
      label: 'Authentication Type',
      options: [
        { value: 'webhook', label: 'Webhook URL' },
        { value: 'oauth', label: 'OAuth2 Access Token' },
        { value: 'botToken', label: 'Bot Token' }
      ],
      default: 'webhook',
      group: 'authentication'
    },
    
    webhookUrl: {
      type: 'password',
      label: 'Webhook URL',
      placeholder: 'https://hooks.slack.com/services/...',
      showIf: { authType: 'webhook' },
      group: 'authentication'
    },
    
    accessToken: {
      type: 'password',
      label: 'Access Token',
      placeholder: 'xoxb-... or xoxp-...',
      description: 'Bot token (xoxb-) or User token (xoxp-)',
      showIf: { authType: ['oauth', 'botToken'] },
      group: 'authentication'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // RESOURCE & OPERATION
    // ═══════════════════════════════════════════════════════════════
    
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'message', label: 'Message' },
        { value: 'channel', label: 'Channel' },
        { value: 'user', label: 'User' },
        { value: 'reaction', label: 'Reaction' },
        { value: 'file', label: 'File' },
        { value: 'userGroup', label: 'User Group' },
        { value: 'star', label: 'Star' }
      ],
      default: 'message',
      group: 'operation'
    },
    
    // Message Operations
    messageOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'post', label: 'Post Message' },
        { value: 'postEphemeral', label: 'Post Ephemeral Message' },
        { value: 'update', label: 'Update Message' },
        { value: 'delete', label: 'Delete Message' },
        { value: 'get', label: 'Get Message' },
        { value: 'getPermalink', label: 'Get Permalink' },
        { value: 'search', label: 'Search Messages' }
      ],
      default: 'post',
      showIf: { resource: 'message' },
      group: 'operation'
    },
    
    // Channel Operations
    channelOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Channel' },
        { value: 'archive', label: 'Archive Channel' },
        { value: 'unarchive', label: 'Unarchive Channel' },
        { value: 'get', label: 'Get Channel' },
        { value: 'getAll', label: 'Get All Channels' },
        { value: 'getHistory', label: 'Get Channel History' },
        { value: 'getMembers', label: 'Get Members' },
        { value: 'invite', label: 'Invite User to Channel' },
        { value: 'kick', label: 'Remove User from Channel' },
        { value: 'join', label: 'Join Channel' },
        { value: 'leave', label: 'Leave Channel' },
        { value: 'rename', label: 'Rename Channel' },
        { value: 'setTopic', label: 'Set Topic' },
        { value: 'setPurpose', label: 'Set Purpose' }
      ],
      default: 'getAll',
      showIf: { resource: 'channel' },
      group: 'operation'
    },
    
    // User Operations
    userOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get User' },
        { value: 'getAll', label: 'Get All Users' },
        { value: 'getPresence', label: 'Get User Presence' },
        { value: 'setPresence', label: 'Set Presence' },
        { value: 'getProfile', label: 'Get Profile' },
        { value: 'updateProfile', label: 'Update Profile' }
      ],
      default: 'get',
      showIf: { resource: 'user' },
      group: 'operation'
    },
    
    // Reaction Operations
    reactionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'add', label: 'Add Reaction' },
        { value: 'remove', label: 'Remove Reaction' },
        { value: 'get', label: 'Get Reactions' }
      ],
      default: 'add',
      showIf: { resource: 'reaction' },
      group: 'operation'
    },
    
    // File Operations
    fileOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'upload', label: 'Upload File' },
        { value: 'get', label: 'Get File Info' },
        { value: 'getAll', label: 'List Files' },
        { value: 'delete', label: 'Delete File' }
      ],
      default: 'upload',
      showIf: { resource: 'file' },
      group: 'operation'
    },
    
    // User Group Operations
    userGroupOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create User Group' },
        { value: 'disable', label: 'Disable User Group' },
        { value: 'enable', label: 'Enable User Group' },
        { value: 'getAll', label: 'Get All User Groups' },
        { value: 'update', label: 'Update User Group' }
      ],
      default: 'getAll',
      showIf: { resource: 'userGroup' },
      group: 'operation'
    },
    
    // Star Operations
    starOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'add', label: 'Add Star' },
        { value: 'remove', label: 'Remove Star' },
        { value: 'getAll', label: 'Get All Stars' }
      ],
      default: 'add',
      showIf: { resource: 'star' },
      group: 'operation'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // MESSAGE FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    channel: {
      type: 'string',
      label: 'Channel',
      placeholder: '#general or C1234567890',
      description: 'Channel name (with #) or ID',
      required: true,
      showIf: { resource: 'message' },
      group: 'message'
    },
    
    text: {
      type: 'textarea',
      label: 'Message Text',
      placeholder: 'Hello from NodeFlow! {{$json.name}}',
      description: 'Message text. Supports Slack markdown and expressions.',
      showIf: { resource: 'message', messageOperation: ['post', 'postEphemeral', 'update'] },
      group: 'message'
    },
    
    messageTs: {
      type: 'string',
      label: 'Message Timestamp',
      placeholder: '1234567890.123456',
      description: 'Timestamp of the message to update/delete',
      showIf: { resource: 'message', messageOperation: ['update', 'delete', 'get', 'getPermalink'] },
      group: 'message'
    },
    
    userId: {
      type: 'string',
      label: 'User ID',
      placeholder: 'U1234567890',
      description: 'User to send ephemeral message to',
      showIf: { resource: 'message', messageOperation: 'postEphemeral' },
      group: 'message'
    },
    
    threadTs: {
      type: 'string',
      label: 'Thread Timestamp',
      placeholder: '1234567890.123456',
      description: 'Reply in thread (leave empty for channel message)',
      showIf: { resource: 'message', messageOperation: ['post', 'postEphemeral'] },
      group: 'message'
    },
    
    replyBroadcast: {
      type: 'toggle',
      label: 'Reply Broadcast',
      default: false,
      description: 'Also post to channel when replying to thread',
      showIf: { resource: 'message', messageOperation: 'post' },
      group: 'message'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // MESSAGE FORMATTING
    // ═══════════════════════════════════════════════════════════════
    
    asUser: {
      type: 'toggle',
      label: 'Send as User',
      default: false,
      description: 'Post message as authenticated user instead of bot',
      showIf: { resource: 'message', messageOperation: ['post', 'update'] },
      group: 'formatting'
    },
    
    username: {
      type: 'string',
      label: 'Username',
      placeholder: 'NodeFlow Bot',
      description: 'Bot username (only with webhook)',
      showIf: { resource: 'message', messageOperation: 'post', authType: 'webhook' },
      group: 'formatting'
    },
    
    iconEmoji: {
      type: 'string',
      label: 'Icon Emoji',
      placeholder: ':robot_face:',
      description: 'Bot icon emoji',
      showIf: { resource: 'message', messageOperation: 'post' },
      group: 'formatting'
    },
    
    iconUrl: {
      type: 'string',
      label: 'Icon URL',
      placeholder: 'https://example.com/icon.png',
      description: 'Bot icon image URL',
      showIf: { resource: 'message', messageOperation: 'post' },
      group: 'formatting'
    },
    
    unfurlLinks: {
      type: 'toggle',
      label: 'Unfurl Links',
      default: true,
      description: 'Enable link previews',
      showIf: { resource: 'message', messageOperation: ['post', 'update'] },
      group: 'formatting'
    },
    
    unfurlMedia: {
      type: 'toggle',
      label: 'Unfurl Media',
      default: true,
      description: 'Enable media previews',
      showIf: { resource: 'message', messageOperation: ['post', 'update'] },
      group: 'formatting'
    },
    
    mrkdwn: {
      type: 'toggle',
      label: 'Parse Markdown',
      default: true,
      description: 'Enable Slack markdown formatting',
      showIf: { resource: 'message', messageOperation: ['post', 'update'] },
      group: 'formatting'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // BLOCKS & ATTACHMENTS
    // ═══════════════════════════════════════════════════════════════
    
    blocksJson: {
      type: 'code',
      label: 'Blocks (JSON)',
      language: 'json',
      placeholder: '[{"type": "section", "text": {"type": "mrkdwn", "text": "Hello!"}}]',
      description: 'Slack Block Kit JSON. Use Block Kit Builder for complex layouts.',
      showIf: { resource: 'message', messageOperation: ['post', 'update'] },
      group: 'blocks'
    },
    
    attachmentsJson: {
      type: 'code',
      label: 'Attachments (JSON)',
      language: 'json',
      placeholder: '[{"color": "#36a64f", "text": "Attachment text"}]',
      description: 'Legacy attachments (use Blocks for new messages)',
      showIf: { resource: 'message', messageOperation: ['post', 'update'] },
      group: 'blocks'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // CHANNEL FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    channelId: {
      type: 'string',
      label: 'Channel ID',
      placeholder: 'C1234567890',
      showIf: { resource: 'channel', channelOperation: ['archive', 'unarchive', 'get', 'getHistory', 'getMembers', 'invite', 'kick', 'join', 'leave', 'rename', 'setTopic', 'setPurpose'] },
      group: 'channel'
    },
    
    channelName: {
      type: 'string',
      label: 'Channel Name',
      placeholder: 'new-channel',
      description: 'Name without # prefix',
      showIf: { resource: 'channel', channelOperation: ['create', 'rename'] },
      group: 'channel'
    },
    
    isPrivate: {
      type: 'toggle',
      label: 'Private Channel',
      default: false,
      showIf: { resource: 'channel', channelOperation: 'create' },
      group: 'channel'
    },
    
    topic: {
      type: 'string',
      label: 'Topic',
      placeholder: 'Channel topic',
      showIf: { resource: 'channel', channelOperation: 'setTopic' },
      group: 'channel'
    },
    
    purpose: {
      type: 'string',
      label: 'Purpose',
      placeholder: 'Channel purpose',
      showIf: { resource: 'channel', channelOperation: 'setPurpose' },
      group: 'channel'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // USER FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    userIdLookup: {
      type: 'string',
      label: 'User ID',
      placeholder: 'U1234567890',
      showIf: { resource: 'user', userOperation: ['get', 'getPresence', 'getProfile'] },
      group: 'user'
    },
    
    presence: {
      type: 'select',
      label: 'Presence',
      options: [
        { value: 'auto', label: 'Auto' },
        { value: 'away', label: 'Away' }
      ],
      default: 'auto',
      showIf: { resource: 'user', userOperation: 'setPresence' },
      group: 'user'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // REACTION FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    reactionEmoji: {
      type: 'string',
      label: 'Emoji',
      placeholder: 'thumbsup',
      description: 'Emoji name without colons',
      showIf: { resource: 'reaction' },
      group: 'reaction'
    },
    
    reactionChannel: {
      type: 'string',
      label: 'Channel',
      placeholder: 'C1234567890',
      showIf: { resource: 'reaction' },
      group: 'reaction'
    },
    
    reactionTimestamp: {
      type: 'string',
      label: 'Message Timestamp',
      placeholder: '1234567890.123456',
      showIf: { resource: 'reaction' },
      group: 'reaction'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // FILE FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    fileId: {
      type: 'string',
      label: 'File ID',
      placeholder: 'F1234567890',
      showIf: { resource: 'file', fileOperation: ['get', 'delete'] },
      group: 'file'
    },
    
    fileContent: {
      type: 'textarea',
      label: 'File Content',
      placeholder: 'File contents...',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'file'
    },
    
    fileName: {
      type: 'string',
      label: 'Filename',
      placeholder: 'document.txt',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'file'
    },
    
    fileTitle: {
      type: 'string',
      label: 'Title',
      placeholder: 'My Document',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'file'
    },
    
    initialComment: {
      type: 'string',
      label: 'Initial Comment',
      placeholder: 'Here is the file...',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'file'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // PAGINATION & FILTERS
    // ═══════════════════════════════════════════════════════════════
    
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      min: 1,
      max: 1000,
      description: 'Maximum number of results',
      showIf: { resource: ['channel', 'user', 'file', 'star'], channelOperation: 'getAll', userOperation: 'getAll', fileOperation: 'getAll', starOperation: 'getAll' },
      group: 'pagination'
    },
    
    returnAll: {
      type: 'toggle',
      label: 'Return All',
      default: false,
      description: 'Return all results (may take longer)',
      group: 'pagination'
    },
    
    // Search specific
    searchQuery: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'from:@user hello',
      description: 'Slack search query syntax',
      showIf: { resource: 'message', messageOperation: 'search' },
      group: 'search'
    },
    
    sortBy: {
      type: 'select',
      label: 'Sort By',
      options: [
        { value: 'score', label: 'Relevance' },
        { value: 'timestamp', label: 'Timestamp' }
      ],
      default: 'score',
      showIf: { resource: 'message', messageOperation: 'search' },
      group: 'search'
    },
    
    sortDir: {
      type: 'select',
      label: 'Sort Direction',
      options: [
        { value: 'desc', label: 'Descending' },
        { value: 'asc', label: 'Ascending' }
      ],
      default: 'desc',
      showIf: { resource: 'message', messageOperation: 'search' },
      group: 'search'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // COMMON FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig,
    rateLimitConfig: COMMON_FIELDS.rateLimitConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'message', label: 'Message', defaultOpen: true },
    { id: 'formatting', label: 'Formatting', defaultOpen: false },
    { id: 'blocks', label: 'Blocks & Attachments', defaultOpen: false },
    { id: 'channel', label: 'Channel', defaultOpen: true },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'reaction', label: 'Reaction', defaultOpen: true },
    { id: 'file', label: 'File', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false },
    { id: 'search', label: 'Search', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Post Simple Message',
      config: {
        authType: 'webhook',
        resource: 'message',
        messageOperation: 'post',
        channel: '#general',
        text: 'Hello from NodeFlow!'
      }
    },
    {
      name: 'Post Message with Blocks',
      config: {
        authType: 'botToken',
        resource: 'message',
        messageOperation: 'post',
        channel: 'C1234567890',
        text: 'Fallback text',
        blocksJson: '[{"type":"section","text":{"type":"mrkdwn","text":"*Bold* and _italic_"}}]'
      }
    },
    {
      name: 'Add Reaction',
      config: {
        authType: 'botToken',
        resource: 'reaction',
        reactionOperation: 'add',
        reactionEmoji: 'thumbsup',
        reactionChannel: 'C1234567890',
        reactionTimestamp: '1234567890.123456'
      }
    }
  ]
};

export default slackSchema;
