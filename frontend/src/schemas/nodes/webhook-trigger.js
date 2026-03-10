const webhookTriggerSchema = {
  type: 'webhook-trigger',
  category: 'triggers',
  name: 'Webhook Trigger',
  description: 'Trigger workflow when HTTP request is received',
  icon: '🔗',
  color: '#059669',
  isTrigger: true,
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Request', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    webhookUrl: {
      type: 'webhookUrl',
      label: 'Webhook URL',
      description: 'Send requests to this URL to trigger the workflow',
      readOnly: true,
      copyable: true
    },
    webhookId: {
      type: 'string',
      label: 'Webhook ID',
      description: 'Unique identifier for this webhook',
      readOnly: true,
      hidden: true
    },
    path: {
      type: 'string',
      label: 'Custom Path (optional)',
      placeholder: '/my-webhook',
      description: 'Add a custom path suffix to the webhook URL (coming soon)',
      disabled: true
    },
    allowedMethods: {
      type: 'multiselect',
      label: 'Allowed Methods',
      options: [
        { value: 'GET', label: 'GET' },
        { value: 'POST', label: 'POST' },
        { value: 'PUT', label: 'PUT' },
        { value: 'PATCH', label: 'PATCH' },
        { value: 'DELETE', label: 'DELETE' }
      ],
      default: ['POST']
    },
    responseMode: {
      type: 'select',
      label: 'Response Mode',
      options: [
        { value: 'immediate', label: 'Respond Immediately' },
        { value: 'lastNode', label: 'Wait for Workflow Completion' }
      ],
      default: 'immediate',
      description: 'When to send the HTTP response back to the caller'
    },
    authentication: {
      type: 'select',
      label: 'Authentication',
      options: [
        { value: 'none', label: 'None (Public)' },
        { value: 'header', label: 'Header Token' },
        { value: 'basic', label: 'Basic Auth' },
        { value: 'signature', label: 'Webhook Signature' }
      ],
      default: 'none'
    },
    authToken: {
      type: 'password',
      label: 'Auth Token',
      placeholder: 'Enter secret token',
      showIf: { authentication: 'header' }
    },
    basicUsername: {
      type: 'string',
      label: 'Username',
      showIf: { authentication: 'basic' }
    },
    basicPassword: {
      type: 'password',
      label: 'Password',
      showIf: { authentication: 'basic' }
    },
    signatureProvider: {
      type: 'select',
      label: 'Signature Provider',
      options: [
        { value: 'github', label: 'GitHub' },
        { value: 'stripe', label: 'Stripe' },
        { value: 'slack', label: 'Slack' },
        { value: 'shopify', label: 'Shopify' },
        { value: 'custom', label: 'Custom HMAC' }
      ],
      showIf: { authentication: 'signature' }
    },
    signatureSecret: {
      type: 'password',
      label: 'Webhook Secret',
      placeholder: 'Enter webhook signing secret',
      showIf: { authentication: 'signature' }
    }
  },
  
  groups: [
    { id: 'webhook', label: 'Webhook', defaultOpen: true },
    { id: 'authentication', label: 'Authentication', defaultOpen: false },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Public Webhook',
      config: { allowedMethods: ['POST'], responseMode: 'immediate', authentication: 'none' }
    },
    {
      name: 'GitHub Webhook',
      config: { allowedMethods: ['POST'], authentication: 'signature', signatureProvider: 'github' }
    }
  ]
};

export default webhookTriggerSchema;
