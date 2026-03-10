/**
 * Split Node
 * Split array into individual items
 */

const ProcessorNode = require('../ProcessorNode');

class SplitNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    // Statistics
    this.itemsSplit = 0;
    this.batchesCreated = 0;
  }

  // Update config - called when node is reused from pool
  updateConfig(config = {}) {
    this.config = config;
    this.arrayField = config.arrayField || '';
    this.batchSize = config.batchSize || 1;
  }

  // Reset method for pool reuse
  reset() {
    super.reset && super.reset();
    this.itemsSplit = 0;
    this.batchesCreated = 0;
  }

  async performExecution(inputs, context) {
    try {
      // Extract input data using helper method
      const inputData = this.extractInputData(inputs);

      this.logger.log('Split performExecution', {
        hasInputs: !!inputs,
        inputType: typeof inputs,
        inputData: inputData,
        arrayField: this.arrayField,
      });

      // Get the array to split
      let array;

      if (this.arrayField) {
        array = this.getNestedValue(inputData, this.arrayField);
        this.logger.log('After getNestedValue', {
          arrayField: this.arrayField,
          foundValue: array ? `Array(${array.length})` : array,
          isArray: Array.isArray(array),
        });
      } else if (Array.isArray(inputData)) {
        array = inputData;
      } else {
        throw new Error(`Input must be an array or contain an array field. Received: ${JSON.stringify(inputData).substring(0, 100)}`);
      }

      if (!Array.isArray(array)) {
        throw new Error(`Field "${this.arrayField}" is not an array. Found: ${typeof array}`);
      }

      this.logger.log('Splitting array', {
        itemCount: array.length,
        batchSize: this.batchSize,
      });

      // Split into batches
      const batches = [];
      for (let i = 0; i < array.length; i += this.batchSize) {
        const batch = array.slice(i, i + this.batchSize);

        // Always push individual items, not nested arrays
        // This ensures downstream nodes receive consistent format
        if (this.batchSize === 1) {
          batches.push(batch[0]);
        } else {
          // For batch size > 1, push each item individually
          // The "batch" concept is just for grouping during iteration
          batch.forEach(item => batches.push(item));
        }
      }

      this.itemsSplit += array.length;
      this.batchesCreated += batches.length;

      this.logger.log('Split output', {
        batchesCount: batches.length,
        batchSize: this.batchSize,
      });

      // Return as array of items (always flattened)
      return batches;

    } catch (error) {
      this.logger.error('Split operation failed', error);
      throw new Error(`Split operation failed: ${error.message}`);
    }
  }

  // Extract actual data from wrapped input format
  extractInputData(inputs) {
    if (!inputs) return {};

    // Handle DataFlowEngine's handles.input structure
    if (inputs.handles && inputs.handles.input && Array.isArray(inputs.handles.input)) {
      if (inputs.handles.input.length === 0) return {};

      const firstItem = inputs.handles.input[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return firstItem.json;
      }
      return firstItem;
    }

    // Handle array of items
    if (Array.isArray(inputs)) {
      if (inputs.length === 0) return {};

      // If items have .json property, extract it
      const firstItem = inputs[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return firstItem.json;
      }

      return firstItem;
    }

    // Handle single wrapped item
    if (inputs.json) {
      return inputs.json;
    }

    // Return as-is
    return inputs;
  }

  // Override to bypass parameter resolution but still use fallback
  async executeWithResolvedConfig(config, inputs, context) {
    try {
      return await this.performExecution(inputs, context);
    } catch (error) {
      const errorHandlingService = require('../ErrorHandlingService');
      return errorHandlingService.tryFallback(this, error, context);
    }
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Split',
      description: 'Split array into individual items',
      icon: '✂️',
      color: '#3B82F6', // Blue 500
      category: 'processors',
      outputs: [
        {
          id: 'items',
          name: 'Items',
          type: 'any',
        },
      ],
      configSchema: {
        arrayField: {
          type: 'string',
          label: 'Array Field Path',
          placeholder: 'items or data.list',
          description: 'Path to array in input data',
        },
        batchSize: {
          type: 'number',
          label: 'Batch Size',
          default: 1,
          min: 1,
          description: 'Process items in batches',
        },
      },
    };
  }

  validateConfig(config) {
    // Validate batchSize
    if (config.batchSize !== undefined) {
      if (typeof config.batchSize !== 'number' || isNaN(config.batchSize)) {
        throw new Error('Batch size must be a valid number');
      }
      if (config.batchSize < 1) {
        throw new Error('Batch size must be at least 1');
      }
      if (config.batchSize > 10000) {
        throw new Error('Batch size cannot exceed 10000');
      }
      if (!Number.isInteger(config.batchSize)) {
        throw new Error('Batch size must be an integer');
      }
    }

    // Validate arrayField format (if provided)
    if (config.arrayField && typeof config.arrayField !== 'string') {
      throw new Error('Array field path must be a string');
    }

    // Validate arrayField doesn't contain invalid characters
    if (config.arrayField && !config.arrayField.includes('{{')) {
      const validPathPattern = /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)*$/;
      if (!validPathPattern.test(config.arrayField)) {
        throw new Error('Invalid array field path format. Use dot notation like "data.items"');
      }
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      batchSize: this.batchSize,
      itemsSplit: this.itemsSplit,
      batchesCreated: this.batchesCreated,
    };
  }
}

module.exports = SplitNode;
