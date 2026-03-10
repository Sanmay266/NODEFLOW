/**
 * Microsoft Teams Node Schema
 * Send messages, manage channels, and interact with Microsoft Teams
 */

import { COMMON_FIELDS } from '../common-fields.js';

const microsoftTeamsSchema = {
  type: 'microsoft-teams',
  category: 'messaging',
  name: 'Microsoft Teams',
  description: 'Send messages, manage channels, and interact with Microsoft Teams',
  icon: '👥',
  color: '#6264A7',
  
  hasErrorPort: true,
  credentialType: 'microsoft-teams',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    authType: {
      type: 'select',
      label: 'Authentication Type',
      options: [
        { value: 'webhook', label: 'Incoming Webhook' },
        { value: 'oauth', label: 'OAuth2 (Microsoft Graph)' }
      ],
      default: 'webhook',
      group: 'authentication'
    },
    
    webhookUrl: {
      type: 'password',
      label: 'Webhook URL',
      placeholder: 'https://outlook.office.com/webhook/...',
      showIf: { authType: 'webhook' },
      group: 'authentication'
    },
    
    accessToken: {
      type: 'password',
      label: 'Access Token',
      description: 'Microsoft Graph API access token',
      showIf: { authType: 'oauth' },
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'message', label: 'Message' },
        { value: 'channel', label: 'Channel' },
        { value: 'chat', label: 'Chat' },
        { value: 'team', label: 'Team' }
      ],
      default: 'message',
      group: 'operation'
    },
    
    // Message Operations
    messageOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'send', label: 'Send Message' },
        { value: 'sendCard', label: 'Send Adaptive Card' },
        { value: 'reply', label: 'Reply to Message' },
        { value: 'update', label: 'Update Message' },
        { value: 'delete', label: 'Delete Message' },
        { value: 'getAll', label: 'Get Messages' }
      ],
      default: 'send',
      showIf: { resource: 'message' },
      group: 'operation'
    },
    
    // Channel Operations
    channelOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Channel' },
        { value: 'get', label: 'Get Channel' },
        { value: 'getAll', label: 'Get All Channels' },
        { value: 'update', label: 'Update Channel' },
        { value: 'delete', label: 'Delete Channel' }
      ],
      default: 'getAll',
      showIf: { resource: 'channel' },
      group: 'operation'
    },
    
    // Chat Operations
    chatOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Chat' },
        { value: 'get', label: 'Get Chat' },
        { value: 'getAll', label: 'Get All Chats' },
        { value: 'sendMessage', label: 'Send Message to Chat' }
      ],
      default: 'getAll',
      showIf: { resource: 'chat' },
      group: 'operation'
    },
    
    // Team Operations
    teamOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Team' },
        { value: 'getAll', label: 'Get All Teams' },
        { value: 'getMembers', label: 'Get Team Members' }
      ],
      default: 'getAll',
      showIf: { resource: 'team' },
      group: 'operation'
    },
    
    // Message Fields
    teamId: {
      type: 'string',
      label: 'Team ID',
      placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      showIf: { authType: 'oauth' },
      group: 'message'
    },
    
    channelId: {
      type: 'string',
      label: 'Channel ID',
      placeholder: '19:xxxxxxxx@thread.tacv2',
      showIf: { authType: 'oauth' },
      group: 'message'
    },
    
    messageId: {
      type: 'string',
      label: 'Message ID',
      showIf: { resource: 'message', messageOperation: ['reply', 'update', 'delete'] },
      group: 'message'
    },
    
    message: {
      type: 'textarea',
      label: 'Message',
      placeholder: 'Hello from NodeFlow! {{$json.name}}',
      description: 'Message content (supports HTML for webhook)',
      showIf: { resource: 'message', messageOperation: ['send', 'reply', 'update'] },
      group: 'message'
    },
    
    // Adaptive Card
    adaptiveCard: {
      type: 'code',
      label: 'Adaptive Card JSON',
      language: 'json',
      placeholder: '{"type": "AdaptiveCard", "body": [...]}',
      description: 'Adaptive Card JSON payload',
      showIf: { resource: 'message', messageOperation: 'sendCard' },
      group: 'message'
    },
    
    // Message Formatting (Webhook)
    title: {
      type: 'string',
      label: 'Title',
      placeholder: 'Notification Title',
      showIf: { authType: 'webhook' },
      group: 'formatting'
    },
    
    themeColor: {
      type: 'string',
      label: 'Theme Color',
      placeholder: '0076D7',
      description: 'Hex color code without #',
      showIf: { authType: 'webhook' },
      group: 'formatting'
    },
    
    sections: {
      type: 'code',
      label: 'Sections (JSON)',
      language: 'json',
      placeholder: '[{"activityTitle": "Title", "facts": [...]}]',
      description: 'Message card sections',
      showIf: { authType: 'webhook' },
      group: 'formatting'
    },
    
    potentialActions: {
      type: 'code',
      label: 'Actions (JSON)',
      language: 'json',
      placeholder: '[{"@type": "OpenUri", "name": "View", "targets": [...]}]',
      description: 'Actionable buttons',
      showIf: { authType: 'webhook' },
      group: 'formatting'
    },
    
    // Channel Fields
    channelName: {
      type: 'string',
      label: 'Channel Name',
      showIf: { resource: 'channel', channelOperation: ['create', 'update'] },
      group: 'channel'
    },
    
    channelDescription: {
      type: 'string',
      label: 'Description',
      showIf: { resource: 'channel', channelOperation: ['create', 'update'] },
      group: 'channel'
    },
    
    membershipType: {
      type: 'select',
      label: 'Membership Type',
      options: [
        { value: 'standard', label: 'Standard' },
        { value: 'private', label: 'Private' },
        { value: 'shared', label: 'Shared' }
      ],
      default: 'standard',
      showIf: { resource: 'channel', channelOperation: 'create' },
      group: 'channel'
    },
    
    // Chat Fields
    chatId: {
      type: 'string',
      label: 'Chat ID',
      showIf: { resource: 'chat', chatOperation: ['get', 'sendMessage'] },
      group: 'chat'
    },
    
    chatType: {
      type: 'select',
      label: 'Chat Type',
      options: [
        { value: 'oneOnOne', label: 'One on One' },
        { value: 'group', label: 'Group' }
      ],
      default: 'oneOnOne',
      showIf: { resource: 'chat', chatOperation: 'create' },
      group: 'chat'
    },
    
    members: {
      type: 'string',
      label: 'Members',
      placeholder: 'user1@domain.com,user2@domain.com',
      description: 'Comma-separated email addresses',
      showIf: { resource: 'chat', chatOperation: 'create' },
      group: 'chat'
    },
    
    // Mentions
    mentionUsers: {
      type: 'string',
      label: 'Mention Users',
      placeholder: 'user@domain.com',
      description: 'Comma-separated emails to mention',
      showIf: { resource: 'message', messageOperation: ['send', 'reply'] },
      group: 'mentions'
    },
    
    // Pagination
    limit: {
      type: 'number',
      label: 'Limit',
      default: 50,
      min: 1,
      max: 100,
      group: 'pagination'
    },
    
    // Common
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'message', label: 'Message', defaultOpen: true },
    { id: 'formatting', label: 'Formatting', defaultOpen: false },
    { id: 'channel', label: 'Channel', defaultOpen: true },
    { id: 'chat', label: 'Chat', defaultOpen: true },
    { id: 'mentions', label: 'Mentions', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Send Webhook Message',
      config: {
        authType: 'webhook',
        resource: 'message',
        messageOperation: 'send',
        message: 'Hello from NodeFlow!',
        title: 'Notification',
        themeColor: '0076D7'
      }
    },
    {
      name: 'Send Adaptive Card',
      config: {
        authType: 'webhook',
        resource: 'message',
        messageOperation: 'sendCard',
        adaptiveCard: '{"type":"AdaptiveCard","$schema":"http://adaptivecards.io/schemas/adaptive-card.json","version":"1.4","body":[{"type":"TextBlock","text":"Hello!","weight":"Bolder"}]}'
      }
    }
  ]
};

export default microsoftTeamsSchema;
