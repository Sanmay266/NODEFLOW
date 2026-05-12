/**
 * Workflow Compass - AI-Powered Workflow Intelligence
 * 
 * A robust workflow analysis engine that provides:
 * - Plain English explanation of workflows
 * - Deep static analysis (graph, config, types)
 * - Runtime pattern detection
 * - Improvement suggestions
 * - Risk assessment & health scoring
 * 
 * Supports multiple LLM providers:
 * - OpenAI (GPT-4, GPT-3.5)
 * - Anthropic (Claude)
 * - Google (Gemini)
 * - DeepSeek (DeepSeek-Chat, DeepSeek-Reasoner)
 * - Ollama (Local)
 */

const logger = require('../utils/logger');

// Issue severity weights for health score calculation
const SEVERITY_WEIGHTS = {
  error: 25,
  warning: 10,
  info: 2,
};

// Node type metadata for validation
const NODE_METADATA = {
  // ===== TRIGGERS =====
  'webhook-trigger': {
    category: 'triggers',
    requiredConfig: ['path'],
    optionalConfig: ['method', 'authentication'],
    outputs: ['body', 'headers', 'query'],
  },
  'manual-trigger': {
    category: 'triggers',
    requiredConfig: [],
    outputs: ['timestamp', 'triggeredBy'],
  },
  'schedule-trigger': {
    category: 'triggers',
    requiredConfig: ['cronExpression'],
    outputs: ['scheduledTime', 'executionTime'],
  },
  'email-trigger': {
    category: 'triggers',
    requiredConfig: ['mailbox'],
    outputs: ['from', 'to', 'subject', 'body', 'attachments'],
  },

  // ===== ACTIONS =====
  'http-request': {
    category: 'actions',
    requiredConfig: ['url'],
    optionalConfig: ['method', 'headers', 'body', 'timeout'],
    inputs: ['url', 'body'],
    outputs: ['data', 'status', 'headers'],
  },

  // ===== GOOGLE INTEGRATIONS =====
  'google-sheets': {
    category: 'integrations',
    requiredConfig: ['spreadsheetId', 'operation'],
    requiresCredentials: true,
    outputs: ['data', 'updatedRange'],
  },
  'gmail': {
    category: 'integrations',
    requiredConfig: ['operation'],
    requiresCredentials: true,
    outputs: ['messageId', 'threadId'],
  },
  'google-drive': {
    category: 'integrations',
    requiredConfig: ['operation'],
    requiresCredentials: true,
    outputs: ['fileId', 'fileName', 'mimeType'],
  },
  'google-calendar': {
    category: 'integrations',
    requiredConfig: ['operation'],
    requiresCredentials: true,
    outputs: ['eventId', 'summary', 'start', 'end'],
  },
  'google-docs': {
    category: 'integrations',
    requiredConfig: ['operation'],
    requiresCredentials: true,
    outputs: ['documentId', 'title', 'content'],
  },

  // ===== MESSAGING =====
  'telegram': {
    category: 'messaging',
    requiredConfig: ['chatId'],
    requiresCredentials: true,
    outputs: ['messageId', 'chat'],
    supportedActions: [
      'sendMessage', 'sendPhoto', 'sendDocument', 'sendLocation', 'sendContact',
      'sendAnimation', 'sendAudio', 'sendVideo', 'sendSticker', 'sendPoll',
      'editMessageText', 'deleteMessage', 'pinChatMessage', 'unpinChatMessage',
      'answerCallbackQuery', 'answerInlineQuery', 'sendMessageWithInlineKeyboard',
      'editMessageReplyMarkup', 'getChat', 'getChatAdministrators', 'getChatMember',
      'getChatMemberCount', 'leaveChat', 'setChatTitle', 'setChatDescription',
      'getFile', 'getUpdates', 'setWebhook', 'deleteWebhook', 'getWebhookInfo',
    ],
  },
  'whatsapp': {
    category: 'messaging',
    requiredConfig: ['phoneNumber'],
    requiresCredentials: true,
    outputs: ['messageId', 'status'],
  },
  'slack': {
    category: 'messaging',
    requiredConfig: ['channel'],
    requiresCredentials: true,
    optionalConfig: ['username', 'iconEmoji', 'attachments'],
    outputs: ['ts', 'channel', 'message'],
    supportedActions: [
      'sendMessage', 'updateMessage', 'deleteMessage', 'uploadFile',
      'addReaction', 'removeReaction', 'getChannels', 'getUsers',
      'createChannel', 'inviteToChannel', 'setTopic', 'setPurpose',
    ],
  },
  'discord': {
    category: 'messaging',
    requiredConfig: ['webhookUrl'],
    optionalConfig: ['username', 'avatarUrl', 'embeds'],
    outputs: ['id', 'success'],
    supportedActions: ['sendMessage', 'sendEmbed', 'sendFile'],
  },

  // ===== PRODUCTIVITY INTEGRATIONS =====
  'github': {
    category: 'integrations',
    requiredConfig: ['owner', 'repo'],
    requiresCredentials: true,
    optionalConfig: ['operation'],
    outputs: ['data', 'status'],
    supportedActions: [
      'createIssue', 'updateIssue', 'getIssue', 'listIssues',
      'createPullRequest', 'updatePullRequest', 'mergePullRequest', 'listPullRequests',
      'addComment', 'editComment', 'deleteComment',
      'createFile', 'updateFile', 'deleteFile', 'getFile',
      'createRelease', 'updateRelease', 'deleteRelease', 'listReleases',
      'listReviews', 'createReview', 'getRepository', 'getUser',
    ],
  },
  'notion': {
    category: 'integrations',
    requiredConfig: ['operation'],
    requiresCredentials: true,
    outputs: ['id', 'data'],
    supportedActions: [
      'createPage', 'updatePage', 'getPage', 'archivePage',
      'queryDatabase', 'createDatabase', 'updateDatabase',
      'appendBlock', 'getBlock', 'deleteBlock', 'getBlockChildren',
      'search',
    ],
  },
  'airtable': {
    category: 'integrations',
    requiredConfig: ['baseId', 'tableId', 'operation'],
    requiresCredentials: true,
    optionalConfig: ['filterByFormula', 'sort', 'view', 'fields'],
    outputs: ['records', 'id'],
    supportedActions: ['append', 'create', 'delete', 'get', 'list', 'search', 'update'],
  },

  // ===== FLOW CONTROL =====
  'if-else': {
    category: 'flow-control',
    requiredConfig: ['condition'],
    inputs: ['input'],
    outputs: ['true', 'false'],
  },
  'switch': {
    category: 'flow-control',
    requiredConfig: ['expression', 'cases'],
    inputs: ['input'],
    outputs: ['default'],
  },
  'loop': {
    category: 'flow-control',
    requiredConfig: ['items'],
    inputs: ['items'],
    outputs: ['item', 'index', 'done'],
  },
  'wait': {
    category: 'flow-control',
    requiredConfig: ['duration'],
    inputs: ['input'],
    outputs: ['output'],
  },

  // ===== DATA PROCESSORS =====
  'merge': {
    category: 'processors',
    requiredConfig: [],
    inputs: ['input1', 'input2'],
    outputs: ['merged'],
  },
  'set': {
    category: 'processors',
    requiredConfig: ['values'],
    optionalConfig: ['keepOnlySet'],
    inputs: ['input'],
    outputs: ['output'],
    description: 'Set or modify data fields',
  },
  'filter': {
    category: 'processors',
    requiredConfig: ['conditions'],
    optionalConfig: ['combineConditions'],
    inputs: ['input'],
    outputs: ['kept', 'discarded'],
    description: 'Filter items based on conditions',
  },
  'split': {
    category: 'processors',
    requiredConfig: ['fieldToSplit'],
    optionalConfig: ['separator', 'chunkSize'],
    inputs: ['input'],
    outputs: ['items'],
    description: 'Split array or string into multiple items',
  },
  'aggregate': {
    category: 'processors',
    requiredConfig: ['operation'],
    optionalConfig: ['field', 'groupBy'],
    inputs: ['items'],
    outputs: ['result'],
    supportedOperations: ['count', 'sum', 'average', 'min', 'max', 'first', 'last', 'concat', 'unique'],
  },
  'code': {
    category: 'processors',
    requiredConfig: ['code'],
    optionalConfig: ['language', 'timeout'],
    inputs: ['input'],
    outputs: ['output'],
    description: 'Execute custom JavaScript code',
    securityWarning: 'Code runs in a sandboxed environment',
  },
  'json-transform': {
    category: 'processors',
    requiredConfig: ['transformation'],
    optionalConfig: ['mode'],
    inputs: ['input'],
    outputs: ['output'],
    description: 'Transform JSON data using JSONata or JMESPath',
  },
};

