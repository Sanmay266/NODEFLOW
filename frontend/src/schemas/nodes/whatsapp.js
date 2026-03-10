import { COMMON_FIELDS } from '../common-fields.js';

const whatsappSchema = {
  type: 'whatsapp',
  category: 'messaging',
  name: 'WhatsApp',
  description: 'Send messages via WhatsApp Business API with templates and media',
  icon: '💬',
  color: '#25D366',
  hasErrorPort: true,
  credentialType: 'whatsapp',

  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],

  configSchema: {
    credentialId: {
      type: 'credential',
      label: 'WhatsApp Credential',
      provider: 'whatsapp',
      required: false,
      group: 'authentication'
    },
    provider: {
      type: 'select',
      label: 'Provider',
      options: [
        { value: 'twilio', label: 'Twilio' },
        { value: 'whatsapp-business', label: 'WhatsApp Business API' },
        { value: 'green-api', label: 'Green API' }
      ],
      default: 'twilio'
    },
    apiKey: {
      type: 'password',
      label: 'API Key / Account SID',
      required: true,
      description: 'API credentials from your provider'
    },
    apiSecret: {
      type: 'password',
      label: 'API Secret / Auth Token',
      description: 'API secret (required for some providers)'
    },
    phoneNumberId: {
      type: 'string',
      label: 'Phone Number ID',
      showIf: { provider: 'whatsapp-business' },
      description: 'WhatsApp Business phone number ID'
    },
    fromNumber: {
      type: 'string',
      label: 'From Number',
      placeholder: '+1234567890',
      showIf: { provider: 'twilio' },
      description: 'Your WhatsApp Business number'
    },
    toNumber: {
      type: 'string',
      label: 'To Number',
      required: true,
      placeholder: '+14155552671',
      description: 'Recipient phone number with country code (E.164 format). Must include + and country code. Example: +14155552671 for US, +442071234567 for UK'
    },
    messageType: {
      type: 'select',
      label: 'Message Type',
      options: [
        { value: 'text', label: 'Text Message' },
        { value: 'template', label: 'Template Message' },
        { value: 'media', label: 'Media Message' },
        { value: 'location', label: 'Location' },
        { value: 'contacts', label: 'Contacts' },
        { value: 'interactive', label: 'Interactive (Buttons/List)' },
        { value: 'reaction', label: 'Reaction' }
      ],
      default: 'text'
    },
    message: {
      type: 'textarea',
      label: 'Message',
      placeholder: 'Hello {{$json.name}}! Your order #{{$json.orderId}} has been confirmed.',
      description: 'Message text. Supports expressions for dynamic content. Max 4096 characters.',
      showIf: { messageType: ['text', 'media'] }
    },
    templateName: {
      type: 'string',
      label: 'Template Name',
      showIf: { messageType: 'template' },
      description: 'Approved WhatsApp template name'
    },
    templateLanguage: {
      type: 'string',
      label: 'Template Language',
      default: 'en',
      showIf: { messageType: 'template' }
    },
    templateParameters: {
      type: 'array',
      label: 'Template Parameters',
      items: { type: 'string' },
      showIf: { messageType: 'template' }
    },
    mediaUrl: {
      type: 'string',
      label: 'Media URL',
      placeholder: 'https://example.com/image.jpg',
      showIf: { messageType: 'media' }
    },
    mediaType: {
      type: 'select',
      label: 'Media Type',
      options: [
        { value: 'image', label: 'Image' },
        { value: 'document', label: 'Document' },
        { value: 'audio', label: 'Audio' },
        { value: 'video', label: 'Video' }
      ],
      default: 'image',
      showIf: { messageType: 'media' }
    },
    latitude: {
      type: 'number',
      label: 'Latitude',
      showIf: { messageType: 'location' }
    },
    longitude: {
      type: 'number',
      label: 'Longitude',
      showIf: { messageType: 'location' }
    },
    locationName: {
      type: 'string',
      label: 'Location Name',
      showIf: { messageType: 'location' }
    },
    locationAddress: {
      type: 'string',
      label: 'Location Address',
      showIf: { messageType: 'location' }
    },
    contacts: {
      type: 'json',
      label: 'Contacts',
      placeholder: '[{"name": {"formatted_name": "John Doe"}, "phones": [{"phone": "+1234567890"}]}]',
      showIf: { messageType: 'contacts' }
    },
    interactive: {
      type: 'json',
      label: 'Interactive Content',
      placeholder: '{"type": "button", "body": {"text": "Choose"}, "action": {"buttons": [{"type": "reply", "reply": {"id": "1", "title": "Yes"}}]}}',
      showIf: { messageType: 'interactive' },
      description: 'Interactive buttons or list configuration'
    },
    messageId: {
      type: 'string',
      label: 'Message ID',
      showIf: { messageType: 'reaction' },
      description: 'ID of message to react to'
    },
    emoji: {
      type: 'string',
      label: 'Emoji',
      placeholder: '👍',
      showIf: { messageType: 'reaction' }
    },
    previewUrl: {
      type: 'boolean',
      label: 'Preview URL',
      default: false,
      showIf: { messageType: 'text' },
      description: 'Enable URL preview in message'
    },
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'recipient', label: 'Recipient', defaultOpen: true },
    { id: 'message', label: 'Message', defaultOpen: true },
    { id: 'template', label: 'Template', defaultOpen: true },
    { id: 'media', label: 'Media', defaultOpen: true },
    { id: 'location', label: 'Location', defaultOpen: true },
    { id: 'interactive', label: 'Interactive', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],

  examples: [
    {
      name: 'Send Text Message',
      config: {
        provider: 'whatsapp-business',
        messageType: 'text',
        toNumber: '+1234567890',
        message: 'Hello from NodeFlow!'
      }
    },
    {
      name: 'Send Template Message',
      config: {
        provider: 'whatsapp-business',
        messageType: 'template',
        toNumber: '+1234567890',
        templateName: 'order_confirmation',
        templateLanguage: 'en',
        templateParameters: '["John", "12345", "$99.99"]'
      }
    },
    {
      name: 'Send Image',
      config: {
        provider: 'whatsapp-business',
        messageType: 'media',
        toNumber: '+1234567890',
        mediaType: 'image',
        mediaUrl: 'https://example.com/product.jpg',
        message: 'Check out our new product!'
      }
    },
    {
      name: 'Send Interactive Buttons',
      config: {
        provider: 'whatsapp-business',
        messageType: 'interactive',
        toNumber: '+1234567890',
        interactive: '{"type": "button", "body": {"text": "Would you like to proceed?"}, "action": {"buttons": [{"type": "reply", "reply": {"id": "yes", "title": "Yes"}}, {"type": "reply", "reply": {"id": "no", "title": "No"}}]}}'
      }
    }
  ],

  credentials: {
    type: 'whatsapp',
    fields: [
      {
        name: 'provider',
        type: 'select',
        label: 'Provider',
        options: [
          { value: 'twilio', label: 'Twilio' },
          { value: 'whatsapp-business', label: 'WhatsApp Business API' },
          { value: 'green-api', label: 'Green API' }
        ],
        default: 'twilio',
        required: true
      },
      {
        name: 'apiKey',
        type: 'password',
        label: 'API Key / Account SID',
        required: true,
        placeholder: 'Enter API Key'
      },
      {
        name: 'apiSecret',
        type: 'password',
        label: 'API Secret / Auth Token',
        required: false,
        placeholder: 'Enter API Secret'
      },
      {
        name: 'fromNumber',
        type: 'string',
        label: 'From Number (Twilio)',
        required: false,
        placeholder: '+1234567890'
      },
      {
        name: 'phoneNumberId',
        type: 'string',
        label: 'Phone Number ID (WA Business)',
        required: false,
        placeholder: 'Enter Phone Number ID'
      }
    ]
  }
};

export default whatsappSchema;
