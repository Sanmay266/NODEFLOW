/**
 * Base Node Class for NodeFlow
 * Modern, secure, and ReactFlow-compatible node system
 */

const { SecureLogger } = require('../utils/securityUtils');
const { evaluateExpression } = require('../utils/sandboxExecutor');
const { v4: uuidv4 } = require('uuid');

class BaseNode {
  constructor(id, type, config = {}) {
    this.id = id;
    this.type = type;
    this.config = config;
    this.logger = new SecureLogger(`${type}Node`);

    // Performance tracking
    this.executionCount = 0;
    this.totalExecutionTime = 0;
    this.lastExecutionTime = null;

    // Node metadata for ReactFlow UI
    this.metadata = this.getNodeMetadata();
  }

  // Abstract method - must be implemented by subclasses
  async execute(inputs, context) {
    const startTime = performance.now();

    try {
      this.logger.log(`Executing node ${this.id}`, {
        type: this.type,
        hasInputs: !!(inputs && (inputs.main?.length > 0 || Object.keys(inputs.handles || {}).length > 0)),
      });

      // Validate inputs
      this.validateInputs(inputs);

      // Process inputs into usable format
      const processedInputs = this.processInputs(inputs, context);

      // Execute the node logic
      const result = await this.performExecution(processedInputs, context);

      // Track performance
      const endTime = performance.now();
      const executionTime = endTime - startTime;
      this.updatePerformanceMetrics(executionTime);

      this.logger.log(`Node ${this.id} completed`, {
        executionTime: Math.round(executionTime),
        success: true,
        outputSize: this.getDataSize(result),
      });

      return {
        success: true,
        data: result,
        nodeId: this.id,
        nodeType: this.type,
        executionTime,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      const endTime = performance.now();
      const executionTime = endTime - startTime;

      // Stop signals are intentional and should not be reported as node failures.
      if (error.isWorkflowStopSignal) {
        this.logger.log(`Node ${this.id} requested workflow stop`, {
          executionTime: Math.round(executionTime),
          stopData: error.stopData,
        });
        throw error;
      }

      this.logger.error(`Node ${this.id} failed`, error);

      throw new Error(`${this.type} node execution failed: ${error.message}`);
    }
  }

  // Main execution method with parameter resolution
  async performExecution(inputs, context) {
    try {
      // Resolve parameters first
      const resolvedConfig = await this.resolveParameters(inputs, context);

      // Call the actual execution method with resolved config
      return await this.executeWithResolvedConfig(resolvedConfig, inputs, context);
    } catch (error) {
      this.logger.error('Execution failed', error);
      throw error;
    }
  }

  // Abstract method - must be implemented by subclasses
  async executeWithResolvedConfig(config, inputs, context) {
    throw new Error(`executeWithResolvedConfig method must be implemented by ${this.type} node`);
  }

  // Parameter Resolution System
  async resolveParameters(inputs, context) {
    try {
      // Create deep copy to avoid mutations
      const configCopy = JSON.parse(JSON.stringify(this.config));

      // Create resolution context
      const resolutionContext = this.createResolutionContext(inputs, context);

      // Resolve all parameters recursively
      const resolvedConfig = await this.resolveObjectRecursively(configCopy, resolutionContext);

      return resolvedConfig;
    } catch (error) {
      this.logger.warn('Parameter resolution failed, using original config', error);
      return this.config;
    }
  }

  // Create context for parameter resolution
  createResolutionContext(inputs, context) {
    // When processInputs returns a single item, it's an unwrapped object (not an array)
    // When it returns multiple items, it's an array
    const inputData = Array.isArray(inputs) && inputs.length > 0 
      ? inputs[0] 
      : (inputs && typeof inputs === 'object' ? inputs : {});

    return {
      $json: inputData,
      $items: Array.isArray(inputs) ? inputs : (inputs ? [inputs] : []),
      $input: inputData,
      $node: {
        id: this.id,
        type: this.type,
        name: this.config.name || this.type,
      },
      $workflow: {
        id: context.workflowId || 'unknown',
        executionId: context.executionId || 'unknown',
      },
      $execution: {
        id: context.executionId || 'unknown',
        userId: context.userId || 'unknown',
        timestamp: new Date().toISOString(),
      },
      $vars: this.getGlobalVariables(context),
      $credentials: this.getCredentials(context),
      $env: this.getEnvironmentVariables(),
      // Built-in functions
      $now: new Date().toISOString(),
      $uuid: uuidv4(),
      $timestamp: Date.now(),
      $randomInt: (min = 0, max = 100) => Math.floor(Math.random() * (max - min + 1)) + min,
      $base64Encode: (str) => Buffer.from(String(str)).toString('base64'),
      $base64Decode: (str) => Buffer.from(String(str), 'base64').toString(),
      $urlEncode: (str) => encodeURIComponent(String(str)),
      $urlDecode: (str) => decodeURIComponent(String(str)),
      $toLowerCase: (str) => String(str).toLowerCase(),
      $toUpperCase: (str) => String(str).toUpperCase(),
      $trim: (str) => String(str).trim(),
    };
  }

  // Keys that contain raw JavaScript or expressions that should NOT be resolved as templates
  // These are handled by their respective node implementations
  static SKIP_RESOLUTION_KEYS = new Set(['code', 'condition', 'rules', 'field']);

  // Recursively resolve objects and arrays
  async resolveObjectRecursively(obj, context, currentKey = null) {
    // Skip keys that contain raw code/expressions
    if (currentKey && BaseNode.SKIP_RESOLUTION_KEYS.has(currentKey)) {
      return obj;
    }

    if (typeof obj === 'string') {
      return await this.resolveString(obj, context);
    }

    if (Array.isArray(obj)) {
      return await Promise.all(obj.map(item => this.resolveObjectRecursively(item, context)));
    }

    if (obj && typeof obj === 'object') {
      const resolved = {};
      for (const [key, value] of Object.entries(obj)) {
        resolved[key] = await this.resolveObjectRecursively(value, context, key);
      }
      return resolved;
    }

    return obj;
  }

  // Resolve template expressions in strings
  async resolveString(str, context) {
    if (typeof str !== 'string') return str;

    // Match template expressions: {{expression}}
    const matches = [...str.matchAll(/\{\{([^}]+)\}\}/g)];
    if (matches.length === 0) return str;

    let result = str;
    for (const match of matches) {
      const [fullMatch, expression] = match;
      try {
        const trimmedExpr = expression.trim();

        // Check if it's a simple field reference (no operators, function calls, etc.)
        const isSimpleField = /^[a-zA-Z_$][a-zA-Z0-9_$.]*$/.test(trimmedExpr);

        if (isSimpleField) {
          // Simple field access like "user_name" or "user.name"
          let resolvedValue;

          if (trimmedExpr.includes('.')) {
            // Nested access
            const parts = trimmedExpr.split('.');
            resolvedValue = parts.reduce((obj, part) => obj?.[part], context);
          } else {
            // Direct access
            resolvedValue = context[trimmedExpr];
          }

          // For simple fields, return the value or empty string if undefined
          if (resolvedValue !== undefined && resolvedValue !== null) {
            result = result.replace(fullMatch, this.valueToString(resolvedValue));
          } else {
            result = result.replace(fullMatch, '');
          }
        } else {
          // Only evaluate as expression if it's NOT a simple field reference
          // This handles complex expressions like "user.age > 18" or "$now"
          const resolvedValue = await this.evaluateExpression(trimmedExpr, context);
          result = result.replace(fullMatch, this.valueToString(resolvedValue));
        }
      } catch (error) {
        this.logger.warn(`Failed to resolve expression: ${expression}`, error);
        // Keep original if resolution fails
      }
    }
    return result;
  }

