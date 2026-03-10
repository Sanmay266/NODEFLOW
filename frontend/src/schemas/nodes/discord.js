/**
 * Discord Node Schema - Rich Webhook + Embed Support
 * Matches backend DiscordNode capabilities and n8n-style options
 */
import { COMMON_FIELDS } from '../common-fields.js';

const discordSchema = {
  type: 'discord',
  category: 'messaging',
  name: 'Discord',
  description: 'Send rich messages and embeds to Discord channels via webhooks',
  icon: '🎮',
  color: '#5865F2',
  
  hasErrorPort: true,
  credentialType: 'discord',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'discord',
      label: 'Connect Credential',
      description: 'Select your saved discord credential',
      required: false
    },
    webhookUrl: {
      type: 'password',
      label: 'Webhook URL',
      required: true,
      placeholder: 'https://discord.com/api/webhooks/...',
      description: 'Discord webhook URL (or use credential)'
    },
    
    content: {
      type: 'textarea',
      label: 'Message Content',
      required: true,
      placeholder: 'Hello from NodeFlow! {{$json.username}}',
      description: 'Plain text content of the message'
    },
    
    username: {
      type: 'string',
      label: 'Username Override',
      placeholder: 'Bot Name',
      description: 'Override the default webhook username'
    },
    
    avatarUrl: {
      type: 'string',
      label: 'Avatar URL',
      placeholder: 'https://example.com/avatar.png',
      description: 'URL of the avatar image for this message'
    },
    
    embedTitle: {
      type: 'string',
      label: 'Embed Title',
      placeholder: 'Optional embed title'
    },
    
    embedDescription: {
      type: 'textarea',
      label: 'Embed Description',
      placeholder: 'Optional embed description'
    },
    
    embedColor: {
      type: 'string',
      label: 'Embed Color',
      placeholder: '#5865F2',
      description: 'Hex color code for embed sidebar',
      default: '#5865F2'
    },
    
    embedUrl: {
      type: 'string',
      label: 'Embed URL',
      placeholder: 'https://example.com'
    },
    
    embedThumbnail: {
      type: 'string',
      label: 'Embed Thumbnail URL',
      placeholder: 'https://example.com/thumb.png'
    },
    
    embedImage: {
      type: 'string',
      label: 'Embed Image URL',
      placeholder: 'https://example.com/image.png'
    },
    
    // Advanced: send fully custom embeds from JSON
    embedsJson: {
      type: 'code',
      label: 'Embeds (JSON)',
      language: 'json',
      placeholder: '[{"title": "Title", "description": "Description"}]',
      description: 'Optional raw embeds array. Overrides embedTitle/Description fields when provided.'
    },
    
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig,
    rateLimitConfig: COMMON_FIELDS.rateLimitConfig
  },
  
  groups: [
    { id: 'message', label: 'Message', defaultOpen: true },
    { id: 'embed', label: 'Embed', defaultOpen: false },
    { id: 'advanced', label: 'Advanced', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Simple Message',
      config: {
        content: 'Hello from NodeFlow!'
      }
    },
    {
      name: 'Message with Embed',
      config: {
        content: 'Deployment finished',
        embedTitle: 'Deployment Status',
        embedDescription: '✅ Production deploy succeeded',
        embedColor: '#22c55e'
      }
    }
  ]
};

export default discordSchema;
