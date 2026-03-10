/**
 * Filter Node
 * Filter items by condition
 */

const ProcessorNode = require('../ProcessorNode');

class FilterNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    // Statistics
    this.itemsProcessed = 0;
    this.itemsFiltered = 0;
  }

  // Update config - called when node is reused from pool
  updateConfig(config = {}) {
    this.config = config;
    this.filterType = config.filterType || 'condition';
    this.condition = config.condition || '';
    this.field = config.field || '';
    this.value = config.value || '';
  }

  // Reset method for pool reuse
  reset() {
    super.reset && super.reset();
    this.itemsProcessed = 0;
    this.itemsFiltered = 0;
  }

  async performExecution(inputs, context) {
    try {
      // Extract items from various input formats
      const items = this.extractInputItems(inputs);

      this.logger.log('FilterNode input inspection', {
        inputType: typeof inputs,
        isArray: Array.isArray(inputs),
        itemsLength: items.length,
        firstItem: items[0],
        condition: this.condition,
      });

      let filtered;

      switch (this.filterType) {
        case 'condition':
          filtered = this.filterByCondition(items);
          break;
        case 'field':
          filtered = this.filterByField(items);
          break;
        default:
          throw new Error(`Unsupported filter type: ${this.filterType}`);
      }

      this.itemsProcessed += items.length;
      this.itemsFiltered += filtered.length;

      this.logger.log('FilterNode execution result', {
        inputCount: items.length,
        outputCount: filtered.length,
        filteredCount: items.length - filtered.length,
        firstFiltered: filtered[0],
      });

      return filtered;

    } catch (error) {
      this.logger.error('Filter operation failed', error);
      throw new Error(`Filter operation failed: ${error.message}`);
    }
  }

  // Extract items from various input formats
  extractInputItems(inputs) {
    // Handle DataFlowEngine format
    if (inputs && inputs.main && Array.isArray(inputs.main)) {
      return inputs.main.map(item => {
        if (item && typeof item === 'object' && 'json' in item) {
          return item.json;
        }
        return item;
      }).flat(); // Flatten internal arrays
    }

    // Handle array input
    if (Array.isArray(inputs)) {
      return inputs.map(item => {
        if (item && typeof item === 'object' && 'json' in item) {
          return item.json;
        }
        return item;
      }).flat();
    }

    // Handle single wrapped item
    if (inputs && typeof inputs === 'object' && 'json' in inputs) {
      return [inputs.json];
    }

    // Handle single item
    return [inputs];
  }

  // Override to bypass parameter resolution
  async executeWithResolvedConfig(config, inputs, context) {
    return this.performExecution(inputs, context);
  }

  filterByCondition(items) {
    if (!this.condition) {
      return items;
    }

    // Use safe expression evaluation with jsonata
    const jsonata = require('jsonata');
    
    return items.filter(item => {
      try {
        // Safe expression evaluation using jsonata
        const expression = jsonata(this.condition);
        const result = expression.evaluate(item);
        return Boolean(result);
      } catch (error) {
        this.logger.warn('Condition evaluation failed for item', { 
          error: error.message,
          condition: this.condition, 
        });
        return false;
      }
    });
  }

  filterByField(items) {
    if (!this.field) {
      return items;
    }

    return items.filter(item => {
      const fieldValue = this.getNestedValue(item, this.field);

      // If no value specified, filter out items where field is falsy
      if (!this.value) {
        return !!fieldValue;
      }

      // Compare field value with expected value
      return String(fieldValue) === String(this.value);
    });
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Filter',
      description: 'Filter items by condition',
      icon: '🔍',
      color: '#8B5CF6', // Violet 500
      category: 'processors',
      outputs: [
        {
          id: 'output',
          name: 'Filtered',
          type: 'array',
        },
      ],
      configSchema: {
        filterType: {
          type: 'select',
          label: 'Filter Type',
          options: [
            { value: 'condition', label: 'By Condition' },
            { value: 'field', label: 'By Field Value' },
          ],
          default: 'condition',
        },
        condition: {
          type: 'textarea',
          label: 'Condition',
          placeholder: 'item.value > 10',
          showIf: { filterType: 'condition' },
        },
        field: {
          type: 'string',
          label: 'Field Path',
          placeholder: 'status',
          showIf: { filterType: 'field' },
        },
        value: {
          type: 'string',
          label: 'Expected Value',
          showIf: { filterType: 'field' },
        },
      },
    };
  }

  validateConfig(config) {
    if (config.filterType === 'condition' && !config.condition) {
      throw new Error('Condition is required');
    }

    if (config.filterType === 'field' && !config.field) {
      throw new Error('Field is required');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      filterType: this.filterType,
      itemsProcessed: this.itemsProcessed,
      itemsFiltered: this.itemsFiltered,
      filterRate: this.itemsProcessed > 0 ?
        ((this.itemsFiltered / this.itemsProcessed) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = FilterNode;
