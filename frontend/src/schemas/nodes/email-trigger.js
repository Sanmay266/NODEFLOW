const emailTriggerSchema = {
  type: 'email-trigger',
  category: 'triggers',
  name: 'Email Trigger',
  description: 'Trigger workflow when emails are received',
  icon: '📧',
  color: '#059669',
  isTrigger: true,
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Email', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    host: {
      type: 'string',
      label: 'IMAP Host',
      required: true,
      default: 'imap.gmail.com'
    },
    username: {
      type: 'string',
      label: 'Email Address',
      required: true,
      placeholder: 'your-email@gmail.com'
    },
    password: {
      type: 'password',
      label: 'Password / App Password',
      required: true
    },
    mailbox: {
      type: 'select',
      label: 'Mailbox',
      options: ['INBOX', 'SENT', 'DRAFTS'],
      default: 'INBOX'
    },
    fromFilter: {
      type: 'string',
      label: 'From Filter',
      placeholder: 'sender@example.com'
    }
  },
  
  groups: [
    { id: 'connection', label: 'Connection', defaultOpen: true },
    { id: 'filters', label: 'Filters', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Gmail IMAP',
      config: { host: 'imap.gmail.com', mailbox: 'INBOX' }
    }
  ]
};

export default emailTriggerSchema;