  // Helper method to resolve input values with template expressions
  // Used by nodes to get values from config that may contain {{field}} references
  resolveInput(configValue, inputs) {
    if (configValue === undefined || configValue === null) {
      return undefined;
    }

    // If it's not a string, return as-is
    if (typeof configValue !== 'string') {
      return configValue;
    }

    // If it doesn't contain template expressions, return as-is
    if (!configValue.includes('{{')) {
      return configValue;
    }

    // Create a simple context from inputs
    const context = typeof inputs === 'object' ? inputs : { value: inputs };

    // Resolve template expressions
    const resolved = configValue.replace(/\{\{([^}]+)\}\}/g, (match, expression) => {
      try {
        const fieldName = expression.trim();

        // Try to get the value from inputs
        let value;

        // Support nested field access like user.name or user_name
        if (fieldName.includes('.')) {
          const parts = fieldName.split('.');
          value = parts.reduce((obj, part) => obj?.[part], context);
        } else {
          value = context[fieldName];
        }

        // If value is found, return it
        if (value !== undefined && value !== null) {
          return typeof value === 'object' ? JSON.stringify(value) : String(value);
        }

        // Return original if not found
        return match;
      } catch (error) {
        this.logger.warn(`Failed to resolve input expression: ${expression}`, error);
        return match;
      }
    });

