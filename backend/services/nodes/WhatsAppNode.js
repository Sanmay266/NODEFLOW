/**
 * WhatsApp Node
 * Send messages via WhatsApp Business API or third-party services
 */

const ActionNode = require('../ActionNode');
// node-fetch v3 is ESM-only, use dynamic import
let _fetch;
const getFetch = async () => {
  if (!_fetch) _fetch = (await import('node-fetch')).default;
  return _fetch;
};

class WhatsAppNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.provider = config.provider || 'twilio'; // twilio, whatsapp-business, green-api
    this.apiKey = config.apiKey || '';
    this.apiSecret = config.apiSecret || '';
    this.phoneNumberId = config.phoneNumberId || '';
    this.fromNumber = config.fromNumber || '';
    this.toNumber = config.toNumber || '';

    // Message content
    this.messageType = config.messageType || 'text'; // text, template, media
    this.message = config.message || '';
    this.templateName = config.templateName || '';
    this.templateLanguage = config.templateLanguage || 'en';
    this.templateParameters = config.templateParameters || [];
    this.mediaUrl = config.mediaUrl || '';
    this.mediaType = config.mediaType || 'image'; // image, document, audio, video

    // Statistics
    this.messagesSent = 0;
    this.messagesDelivered = 0;
    this.messagesFailed = 0;

    // Provider configurations
    this.providerConfigs = {
      twilio: {
        baseUrl: 'https://api.twilio.com/2010-04-01',
        authType: 'basic',
      },
      'whatsapp-business': {
        baseUrl: 'https://graph.facebook.com/v18.0',
        authType: 'bearer',
      },
      'green-api': {
        baseUrl: 'https://api.green-api.com',
        authType: 'query',
      },
    };
  }

  async performExecution(inputs, context) {

    // Extract input data using standardized method from ActionNode
    const inputData = this.extractInputData(inputs);

    // Try to get credentials from credential service first
    let apiKey = this.apiKey;
    let apiSecret = this.apiSecret;
    let fromNumber = this.fromNumber;
    let phoneNumberId = this.phoneNumberId;

    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data) {
      if (credentials.data.provider && !this.config.provider) {
        this.provider = credentials.data.provider;
      }
      apiKey = credentials.data.apiKey || credentials.data.token || apiKey;
      apiSecret = credentials.data.apiSecret || credentials.data.authToken || apiSecret;
      fromNumber = credentials.data.fromNumber || fromNumber;
      phoneNumberId = credentials.data.phoneNumberId || phoneNumberId;
    }

    if (!apiKey) {
      throw this.createStructuredError(
        'MISSING_CREDENTIALS',
        'API key is required',
        'WhatsApp API credentials are missing. Please configure your API key in the node settings or credential manager.',
        false,
        { provider: this.provider }
      );
    }

    // Allow toNumber from input data
    const toNumber = inputData.toNumber || this.toNumber;
    if (!toNumber) {
      throw this.createStructuredError(
        'MISSING_RECIPIENT',
        'Recipient phone number is required',
        'Please provide a recipient phone number in the format +1234567890',
        false,
        { provider: this.provider }
      );
    }

    try {
      // Process dynamic content
      const processedContent = await this.processContent(inputs, context, fromNumber);
      processedContent.toNumber = this.processTemplate(toNumber, inputs, context);

      // Send WhatsApp message based on provider
      const result = await this.sendWhatsAppMessage(processedContent, inputData, context, apiKey, apiSecret, phoneNumberId);

      this.messagesSent++;
      this.messagesDelivered++;

      this.logger.log('WhatsApp message sent successfully', {
        provider: this.provider,
        messageType: this.messageType,
        to: processedContent.toNumber,
        messageId: result.messageId,
      });

      return {
        success: true,
        provider: this.provider,
        messageType: this.messageType,
        to: processedContent.toNumber,
        messageId: result.messageId,
        status: result.status,
        result,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      this.messagesSent++;
      this.messagesFailed++;

      this.logger.error('WhatsApp message failed', error);

      // If already a structured error, rethrow
      if (error.errorCode) {
        throw error;
      }

      // Convert to structured error
      throw this.createStructuredError(
        'MESSAGE_SEND_FAILED',
        `WhatsApp message failed: ${error.message}`,
        'Failed to send WhatsApp message. Check your credentials, phone number format, and provider settings.',
        true, // Retryable
        {
          provider: this.provider,
          messageType: this.messageType,
          originalError: error.message
        }
      );
    }
  }

  /**
   * Create a structured error with proper categorization
   */
  createStructuredError(errorCode, message, userMessage, retryable, debugInfo = {}) {
    const error = new Error(message);
    error.errorCode = errorCode;
    error.userMessage = userMessage;
    error.retryable = retryable;
    error.debugInfo = debugInfo;
    error.timestamp = new Date().toISOString();
    error.nodeId = this.id;
    error.nodeType = this.type;
    return error;
  }

  async processContent(inputs, context, fromNumberOverride) {
    return {
      message: this.processTemplate(this.message, inputs, context),
      toNumber: this.processTemplate(this.toNumber, inputs, context),
      fromNumber: this.processTemplate(fromNumberOverride, inputs, context),
      mediaUrl: this.processTemplate(this.mediaUrl, inputs, context),
      templateParameters: this.templateParameters.map(param =>
        this.processTemplate(param, inputs, context),
      ),
    };
  }

  async sendWhatsAppMessage(content, inputData, context, apiKey, apiSecret, phoneNumberId) {
    switch (this.provider) {
      case 'twilio':
        return await this.sendViaTwilio(content, apiKey, apiSecret);
      case 'whatsapp-business':
        return await this.sendViaWhatsAppBusiness(content, apiKey, phoneNumberId);
      case 'green-api':
        return await this.sendViaGreenAPI(content, apiKey, apiSecret);
      default:
        throw this.createStructuredError(
          'UNSUPPORTED_PROVIDER',
          `Unsupported WhatsApp provider: ${this.provider}`,
          `The provider '${this.provider}' is not supported. Valid providers are: twilio, whatsapp-business, green-api`,
          false,
          { provider: this.provider }
        );
    }
  }

  async sendViaTwilio(content, apiKey, apiSecret) {
    const config = this.providerConfigs.twilio;
    const accountSid = apiKey;
    const authToken = apiSecret;

    const url = `${config.baseUrl}/Accounts/${accountSid}/Messages.json`;

    let body;
    const from = `whatsapp:${content.fromNumber}`;
    const to = `whatsapp:${content.toNumber}`;

    if (this.messageType === 'text') {
      body = new URLSearchParams({
        From: from,
        To: to,
        Body: content.message,
      });
    } else if (this.messageType === 'media') {
      body = new URLSearchParams({
        From: from,
        To: to,
        Body: content.message || '',
        MediaUrl: content.mediaUrl,
      });
    } else if (this.messageType === 'template') {
      // Twilio template format
      body = new URLSearchParams({
        From: from,
        To: to,
        ContentSid: this.templateName,
        ContentVariables: JSON.stringify(
          content.templateParameters.reduce((acc, param, index) => {
            acc[`${index + 1}`] = param;
            return acc;
          }, {}),
        ),
      });
    }

    const fetch = await getFetch();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.code || response.status;
      const isRetryable = response.status >= 500 || response.status === 429;

      throw this.createStructuredError(
        errorCode === 429 ? 'RATE_LIMIT_EXCEEDED' : 'TWILIO_API_ERROR',
        responseData.message || `HTTP ${response.status}: ${response.statusText}`,
        errorCode === 429
          ? 'Rate limit exceeded. Please wait before sending more messages.'
          : `Twilio API error: ${responseData.message || response.statusText}. Check your credentials and phone number format.`,
        isRetryable,
        {
          provider: 'twilio',
          statusCode: response.status,
          errorCode,
          twilioError: responseData
        }
      );
    }

    return {
      messageId: responseData.sid,
      status: responseData.status,
      provider: 'twilio',
    };
  }

  async sendViaWhatsAppBusiness(content, apiKey) {
    const config = this.providerConfigs['whatsapp-business'];
    const url = `${config.baseUrl}/${this.phoneNumberId}/messages`;

    let payload;

    if (this.messageType === 'text') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: 'text',
        text: {
          preview_url: this.previewUrl || false,
          body: content.message,
        },
      };
    } else if (this.messageType === 'template') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: 'template',
        template: {
          name: this.templateName,
          language: {
            code: this.templateLanguage,
          },
          components: [
            {
              type: 'body',
              parameters: content.templateParameters.map(param => ({
                type: 'text',
                text: param,
              })),
            },
          ],
        },
      };
    } else if (this.messageType === 'media') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: this.mediaType,
        [this.mediaType]: {
          link: content.mediaUrl,
          caption: content.message || '',
        },
      };
    } else if (this.messageType === 'location') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: 'location',
        location: {
          latitude: content.latitude,
          longitude: content.longitude,
          name: content.locationName || '',
          address: content.locationAddress || '',
        },
      };
    } else if (this.messageType === 'contacts') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: 'contacts',
        contacts: content.contacts,
      };
    } else if (this.messageType === 'interactive') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: 'interactive',
        interactive: content.interactive,
      };
    } else if (this.messageType === 'reaction') {
      payload = {
        messaging_product: 'whatsapp',
        to: content.toNumber,
        type: 'reaction',
        reaction: {
          message_id: content.messageId,
          emoji: content.emoji,
        },
      };
    }

    const fetch = await getFetch();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || response.status;
      const isRetryable = response.status >= 500 || response.status === 429;

      throw this.createStructuredError(
        errorCode === 429 ? 'RATE_LIMIT_EXCEEDED' : 'WHATSAPP_BUSINESS_API_ERROR',
        responseData.error?.message || `HTTP ${response.status}: ${response.statusText}`,
        errorCode === 429
          ? 'Rate limit exceeded. Please wait before sending more messages.'
          : `WhatsApp Business API error: ${responseData.error?.message || response.statusText}. Check your phone number ID and message format.`,
        isRetryable,
        {
          provider: 'whatsapp-business',
          statusCode: response.status,
          errorCode,
          whatsappError: responseData.error
        }
      );
    }

    return {
      messageId: responseData.messages[0].id,
      status: 'sent',
      provider: 'whatsapp-business',
    };
  }

  async sendViaGreenAPI(content, apiKey, apiSecret) {
    const config = this.providerConfigs['green-api'];
    const instanceId = apiKey;
    const apiToken = apiSecret;

    let endpoint;
    let payload;

    if (this.messageType === 'text') {
      endpoint = 'sendMessage';
      payload = {
        chatId: `${content.toNumber}@c.us`,
        message: content.message,
      };
    } else if (this.messageType === 'media') {
      endpoint = 'sendFileByUrl';
      payload = {
        chatId: `${content.toNumber}@c.us`,
        urlFile: content.mediaUrl,
        fileName: 'media',
        caption: content.message || '',
      };
    }

    const url = `${config.baseUrl}/waInstance${instanceId}/${endpoint}/${apiToken}`;

    const fetch = await getFetch();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseData = await response.json();

    if (!response.ok || responseData.error) {
      const isRetryable = response.status >= 500 || response.status === 429;

      throw this.createStructuredError(
        response.status === 429 ? 'RATE_LIMIT_EXCEEDED' : 'GREEN_API_ERROR',
        responseData.error || `HTTP ${response.status}: ${response.statusText}`,
        response.status === 429
          ? 'Rate limit exceeded. Please wait before sending more messages.'
          : `Green API error: ${responseData.error || response.statusText}. Check your instance ID and API token.`,
        isRetryable,
        {
          provider: 'green-api',
          statusCode: response.status,
          greenApiError: responseData.error
        }
      );
    }

    return {
      messageId: responseData.idMessage,
      status: 'sent',
      provider: 'green-api',
    };
  }

  // Note: processTemplate and getNestedValue are inherited from ActionNode

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'WhatsApp',
      description: 'Send messages via WhatsApp Business API',
      icon: '💬',
      color: '#25D366',
      category: 'messaging',
      outputs: [
        {
          id: 'success',
          name: 'Success',
          type: 'object',
        },
        {
          id: 'error',
          name: 'Error',
          type: 'error',
        },
      ],
      configSchema: {
        credentialId: {
          type: 'credential',
          label: 'WhatsApp Credentials',
          required: false,
          provider: 'whatsapp',
          group: 'authentication'
        },
        provider: {
          type: 'select',
          label: 'Provider',
          options: [
            { value: 'twilio', label: 'Twilio' },
            { value: 'whatsapp-business', label: 'WhatsApp Business API' },
            { value: 'green-api', label: 'Green API' },
          ],
          default: 'twilio',
        },
        apiKey: {
          type: 'password',
          label: 'API Key / Account SID',
          required: true,
          description: 'API credentials from your provider',
        },
        apiSecret: {
          type: 'password',
          label: 'API Secret / Auth Token',
          description: 'API secret (required for some providers)',
        },
        phoneNumberId: {
          type: 'string',
          label: 'Phone Number ID',
          showIf: { provider: 'whatsapp-business' },
          description: 'WhatsApp Business phone number ID',
        },
        fromNumber: {
          type: 'string',
          label: 'From Number',
          placeholder: '+1234567890',
          showIf: { provider: 'twilio' },
          description: 'Your WhatsApp Business number',
        },
        toNumber: {
          type: 'string',
          label: 'To Number',
          required: true,
          placeholder: '+1234567890',
          description: 'Recipient phone number with country code',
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
            { value: 'reaction', label: 'Reaction' },
          ],
          default: 'text',
        },
        message: {
          type: 'textarea',
          label: 'Message',
          placeholder: 'Hello {{inputs.name}}!',
          showIf: { messageType: ['text', 'media'] },
        },
        templateName: {
          type: 'string',
          label: 'Template Name',
          showIf: { messageType: 'template' },
          description: 'Approved WhatsApp template name',
        },
        templateLanguage: {
          type: 'string',
          label: 'Template Language',
          default: 'en',
          showIf: { messageType: 'template' },
        },
        templateParameters: {
          type: 'array',
          label: 'Template Parameters',
          items: { type: 'string' },
          showIf: { messageType: 'template' },
        },
        mediaUrl: {
          type: 'string',
          label: 'Media URL',
          placeholder: 'https://example.com/image.jpg',
          showIf: { messageType: 'media' },
        },
        mediaType: {
          type: 'select',
          label: 'Media Type',
          options: [
            { value: 'image', label: 'Image' },
            { value: 'document', label: 'Document' },
            { value: 'audio', label: 'Audio' },
            { value: 'video', label: 'Video' },
          ],
          default: 'image',
          showIf: { messageType: 'media' },
        },
      },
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
  }

  validateConfig(config) {
    if (!config.apiKey) {
      throw new Error('API key is required');
    }

    if (!config.toNumber) {
      throw new Error('Recipient phone number is required');
    }

    if (config.provider === 'twilio' && !config.fromNumber) {
      throw new Error('From number is required for Twilio');
    }

    if (config.provider === 'whatsapp-business' && !config.phoneNumberId) {
      throw new Error('Phone Number ID is required for WhatsApp Business API');
    }

    if (config.messageType === 'text' && !config.message) {
      throw new Error('Message is required for text messages');
    }

    if (config.messageType === 'template' && !config.templateName) {
      throw new Error('Template name is required for template messages');
    }

    if (config.messageType === 'media' && !config.mediaUrl) {
      throw new Error('Media URL is required for media messages');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      provider: this.provider,
      messageType: this.messageType,
      messagesSent: this.messagesSent,
      messagesDelivered: this.messagesDelivered,
      messagesFailed: this.messagesFailed,
      deliveryRate: this.messagesSent > 0 ?
        ((this.messagesDelivered / this.messagesSent) * 100).toFixed(1) + '%' : '0%',
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      messagesSent: this.messagesSent,
      messagesDelivered: this.messagesDelivered,
      messagesFailed: this.messagesFailed,
    };
  }
}

module.exports = WhatsAppNode;
