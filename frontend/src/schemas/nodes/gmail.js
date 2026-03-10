import { COMMON_FIELDS } from '../common-fields.js';

const gmailSchema = {
  type: 'gmail',
  category: 'integrations',
  name: 'Gmail',
  description: 'Send, read, and manage Gmail messages',
  icon: '📧',
  color: '#EA4335',
  hasErrorPort: true,
  credentialType: 'google',

  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],

  configSchema: {
    credentialId: {
      type: 'credential',
      label: 'Credential',
      required: true,
      provider: 'google',
      scope: 'full'
    },
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'send', label: 'Send Email' },
        { value: 'reply', label: 'Reply to Email' },
        { value: 'list', label: 'List Messages' },
        { value: 'get', label: 'Get Message' },
        { value: 'search', label: 'Search Messages' },
        { value: 'markRead', label: 'Mark as Read' },
        { value: 'markUnread', label: 'Mark as Unread' },
        { value: 'trash', label: 'Trash Message' },
        { value: 'addLabel', label: 'Add Label' },
        { value: 'removeLabel', label: 'Remove Label' },
        { value: 'getLabels', label: 'List Labels' }
      ],
      default: 'send'
    },

    // Send / Reply
    to: {
      type: 'string',
      label: 'To',
      placeholder: 'recipient@example.com',
      showIf: { operation: 'send' },
      required: (config) => config.operation === 'send'
    },
    cc: {
      type: 'string',
      label: 'CC',
      showIf: { operation: 'send' }
    },
    bcc: {
      type: 'string',
      label: 'BCC',
      showIf: { operation: 'send' }
    },
    subject: {
      type: 'string',
      label: 'Subject',
      showIf: { operation: 'send' },
      required: (config) => config.operation === 'send'
    },
    body: {
      type: 'textarea',
      label: 'Body',
      showIf: { operation: ['send', 'reply'] },
      required: (config) => ['send', 'reply'].includes(config.operation)
    },
    bodyType: {
      type: 'select',
      label: 'Body Type',
      options: ['text', 'html'],
      default: 'text',
      showIf: { operation: ['send', 'reply'] }
    },

    // Get / Modify
    messageId: {
      type: 'string',
      label: 'Message ID',
      showIf: { operation: ['get', 'reply', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel'] },
      required: (config) => ['get', 'reply', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel'].includes(config.operation)
    },

    // List / Search
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'from:example@gmail.com subject:important',
      showIf: { operation: 'search' },
      required: (config) => config.operation === 'search'
    },
    maxResults: {
      type: 'number',
      label: 'Max Results',
      default: 10,
      showIf: { operation: ['list', 'search'] }
    },

    // Labels
    labelName: {
      type: 'string',
      label: 'Label Name',
      showIf: { operation: ['addLabel', 'removeLabel'] },
      required: (config) => ['addLabel', 'removeLabel'].includes(config.operation)
    },

    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig,
    rateLimitConfig: COMMON_FIELDS.rateLimitConfig
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'email', label: 'Email Details', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],

  examples: [
    {
      name: 'Send Email',
      config: {
        operation: 'send',
        to: 'recipient@example.com',
        subject: 'Hello from NodeFlow',
        body: 'This is a test email.'
      }
    },
    {
      name: 'List Emails',
      config: {
        operation: 'list',
        maxResults: 5
      }
    }
  ]
};

export default gmailSchema;