    return resolved;
  }

  // Safely evaluate expressions using isolated-vm
  async evaluateExpression(expression, context) {
    try {
      return await evaluateExpression(expression, context, 1000);
    } catch (error) {
      this.logger.error('Expression evaluation failed', error);
      throw new Error(`Failed to evaluate expression: ${error.message}`);
    }
  }

  // Advanced input validation with expressions
  async validateInput(inputs, config) {
    // Check if input validation is enabled in config
    if (!config?.inputValidation?.enabled) {
      return { valid: true };
    }

    const { expression: validationExpression, errorMessage } = config.inputValidation;

    if (!validationExpression) {
      return { valid: true };
    }

    try {
      // Create validation context
      const validationContext = {
        input: inputs,
        data: Array.isArray(inputs) && inputs.length > 0 ? inputs[0] : inputs,
        items: Array.isArray(inputs) ? inputs : [inputs],
        count: Array.isArray(inputs) ? inputs.length : 1,
      };

      // Evaluate validation expression
      const result = await evaluateExpression(
        `(function() { ${validationExpression} })()`,
        validationContext,
        2000,
      );

      if (!result) {
        throw new Error(errorMessage || 'Input validation failed');
      }

      return { valid: true };

    } catch (error) {
      this.logger.warn('Input validation expression failed', error);
      return {
        valid: false,
        error: `Validation error: ${error.message}`,
      };
    }
  }

  // Convert resolved values to strings for replacement
  valueToString(value) {
    if (value === null || value === undefined) {
      return '';
    }
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  }

  // Get global variables (placeholder)
  getGlobalVariables(context) {
    return context.globalVariables || {};
  }

  // Get credentials (placeholder)
  getCredentials(context) {
    return context.credentials || {};
  }

  // Get filtered environment variables
  getEnvironmentVariables() {
    // Only expose safe environment variables
    const safeEnvVars = {};
    const allowedPrefixes = ['NODEFLOW_', 'NODE_ENV'];

    for (const [key, value] of Object.entries(process.env)) {
      if (allowedPrefixes.some(prefix => key.startsWith(prefix))) {
        safeEnvVars[key] = value;
      }
    }

    return safeEnvVars;
  }

  // Input validation - can be overridden by subclasses
  validateInputs(inputs) {
    // Basic validation - subclasses can override for specific requirements
    if (this.metadata.inputs && this.metadata.inputs.length > 0) {
      // Check if required inputs are present
      // This is a basic implementation
    }
  }

  // Process inputs into a usable format for the node
  processInputs(inputs, context) {
    if (!inputs) {
      return { items: [] };
    }

    // Handle n8n-style input format
    const items = [];

    // Process main inputs
    if (inputs.main && Array.isArray(inputs.main)) {
      // Unwrap json property from each item
      items.push(...inputs.main.map(item => {
        if (item && typeof item === 'object' && 'json' in item) {
          return item.json;
        }
        return item;
      }));
    }

    // Process named handle inputs
    if (inputs.handles && typeof inputs.handles === 'object') {
      Object.entries(inputs.handles).forEach(([handleName, handleData]) => {
        if (Array.isArray(handleData)) {
          handleData.forEach(inputData => {
            // Unwrap n8n style if needed
            let data = inputData;
            if (data && typeof data === 'object' && 'json' in data) {
              data = data.json;
            }

            if (Array.isArray(data)) {
              // Map each item in the array to include the handle
              items.push(...data.map(item => {
                if (typeof item === 'object' && item !== null) {
                  return { ...item, _handle: handleName };
                }
                return { value: item, _handle: handleName };
              }));
            } else if (data !== undefined && data !== null) {
              // Single item
              if (typeof data === 'object') {
                items.push({ ...data, _handle: handleName });
              } else {
                items.push({ value: data, _handle: handleName });
              }
            }
          });
        }
      });
    }

    // If no inputs, create empty item for trigger nodes
    if (items.length === 0 && this.isTriggerNode()) {
      items.push({});
    }

    // Return unwrapped items
    return items.length === 1 ? items[0] : items;
  }

  // Check if this is a trigger node
  isTriggerNode() {
    return this.type.includes('trigger');
  }

  // Get data size for logging
  getDataSize(data) {
    try {
      return JSON.stringify(data).length;
    } catch {
      return 0;
    }
  }

  // Update performance metrics
  updatePerformanceMetrics(executionTime) {
    this.executionCount++;
    this.totalExecutionTime += executionTime;
    this.lastExecutionTime = executionTime;
  }

  // Get performance metrics
  getPerformanceMetrics() {
    return {
      executionCount: this.executionCount,
      totalExecutionTime: this.totalExecutionTime,
      averageExecutionTime: this.executionCount > 0 ? this.totalExecutionTime / this.executionCount : 0,
      lastExecutionTime: this.lastExecutionTime,
    };
  }

  // Get node metadata for ReactFlow UI (should be overridden by subclasses)
  getNodeMetadata() {
    return {
      id: this.id,
      type: this.type,
      category: 'general',
      name: this.type.charAt(0).toUpperCase() + this.type.slice(1),
      description: `${this.type} node`,
      icon: '⚙️',
      color: '#6B7280',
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
          id: 'output',
          name: 'Output',
          type: 'any',
        },
      ],
      configSchema: {
        // Default empty config schema
      },
    };
  }

  // Get node configuration schema for UI forms
  getConfigSchema() {
    return this.metadata.configSchema || {};
  }

  // Validate node configuration
  validateConfig(config) {
    // Default validation - can be extended by subclasses
    return true;
  }

  // Get node status for UI
  getStatus() {
    return {
      id: this.id,
      type: this.type,
      status: 'ready',
      lastExecution: this.lastExecutionTime ? new Date().toISOString() : null,
      metrics: this.getPerformanceMetrics(),
    };
  }

  // Reset node state for reuse in pool
  // Override in subclasses if node has state that needs clearing
  reset() {
    // Clear any execution-specific state
    // Subclasses should override this if they have additional state
    // Note: We don't reset performance metrics as they're useful for monitoring
  }

  // Resume node from saved state
  // Override in subclasses if node needs to restore state
  resume(state) {
    // Default implementation does nothing
  }

  // Clone node with new ID (useful for duplicating nodes)
  clone(newId) {
    const NodeClass = this.constructor;
    return new NodeClass(newId, this.type, { ...this.config });
  }

  // Serialize node for storage
  serialize() {
    return {
      id: this.id,
      type: this.type,
      config: this.config,
      metadata: this.metadata,
    };
  }

  // Deserialize node from storage
  static deserialize(data) {
    // This will be implemented by the NodeFactory
    throw new Error('Deserialization should be handled by NodeFactory');
  }
}

module.exports = BaseNode;