class WorkflowCompass {
  constructor() {
    // Default configuration from environment
    this.defaultProvider = (process.env.LLM_PROVIDER || 'openai').toLowerCase();
    this.defaultModel = process.env.LLM_MODEL || '';
    this.providerModelDefaults = {
      openai: 'gpt-4o-mini',
      anthropic: 'claude-3-5-sonnet-20241022',
      google: 'gemini-2.0-flash',
      ollama: 'llama3.2',
      groq: 'llama-3.3-70b-versatile',
      mistral: 'mistral-small-latest',
      deepseek: 'deepseek-chat',
    };
    this.nodeMetadata = NODE_METADATA;
    this.lastRateLimitInfo = null;
  }

  setLastRateLimitInfo(info = null) {
    this.lastRateLimitInfo = info;
  }

  getLastRateLimitInfo() {
    return this.lastRateLimitInfo;
  }

  extractRateLimitInfo(response, provider) {
    if (!response?.headers?.get) return null;

    const parseIntOrNull = (value) => {
      if (value === null || value === undefined || value === '') return null;
      const parsed = Number.parseInt(String(value), 10);
      return Number.isNaN(parsed) ? null : parsed;
    };

    const remainingRequests = parseIntOrNull(
      response.headers.get('x-ratelimit-remaining-requests')
      || response.headers.get('x-ratelimit-remaining')
      || response.headers.get('ratelimit-remaining')
    );
    const limitRequests = parseIntOrNull(
      response.headers.get('x-ratelimit-limit-requests')
      || response.headers.get('x-ratelimit-limit')
      || response.headers.get('ratelimit-limit')
    );
    const resetRequests = parseIntOrNull(
      response.headers.get('x-ratelimit-reset-requests')
      || response.headers.get('x-ratelimit-reset')
    );
    const remainingTokens = parseIntOrNull(
      response.headers.get('x-ratelimit-remaining-tokens')
      || response.headers.get('ratelimit-remaining-tokens')
    );
    const limitTokens = parseIntOrNull(
      response.headers.get('x-ratelimit-limit-tokens')
      || response.headers.get('ratelimit-limit-tokens')
    );
    const resetTokens = parseIntOrNull(
      response.headers.get('x-ratelimit-reset-tokens')
      || response.headers.get('ratelimit-reset-tokens')
    );
    const retryAfter = parseIntOrNull(response.headers.get('retry-after'));

    const info = {
      provider,
      remainingRequests,
      limitRequests,
      resetRequests,
      remainingTokens,
      limitTokens,
      resetTokens,
      retryAfter,
      observedAt: new Date().toISOString(),
    };

    const hasUsefulData = [
      remainingRequests,
      limitRequests,
      resetRequests,
      remainingTokens,
      limitTokens,
      resetTokens,
      retryAfter,
    ].some(value => value !== null);

    return hasUsefulData ? info : null;
  }

  getProviderApiKey(provider) {
    const p = (provider || '').toLowerCase();
    if (p === 'openai') return process.env.OPENAI_API_KEY || '';
    if (p === 'anthropic') return process.env.ANTHROPIC_API_KEY || '';
    if (p === 'google') return process.env.GOOGLE_API_KEY || '';
    if (p === 'groq') return process.env.GROQ_API_KEY || '';
    if (p === 'mistral') return process.env.MISTRAL_API_KEY || '';
    if (p === 'deepseek') return process.env.DEEPSEEK_API_KEY || '';
    if (p === 'ollama') return process.env.OLLAMA_URL || 'http://localhost:11434';
    return '';
  }

  normalizeModel(provider, model) {
    const p = (provider || '').toLowerCase();
    const raw = (model || '').trim();

    if (!raw) {
      if (this.defaultModel) return this.defaultModel;
      return this.providerModelDefaults[p] || this.providerModelDefaults.openai;
    }

    if (p === 'google') {
      const googleAliases = {
        'gemini-1.5-pro': 'gemini-2.0-flash',
        'gemini-1.5-pro-002': 'gemini-2.0-flash',
        'gemini-1.5-flash': 'gemini-2.0-flash',
        'gemini-1.5-flash-002': 'gemini-2.0-flash',
      };
      return googleAliases[raw] || raw;
    }

    if (p === 'groq') {
      const groqAliases = {
        'mixtral-8x7b-32768': 'llama-3.3-70b-versatile',
        'llama3-70b-8192': 'llama-3.3-70b-versatile',
        'llama3-8b-8192': 'llama-3.1-8b-instant',
      };
      return groqAliases[raw] || raw;
    }

    return raw;
  }

  setConfig(config = {}) {
    const provider = (config.provider || this.defaultProvider || 'openai').toLowerCase();
    const model = this.normalizeModel(provider, config.model);
    const apiKey = config.apiKey || this.getProviderApiKey(provider);

    return { provider, apiKey, model };
  }

  buildFallbackConfigs(primaryConfig) {
    const primaryProvider = (primaryConfig.provider || '').toLowerCase();
    const providerOrder = ['openai', 'anthropic', 'google', 'groq', 'mistral', 'deepseek', 'ollama'];
    const fallbacks = [];

    for (const provider of providerOrder) {
      if (provider === primaryProvider) continue;

      const apiKey = this.getProviderApiKey(provider);
      if (provider !== 'ollama' && !apiKey) continue;

      fallbacks.push({
        provider,
        apiKey,
        model: this.normalizeModel(provider, ''),
      });
    }

    return fallbacks;
  }

  isFallbackWorthyError(error) {
    const msg = (error && error.message ? error.message : '').toLowerCase();
    if (!msg) return true;

    return (
      msg.includes('access denied') ||
      msg.includes('insufficient balance') ||
      msg.includes('quota') ||
      msg.includes('rate limit') ||
      msg.includes('decommissioned') ||
      msg.includes('not found') ||
      msg.includes('api error') ||
      msg.includes('network') ||
      msg.includes('status')
    );
  }

  async fetchWithDiagnostics(url, options, providerName) {
    try {
      return await fetch(url, options);
    } catch (error) {
      const causeCode = error?.cause?.code || error?.code || '';
      const baseMessage = error?.message || 'fetch failed';
      const detail = causeCode ? `${baseMessage} (${causeCode})` : baseMessage;
      throw new Error(`${providerName} network request failed: ${detail}. Check internet, firewall, proxy, or DNS.`);
    }
  }

