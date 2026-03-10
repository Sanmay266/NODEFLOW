/**
 * Base Action Node Class
 * For nodes that perform external operations (HTTP, Email, Database, etc.)
 */

const BaseNode = require('./BaseNode');

class ActionNode extends BaseNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.isAction = true;
    this.retryCount = 0;
    this.maxRetries = config.maxRetries || 3;
    this.retryDelay = config.retryDelay || 1000;
  }

  // Execute action node (retries are handled by DataFlowEngine's ErrorHandlingService)
  async execute(inputs, context) {
    return await super.execute(inputs, context);
  }

  // Delay utility for retries
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Standardized input data extraction
   * Handles all input formats consistently:
   * - { items: [{ json: {...} }] } - n8n-style from BaseNode.processInputs
   * - { main: [{ json: {...} }] } - raw format from ExecutionContext.getNodeInputs
   * - Direct data object - backwards compatibility
   * 
   * @param {Object} inputs - Raw inputs from execution
   * @returns {Object} - Extracted data object
   */
  extractInputData(inputs) {
    if (!inputs) return {};

    // Handle n8n-style items array format
    if (inputs.items && Array.isArray(inputs.items) && inputs.items.length > 0) {
      const firstItem = inputs.items[0];
      if (firstItem && firstItem.json) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    // Handle main array format from ExecutionContext
    if (inputs.main && Array.isArray(inputs.main) && inputs.main.length > 0) {
      const firstItem = inputs.main[0];
      if (firstItem && firstItem.json) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    // Handle named handles (e.g. inputs.handles.input)
    if (inputs.handles && typeof inputs.handles === 'object') {
      const handlesKeys = Object.keys(inputs.handles);
      if (handlesKeys.length > 0) {
        const firstHandle = handlesKeys[0];
        const handleItems = inputs.handles[firstHandle];
        if (Array.isArray(handleItems) && handleItems.length > 0) {
          const firstItem = handleItems[0];
          if (firstItem && firstItem.json) {
            return firstItem.json;
          }
          return firstItem || {};
        }
      }
    }

    // Handle direct array of items
    if (Array.isArray(inputs) && inputs.length > 0) {
      const firstItem = inputs[0];
      if (firstItem && firstItem.json) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    // Direct data object (backwards compatibility)
    return inputs;
  }

  /**
   * Extract all input items as an array
   * @param {Object} inputs - Raw inputs from execution
   * @returns {Array} - Array of data items
   */
  extractAllInputItems(inputs) {
    if (!inputs) return [];

    // Handle n8n-style items array format
    if (inputs.items && Array.isArray(inputs.items)) {
      return inputs.items.map(item => item.json || item);
    }

    // Handle main array format
    if (inputs.main && Array.isArray(inputs.main) && inputs.main.length > 0) {
      return inputs.main.map(item => item.json || item);
    }

    // Handle named handles
    if (inputs.handles && typeof inputs.handles === 'object') {
      const handlesKeys = Object.keys(inputs.handles);
      if (handlesKeys.length > 0) {
        const firstHandle = handlesKeys[0];
        const handleItems = inputs.handles[firstHandle];
        if (Array.isArray(handleItems) && handleItems.length > 0) {
          return handleItems.map(item => item.json || item);
        }
      }
    }

    // Handle direct array
    if (Array.isArray(inputs)) {
      return inputs.map(item => item.json || item);
    }

    // Single item
    return [inputs];
  }

  /**
   * Process template expressions in a string
   * Replaces {{inputs.field}} and {{context.field}} patterns
   * @param {string} template - Template string with expressions
   * @param {Object} inputs - Input data
   * @param {Object} context - Execution context
   * @returns {string} - Processed string
   */
  processTemplate(template, inputs, context) {
    if (!template || typeof template !== 'string') return template;
    if (!template.includes('{{')) return template;

    let result = template;

    // Extract actual data from inputs
    const inputData = this.extractInputData(inputs);

    // Replace {{inputs.field}} patterns (legacy)
    const inputPattern = /\{\{inputs\.([^}]+)\}\}/g;
    result = result.replace(inputPattern, (match, path) => {
      const value = this.getNestedValue(inputData, path);
      return value !== undefined ? String(value) : match;
    });

    // Replace {{$json.field}} patterns (n8n-style)
    const jsonPattern = /\{\{\s*\$json\.([^}]+?)\s*\}\}/g;
    result = result.replace(jsonPattern, (match, path) => {
      const value = this.getNestedValue(inputData, path.trim());
      return value !== undefined ? String(value) : match;
    });

    // Replace {{data.field}} patterns
    const dataPattern = /\{\{\s*data\.([^}]+?)\s*\}\}/g;
    result = result.replace(dataPattern, (match, path) => {
      const value = this.getNestedValue(inputData, path.trim());
      return value !== undefined ? String(value) : match;
    });

    // Replace {{context.field}} patterns
    if (context) {
      const contextPattern = /\{\{context\.([^}]+)\}\}/g;
      result = result.replace(contextPattern, (match, path) => {
        const value = this.getNestedValue(context, path);
        return value !== undefined ? String(value) : match;
      });
    }

    // Replace bare {{field}} patterns (resolve against input data directly)
    const barePattern = /\{\{([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*)\}\}/g;
    result = result.replace(barePattern, (match, path) => {
      const value = this.getNestedValue(inputData, path);
      return value !== undefined ? String(value) : match;
    });

    return result;
  }

  /**
   * Resolve template expressions in a config value using the current execution inputs.
   * Handles both string values and arrays of strings.
   * Subclasses should call _storeExecutionContext(inputs, context) at the start of
   * performExecution() before using this method.
   * @param {any} value - Config value that may contain {{...}} templates
   * @returns {any} - Resolved value
   */
  resolveConfigValue(value) {
    if (Array.isArray(value)) {
      return value.map(v => this.resolveConfigValue(v));
    }
    if (typeof value !== 'string' || !value.includes('{{')) return value;
    return this.processTemplate(value, this._execInputs, this._execContext);
  }

  /**
   * Store raw inputs and execution context for use by resolveConfigValue.
   * Call at the start of performExecution in subclasses that override it.
   * @param {Object} inputs - Raw inputs from execution
   * @param {Object} context - Execution context
   */
  _storeExecutionContext(inputs, context) {
    this._execInputs = inputs;
    this._execContext = context;
  }

  /**
   * Get nested value from object using dot notation
   * Supports array access like "items[0].name"
   * @param {Object} obj - Source object
   * @param {string} path - Dot-notation path
   * @returns {any} - Value at path or undefined
   */
  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;

    return path.split('.').reduce((current, key) => {
      if (current === undefined || current === null) return undefined;

      // Handle array access like "items[0]"
      const arrayMatch = key.match(/^(\w+)\[(\d+)\]$/);
      if (arrayMatch) {
        const [, arrayKey, index] = arrayMatch;
        return current[arrayKey]?.[parseInt(index)];
      }

      return current[key];
    }, obj);
  }

  // Get action metadata
  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      category: 'actions',
      color: '#3B82F6', // Blue for actions
      isAction: true,
      inputs: [
        {
          id: 'input',
          name: 'Input',
          type: 'any',
          required: true,
        },
      ],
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
    };
  }

  // Get action status
  getStatus() {
    return {
      ...super.getStatus(),
      retryCount: this.retryCount,
      maxRetries: this.maxRetries,
    };
  }

  // Validate action configuration
  validateConfig(config) {
    if (config.maxRetries && (config.maxRetries < 0 || config.maxRetries > 10)) {
      throw new Error('maxRetries must be between 0 and 10');
    }

    if (config.retryDelay && (config.retryDelay < 100 || config.retryDelay > 60000)) {
      throw new Error('retryDelay must be between 100ms and 60s');
    }

    return super.validateConfig(config);
  }
}

module.exports = ActionNode;
