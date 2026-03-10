/**
 * Telegram Node
 * Send messages, photos, documents via Telegram Bot API
 */

const ActionNode = require('../ActionNode');

// Dynamic import for node-fetch (ESM)
let fetch;

class TelegramNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.botToken = config.botToken || '';
    this.chatId = config.chatId || '';
    this.action = config.action || 'sendMessage'; // sendMessage, sendPhoto, sendDocument, etc.
    this.parseMode = config.parseMode || 'HTML'; // HTML, Markdown, MarkdownV2
    this.disableWebPagePreview = config.disableWebPagePreview || false;
    this.disableNotification = config.disableNotification || false;
    
    // Message content
    this.message = config.message || '';
    this.photoUrl = config.photoUrl || '';
    this.documentUrl = config.documentUrl || '';
    this.caption = config.caption || '';
    
    // Statistics
    this.messagesSent = 0;
    this.messagesSuccessful = 0;
    this.messagesFailed = 0;
  }

  async ensureFetch() {
    if (!fetch) {
      const nodeFetch = await import('node-fetch');
      fetch = nodeFetch.default;
    }
  }

  async performExecution(inputs, context) {

    await this.ensureFetch();
    
    // Extract input data using standardized method from ActionNode
    const inputData = this.extractInputData(inputs);
    
    // Try to get credentials from credential service first
    let botToken = this.botToken;
    let chatId = this.chatId;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.botToken) {
      botToken = credentials.data.botToken;
    }
    
    if (!botToken) {
      throw new Error('Telegram bot token is required');
    }

    // Allow chatId from input data
    chatId = inputData.chatId || chatId;
    if (!chatId) {
      throw new Error('Chat ID is required');
    }

    // Update API URL with potentially new token
    const apiUrl = `https://api.telegram.org/bot${botToken}`;

    try {
      // Process dynamic content
      const processedContent = await this.processContent(inputs, context, chatId);
      
      // Execute the Telegram action
      const result = await this.executeTelegramAction(processedContent, inputData, context, apiUrl);
      
      this.messagesSent++;
      this.messagesSuccessful++;
      
      this.logger.log(`Telegram ${this.action} sent successfully`, {
        chatId: processedContent.chatId,
        messageId: result.message_id,
      });

      return {
        success: true,
        action: this.action,
        chatId: processedContent.chatId,
        messageId: result.message_id,
        result,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      this.messagesSent++;
      this.messagesFailed++;
      
      this.logger.error('Telegram action failed', error);
      throw new Error(`Telegram ${this.action} failed: ${error.message}`);
    }
  }

  async processContent(inputs, context, chatId) {
    return {
      message: this.processTemplate(this.message, inputs, context),
      photoUrl: this.processTemplate(this.photoUrl, inputs, context),
      documentUrl: this.processTemplate(this.documentUrl, inputs, context),
      caption: this.processTemplate(this.caption, inputs, context),
      chatId: this.processTemplate(chatId, inputs, context),
    };
  }

  async executeTelegramAction(content, inputData, context, apiUrl) {
    const url = `${apiUrl}/${this.action}`;
    
    let payload;
    
    switch (this.action) {
      case 'sendMessage':
        payload = {
          chat_id: content.chatId,
          text: content.message,
          parse_mode: this.parseMode,
          disable_web_page_preview: this.disableWebPagePreview,
          disable_notification: this.disableNotification,
        };
        break;
        
      case 'sendPhoto':
        payload = {
          chat_id: content.chatId,
          photo: content.photoUrl,
          caption: content.caption,
          parse_mode: this.parseMode,
          disable_notification: this.disableNotification,
        };
        break;
        
      case 'sendDocument':
        payload = {
          chat_id: content.chatId,
          document: content.documentUrl,
          caption: content.caption,
          parse_mode: this.parseMode,
          disable_notification: this.disableNotification,
        };
        break;
        
      case 'sendLocation':
        const latitude = inputData.latitude || context.latitude;
        const longitude = inputData.longitude || context.longitude;
        
        if (!latitude || !longitude) {
          throw new Error('Latitude and longitude are required for sendLocation');
        }
        
        payload = {
          chat_id: content.chatId,
          latitude,
          longitude,
          disable_notification: this.disableNotification,
        };
        break;
        
      case 'sendContact':
        const phoneNumber = inputData.phoneNumber || context.phoneNumber;
        const firstName = inputData.firstName || context.firstName;
        
        if (!phoneNumber || !firstName) {
          throw new Error('Phone number and first name are required for sendContact');
        }
        
        payload = {
          chat_id: content.chatId,
          phone_number: phoneNumber,
          first_name: firstName,
          last_name: inputData.lastName || context.lastName || '',
          disable_notification: this.disableNotification,
        };
        break;

      case 'sendAnimation':
        payload = {
          chat_id: content.chatId,
          animation: inputData.animationUrl,
          caption: content.caption,
          parse_mode: this.parseMode,
          disable_notification: this.disableNotification,
        };
        break;

      case 'sendAudio':
        payload = {
          chat_id: content.chatId,
          audio: inputData.audioUrl,
          caption: content.caption,
          parse_mode: this.parseMode,
          disable_notification: this.disableNotification,
        };
        break;

      case 'sendVideo':
        payload = {
          chat_id: content.chatId,
          video: inputData.videoUrl,
          caption: content.caption,
          parse_mode: this.parseMode,
          disable_notification: this.disableNotification,
        };
        break;

      case 'sendSticker':
        payload = {
          chat_id: content.chatId,
          sticker: inputData.stickerUrl,
          disable_notification: this.disableNotification,
        };
        break;

      case 'sendPoll':
        if (!inputData.question || !inputData.options || inputData.options.length < 2) {
          throw new Error('Question and at least 2 options are required for sendPoll');
        }
        payload = {
          chat_id: content.chatId,
          question: inputData.question,
          options: inputData.options,
          is_anonymous: inputData.isAnonymous !== false,
          type: inputData.pollType || 'regular',
          allows_multiple_answers: inputData.allowsMultipleAnswers || false,
          disable_notification: this.disableNotification,
        };
        break;

      case 'editMessageText':
        if (!inputData.messageId) {
          throw new Error('Message ID is required for editMessageText');
        }
        payload = {
          chat_id: content.chatId,
          message_id: inputData.messageId,
          text: content.message,
          parse_mode: this.parseMode,
        };
        break;

      case 'deleteMessage':
        if (!inputData.messageId) {
          throw new Error('Message ID is required for deleteMessage');
        }
        payload = {
          chat_id: content.chatId,
          message_id: inputData.messageId,
        };
        break;

      case 'pinChatMessage':
        if (!inputData.messageId) {
          throw new Error('Message ID is required for pinChatMessage');
        }
        payload = {
          chat_id: content.chatId,
          message_id: inputData.messageId,
          disable_notification: this.disableNotification,
        };
        break;

      case 'unpinChatMessage':
        payload = {
          chat_id: content.chatId,
          message_id: inputData.messageId,
        };
        break;

      case 'getChat':
        payload = {
          chat_id: content.chatId,
        };
        break;

      case 'getChatAdministrators':
        payload = {
          chat_id: content.chatId,
        };
        break;

      case 'getChatMember':
        if (!inputData.userId) {
          throw new Error('User ID is required for getChatMember');
        }
        payload = {
          chat_id: content.chatId,
          user_id: inputData.userId,
        };
        break;

      case 'getChatMemberCount':
        payload = {
          chat_id: content.chatId,
        };
        break;

      case 'leaveChat':
        payload = {
          chat_id: content.chatId,
        };
        break;

      case 'setChatTitle':
        if (!inputData.title) {
          throw new Error('Title is required for setChatTitle');
        }
        payload = {
          chat_id: content.chatId,
          title: inputData.title,
        };
        break;

      case 'setChatDescription':
        payload = {
          chat_id: content.chatId,
          description: inputData.description || '',
        };
        break;

      case 'getFile':
        if (!inputData.fileId) {
          throw new Error('File ID is required for getFile');
        }
        payload = {
          file_id: inputData.fileId,
        };
        break;

      // ===== CALLBACK QUERY OPERATIONS =====
      case 'answerCallbackQuery':
        if (!inputData.callbackQueryId) {
          throw new Error('Callback Query ID is required for answerCallbackQuery');
        }
        payload = {
          callback_query_id: inputData.callbackQueryId,
          text: content.message || inputData.text || '',
          show_alert: inputData.showAlert || false,
          url: inputData.url || undefined,
          cache_time: inputData.cacheTime || 0,
        };
        // Remove undefined values
        Object.keys(payload).forEach(key => payload[key] === undefined && delete payload[key]);
        break;

      // ===== INLINE KEYBOARD MESSAGE OPERATIONS =====
      case 'sendMessageWithInlineKeyboard':
        if (!content.message) {
          throw new Error('Message text is required');
        }
        payload = {
          chat_id: content.chatId,
          text: content.message,
          parse_mode: this.parseMode,
          disable_web_page_preview: this.disableWebPagePreview,
          disable_notification: this.disableNotification,
          reply_markup: this.buildInlineKeyboard(inputData.inlineKeyboard || inputData.buttons),
        };
        break;

      case 'editMessageReplyMarkup':
        payload = {
          chat_id: content.chatId,
          message_id: inputData.messageId,
          reply_markup: inputData.inlineKeyboard ? 
            this.buildInlineKeyboard(inputData.inlineKeyboard) : 
            { inline_keyboard: [] },
        };
        if (inputData.inlineMessageId) {
          delete payload.chat_id;
          delete payload.message_id;
          payload.inline_message_id = inputData.inlineMessageId;
        }
        break;

      case 'answerInlineQuery':
        if (!inputData.inlineQueryId) {
          throw new Error('Inline Query ID is required for answerInlineQuery');
        }
        if (!inputData.results || !Array.isArray(inputData.results)) {
          throw new Error('Results array is required for answerInlineQuery');
        }
        payload = {
          inline_query_id: inputData.inlineQueryId,
          results: inputData.results,
          cache_time: inputData.cacheTime || 300,
          is_personal: inputData.isPersonal || false,
          next_offset: inputData.nextOffset || '',
          switch_pm_text: inputData.switchPmText || undefined,
          switch_pm_parameter: inputData.switchPmParameter || undefined,
        };
        // Remove undefined values
        Object.keys(payload).forEach(key => payload[key] === undefined && delete payload[key]);
        break;

      case 'getUpdates':
        payload = {
          offset: inputData.offset || 0,
          limit: inputData.limit || 100,
          timeout: inputData.timeout || 0,
          allowed_updates: inputData.allowedUpdates || ['message', 'callback_query', 'inline_query'],
        };
        break;

      case 'setWebhook':
        if (!inputData.webhookUrl) {
          throw new Error('Webhook URL is required for setWebhook');
        }
        payload = {
          url: inputData.webhookUrl,
          certificate: inputData.certificate || undefined,
          ip_address: inputData.ipAddress || undefined,
          max_connections: inputData.maxConnections || 40,
          allowed_updates: inputData.allowedUpdates || undefined,
          drop_pending_updates: inputData.dropPendingUpdates || false,
          secret_token: inputData.secretToken || undefined,
        };
        // Remove undefined values
        Object.keys(payload).forEach(key => payload[key] === undefined && delete payload[key]);
        break;

      case 'deleteWebhook':
        payload = {
          drop_pending_updates: inputData.dropPendingUpdates || false,
        };
        break;

      case 'getWebhookInfo':
        payload = {};
        break;
        
      default:
        throw new Error(`Unsupported Telegram action: ${this.action}`);
    }

    // Make API request
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseData = await response.json();

    if (!response.ok || !responseData.ok) {
      throw new Error(responseData.description || `HTTP ${response.status}: ${response.statusText}`);
    }

    return responseData.result;
  }

  // Note: processTemplate and getNestedValue are inherited from ActionNode

  /**
   * Build inline keyboard markup from button configuration
   * @param {Array} buttons - Array of button rows or flat array of buttons
   * @returns {Object} Telegram inline keyboard markup
   */
  buildInlineKeyboard(buttons) {
    if (!buttons || !Array.isArray(buttons)) {
      return { inline_keyboard: [] };
    }

    // Check if it's already in row format [[button, button], [button]]
    const isRowFormat = buttons.length > 0 && Array.isArray(buttons[0]);
    
    let keyboard;
    if (isRowFormat) {
      // Already in row format
      keyboard = buttons.map(row => 
        row.map(btn => this.formatInlineButton(btn)),
      );
    } else {
      // Flat array - convert to single row or auto-wrap
      keyboard = [buttons.map(btn => this.formatInlineButton(btn))];
    }

    return { inline_keyboard: keyboard };
  }

  /**
   * Format a single inline button
   * @param {Object|string} button - Button configuration
   * @returns {Object} Formatted Telegram inline button
   */
  formatInlineButton(button) {
    // If it's just a string, treat it as text with callback_data
    if (typeof button === 'string') {
      return {
        text: button,
        callback_data: button.toLowerCase().replace(/\s+/g, '_'),
      };
    }

    const formatted = {
      text: button.text || button.label || 'Button',
    };

    // Determine button type based on provided properties
    if (button.url) {
      formatted.url = button.url;
    } else if (button.callbackData || button.callback_data) {
      formatted.callback_data = button.callbackData || button.callback_data;
    } else if (button.switchInlineQuery !== undefined) {
      formatted.switch_inline_query = button.switchInlineQuery;
    } else if (button.switchInlineQueryCurrentChat !== undefined) {
      formatted.switch_inline_query_current_chat = button.switchInlineQueryCurrentChat;
    } else if (button.webApp || button.web_app) {
      formatted.web_app = { url: button.webApp?.url || button.web_app?.url };
    } else if (button.loginUrl || button.login_url) {
      formatted.login_url = button.loginUrl || button.login_url;
    } else if (button.pay) {
      formatted.pay = true;
    } else {
      // Default to callback_data
      formatted.callback_data = button.data || button.value || formatted.text.toLowerCase().replace(/\s+/g, '_');
    }

    return formatted;
  }

  // Get bot information
  async getBotInfo() {
    if (!this.botToken) {
      throw new Error('Bot token is required');
    }
    
    const url = `${this.apiUrl}/getMe`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (!data.ok) {
      throw new Error(data.description || 'Failed to get bot info');
    }
    
    return data.result;
  }

  // Get chat information
  async getChatInfo(chatId = null) {
    const targetChatId = chatId || this.chatId;
    
    if (!targetChatId) {
      throw new Error('Chat ID is required');
    }
    
    const url = `${this.apiUrl}/getChat`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: targetChatId }),
    });
    
    const data = await response.json();
    
    if (!data.ok) {
      throw new Error(data.description || 'Failed to get chat info');
    }
    
    return data.result;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Telegram',
      description: 'Send messages via Telegram Bot',
      icon: '📱',
      color: '#0088CC',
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
          credentialType: 'telegram',
          label: 'Connect Credential',
          description: 'Select your saved telegram credential',
          required: false
        },
        botToken: {
          type: 'password',
          label: 'Bot Token',
          required: true,
          description: 'Telegram Bot API token from @BotFather',
        },
        chatId: {
          type: 'string',
          label: 'Chat ID',
          required: true,
          description: 'Telegram chat ID (user, group, or channel)',
        },
        action: {
          type: 'select',
          label: 'Action',
          options: [
            // Message Operations
            { value: 'sendMessage', label: 'Send Message' },
            { value: 'sendMessageWithInlineKeyboard', label: 'Send Message with Inline Keyboard' },
            { value: 'sendPhoto', label: 'Send Photo' },
            { value: 'sendDocument', label: 'Send Document' },
            { value: 'sendAnimation', label: 'Send Animation' },
            { value: 'sendAudio', label: 'Send Audio' },
            { value: 'sendVideo', label: 'Send Video' },
            { value: 'sendSticker', label: 'Send Sticker' },
            { value: 'sendLocation', label: 'Send Location' },
            { value: 'sendContact', label: 'Send Contact' },
            { value: 'sendPoll', label: 'Send Poll' },
            { value: 'editMessageText', label: 'Edit Message Text' },
            { value: 'editMessageReplyMarkup', label: 'Edit Message Reply Markup' },
            { value: 'deleteMessage', label: 'Delete Message' },
            { value: 'pinChatMessage', label: 'Pin Chat Message' },
            { value: 'unpinChatMessage', label: 'Unpin Chat Message' },
            // Callback & Inline Query Operations
            { value: 'answerCallbackQuery', label: 'Answer Callback Query' },
            { value: 'answerInlineQuery', label: 'Answer Inline Query' },
            // Chat Operations
            { value: 'getChat', label: 'Get Chat' },
            { value: 'getChatAdministrators', label: 'Get Chat Administrators' },
            { value: 'getChatMember', label: 'Get Chat Member' },
            { value: 'getChatMemberCount', label: 'Get Chat Member Count' },
            { value: 'leaveChat', label: 'Leave Chat' },
            { value: 'setChatTitle', label: 'Set Chat Title' },
            { value: 'setChatDescription', label: 'Set Chat Description' },
            // File Operations
            { value: 'getFile', label: 'Get File' },
            // Webhook Operations
            { value: 'getUpdates', label: 'Get Updates' },
            { value: 'setWebhook', label: 'Set Webhook' },
            { value: 'deleteWebhook', label: 'Delete Webhook' },
            { value: 'getWebhookInfo', label: 'Get Webhook Info' },
          ],
          default: 'sendMessage',
        },
        message: {
          type: 'textarea',
          label: 'Message',
          placeholder: 'Hello {{inputs.name}}!',
          showIf: { action: 'sendMessage' },
        },
        photoUrl: {
          type: 'string',
          label: 'Photo URL',
          placeholder: 'https://example.com/photo.jpg',
          showIf: { action: 'sendPhoto' },
        },
        documentUrl: {
          type: 'string',
          label: 'Document URL',
          placeholder: 'https://example.com/document.pdf',
          showIf: { action: 'sendDocument' },
        },
        caption: {
          type: 'textarea',
          label: 'Caption',
          placeholder: 'Photo/document caption',
          showIf: { action: ['sendPhoto', 'sendDocument'] },
        },
        parseMode: {
          type: 'select',
          label: 'Parse Mode',
          options: [
            { value: 'HTML', label: 'HTML' },
            { value: 'Markdown', label: 'Markdown' },
            { value: 'MarkdownV2', label: 'Markdown V2' },
          ],
          default: 'HTML',
        },
        disableWebPagePreview: {
          type: 'boolean',
          label: 'Disable Web Page Preview',
          default: false,
          showIf: { action: 'sendMessage' },
        },
        disableNotification: {
          type: 'boolean',
          label: 'Silent Message',
          default: false,
          description: 'Send message silently',
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.botToken) {
      throw new Error('Bot token is required');
    }

    if (!config.chatId) {
      throw new Error('Chat ID is required');
    }

    if (config.action === 'sendMessage' && !config.message) {
      throw new Error('Message is required for sendMessage action');
    }

    if (config.action === 'sendPhoto' && !config.photoUrl) {
      throw new Error('Photo URL is required for sendPhoto action');
    }

    if (config.action === 'sendDocument' && !config.documentUrl) {
      throw new Error('Document URL is required for sendDocument action');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      action: this.action,
      chatId: this.chatId,
      messagesSent: this.messagesSent,
      messagesSuccessful: this.messagesSuccessful,
      messagesFailed: this.messagesFailed,
      successRate: this.messagesSent > 0 ? 
        ((this.messagesSuccessful / this.messagesSent) * 100).toFixed(1) + '%' : '0%',
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      messagesSent: this.messagesSent,
      messagesSuccessful: this.messagesSuccessful,
      messagesFailed: this.messagesFailed,
    };
  }
}

module.exports = TelegramNode;