  /**
   * Full compass analysis of a workflow
   * @param {Object} workflow - The workflow to analyze
   * @param {Array} executionHistory - Past execution history
   * @param {Object} metrics - Performance metrics
   * @param {Object} config - LLM configuration (provider, model, apiKey)
   */
  async analyze(workflow, executionHistory = [], metrics = {}, config = {}) {
    // Set configuration for this analysis
    const llmConfig = this.setConfig(config);

    // First do quick static analysis (no LLM needed)
    const staticIssues = this.runStaticAnalysis(workflow);

    // Then get LLM insights
    const llmAnalysis = await this.getLLMAnalysis(workflow, executionHistory, metrics, staticIssues, llmConfig);

    // Calculate health score and stats (needed by frontend)
    const allIssues = [...staticIssues, ...(llmAnalysis.issues || [])];
    const healthScore = this.calculateHealthScore(workflow, allIssues);
    const stats = this.getWorkflowStats(workflow);

    return {
      explanation: llmAnalysis.explanation,
      issues: allIssues,
      suggestions: llmAnalysis.suggestions || [],
      risks: llmAnalysis.risks || [],
      dataFlow: llmAnalysis.dataFlow || null,
      healthScore,
      stats,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Comprehensive static analysis without LLM (fast, free)
   * Performs deep graph analysis, config validation, and pattern detection
   */
  runStaticAnalysis(workflow) {
    const issues = [];
    const nodes = workflow.nodes || [];
    const connections = workflow.connections || [];

    // Build comprehensive graph structure
    const graph = this.buildGraph(nodes, connections);

    // Run all analysis checks
    issues.push(...this.checkConnectivity(nodes, graph));
    issues.push(...this.checkConfigurations(nodes));
    issues.push(...this.checkTriggers(nodes));
    issues.push(...this.checkErrorHandling(nodes));
    issues.push(...this.checkDataFlow(nodes, graph));
    issues.push(...this.checkPerformancePatterns(nodes, graph));
    issues.push(...this.checkSecurityPatterns(nodes));
    issues.push(...this.detectCycles(nodes, graph));

    return issues;
  }

  /**
   * Build graph structure for analysis
   */
  buildGraph(nodes, connections) {
    const incoming = new Map();
    const outgoing = new Map();
    const nodeMap = new Map();

    nodes.forEach(n => {
      incoming.set(n.id, []);
      outgoing.set(n.id, []);
      nodeMap.set(n.id, n);
    });

    connections.forEach(conn => {
      if (incoming.has(conn.target)) {
        incoming.get(conn.target).push({ nodeId: conn.source, handle: conn.sourceHandle });
      }
      if (outgoing.has(conn.source)) {
        outgoing.get(conn.source).push({ nodeId: conn.target, handle: conn.targetHandle });
      }
    });

    return { incoming, outgoing, nodeMap, connections };
  }

  /**
   * Check node connectivity issues
   */
  checkConnectivity(nodes, graph) {
    const issues = [];
    const { incoming, outgoing } = graph;

    nodes.forEach(node => {
      const incomingConns = incoming.get(node.id) || [];
      const outgoingConns = outgoing.get(node.id) || [];
      const nodeType = node.type || node.data?.type;
      const isTrigger = nodeType?.includes('trigger');
      const nodeName = node.data?.name || node.id;

      // Orphan nodes (no incoming, not a trigger)
      if (incomingConns.length === 0 && !isTrigger) {
        issues.push({
          type: 'warning',
          code: 'S001',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" has no incoming connections`,
          suggestion: 'Connect this node to the workflow or remove it',
          category: 'connectivity',
        });
      }

      // Dead-end nodes (no outgoing, not terminal)
      if (outgoingConns.length === 0 && !this.isTerminalNode(nodeType)) {
        issues.push({
          type: 'info',
          code: 'S002',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" output is not connected`,
          suggestion: 'Connect this node\'s output or mark it as an endpoint',
          category: 'connectivity',
        });
      }

      // Merge node with single input
      if (nodeType === 'merge' && incomingConns.length < 2) {
        issues.push({
          type: 'warning',
          code: 'S010',
          nodeId: node.id,
          nodeName,
          message: `Merge node "${nodeName}" has only ${incomingConns.length} input(s)`,
          suggestion: 'Merge nodes should have at least 2 inputs to be useful',
          category: 'logic',
        });
      }

      // If-else with single output
      if (nodeType === 'if-else' && outgoingConns.length < 2) {
        issues.push({
          type: 'warning',
          code: 'S011',
          nodeId: node.id,
          nodeName,
          message: `IF-Else node "${nodeName}" doesn't use both branches`,
          suggestion: 'Consider using both true/false branches or simplify the logic',
          category: 'logic',
        });
      }
    });

    return issues;
  }

  /**
   * Check node configurations
   */
  checkConfigurations(nodes) {
    const issues = [];

    nodes.forEach(node => {
      const config = node.data?.config || {};
      const nodeType = node.type || node.data?.type;
      const nodeName = node.data?.name || node.id;
      const metadata = this.nodeMetadata[nodeType];

      if (!metadata) return; // Unknown node type

      // Check required configurations
      if (metadata.requiredConfig) {
        metadata.requiredConfig.forEach(field => {
          if (!config[field] && config[field] !== 0 && config[field] !== false) {
            issues.push({
              type: 'error',
              code: 'S003',
              nodeId: node.id,
              nodeName,
              message: `"${nodeName}" is missing required config: ${field}`,
              suggestion: `Configure the ${field} field for this node`,
              category: 'configuration',
              field,
            });
          }
        });
      }

      // Check credential requirements
      if (metadata.requiresCredentials && !config.credentialId && !node.data?.credentialId) {
        issues.push({
          type: 'warning',
          code: 'S004',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" requires credentials`,
          suggestion: 'Add credentials for this integration to work',
          category: 'credentials',
        });
      }

      // Node-specific validations
      if (nodeType === 'http-request') {
        this.validateHttpRequest(node, config, issues);
      } else if (nodeType === 'schedule-trigger') {
        this.validateScheduleTrigger(node, config, issues);
      } else if (nodeType === 'if-else') {
        this.validateIfElse(node, config, issues);
      } else if (nodeType === 'telegram') {
        this.validateTelegram(node, config, issues);
      } else if (nodeType === 'slack') {
        this.validateSlack(node, config, issues);
      } else if (nodeType === 'code') {
        this.validateCode(node, config, issues);
      } else if (nodeType === 'filter') {
        this.validateFilter(node, config, issues);
      } else if (nodeType === 'aggregate') {
        this.validateAggregate(node, config, issues);
      }
    });

    return issues;
  }

  /**
   * Validate HTTP Request node
   */
  validateHttpRequest(node, config, issues) {
    const nodeName = node.data?.name || node.id;

    // URL validation
    if (config.url) {
      try {
        new URL(config.url.startsWith('{{') ? 'http://placeholder.com' : config.url);
      } catch {
        if (!config.url.startsWith('{{')) {
          issues.push({
            type: 'error',
            code: 'S012',
            nodeId: node.id,
            nodeName,
            message: `"${nodeName}" has invalid URL format`,
            suggestion: 'Enter a valid URL (e.g., https://api.example.com/endpoint)',
            category: 'configuration',
          });
        }
      }
    }

    // Timeout warning
    if (!config.timeout) {
      issues.push({
        type: 'info',
        code: 'S013',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" has no timeout configured`,
        suggestion: 'Consider adding a timeout to prevent hanging requests',
        category: 'reliability',
      });
    }

    // Auth warning for non-localhost
    if (config.url && !config.url.includes('localhost') && !config.authentication && !config.headers?.Authorization) {
      issues.push({
        type: 'info',
        code: 'S014',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" may need authentication`,
        suggestion: 'Most APIs require authentication - check if this endpoint needs it',
        category: 'security',
      });
    }
  }

  /**
   * Validate Schedule Trigger
   */
  validateScheduleTrigger(node, config, issues) {
    const nodeName = node.data?.name || node.id;

    if (config.cronExpression) {
      // Basic cron validation
      const parts = config.cronExpression.split(' ');
      if (parts.length < 5 || parts.length > 6) {
        issues.push({
          type: 'error',
          code: 'S015',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" has invalid cron expression`,
          suggestion: 'Use format: minute hour day month weekday (e.g., "0 9 * * 1-5" for 9am weekdays)',
          category: 'configuration',
        });
      }

      // High frequency warning
      if (parts[0] === '*' || parts[0]?.startsWith('*/1')) {
        issues.push({
          type: 'warning',
          code: 'S016',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" runs every minute - high frequency`,
          suggestion: 'Consider if this frequency is necessary - it may cause high load',
          category: 'performance',
        });
      }
    }
  }

  /**
   * Validate IF-Else node
   */
  validateIfElse(node, config, issues) {
    const nodeName = node.data?.name || node.id;

    if (config.condition) {
      // Check for always-true/false conditions
      const condition = config.condition.toLowerCase().trim();
      if (condition === 'true' || condition === '1') {
        issues.push({
          type: 'warning',
          code: 'S017',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" condition is always true`,
          suggestion: 'This condition will always take the true branch - is this intentional?',
          category: 'logic',
        });
      } else if (condition === 'false' || condition === '0') {
        issues.push({
          type: 'warning',
          code: 'S018',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" condition is always false`,
          suggestion: 'This condition will always take the false branch - is this intentional?',
          category: 'logic',
        });
      }
    }
  }

  /**
   * Validate Telegram node (including callback query support)
   */
  validateTelegram(node, config, issues) {
    const nodeName = node.data?.name || node.id;
    const action = config.action || 'sendMessage';
    const metadata = this.nodeMetadata['telegram'];

    // Validate action is supported
    if (metadata.supportedActions && !metadata.supportedActions.includes(action)) {
      issues.push({
        type: 'warning',
        code: 'S050',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" uses unsupported action: ${action}`,
        suggestion: `Use one of the supported actions: ${metadata.supportedActions.slice(0, 5).join(', ')}...`,
        category: 'configuration',
      });
    }

    // Callback query validation
    if (action === 'answerCallbackQuery') {
      if (!config.callbackQueryId && !config.useInputData) {
        issues.push({
          type: 'info',
          code: 'S051',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" answerCallbackQuery needs callback_query_id from input`,
          suggestion: 'Ensure this node receives callback query data from a webhook or previous node',
          category: 'configuration',
        });
      }
    }

    // Inline keyboard validation
    if (action === 'sendMessageWithInlineKeyboard') {
      if (!config.message) {
        issues.push({
          type: 'error',
          code: 'S052',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" requires message text for inline keyboard`,
          suggestion: 'Add message text to display with the inline keyboard',
          category: 'configuration',
        });
      }
      if (!config.buttons && !config.inlineKeyboard) {
        issues.push({
          type: 'warning',
          code: 'S053',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" has no buttons configured`,
          suggestion: 'Add buttons array with text and callback_data for each button',
          category: 'configuration',
        });
      }
    }

    // Inline query validation
    if (action === 'answerInlineQuery') {
      if (!config.inlineQueryId && !config.useInputData) {
        issues.push({
          type: 'info',
          code: 'S054',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" answerInlineQuery needs inline_query_id from input`,
          suggestion: 'Ensure this node receives inline query data from a webhook',
          category: 'configuration',
        });
      }
    }

    // Webhook setup validation
    if (action === 'setWebhook' && !config.webhookUrl) {
      issues.push({
        type: 'error',
        code: 'S055',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" setWebhook requires a webhook URL`,
        suggestion: 'Provide the HTTPS URL where Telegram should send updates',
        category: 'configuration',
      });
    }

    // Bot token validation
    if (!config.botToken && !config.credentialId && !node.data?.credentialId) {
      issues.push({
        type: 'error',
        code: 'S056',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" requires a bot token`,
        suggestion: 'Add bot token from @BotFather or select saved credentials',
        category: 'credentials',
      });
    }
  }

  /**
   * Validate Slack node
   */
  validateSlack(node, config, issues) {
    const nodeName = node.data?.name || node.id;
    const action = config.action || 'sendMessage';
    const metadata = this.nodeMetadata['slack'];

    // Validate action is supported
    if (metadata.supportedActions && !metadata.supportedActions.includes(action)) {
      issues.push({
        type: 'warning',
        code: 'S060',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" uses unsupported Slack action: ${action}`,
        suggestion: `Use one of: ${metadata.supportedActions.join(', ')}`,
        category: 'configuration',
      });
    }

    // Channel validation for message actions
    if (['sendMessage', 'updateMessage', 'uploadFile'].includes(action)) {
      if (!config.channel) {
        issues.push({
          type: 'error',
          code: 'S061',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" requires a channel`,
          suggestion: 'Specify channel ID or name (e.g., #general or C1234567890)',
          category: 'configuration',
        });
      }
    }

    // Message content validation
    if (action === 'sendMessage' && !config.message && !config.blocks && !config.attachments) {
      issues.push({
        type: 'error',
        code: 'S062',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" requires message content`,
        suggestion: 'Add message text, blocks, or attachments',
        category: 'configuration',
      });
    }
  }

  /**
   * Validate Code node
   */
  validateCode(node, config, issues) {
    const nodeName = node.data?.name || node.id;

    if (!config.code || config.code.trim() === '') {
      issues.push({
        type: 'error',
        code: 'S070',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" has no code`,
        suggestion: 'Add JavaScript code to execute',
        category: 'configuration',
      });
      return;
    }

    // Check for common code issues
    const code = config.code;

    // Infinite loop detection (basic)
    if (/while\s*\(\s*true\s*\)/.test(code) && !/break/.test(code)) {
      issues.push({
        type: 'warning',
        code: 'S071',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" may contain infinite loop`,
        suggestion: 'Ensure while(true) loops have a break condition',
        category: 'reliability',
      });
    }

    // Async without await warning
    if (/async\s+function/.test(code) && !/await/.test(code)) {
      issues.push({
        type: 'info',
        code: 'S072',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" is async but doesn't use await`,
        suggestion: 'Consider if async is needed, or add await for async operations',
        category: 'logic',
      });
    }

    // Console.log in production
    if (/console\.(log|warn|error)/.test(code)) {
      issues.push({
        type: 'info',
        code: 'S073',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" contains console statements`,
        suggestion: 'Console output may not be visible in production - use return values instead',
        category: 'reliability',
      });
    }

    // Timeout recommendation
    if (!config.timeout && code.length > 500) {
      issues.push({
        type: 'info',
        code: 'S074',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" has no timeout configured`,
        suggestion: 'Consider adding a timeout for complex code to prevent hanging',
        category: 'reliability',
      });
    }
  }

  /**
   * Validate Filter node
   */
  validateFilter(node, config, issues) {
    const nodeName = node.data?.name || node.id;

    if (!config.conditions || (Array.isArray(config.conditions) && config.conditions.length === 0)) {
      issues.push({
        type: 'warning',
        code: 'S080',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" has no filter conditions`,
        suggestion: 'Add at least one condition to filter items',
        category: 'configuration',
      });
    }

    // Check for valid condition structure
    if (Array.isArray(config.conditions)) {
      config.conditions.forEach((condition, index) => {
        if (!condition.field) {
          issues.push({
            type: 'error',
            code: 'S081',
            nodeId: node.id,
            nodeName,
            message: `"${nodeName}" condition ${index + 1} missing field`,
            suggestion: 'Specify which field to filter on',
            category: 'configuration',
          });
        }
        if (!condition.operator) {
          issues.push({
            type: 'error',
            code: 'S082',
            nodeId: node.id,
            nodeName,
            message: `"${nodeName}" condition ${index + 1} missing operator`,
            suggestion: 'Specify comparison operator (equals, contains, greater, etc.)',
            category: 'configuration',
          });
        }
      });
    }
  }

  /**
   * Validate Aggregate node
   */
  validateAggregate(node, config, issues) {
    const nodeName = node.data?.name || node.id;
    const operation = config.operation;
    const metadata = this.nodeMetadata['aggregate'];

    if (!operation) {
      issues.push({
        type: 'error',
        code: 'S090',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" requires an aggregation operation`,
        suggestion: `Choose one of: ${metadata.supportedOperations.join(', ')}`,
        category: 'configuration',
      });
      return;
    }

    // Validate operation is supported
    if (metadata.supportedOperations && !metadata.supportedOperations.includes(operation)) {
      issues.push({
        type: 'error',
        code: 'S091',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" uses unsupported operation: ${operation}`,
        suggestion: `Use one of: ${metadata.supportedOperations.join(', ')}`,
        category: 'configuration',
      });
    }

    // Field required for numeric operations
    if (['sum', 'average', 'min', 'max'].includes(operation) && !config.field) {
      issues.push({
        type: 'error',
        code: 'S092',
        nodeId: node.id,
        nodeName,
        message: `"${nodeName}" ${operation} requires a field to aggregate`,
        suggestion: 'Specify which numeric field to aggregate',
        category: 'configuration',
      });
    }
  }

  /**
   * Check trigger configuration
   */
  checkTriggers(nodes) {
    const issues = [];
    const triggers = nodes.filter(n => (n.type || n.data?.type)?.includes('trigger'));

    // No trigger
    if (nodes.length > 0 && triggers.length === 0) {
      issues.push({
        type: 'warning',
        code: 'S005',
        message: 'Workflow has no trigger node',
        suggestion: 'Add a trigger (webhook, schedule, or manual) to start the workflow',
        category: 'structure',
      });
    }

    // Multiple triggers (info, not error)
    if (triggers.length > 1) {
      issues.push({
        type: 'info',
        code: 'S006',
        message: `Workflow has ${triggers.length} trigger nodes`,
        suggestion: 'Each trigger will start a separate execution - ensure this is intended',
        category: 'structure',
        nodeIds: triggers.map(t => t.id),
      });
    }

    return issues;
  }

  /**
   * Check error handling
   */
  checkErrorHandling(nodes) {
    const issues = [];

    const hasErrorHandling = nodes.some(n => {
      const type = n.type || n.data?.type;
      return type === 'error-trigger' || type === 'try-catch' || n.data?.config?.continueOnError;
    });

    // Count risky nodes (external calls)
    const riskyNodes = nodes.filter(n => {
      const type = n.type || n.data?.type;
      return ['http-request', 'google-sheets', 'gmail', 'google-drive', 'google-calendar', 'telegram', 'whatsapp'].includes(type);
    });

    if (riskyNodes.length > 0 && !hasErrorHandling) {
      issues.push({
        type: 'warning',
        code: 'S007',
        message: `Workflow has ${riskyNodes.length} external call(s) but no error handling`,
        suggestion: 'Add error handling to gracefully handle API failures',
        category: 'reliability',
        nodeIds: riskyNodes.map(n => n.id),
      });
    }

    // Check individual nodes for retry config
    riskyNodes.forEach(node => {
      const config = node.data?.config || {};
      const nodeName = node.data?.name || node.id;

      if (!config.retryOnError && !config.retries) {
        issues.push({
          type: 'info',
          code: 'S019',
          nodeId: node.id,
          nodeName,
          message: `"${nodeName}" has no retry configuration`,
          suggestion: 'Consider enabling retries for transient failures',
          category: 'reliability',
        });
      }
    });

    return issues;
  }

  /**
   * Check data flow patterns
   */
  checkDataFlow(nodes, graph) {
    const issues = [];
    const { incoming, outgoing } = graph;

    nodes.forEach(node => {
      const nodeType = node.type || node.data?.type;
      const nodeName = node.data?.name || node.id;
      const outgoingConns = outgoing.get(node.id) || [];

      // Check for data transformation after HTTP requests
      if (nodeType === 'http-request' && outgoingConns.length > 0) {
        const nextNodes = outgoingConns.map(c => graph.nodeMap.get(c.nodeId)).filter(Boolean);
        const hasTransform = nextNodes.some(n => {
          const type = n.type || n.data?.type;
          return ['code', 'set', 'filter', 'transform', 'json-transform'].includes(type);
        });

        if (!hasTransform && nextNodes.length > 0) {
          issues.push({
            type: 'info',
            code: 'S020',
            nodeId: node.id,
            nodeName,
            message: `"${nodeName}" output goes directly to next node`,
            suggestion: 'Consider adding a transform node to handle API response structure',
            category: 'data-flow',
          });
        }
      }

      // Check for incoming connections where the node might not use inputs
      const incomingConns = incoming.get(node.id) || [];
      if (incomingConns.length > 0) {
        const configStr = JSON.stringify(node.data?.config || {});
        // If node has inputs but doesn't map any via {{...}}, and is not a structural/code node
        if (!configStr.includes('{{') && nodeType !== 'code' && !['if-else', 'switch', 'loop', 'merge', 'wait', 'manual-trigger', 'schedule-trigger', 'webhook-trigger'].includes(nodeType)) {
          issues.push({
            type: 'info',
            code: 'S023',
            nodeId: node.id,
            nodeName,
            message: `"${nodeName}" receives inputs but may not be using them`,
            suggestion: 'Make sure to map incoming data using {{...}} or check if the connection is needed',
            category: 'data-flow',
          });
        }
      }
    });

    return issues;
  }

  /**
   * Check performance patterns
   */
  checkPerformancePatterns(nodes, graph) {
    const issues = [];
    const { outgoing } = graph;

    // Check for sequential HTTP requests that could be parallel
    const httpNodes = nodes.filter(n => (n.type || n.data?.type) === 'http-request');

    if (httpNodes.length >= 3) {
      // Check if they're in a chain
      let chainLength = 0;
      let currentNode = httpNodes[0];

      while (currentNode) {
        const nextConns = outgoing.get(currentNode.id) || [];
        const nextHttp = nextConns.find(c => {
          const next = graph.nodeMap.get(c.nodeId);
          return next && (next.type || next.data?.type) === 'http-request';
        });

        if (nextHttp) {
          chainLength++;
          currentNode = graph.nodeMap.get(nextHttp.nodeId);
        } else {
          break;
        }
      }

      if (chainLength >= 2) {
        issues.push({
          type: 'info',
          code: 'S021',
          message: `${chainLength + 1} HTTP requests in sequence`,
          suggestion: 'If these requests are independent, consider running them in parallel for better performance',
          category: 'performance',
        });
      }
    }

    // Check for loops without batching
    const loopNodes = nodes.filter(n => (n.type || n.data?.type) === 'loop');
    loopNodes.forEach(loop => {
      const config = loop.data?.config || {};
      if (!config.batchSize && !config.concurrency) {
        issues.push({
          type: 'info',
          code: 'S022',
          nodeId: loop.id,
          nodeName: loop.data?.name || loop.id,
          message: `Loop "${loop.data?.name || loop.id}" has no batch/concurrency limit`,
          suggestion: 'Consider adding batch size or concurrency limit for large datasets',
          category: 'performance',
        });
      }
    });

    return issues;
  }

  /**
   * Check security patterns
   */
  checkSecurityPatterns(nodes) {
    const issues = [];

    nodes.forEach(node => {
      const config = node.data?.config || {};
      const nodeType = node.type || node.data?.type;
      const nodeName = node.data?.name || node.id;

      // Check for hardcoded secrets
      const configStr = JSON.stringify(config).toLowerCase();
      const secretPatterns = [
        { pattern: /sk-[a-zA-Z0-9]{20,}/, name: 'OpenAI API key' },
        { pattern: /sk-ant-[a-zA-Z0-9]{20,}/, name: 'Anthropic API key' },
        { pattern: /ghp_[a-zA-Z0-9]{36}/, name: 'GitHub token' },
        { pattern: /xox[baprs]-[a-zA-Z0-9-]+/, name: 'Slack token' },
        { pattern: /"password"\s*:\s*"[^"]+"/i, name: 'password' },
        { pattern: /"secret"\s*:\s*"[^"]+"/i, name: 'secret' },
      ];

      secretPatterns.forEach(({ pattern, name }) => {
        if (pattern.test(configStr)) {
          issues.push({
            type: 'error',
            code: 'S030',
            nodeId: node.id,
            nodeName,
            message: `"${nodeName}" may contain hardcoded ${name}`,
            suggestion: 'Use credentials manager instead of hardcoding secrets',
            category: 'security',
          });
        }
      });

      // Webhook without authentication
      if (nodeType === 'webhook-trigger' && !config.authentication && !config.secret) {
        issues.push({
          type: 'warning',
          code: 'S031',
          nodeId: node.id,
          nodeName,
          message: `Webhook "${nodeName}" has no authentication`,
          suggestion: 'Consider adding authentication to prevent unauthorized triggers',
          category: 'security',
        });
      }
    });

    return issues;
  }

  /**
   * Detect cycles in the workflow graph
   */
  detectCycles(nodes, graph) {
    const issues = [];
    const { outgoing } = graph;
    const visited = new Set();
    const recursionStack = new Set();

    const hasCycle = (nodeId, path = []) => {
      if (recursionStack.has(nodeId)) {
        return [...path, nodeId];
      }
      if (visited.has(nodeId)) {
        return null;
      }

      visited.add(nodeId);
      recursionStack.add(nodeId);

      const neighbors = outgoing.get(nodeId) || [];
      for (const neighbor of neighbors) {
        const cycle = hasCycle(neighbor.nodeId, [...path, nodeId]);
        if (cycle) return cycle;
      }

      recursionStack.delete(nodeId);
      return null;
    };

    for (const node of nodes) {
      if (!visited.has(node.id)) {
        const cycle = hasCycle(node.id);
        if (cycle) {
          // Only report if it's not a loop node (intentional cycles)
          const cycleNodes = cycle.map(id => graph.nodeMap.get(id)).filter(Boolean);
          const hasLoopNode = cycleNodes.some(n => (n.type || n.data?.type) === 'loop');

          if (!hasLoopNode) {
            issues.push({
              type: 'error',
              code: 'S040',
              message: `Circular dependency detected: ${cycle.map(id => graph.nodeMap.get(id)?.data?.name || id).join(' → ')}`,
              suggestion: 'Remove the circular connection or use a Loop node for intentional iteration',
              category: 'structure',
              nodeIds: cycle,
            });
          }
          break;
        }
      }
    }

    return issues;
  }

  /**
   * Get LLM-powered analysis
   */
  async getLLMAnalysis(workflow, executionHistory, metrics, staticIssues, llmConfig) {
    if (!llmConfig.apiKey) {
      logger.warn('No LLM API key configured, skipping AI analysis');
      return {
        explanation: this.generateBasicExplanation(workflow),
        issues: [],
        suggestions: this.generateBasicSuggestions(workflow, staticIssues),
        risks: [],
      };
    }

    const prompt = this.buildPrompt(workflow, executionHistory, metrics, staticIssues);

    try {
      const response = await this.callLLM(prompt, llmConfig);
      return this.parseResponse(response);
    } catch (error) {
      logger.error('LLM analysis failed', { error: error.message, provider: llmConfig.provider });
      return {
        explanation: this.generateBasicExplanation(workflow),
        issues: [],
        suggestions: [],
        risks: [],
      };
    }
  }

  /**
   * Build the prompt for LLM
   */
  buildPrompt(workflow, executionHistory, metrics, staticIssues) {
    const workflowSummary = {
      name: workflow.name,
      description: workflow.description,
      nodeCount: workflow.nodes?.length || 0,
      connectionCount: workflow.connections?.length || 0,
      nodes: (workflow.nodes || []).map(n => ({
        id: n.id,
        type: n.type || n.data?.type,
        name: n.data?.name || n.id,
        config: this.sanitizeConfig(n.data?.config),
      })),
      connections: (workflow.connections || []).map(c => ({
        from: c.source,
        to: c.target,
      })),
    };

    const executionSummary = executionHistory.length > 0 ? {
      totalExecutions: executionHistory.length,
      successRate: (executionHistory.filter(e => e.status === 'completed').length / executionHistory.length * 100).toFixed(1) + '%',
      avgDuration: Math.round(executionHistory.reduce((sum, e) => sum + (e.duration || 0), 0) / executionHistory.length) + 'ms',
      recentFailures: executionHistory.filter(e => e.status === 'failed').slice(0, 3).map(e => ({
        error: e.error,
        nodeId: e.failedNodeId,
      })),
    } : null;

    return `You are a workflow automation expert analyzing a NodeFlow workflow. Respond ONLY with valid JSON.

WORKFLOW:
${JSON.stringify(workflowSummary, null, 2)}

${executionSummary ? `EXECUTION HISTORY:
${JSON.stringify(executionSummary, null, 2)}` : ''}

${staticIssues.length > 0 ? `STATIC ISSUES DETECTED:
${JSON.stringify(staticIssues, null, 2)}` : ''}

Analyze this workflow and respond with this exact JSON structure:
{
  "explanation": "2-3 sentence plain English description of what this workflow does",
  "dataFlow": "Brief description of how data flows through the workflow",
  "issues": [
    {
      "type": "error|warning|info",
      "nodeId": "node-id or null",
      "message": "Issue description",
      "suggestion": "How to fix it"
    }
  ],
  "suggestions": [
    {
      "type": "performance|reliability|structure|security",
      "message": "Improvement suggestion",
      "impact": "high|medium|low"
    }
  ],
  "risks": [
    {
      "type": "scalability|reliability|security|cost",
      "message": "Risk description",
      "severity": "high|medium|low"
    }
  ]
}

Focus on:
1. Logical issues (wrong connections, missing steps)
2. Operational issues (no error handling, no retries)
3. Performance (sequential when parallel possible, no caching)
4. Reliability (single points of failure, no timeouts)
5. Security (exposed secrets, missing auth)

Be specific. Reference node names/IDs. Be concise.`;
  }

  /**
   * Call the LLM API with streaming
   * @param {string} prompt 
   * @param {Object} llmConfig 
   * @param {Function} onChunk - Callback for each chunk of text
   */
  async callLLMStream(prompt, llmConfig, onChunk) {
    const primaryConfig = this.setConfig(llmConfig);
    const attempts = [primaryConfig, ...this.buildFallbackConfigs(primaryConfig)];
    let lastError = null;

    for (let i = 0; i < attempts.length; i++) {
      const { provider, apiKey, model } = attempts[i];
      try {
        if (provider === 'openai') {
          return await this.callOpenAIStream(prompt, apiKey, model, onChunk);
        }
        if (provider === 'groq') {
          return await this.callGroqStream(prompt, apiKey, model, onChunk);
        }
        if (provider === 'deepseek') {
          return await this.callDeepSeekStream(prompt, apiKey, model, onChunk);
        }

        // Fallback for non-stream providers: emit full response as one chunk.
        const fullResponse = await this.callLLM(prompt, { provider, apiKey, model });
        onChunk(fullResponse);
        return fullResponse;
      } catch (error) {
        lastError = error;
        if (i === attempts.length - 1 || !this.isFallbackWorthyError(error)) {
          throw error;
        }
      }
    }

    throw lastError || new Error('LLM stream call failed');
  }

  /**
   * Call the LLM API
   */
  async callLLM(prompt, llmConfig) {
    const primaryConfig = this.setConfig(llmConfig);
    const attempts = [primaryConfig, ...this.buildFallbackConfigs(primaryConfig)];
    let lastError = null;

    for (let i = 0; i < attempts.length; i++) {
      const { provider, apiKey, model } = attempts[i];
      try {
        if (provider === 'openai') {
          return await this.callOpenAI(prompt, apiKey, model);
        }
        if (provider === 'anthropic') {
          return await this.callAnthropic(prompt, apiKey, model);
        }
        if (provider === 'google') {
          return await this.callGoogle(prompt, apiKey, model);
        }
        if (provider === 'ollama') {
          return await this.callOllama(prompt, apiKey, model);
        }
        if (provider === 'groq') {
          return await this.callGroq(prompt, apiKey, model);
        }
        if (provider === 'mistral') {
          return await this.callMistral(prompt, apiKey, model);
        }
        if (provider === 'deepseek') {
          return await this.callDeepSeek(prompt, apiKey, model);
        }
        throw new Error(`Unknown LLM provider: ${provider}`);
      } catch (error) {
        lastError = error;
        if (i === attempts.length - 1 || !this.isFallbackWorthyError(error)) {
          throw error;
        }
      }
    }

    throw lastError || new Error('LLM call failed');
  }

  async callOpenAI(prompt, apiKey, model) {
    const response = await this.fetchWithDiagnostics('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 1500,
      }),
    }, 'OpenAI');

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'OpenAI API error');
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  async callOpenAIStream(prompt, apiKey, model, onChunk) {
    const response = await this.fetchWithDiagnostics('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 1500,
        stream: true,
      }),
    }, 'OpenAI');

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || `OpenAI API error: ${response.statusText}`);
    }

    const reader = response.body ? (response.body.getReader ? response.body.getReader() : null) : null;

    if (reader) {
      const decoder = new TextDecoder('utf-8');

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          this.processOpenAIChunk(chunk, onChunk);
        }
      } catch (error) {
        throw error;
      }
    } else {
      for await (const chunk of response.body) {
        const decoded = new TextDecoder().decode(chunk);
        this.processOpenAIChunk(decoded, onChunk);
      }
    }

    return '';
  }

  processOpenAIChunk(chunk, onChunk) {
    const lines = chunk.split('\n');
    for (const line of lines) {
      if (line.trim() === '') continue;
      if (line.trim() === 'data: [DONE]') continue;

      if (line.startsWith('data: ')) {
        try {
          const json = JSON.parse(line.substring(6));
          const content = json.choices[0]?.delta?.content || '';
          if (content) {
            onChunk(content);
          }
        } catch (e) {
        }
      }
    }
  }

  async callAnthropic(prompt, apiKey, model) {
    const response = await this.fetchWithDiagnostics('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model || 'claude-3-haiku-20240307',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
    }, 'Anthropic');

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Anthropic API error');
    }

    const data = await response.json();
    return data.content[0].text;
  }

  async callGoogle(prompt, apiKey, model) {
    const normalizeGoogleModel = (inputModel) => {
      const raw = (inputModel || 'gemini-2.0-flash').trim();
      const aliases = {
        'gemini-1.5-pro': 'gemini-2.0-flash',
        'gemini-1.5-pro-002': 'gemini-2.0-flash',
        'gemini-1.5-flash': 'gemini-2.0-flash',
        'gemini-1.5-flash-002': 'gemini-2.0-flash',
      };
      return aliases[raw] || raw;
    };

    const executeGoogleRequest = async (modelName) => this.fetchWithDiagnostics(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }],
        }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1500,
        },
      }),
    }, 'Google Gemini');

    const modelName = normalizeGoogleModel(model);
    let response = await executeGoogleRequest(modelName);

    if (!response.ok && response.status === 404 && modelName !== 'gemini-2.0-flash') {
      response = await executeGoogleRequest('gemini-2.0-flash');
    }

    if (!response.ok) {
      const error = await response.json();
      if (response.status === 429) {
        throw new Error('Gemini API rate limit exceeded. Please wait 30-60 seconds before trying again. The free tier allows ~15 requests/minute.');
      }
      throw new Error(error.error?.message || 'Google Gemini API error');
    }

    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
  }

  async callOllama(prompt, ollamaUrl, model) {
    const url = ollamaUrl || process.env.OLLAMA_URL || 'http://localhost:11434';
    const response = await this.fetchWithDiagnostics(`${url}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'llama2',
        prompt,
        stream: false,
      }),
    }, 'Ollama');

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}${errorBody ? ` - ${errorBody}` : ''}`);
    }

    const data = await response.json();
    return data.response;
  }

  async callGroq(prompt, apiKey, model) {
    const response = await this.fetchWithDiagnostics('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 4096,
      }),
    }, 'Groq');

    this.setLastRateLimitInfo(this.extractRateLimitInfo(response, 'groq'));

    if (!response.ok) {
      const error = await response.json();
      this.setLastRateLimitInfo({
        ...(this.getLastRateLimitInfo() || {}),
        error: error.error?.message || `Groq API error: ${response.status}`,
        status: response.status,
      });
      throw new Error(error.error?.message || 'Groq API error');
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  async callGroqStream(prompt, apiKey, model, onChunk) {
    const response = await this.fetchWithDiagnostics('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 4096,
        stream: true,
      }),
    }, 'Groq');

    this.setLastRateLimitInfo(this.extractRateLimitInfo(response, 'groq'));

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      this.setLastRateLimitInfo({
        ...(this.getLastRateLimitInfo() || {}),
        error: error.error?.message || `Groq API error: ${response.statusText}`,
        status: response.status,
      });
      throw new Error(error.error?.message || `Groq API error: ${response.statusText}`);
    }

    // Groq uses the same SSE streaming format as OpenAI
    const reader = response.body?.getReader?.() ?? null;
    if (reader) {
      const decoder = new TextDecoder('utf-8');
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          this.processOpenAIChunk(chunk, onChunk);
        }
      } finally {
        reader.releaseLock();
      }
    } else {
      for await (const chunk of response.body) {
        this.processOpenAIChunk(new TextDecoder().decode(chunk), onChunk);
      }
    }

    return '';
  }

  async callMistral(prompt, apiKey, model) {
    const response = await this.fetchWithDiagnostics('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'mistral-small',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 1500,
      }),
    }, 'Mistral');

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Mistral API error');
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  async callDeepSeek(prompt, apiKey, model) {
    const response = await this.fetchWithDiagnostics('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 1500,
      }),
    }, 'DeepSeek');

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'DeepSeek API error');
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  async callDeepSeekStream(prompt, apiKey, model, onChunk) {
    const response = await this.fetchWithDiagnostics('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 1500,
        stream: true,
      }),
    }, 'DeepSeek');

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || `DeepSeek API error: ${response.statusText}`);
    }

    const reader = response.body ? (response.body.getReader ? response.body.getReader() : null) : null;

    if (reader) {
      const decoder = new TextDecoder('utf-8');

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          this.processOpenAIChunk(chunk, onChunk);
        }
      } catch (error) {
        throw error;
      }
    } else {
      for await (const chunk of response.body) {
        const decoded = new TextDecoder().decode(chunk);
        this.processOpenAIChunk(decoded, onChunk);
      }
    }

    return '';
  }

  /**
   * Parse LLM response
   */
  parseResponse(response) {
    try {
      // Extract JSON from response (handle markdown code blocks)
      let jsonStr = response;
      const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1];
      }

      const parsed = JSON.parse(jsonStr.trim());
      return {
        explanation: parsed.explanation || '',
        dataFlow: parsed.dataFlow || '',
        issues: parsed.issues || [],
        suggestions: parsed.suggestions || [],
        risks: parsed.risks || [],
      };
    } catch (error) {
      logger.error('Failed to parse LLM response', { error: error.message, response });
      return {
        explanation: response.substring(0, 500),
        issues: [],
        suggestions: [],
        risks: [],
      };
    }
  }

  /**
   * Generate basic explanation without LLM
   */
  generateBasicExplanation(workflow) {
    const nodes = workflow.nodes || [];
    const triggers = nodes.filter(n => (n.type || n.data?.type)?.includes('trigger'));
    const actions = nodes.filter(n => !(n.type || n.data?.type)?.includes('trigger'));

    const triggerDesc = triggers.length > 0
      ? `Triggered by ${triggers.map(t => t.data?.name || t.type).join(', ')}`
      : 'No trigger configured';

    const actionDesc = actions.length > 0
      ? `Executes ${actions.length} action(s) including ${actions.slice(0, 3).map(a => a.data?.name || a.type).join(', ')}`
      : 'No actions configured';

    return `${workflow.name || 'Untitled Workflow'}: ${triggerDesc}. ${actionDesc}.`;
  }

  /**
   * Generate basic suggestions without LLM
   */
  generateBasicSuggestions(workflow, staticIssues) {
    const suggestions = [];
    const nodes = workflow.nodes || [];

    // Suggest error handling if missing
    if (staticIssues.some(i => i.code === 'S007')) {
      suggestions.push({
        type: 'reliability',
        message: 'Add error handling to prevent workflow failures from going unnoticed',
        impact: 'high',
      });
    }

    // Suggest parallel execution if sequential
    const httpNodes = nodes.filter(n => (n.type || n.data?.type) === 'http-request');
    if (httpNodes.length > 2) {
      suggestions.push({
        type: 'performance',
        message: 'Consider running independent HTTP requests in parallel',
        impact: 'medium',
      });
    }

    return suggestions;
  }

  /**
   * Helper: Check if node type requires credentials
   */
  requiresCredentials(nodeType) {
    const credentialNodes = [
      'google-sheets', 'gmail', 'google-drive', 'google-calendar',
      'slack', 'discord', 'telegram', 'whatsapp',
      'github', 'notion', 'airtable',
    ];
    return credentialNodes.includes(nodeType);
  }

  /**
   * Helper: Check if node is terminal (no output expected)
   */
  isTerminalNode(nodeType) {
    return ['wait', 'set'].includes(nodeType);
  }

  /**
   * Helper: Sanitize config (remove secrets)
   */
  sanitizeConfig(config) {
    if (!config) return {};
    const sanitized = { ...config };
    const sensitiveKeys = ['password', 'secret', 'token', 'apiKey', 'api_key', 'accessToken'];
    sensitiveKeys.forEach(key => {
      if (sanitized[key]) sanitized[key] = '[REDACTED]';
    });
    return sanitized;
  }

  /**
   * Quick analysis (static only, no LLM)
   */
  quickAnalyze(workflow) {
    const issues = this.runStaticAnalysis(workflow);
    const healthScore = this.calculateHealthScore(workflow, issues);
    const risks = this.assessRisks(workflow, issues);

    return {
      explanation: this.generateBasicExplanation(workflow),
      issues,
      suggestions: this.generateBasicSuggestions(workflow, issues),
      risks,
      healthScore,
      stats: this.getWorkflowStats(workflow),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Calculate workflow health score (0-100)
   */
  calculateHealthScore(workflow, issues) {
    const nodes = workflow.nodes || [];

    if (nodes.length === 0) {
      return { score: 0, grade: 'N/A', label: 'Empty workflow' };
    }

    // Start with 100 and deduct based on issues
    let score = 100;

    issues.forEach(issue => {
      score -= SEVERITY_WEIGHTS[issue.type] || 0;
    });

    // Bonus points for good practices
    const hasErrorHandling = nodes.some(n => {
      const type = n.type || n.data?.type;
      return type === 'error-trigger' || n.data?.config?.continueOnError;
    });
    if (hasErrorHandling) score += 5;

    const hasTrigger = nodes.some(n => (n.type || n.data?.type)?.includes('trigger'));
    if (hasTrigger) score += 5;

    // Clamp score
    score = Math.max(0, Math.min(100, score));

    // Determine grade
    let grade, label;
    if (score >= 90) { grade = 'A'; label = 'Excellent'; }
    else if (score >= 80) { grade = 'B'; label = 'Good'; }
    else if (score >= 70) { grade = 'C'; label = 'Fair'; }
    else if (score >= 60) { grade = 'D'; label = 'Needs Work'; }
    else { grade = 'F'; label = 'Critical Issues'; }

    return { score: Math.round(score), grade, label };
  }

  /**
   * Assess workflow risks
   */
  assessRisks(workflow, issues) {
    const risks = [];
    const nodes = workflow.nodes || [];

    // External dependency risk
    const externalNodes = nodes.filter(n => {
      const type = n.type || n.data?.type;
      return ['http-request', 'google-sheets', 'gmail', 'google-drive', 'google-calendar', 'telegram', 'whatsapp'].includes(type);
    });

    if (externalNodes.length > 3) {
      risks.push({
        type: 'reliability',
        severity: 'medium',
        message: `High external dependency (${externalNodes.length} external calls)`,
        suggestion: 'Consider caching or fallback strategies',
      });
    }

    // Single point of failure
    const criticalErrors = issues.filter(i => i.type === 'error');
    if (criticalErrors.length > 0) {
      risks.push({
        type: 'reliability',
        severity: 'high',
        message: `${criticalErrors.length} critical configuration error(s)`,
        suggestion: 'Fix these errors before running the workflow',
      });
    }

    // No error handling risk
    if (issues.some(i => i.code === 'S007')) {
      risks.push({
        type: 'reliability',
        severity: 'medium',
        message: 'No error handling configured',
        suggestion: 'Failures will stop the entire workflow',
      });
    }

    // Security risks
    const securityIssues = issues.filter(i => i.category === 'security');
    if (securityIssues.length > 0) {
      risks.push({
        type: 'security',
        severity: securityIssues.some(i => i.type === 'error') ? 'high' : 'medium',
        message: `${securityIssues.length} security concern(s) detected`,
        suggestion: 'Review security configuration before deployment',
      });
    }

    // Scalability risk
    const loopWithoutBatch = issues.filter(i => i.code === 'S022');
    if (loopWithoutBatch.length > 0) {
      risks.push({
        type: 'scalability',
        severity: 'low',
        message: 'Loops without batch limits may cause issues with large datasets',
        suggestion: 'Add batch size or concurrency limits',
      });
    }

    return risks;
  }

  /**
   * Get workflow statistics
   */
  getWorkflowStats(workflow) {
    const nodes = workflow.nodes || [];
    const connections = workflow.connections || [];

    const nodesByCategory = {};
    nodes.forEach(node => {
      const type = node.type || node.data?.type;
      const metadata = this.nodeMetadata[type];
      const category = metadata?.category || 'other';
      nodesByCategory[category] = (nodesByCategory[category] || 0) + 1;
    });

    const triggers = nodes.filter(n => (n.type || n.data?.type)?.includes('trigger'));
    const endpoints = nodes.filter(n => {
      const outgoing = connections.filter(c => c.source === n.id);
      return outgoing.length === 0;
    });

    // Calculate simple mock estimated metrics
    const externalCalls = nodes.filter(n => ['http-request', 'get-sheets', 'google-sheets', 'gmail', 'google-drive', 'google-calendar', 'telegram', 'whatsapp'].includes(n.type || n.data?.type)).length;
    let estimatedCostPerRun = 0;
    if (externalCalls > 0) estimatedCostPerRun = externalCalls * 0.001; // $0.001 per external call
    const memoryUsage = nodes.length * 15; // roughly 15MB per node base footprint

    return {
      totalNodes: nodes.length,
      totalConnections: connections.length,
      triggers: triggers.length,
      endpoints: endpoints.length,
      nodesByCategory,
      complexity: this.calculateComplexity(nodes, connections),
      estimatedCostPerRun: `$${estimatedCostPerRun.toFixed(3)}`,
      memoryUsage: `~${memoryUsage} MB`,
    };
  }

  /**
   * Calculate workflow complexity score
   */
  calculateComplexity(nodes, connections) {
    if (nodes.length === 0) return 'none';

    const branchingNodes = nodes.filter(n => {
      const type = n.type || n.data?.type;
      return ['if-else', 'switch', 'loop'].includes(type);
    }).length;

    const ratio = connections.length / nodes.length;
    const score = nodes.length + (branchingNodes * 2) + (ratio * 3);

    if (score < 5) return 'simple';
    if (score < 15) return 'moderate';
    if (score < 30) return 'complex';
    return 'very-complex';
  }

  /**
   * Get issues grouped by category
   */
  getIssuesByCategory(issues) {
    const grouped = {};
    issues.forEach(issue => {
      const category = issue.category || 'other';
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(issue);
    });
    return grouped;
  }

  /**
   * Get issue summary counts
   */
  getIssueSummary(issues) {
    return {
      total: issues.length,
      errors: issues.filter(i => i.type === 'error').length,
      warnings: issues.filter(i => i.type === 'warning').length,
      info: issues.filter(i => i.type === 'info').length,
    };
  }
}

module.exports = new WorkflowCompass();
