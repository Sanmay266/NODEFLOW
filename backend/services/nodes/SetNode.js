/**
 * Set Node
 * Set or modify data fields
 */

const ProcessorNode = require('../ProcessorNode');

class SetNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    // Statistics
    this.operationsCount = 0;
  }

  // Update config - called when node is reused from pool
  updateConfig(config = {}) {
    this.config = config;
    this.mode = config.mode || 'set';
    this.fields = config.fields || {};
  }

  // Reset method for pool reuse
  reset() {
    super.reset && super.reset();
    this.operationsCount = 0;
  }

  async performExecution(inputs, context) {
    try {
      // Extract actual data from inputs
      const inputData = this.extractInputData(inputs);

      this.logger.log('Set node performExecution', {
        mode: this.mode,
        hasInputData: inputData !== null && inputData !== undefined,
        inputDataType: typeof inputData,
        isArray: Array.isArray(inputData),
        isEmptyObject: typeof inputData === 'object' && inputData !== null && Object.keys(inputData).length === 0,
      });

      // Handle array input for set/add/remove modes
      // Statistics mode handles arrays internally already
      if (Array.isArray(inputData) && this.mode !== 'statistics') {
        const results = inputData.map(item => {
          switch (this.mode) {
            case 'set':
              return this.setFields(item);
            case 'add':
              return this.addFields(item || {});
            case 'remove':
              return this.removeFields(item || {});
            default:
              return item;
          }
        });

        this.operationsCount += results.length;
        return results;
      }

      let result;

      switch (this.mode) {
        case 'set':
          result = this.setFields(inputData);
          break;
        case 'add':
          result = this.addFields(inputData || {});
          break;
        case 'remove':
          result = this.removeFields(inputData || {});
          break;
        case 'statistics':
          result = this.calculateStatistics(inputData);
          break;
        default:
          throw new Error(`Unsupported mode: ${this.mode}`);
      }

      this.operationsCount++;

      return result;

    } catch (error) {
      this.logger.error('Set operation failed', error);
      throw new Error(`Set operation failed: ${error.message}`);
    }
  }

  // Override to bypass parameter resolution since Set node uses static config
  async executeWithResolvedConfig(config, inputs, context) {
    return this.performExecution(inputs, context);
  }

  // Extract actual data from wrapped input format
  extractInputData(inputs) {
    if (!inputs) return null;

    // Handle DataFlowEngine format (inputs.main)
    if (inputs.main && Array.isArray(inputs.main)) {
      if (inputs.main.length === 0) return [];

      const firstItem = inputs.main[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        // Return all items unwrapped if array
        if (inputs.main.length > 1) {
          return inputs.main.map(item => item.json).flat();
        }
        return firstItem.json;
      }

      return inputs.main.length === 1 ? firstItem : inputs.main.flat();
    }

    // Handle array of items
    if (Array.isArray(inputs)) {
      if (inputs.length === 0) return [];

      // If items have .json property, extract it
      const firstItem = inputs[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        // Return all items unwrapped if array
        if (inputs.length > 1) {
          return inputs.map(item => item.json).flat();
        }
        return firstItem.json;
      }

      return inputs.length === 1 ? firstItem : inputs.flat();
    }

    // Handle items wrapper
    if (inputs.items && Array.isArray(inputs.items)) {
      if (inputs.items.length === 0) return [];

      const firstItem = inputs.items[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        if (inputs.items.length > 1) {
          return inputs.items.map(item => item.json).flat();
        }
        return firstItem.json;
      }

      return inputs.items.length === 1 ? firstItem : inputs.items.flat();
    }

    // Handle single wrapped item
    if (typeof inputs === 'object' && 'json' in inputs) {
      return inputs.json;
    }

    // Return as-is (could be empty object {})
    return inputs;
  }

  setFields(inputs) {
    // Replace entire object with new fields
    const result = { ...this.fields };

    this.logger.log('Set node setFields', {
      fieldsKeys: Object.keys(this.fields),
      resultKeys: Object.keys(result),
    });

    // Process template values
    for (const [key, value] of Object.entries(result)) {
      if (typeof value === 'string' && value.includes('{{')) {
        try {
          result[key] = this.processTemplate(value, inputs);
        } catch (err) {
          this.logger.warn(`Failed to process template for field ${key}`, err);
          result[key] = value; // Check if we should leave as is or set to null
        }
      }
    }

    this.logger.log('Set node returning', {
      resultKeys: Object.keys(result),
    });

    return result;
  }

  addFields(inputs) {
    // Add fields to existing input
    const result = { ...(inputs || {}) }; // Handle null/undefined inputs

    for (const [key, value] of Object.entries(this.fields)) {
      if (typeof value === 'string' && value.includes('{{')) {
        try {
          result[key] = this.processTemplate(value, inputs);
        } catch (err) {
          this.logger.warn(`Failed to process template for field ${key}`, err);
          result[key] = value;
        }
      } else {
        result[key] = value;
      }
    }

    this.logger.log('Set node addFields', {
      inputKeys: Object.keys(result),
      fieldsToAdd: Object.keys(this.fields),
    });

    return result;
  }

  removeFields(inputs) {
    // Remove specified fields from input
    const result = { ...(inputs || {}) }; // Handle null/undefined inputs

    const fieldsToRemove = Array.isArray(this.fields) ? this.fields : Object.keys(this.fields);

    for (const field of fieldsToRemove) {
      delete result[field];
    }

    return result;
  }

  calculateStatistics(inputs) {
    const data = Array.isArray(inputs) ? inputs : [inputs];

    // Filter out non-numeric values for calculation, but keep count of all
    const numericValues = data
      .map(item => {
        // Handle wrapped items
        const val = item && item.json ? item.json : item;
        // Try to find a number in the object if it's an object, or use the value itself
        if (typeof val === 'number') return val;
        // If it's an object with a 'value' field, try that
        if (val && typeof val === 'object' && 'value' in val) return Number(val.value);
        return Number(val);
      })
      .filter(val => !isNaN(val));

    const count = data.length;
    const validCount = numericValues.length;

    if (validCount === 0) {
      return {
        count,
        validCount,
        sum: 0,
        average: 0,
        min: 0,
        max: 0,
      };
    }

    const sum = numericValues.reduce((a, b) => a + b, 0);
    const min = Math.min(...numericValues);
    const max = Math.max(...numericValues);
    const average = sum / validCount;

    return {
      count,
      validCount,
      sum,
      average,
      min,
      max,
    };
  }

  processTemplate(template, inputs) {
    if (!template || !template.includes('{{')) return template;

    // Safety check for inputs
    const safeInputs = inputs || {};

    let result = template;

    // Warn if user tries to use "outputs" or "$node" which are not supported in SetNode yet
    if (template.includes('{{outputs.') || template.includes('{{$node') || template.includes('{{ $node')) {
      this.logger.warn('SetNode only supports {{inputs.field}} syntax currently. References to outputs or $node are ignored.');
    }

    // Replace {{inputs.field}} patterns
    const inputPattern = /\{\{inputs\.([^}]+)\}\}/g;
    result = result.replace(inputPattern, (match, path) => {
      const value = this.getNestedValue(safeInputs, path);
      return value !== undefined ? String(value) : match;
    });

    return result;
  }

  getNestedValue(obj, path) {
    if (!obj) return undefined;
    try {
      return path.split('.').reduce((current, key) => {
        return current && current[key] !== undefined ? current[key] : undefined;
      }, obj);
    } catch (e) {
      return undefined;
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Set',
      description: 'Set or modify data fields',
      icon: '📝',
      color: '#3B82F6', // Blue 500
      category: 'processors',
      outputs: [
        {
          id: 'output',
          name: 'Output',
          type: 'any',
        },
      ],
      configSchema: {
        mode: {
          type: 'select',
          label: 'Mode',
          options: [
            { value: 'set', label: 'Set Values' },
            { value: 'add', label: 'Add Fields' },
            { value: 'remove', label: 'Remove Fields' },
            { value: 'statistics', label: 'Calculate Statistics' },
          ],
          default: 'set',
        },
        fields: {
          type: 'json',
          label: 'Fields',
          placeholder: '{"newField": "value", "count": 42}',
          description: 'Fields to set/add/remove (not used for statistics mode)',
        },
      },
    };
  }

  validateConfig(config) {
    const validModes = ['set', 'add', 'remove', 'statistics'];
    
    // Validate mode
    if (config.mode && !validModes.includes(config.mode)) {
      throw new Error(`Invalid mode: ${config.mode}. Must be one of: ${validModes.join(', ')}`);
    }

    // Statistics mode doesn't require fields
    if (config.mode === 'statistics') {
      return super.validateConfig(config);
    }

    // For other modes, fields are required
    if (!config.fields) {
      throw new Error(`Fields configuration is required for ${config.mode || 'set'} mode`);
    }

    // Validate fields is an object (for set/add modes) or array (for remove mode)
    if (config.mode === 'remove') {
      if (!Array.isArray(config.fields) && typeof config.fields !== 'object') {
        throw new Error('Fields must be an array of field names or an object for remove mode');
      }
    } else {
      if (typeof config.fields !== 'object' || Array.isArray(config.fields)) {
        throw new Error('Fields must be an object with key-value pairs for set/add mode');
      }
      if (Object.keys(config.fields).length === 0) {
        throw new Error('At least one field must be specified for set/add mode');
      }
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      mode: this.mode,
      operationsCount: this.operationsCount,
    };
  }
}

module.exports = SetNode;
