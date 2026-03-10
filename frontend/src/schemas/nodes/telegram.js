import { COMMON_FIELDS } from '../common-fields.js';

const telegramSchema = {
  type: 'telegram',
  category: 'messaging',
  name: 'Telegram',
  description: 'Send messages via Telegram Bot API with full feature support',
  icon: '📱',
  color: '#0088CC',
  hasErrorPort: true,
  credentialType: 'telegram',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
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
      description: 'Telegram Bot API token from @BotFather'
    },
    chatId: {
      type: 'string',
      label: 'Chat ID',
      required: true,
      description: 'Telegram chat ID (user, group, or channel)',
      showIf: { action: ['sendMessage', 'sendMessageWithInlineKeyboard', 'sendPhoto', 'sendDocument', 'sendAnimation', 'sendAudio', 'sendVideo', 'sendSticker', 'sendLocation', 'sendContact', 'sendPoll', 'editMessageText', 'editMessageReplyMarkup', 'deleteMessage', 'pinChatMessage', 'unpinChatMessage', 'getChat', 'getChatAdministrators', 'getChatMember', 'getChatMemberCount', 'leaveChat', 'setChatTitle', 'setChatDescription'] }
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
        { value: 'getWebhookInfo', label: 'Get Webhook Info' }
      ],
      default: 'sendMessage'
    },
    message: {
      type: 'textarea',
      label: 'Message',
      placeholder: 'Hello {{$json.name}}! Your order #{{$json.orderId}} is ready for pickup.',
      description: 'Message text. Supports HTML or Markdown formatting (set parseMode). Use expressions like {{$json.field}} for dynamic content. Max 4096 characters.',
      showIf: { action: ['sendMessage', 'sendMessageWithInlineKeyboard', 'editMessageText'] }
    },
    
    // ===== INLINE KEYBOARD FIELDS =====
    inlineKeyboard: {
      type: 'json',
      label: 'Inline Keyboard Buttons',
      placeholder: '[\n  [{"text": "Button 1", "callbackData": "btn1"}, {"text": "Button 2", "callbackData": "btn2"}],\n  [{"text": "Visit Website", "url": "https://example.com"}]\n]',
      description: 'Array of button rows. Each button can have: text, callbackData, url, switchInlineQuery',
      showIf: { action: ['sendMessageWithInlineKeyboard', 'editMessageReplyMarkup'] }
    },
    
    // ===== CALLBACK QUERY FIELDS =====
    callbackQueryId: {
      type: 'string',
      label: 'Callback Query ID',
      required: true,
      description: 'Unique identifier for the callback query (from webhook/getUpdates)',
      showIf: { action: 'answerCallbackQuery' }
    },
    callbackText: {
      type: 'string',
      label: 'Notification Text',
      placeholder: 'Action completed!',
      description: 'Text shown to user (max 200 chars). Leave empty for no notification.',
      showIf: { action: 'answerCallbackQuery' }
    },
    showAlert: {
      type: 'boolean',
      label: 'Show Alert',
      default: false,
      description: 'Show as alert popup instead of notification at top',
      showIf: { action: 'answerCallbackQuery' }
    },
    callbackUrl: {
      type: 'string',
      label: 'URL to Open',
      placeholder: 'https://example.com/game',
      description: 'URL to open (for games or web apps)',
      showIf: { action: 'answerCallbackQuery' }
    },
    cacheTime: {
      type: 'number',
      label: 'Cache Time (seconds)',
      default: 0,
      description: 'How long to cache the result on client side',
      showIf: { action: ['answerCallbackQuery', 'answerInlineQuery'] }
    },
    
    // ===== INLINE QUERY FIELDS =====
    inlineQueryId: {
      type: 'string',
      label: 'Inline Query ID',
      required: true,
      description: 'Unique identifier for the inline query',
      showIf: { action: 'answerInlineQuery' }
    },
    inlineResults: {
      type: 'json',
      label: 'Inline Results',
      placeholder: '[\n  {"type": "article", "id": "1", "title": "Result 1", "input_message_content": {"message_text": "You selected Result 1"}}\n]',
      description: 'Array of InlineQueryResult objects',
      showIf: { action: 'answerInlineQuery' }
    },
    isPersonal: {
      type: 'boolean',
      label: 'Personal Results',
      default: false,
      description: 'Results are specific to this user only',
      showIf: { action: 'answerInlineQuery' }
    },
    nextOffset: {
      type: 'string',
      label: 'Next Offset',
      description: 'Offset for pagination of results',
      showIf: { action: 'answerInlineQuery' }
    },
    switchPmText: {
      type: 'string',
      label: 'Switch to PM Button Text',
      placeholder: 'Start bot',
      description: 'Button text to switch to private chat with bot',
      showIf: { action: 'answerInlineQuery' }
    },
    switchPmParameter: {
      type: 'string',
      label: 'Switch PM Parameter',
      description: 'Deep-linking parameter for the /start message',
      showIf: { action: 'answerInlineQuery' }
    },
    
    // ===== WEBHOOK FIELDS =====
    webhookUrl: {
      type: 'string',
      label: 'Webhook URL',
      required: true,
      placeholder: 'https://your-server.com/telegram/webhook',
      description: 'HTTPS URL to receive updates',
      showIf: { action: 'setWebhook' }
    },
    secretToken: {
      type: 'string',
      label: 'Secret Token',
      description: 'Secret token for webhook verification (1-256 chars)',
      showIf: { action: 'setWebhook' }
    },
    maxConnections: {
      type: 'number',
      label: 'Max Connections',
      default: 40,
      description: 'Maximum allowed simultaneous connections (1-100)',
      showIf: { action: 'setWebhook' }
    },
    allowedUpdates: {
      type: 'json',
      label: 'Allowed Updates',
      placeholder: '["message", "callback_query", "inline_query"]',
      description: 'List of update types to receive',
      showIf: { action: ['setWebhook', 'getUpdates'] }
    },
    dropPendingUpdates: {
      type: 'boolean',
      label: 'Drop Pending Updates',
      default: false,
      description: 'Drop all pending updates before setting webhook',
      showIf: { action: ['setWebhook', 'deleteWebhook'] }
    },
    
    // ===== GET UPDATES FIELDS =====
    updateOffset: {
      type: 'number',
      label: 'Offset',
      default: 0,
      description: 'Identifier of the first update to return',
      showIf: { action: 'getUpdates' }
    },
    updateLimit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      description: 'Number of updates to retrieve (1-100)',
      showIf: { action: 'getUpdates' }
    },
    updateTimeout: {
      type: 'number',
      label: 'Timeout (seconds)',
      default: 0,
      description: 'Timeout for long polling (0 for short polling)',
      showIf: { action: 'getUpdates' }
    },
    
    // ===== EXISTING MEDIA FIELDS =====
    photoUrl: {
      type: 'string',
      label: 'Photo URL',
      placeholder: 'https://example.com/photo.jpg',
      showIf: { action: 'sendPhoto' }
    },
    documentUrl: {
      type: 'string',
      label: 'Document URL',
      placeholder: 'https://example.com/document.pdf',
      showIf: { action: 'sendDocument' }
    },
    animationUrl: {
      type: 'string',
      label: 'Animation URL',
      placeholder: 'https://example.com/animation.gif',
      showIf: { action: 'sendAnimation' }
    },
    audioUrl: {
      type: 'string',
      label: 'Audio URL',
      placeholder: 'https://example.com/audio.mp3',
      showIf: { action: 'sendAudio' }
    },
    videoUrl: {
      type: 'string',
      label: 'Video URL',
      placeholder: 'https://example.com/video.mp4',
      showIf: { action: 'sendVideo' }
    },
    stickerUrl: {
      type: 'string',
      label: 'Sticker URL',
      showIf: { action: 'sendSticker' }
    },
    caption: {
      type: 'textarea',
      label: 'Caption',
      placeholder: 'Photo/document caption',
      showIf: { action: ['sendPhoto', 'sendDocument', 'sendAnimation', 'sendAudio', 'sendVideo'] }
    },
    parseMode: {
      type: 'select',
      label: 'Parse Mode',
      options: [
        { value: 'HTML', label: 'HTML' },
        { value: 'Markdown', label: 'Markdown' },
        { value: 'MarkdownV2', label: 'Markdown V2' }
      ],
      default: 'HTML'
    },
    disableWebPagePreview: {
      type: 'boolean',
      label: 'Disable Web Page Preview',
      default: false,
      showIf: { action: ['sendMessage', 'sendMessageWithInlineKeyboard'] }
    },
    disableNotification: {
      type: 'boolean',
      label: 'Silent Message',
      default: false,
      description: 'Send message silently'
    },
    messageId: {
      type: 'string',
      label: 'Message ID',
      showIf: { action: ['editMessageText', 'editMessageReplyMarkup', 'deleteMessage', 'pinChatMessage', 'unpinChatMessage'] }
    },
    inlineMessageId: {
      type: 'string',
      label: 'Inline Message ID',
      description: 'For editing inline messages (instead of chat_id + message_id)',
      showIf: { action: ['editMessageText', 'editMessageReplyMarkup'] }
    },
    userId: {
      type: 'string',
      label: 'User ID',
      showIf: { action: 'getChatMember' }
    },
    title: {
      type: 'string',
      label: 'Chat Title',
      showIf: { action: 'setChatTitle' }
    },
    description: {
      type: 'textarea',
      label: 'Chat Description',
      showIf: { action: 'setChatDescription' }
    },
    fileId: {
      type: 'string',
      label: 'File ID',
      showIf: { action: 'getFile' }
    },
    question: {
      type: 'string',
      label: 'Poll Question',
      showIf: { action: 'sendPoll' }
    },
    pollOptions: {
      type: 'json',
      label: 'Poll Options',
      placeholder: '["Option 1", "Option 2", "Option 3"]',
      showIf: { action: 'sendPoll' }
    },
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'message', label: 'Message', defaultOpen: true },
    { id: 'media', label: 'Media', defaultOpen: true },
    { id: 'keyboard', label: 'Keyboard', defaultOpen: true },
    { id: 'callback', label: 'Callback Query', defaultOpen: true },
    { id: 'inline', label: 'Inline Query', defaultOpen: true },
    { id: 'webhook', label: 'Webhook', defaultOpen: false },
    { id: 'chat', label: 'Chat', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Send Text Message',
      config: {
        action: 'sendMessage',
        chatId: '123456789',
        message: 'Hello from NodeFlow!',
        parseMode: 'HTML'
      }
    },
    {
      name: 'Send with Inline Keyboard',
      config: {
        action: 'sendMessageWithInlineKeyboard',
        chatId: '123456789',
        message: 'Choose an option:',
        inlineKeyboard: '[[{"text": "Option 1", "callbackData": "opt1"}, {"text": "Option 2", "callbackData": "opt2"}]]'
      }
    },
    {
      name: 'Send Photo',
      config: {
        action: 'sendPhoto',
        chatId: '123456789',
        photoUrl: 'https://example.com/photo.jpg',
        caption: 'Check out this photo!'
      }
    },
    {
      name: 'Answer Callback Query',
      config: {
        action: 'answerCallbackQuery',
        callbackQueryId: 'query_id_here',
        callbackText: 'Action completed!',
        showAlert: false
      }
    }
  ]
};

export default telegramSchema;
