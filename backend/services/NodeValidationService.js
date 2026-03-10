/**
 * Node Validation Service
 * Validates node configurations, connections, and workflow structure before execution
 */

const { SecureLogger } = require('../utils/securityUtils');

// Validation patterns
const PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  url: /^(https?:\/\/)?[\w.-]+(\.[a-z]{2,})(\/\S*)?$/i,
  phone: /^\+?[\d\s-()]{10,}$/,
  spreadsheetId: /^[a-zA-Z0-9-_]{20,}$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
};

// Node types that are triggers (no inputs allowed)
const TRIGGER_NODE_TYPES = [
  'webhook-trigger',
  'manual-trigger',
  'schedule-trigger',
  'email-trigger',
];

// Node type categories for connection validation
const NODE_CATEGORIES = {
  triggers: TRIGGER_NODE_TYPES,
  actions: ['http-request', 'telegram', 'whatsapp', 'google-sheets', 'gmail', 'google-drive', 'google-calendar'],
  processors: ['merge', 'if-else', 'switch', 'loop', 'wait'],
};

// Validation schemas for each node type
const NODE_VALIDATION_SCHEMAS = {
  'webhook-trigger': {
    webhookId: { required: false },
    allowedMethods: { required: false, type: 'object' },
  },

  'schedule-trigger': {
    scheduleMode: { required: false, enum: ['simple', 'cron'] },
    rule: {
      required: (config) => config.scheduleMode === 'simple' || !config.scheduleMode,
      enum: ['seconds', 'minutes', 'hours', 'days']
    },
    interval: {
      required: (config) => config.scheduleMode === 'simple' || !config.scheduleMode,
      min: 1, max: 1000, type: 'number',
    },
    cronExpression: {
      required: (config) => config.scheduleMode === 'cron',
      type: 'string',
    },
  },

  'http-request': {
    url: { required: true, type: 'string', minLength: 1 },
    method: { required: true, enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'] },
  },

  'google-sheets': {
    credentialId: { required: false },
    operation: { required: true, enum: ['read', 'append', 'update', 'clear', 'lookup', 'create', 'getSheets', 'batchRead', 'batchUpdate'] },
    spreadsheetId: {
      required: (config) => config.operation !== 'create',
      pattern: PATTERNS.spreadsheetId
    },
  },

  'gmail': {
    credentialId: { required: false },
    operation: { required: true, enum: ['send', 'reply', 'list', 'get', 'search', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel', 'getLabels'] },
    to: {
      required: (config) => config.operation === 'send',
      pattern: PATTERNS.email,
    },
    subject: {
      required: (config) => config.operation === 'send' || config.operation === 'reply',
      maxLength: 998,
    },
  },

  'google-drive': {
    credentialId: { required: false },
    operation: { required: true, enum: ['list', 'upload', 'download', 'delete', 'createFolder'] },
  },

  'google-calendar': {
    credentialId: { required: false },
    operation: { required: true, enum: ['list', 'get', 'create', 'update', 'delete', 'quickAdd', 'listCalendars', 'freeBusy'] },
    calendarId: { required: true },
  },

  'telegram': {
    chatId: { required: true },
    operation: { required: true, enum: ['sendMessage', 'editMessage', 'sendPhoto', 'sendDocument'] },
  },

  'whatsapp': {
    toNumber: { required: true, pattern: PATTERNS.phone },
  },

  'if-else': {
    // Validation depends on conditionType
    // For simple: requires simpleField and simpleOperator
    // For expression/code: requires condition
    // This is handled by the node's own validateConfig method
  },

  'switch': {
    switchField: { required: false, type: 'string', minLength: 1 },
    switchType: { required: false, enum: ['value', 'expression', 'code'] },
    cases: {
      required: false,
      custom: (value) => {
        if (value === undefined || value === null || value === '') return null;
        if (!Array.isArray(value)) return 'cases must be an array';
        for (const item of value) {
          if (!item || typeof item !== 'object') return 'cases must contain objects';
          if (!Object.prototype.hasOwnProperty.call(item, 'value')) return 'each case must have a value';
          if (!Object.prototype.hasOwnProperty.call(item, 'output')) return 'each case must have an output';
        }
        return null;
      },
    },
  },

  'loop': {
    arrayField: {
      required: (config) => config.loopType === 'array' || config.loopType === 'object' || !config.loopType,
    },
  },

  'wait': {
    waitType: { required: true, enum: ['duration', 'condition', 'webhook', 'manual'] },
    duration: {
      required: (config) => config.waitType === 'duration',
      min: 1, type: 'number',
    },
  },

  'merge': {
    mergeMode: { required: true, enum: ['append', 'merge', 'combine', 'zip', 'first', 'last'] },
  },

  'set': {
    mode: { required: true, enum: ['set', 'add', 'remove', 'statistics'] },
    fields: {
      required: (config) => config.mode !== 'statistics',
      type: 'object',
    },
  },

  'split': {
    batchSize: { min: 1, type: 'number' },
  },

  'code': {
    code: { required: true, type: 'string', minLength: 1 },
  },
};

class NodeValidationService {
  constructor() {
    this.logger = new SecureLogger('NodeValidationService');
  }

  /**
   * Validate a node's configuration
   * @param {string} nodeType - The type of node
   * @param {object} config - The node's configuration
   * @returns {object} Validation result
   */
  validateNodeConfig(nodeType, config = {}) {
    const schema = NODE_VALIDATION_SCHEMAS[nodeType];
    const errors = [];

    if (!schema) {
      // No validation schema - allow execution but log warning
      this.logger.warn(`No validation schema for node type: ${nodeType}`);
      return { valid: true, errors: [], warnings: [`No validation schema for ${nodeType}`] };
    }

    for (const [fieldName, rules] of Object.entries(schema)) {
      const value = config[fieldName];
      const fieldErrors = this.validateField(fieldName, value, rules, config);
      errors.push(...fieldErrors);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: [],
    };
  }

  /**
   * Validate a single field
   */
  validateField(fieldName, value, rules, config) {
    const errors = [];

    // Check required
    const isRequired = typeof rules.required === 'function'
      ? rules.required(config)
      : rules.required;

    if (isRequired && (value === undefined || value === null || value === '')) {
      errors.push({
        field: fieldName,
        message: `${fieldName} is required`,
        code: 'REQUIRED',
      });
      return errors; // Don't check other rules if required field is missing
    }

    // Skip other validations if value is empty and not required
    if (value === undefined || value === null || value === '') {
      return errors;
    }

    // Check type
    if (rules.type) {
      const actualType = typeof value;
      if (rules.type === 'number' && actualType !== 'number') {
        // Try to parse as number
        const parsed = Number(value);
        if (isNaN(parsed)) {
          errors.push({
            field: fieldName,
            message: `${fieldName} must be a number`,
            code: 'INVALID_TYPE',
          });
        }
      } else if (rules.type === 'string' && actualType !== 'string') {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be a string`,
          code: 'INVALID_TYPE',
        });
      }
    }

    // Check enum
    if (rules.enum && !rules.enum.includes(value)) {
      errors.push({
        field: fieldName,
        message: `${fieldName} must be one of: ${rules.enum.join(', ')}`,
        code: 'INVALID_ENUM',
      });
    }

    // Check pattern
    if (rules.pattern && typeof value === 'string') {
      // Skip pattern check if value contains template expressions
      if (!value.includes('{{') && !rules.pattern.test(value)) {
        errors.push({
          field: fieldName,
          message: `${fieldName} has invalid format`,
          code: 'INVALID_PATTERN',
        });
      }
    }

    // Check min/max for numbers
    if (rules.min !== undefined) {
      const numValue = Number(value);
      if (!isNaN(numValue) && numValue < rules.min) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be at least ${rules.min}`,
          code: 'MIN_VALUE',
        });
      }
    }

    if (rules.max !== undefined) {
      const numValue = Number(value);
      if (!isNaN(numValue) && numValue > rules.max) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be at most ${rules.max}`,
          code: 'MAX_VALUE',
        });
      }
    }

    // Check minLength/maxLength for strings
    if (rules.minLength !== undefined && typeof value === 'string') {
      if (value.length < rules.minLength) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be at least ${rules.minLength} characters`,
          code: 'MIN_LENGTH',
        });
      }
    }

    if (rules.maxLength !== undefined && typeof value === 'string') {
      if (value.length > rules.maxLength) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be at most ${rules.maxLength} characters`,
          code: 'MAX_LENGTH',
        });
      }
    }

    // Custom validation
    if (rules.custom) {
      const customError = rules.custom(value, config);
      if (customError) {
        errors.push({
          field: fieldName,
          message: customError,
          code: 'CUSTOM_VALIDATION',
        });
      }
    }

    return errors;
  }

  /**
   * Validate all nodes in a workflow before execution
   * @param {Array} nodes - Array of workflow nodes
   * @returns {object} Validation result for all nodes
   */
  validateWorkflowNodes(nodes) {
    const results = {
      valid: true,
      nodeErrors: {},
      totalErrors: 0,
    };

    for (const node of nodes) {
      const nodeConfig = node.data?.config || node.config || {};
      const validation = this.validateNodeConfig(node.type, nodeConfig);

      if (!validation.valid) {
        results.valid = false;
        results.nodeErrors[node.id] = {
          nodeId: node.id,
          nodeType: node.type,
          nodeName: node.data?.name || node.type,
          errors: validation.errors,
        };
        results.totalErrors += validation.errors.length;
      }
    }

    return results;
  }

  /**
   * Validate workflow connections
   * @param {Array} nodes - Array of workflow nodes
   * @param {Array} connections - Array of connections
   * @returns {object} Validation result
   */
  validateConnections(nodes, connections) {
    const errors = [];
    const nodeMap = new Map(nodes.map(n => [n.id, n]));

    for (const conn of connections) {
      const sourceNode = nodeMap.get(conn.source);
      const targetNode = nodeMap.get(conn.target);

      // Check source node exists
      if (!sourceNode) {
        errors.push({
          type: 'INVALID_SOURCE',
          message: `Connection has invalid source node: ${conn.source}`,
          connection: conn,
        });
        continue;
      }

      // Check target node exists
      if (!targetNode) {
        errors.push({
          type: 'INVALID_TARGET',
          message: `Connection has invalid target node: ${conn.target}`,
          connection: conn,
        });
        continue;
      }

      // Check trigger nodes don't have inputs
      if (TRIGGER_NODE_TYPES.includes(targetNode.type)) {
        errors.push({
          type: 'TRIGGER_HAS_INPUT',
          message: `Trigger node "${targetNode.data?.name || targetNode.type}" cannot have incoming connections`,
          nodeId: targetNode.id,
          connection: conn,
        });
      }

      // Check for self-connections
      if (conn.source === conn.target) {
        errors.push({
          type: 'SELF_CONNECTION',
          message: `Node "${sourceNode.data?.name || sourceNode.type}" cannot connect to itself`,
          nodeId: conn.source,
          connection: conn,
        });
      }
    }

    // Check for cycles
    const cycleCheck = this.detectCycles(nodes, connections);
    if (cycleCheck.hasCycle) {
      errors.push({
        type: 'CYCLE_DETECTED',
        message: `Workflow contains a cycle: ${cycleCheck.cycle.join(' → ')}`,
        cycle: cycleCheck.cycle,
      });
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Detect cycles in the workflow graph
   */
  detectCycles(nodes, connections) {
    const adjacencyList = new Map();

    // Build adjacency list
    for (const node of nodes) {
      adjacencyList.set(node.id, []);
    }
    for (const conn of connections) {
      if (adjacencyList.has(conn.source)) {
        adjacencyList.get(conn.source).push(conn.target);
      }
    }

    const visited = new Set();
    const recursionStack = new Set();
    const path = [];

    const dfs = (nodeId) => {
      visited.add(nodeId);
      recursionStack.add(nodeId);
      path.push(nodeId);

      const neighbors = adjacencyList.get(nodeId) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          const result = dfs(neighbor);
          if (result.hasCycle) return result;
        } else if (recursionStack.has(neighbor)) {
          // Found cycle
          const cycleStart = path.indexOf(neighbor);
          return {
            hasCycle: true,
            cycle: [...path.slice(cycleStart), neighbor],
          };
        }
      }

      path.pop();
      recursionStack.delete(nodeId);
      return { hasCycle: false };
    };

    for (const node of nodes) {
      if (!visited.has(node.id)) {
        const result = dfs(node.id);
        if (result.hasCycle) return result;
      }
    }

    return { hasCycle: false };
  }

  /**
   * Validate workflow structure
   * @param {Array} nodes - Array of workflow nodes
   * @param {Array} connections - Array of connections
   * @returns {object} Validation result
   */
  validateWorkflowStructure(nodes, connections) {
    const errors = [];
    const warnings = [];

    if (!nodes || nodes.length === 0) {
      errors.push({
        type: 'EMPTY_WORKFLOW',
        message: 'Workflow has no nodes',
      });
      return { valid: false, errors, warnings };
    }

    // Check for at least one trigger node
    const triggerNodes = nodes.filter(n => TRIGGER_NODE_TYPES.includes(n.type));
    if (triggerNodes.length === 0) {
      errors.push({
        type: 'NO_TRIGGER',
        message: 'Workflow must have at least one trigger node to start execution',
      });
    }

    // Check for disconnected nodes (nodes with no connections)
    const connectedNodes = new Set();
    for (const conn of connections) {
      connectedNodes.add(conn.source);
      connectedNodes.add(conn.target);
    }

    const disconnectedNodes = nodes.filter(n =>
      !connectedNodes.has(n.id) && !TRIGGER_NODE_TYPES.includes(n.type),
    );

    if (disconnectedNodes.length > 0) {
      for (const node of disconnectedNodes) {
        warnings.push({
          type: 'DISCONNECTED_NODE',
          message: `Node "${node.data?.name || node.type}" is not connected to any other node`,
          nodeId: node.id,
        });
      }
    }

    // Check trigger nodes have at least one outgoing connection
    for (const trigger of triggerNodes) {
      const hasOutgoing = connections.some(c => c.source === trigger.id);
      if (!hasOutgoing) {
        warnings.push({
          type: 'TRIGGER_NO_OUTPUT',
          message: `Trigger "${trigger.data?.name || trigger.type}" has no outgoing connections`,
          nodeId: trigger.id,
        });
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Complete workflow validation
   * @param {object} workflow - Workflow with nodes and connections
   * @returns {object} Complete validation result
   */
  validateWorkflow(workflow) {
    const nodes = workflow.nodes || [];
    const connections = workflow.connections || [];

    // Validate structure
    const structureValidation = this.validateWorkflowStructure(nodes, connections);

    // Validate connections
    const connectionValidation = this.validateConnections(nodes, connections);

    // Validate node configurations
    const nodeValidation = this.validateWorkflowNodes(nodes);

    const allErrors = [
      ...structureValidation.errors,
      ...connectionValidation.errors,
      ...Object.values(nodeValidation.nodeErrors).flatMap(n =>
        n.errors.map(e => ({
          ...e,
          nodeId: n.nodeId,
          nodeName: n.nodeName,
          type: 'NODE_CONFIG_ERROR',
        })),
      ),
    ];

    const allWarnings = [
      ...(structureValidation.warnings || []),
    ];

    return {
      valid: allErrors.length === 0,
      errors: allErrors,
      warnings: allWarnings,
      details: {
        structure: structureValidation,
        connections: connectionValidation,
        nodes: nodeValidation,
      },
    };
  }
}

// Singleton instance
const nodeValidationService = new NodeValidationService();

module.exports = nodeValidationService;
