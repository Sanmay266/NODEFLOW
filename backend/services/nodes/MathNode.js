/**
 * Math Node
 * Perform mathematical operations on data
 */

const ProcessorNode = require('../ProcessorNode');

class MathNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.operation = config.operation || 'sum';
    this.field = config.field || null;
    this.value = config.value !== undefined ? Number(config.value) : null;
    this.precision = config.precision !== undefined ? Number(config.precision) : 2;
  }

  reset() {
    super.reset && super.reset();
  }

  async performExecution(inputs, context) {
    try {
      const inputData = this.extractInputData(inputs);
      
      this.logger.log('Math node performExecution', {
        operation: this.operation,
        field: this.field,
        value: this.value,
        inputType: typeof inputData,
        isArray: Array.isArray(inputData),
      });

      let result;

      switch (this.operation) {
        case 'sum':
          result = this.calculateSum(inputData);
          break;
        case 'average':
          result = this.calculateAverage(inputData);
          break;
        case 'min':
          result = this.calculateMin(inputData);
          break;
        case 'max':
          result = this.calculateMax(inputData);
          break;
        case 'count':
          result = this.calculateCount(inputData);
          break;
        case 'round':
          result = this.roundValue(inputData);
          break;
        case 'floor':
          result = this.floorValue(inputData);
          break;
        case 'ceil':
          result = this.ceilValue(inputData);
          break;
        case 'abs':
          result = this.absValue(inputData);
          break;
        case 'add':
          result = this.addValue(inputData);
          break;
        case 'subtract':
          result = this.subtractValue(inputData);
          break;
        case 'multiply':
          result = this.multiplyValue(inputData);
          break;
        case 'divide':
          result = this.divideValue(inputData);
          break;
        case 'modulo':
          result = this.moduloValue(inputData);
          break;
        case 'power':
          result = this.powerValue(inputData);
          break;
        case 'percentage':
          result = this.calculatePercentage(inputData);
          break;
        default:
          throw new Error(`Unsupported operation: ${this.operation}`);
      }

      return result;

    } catch (error) {
      this.logger.error('Math operation failed', error);
      throw new Error(`Math operation failed: ${error.message}`);
    }
  }

  extractInputData(inputs) {
    if (!inputs) return null;

    if (inputs.main && Array.isArray(inputs.main)) {
      if (inputs.main.length === 0) return [];
      const firstItem = inputs.main[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return inputs.main.length > 1 
          ? inputs.main.map(item => item.json).flat()
          : firstItem.json;
      }
      return inputs.main.length === 1 ? firstItem : inputs.main.flat();
    }

    if (Array.isArray(inputs)) {
      if (inputs.length === 0) return [];
      const firstItem = inputs[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return inputs.length > 1 
          ? inputs.map(item => item.json).flat()
          : firstItem.json;
      }
      return inputs.length === 1 ? firstItem : inputs.flat();
    }

    if (typeof inputs === 'object' && 'json' in inputs) {
      return inputs.json;
    }

    return inputs;
  }

  // Extract numeric values from input
  getNumericValues(data) {
    const items = Array.isArray(data) ? data : [data];
    
    return items.map(item => {
      if (typeof item === 'number') return item;
      if (this.field && typeof item === 'object') {
        const value = this.getNestedValue(item, this.field);
        return typeof value === 'number' ? value : Number(value);
      }
      return Number(item);
    }).filter(val => !isNaN(val));
  }

  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  // Aggregate operations
  calculateSum(data) {
    const values = this.getNumericValues(data);
    const sum = values.reduce((a, b) => a + b, 0);
    return { result: this.round(sum), operation: 'sum', count: values.length };
  }

  calculateAverage(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: 0, operation: 'average', count: 0 };
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return { result: this.round(avg), operation: 'average', count: values.length };
  }

  calculateMin(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: null, operation: 'min', count: 0 };
    return { result: Math.min(...values), operation: 'min', count: values.length };
  }

  calculateMax(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: null, operation: 'max', count: 0 };
    return { result: Math.max(...values), operation: 'max', count: values.length };
  }

  calculateCount(data) {
    const items = Array.isArray(data) ? data : [data];
    return { result: items.length, operation: 'count' };
  }

  // Single value operations
  roundValue(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: null, operation: 'round' };
    const rounded = values.map(v => this.round(v));
    return Array.isArray(data) && data.length > 1 
      ? { result: rounded, operation: 'round' }
      : { result: rounded[0], operation: 'round' };
  }

  floorValue(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: null, operation: 'floor' };
    const floored = values.map(v => Math.floor(v));
    return Array.isArray(data) && data.length > 1 
      ? { result: floored, operation: 'floor' }
      : { result: floored[0], operation: 'floor' };
  }

  ceilValue(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: null, operation: 'ceil' };
    const ceiled = values.map(v => Math.ceil(v));
    return Array.isArray(data) && data.length > 1 
      ? { result: ceiled, operation: 'ceil' }
      : { result: ceiled[0], operation: 'ceil' };
  }

  absValue(data) {
    const values = this.getNumericValues(data);
    if (values.length === 0) return { result: null, operation: 'abs' };
    const absolute = values.map(v => Math.abs(v));
    return Array.isArray(data) && data.length > 1 
      ? { result: absolute, operation: 'abs' }
      : { result: absolute[0], operation: 'abs' };
  }

  // Arithmetic operations with value
  addValue(data) {
    if (this.value === null) throw new Error('Value is required for add operation');
    const values = this.getNumericValues(data);
    const added = values.map(v => this.round(v + this.value));
    return Array.isArray(data) && data.length > 1 
      ? { result: added, operation: 'add', value: this.value }
      : { result: added[0] || this.value, operation: 'add', value: this.value };
  }

  subtractValue(data) {
    if (this.value === null) throw new Error('Value is required for subtract operation');
    const values = this.getNumericValues(data);
    const subtracted = values.map(v => this.round(v - this.value));
    return Array.isArray(data) && data.length > 1 
      ? { result: subtracted, operation: 'subtract', value: this.value }
      : { result: subtracted[0] || -this.value, operation: 'subtract', value: this.value };
  }

  multiplyValue(data) {
    if (this.value === null) throw new Error('Value is required for multiply operation');
    const values = this.getNumericValues(data);
    const multiplied = values.map(v => this.round(v * this.value));
    return Array.isArray(data) && data.length > 1 
      ? { result: multiplied, operation: 'multiply', value: this.value }
      : { result: multiplied[0] || 0, operation: 'multiply', value: this.value };
  }

  divideValue(data) {
    if (this.value === null) throw new Error('Value is required for divide operation');
    if (this.value === 0) throw new Error('Cannot divide by zero');
    const values = this.getNumericValues(data);
    const divided = values.map(v => this.round(v / this.value));
    return Array.isArray(data) && data.length > 1 
      ? { result: divided, operation: 'divide', value: this.value }
      : { result: divided[0] || 0, operation: 'divide', value: this.value };
  }

  moduloValue(data) {
    if (this.value === null) throw new Error('Value is required for modulo operation');
    if (this.value === 0) throw new Error('Cannot modulo by zero');
    const values = this.getNumericValues(data);
    const modulo = values.map(v => v % this.value);
    return Array.isArray(data) && data.length > 1 
      ? { result: modulo, operation: 'modulo', value: this.value }
      : { result: modulo[0] || 0, operation: 'modulo', value: this.value };
  }

  powerValue(data) {
    if (this.value === null) throw new Error('Value is required for power operation');
    const values = this.getNumericValues(data);
    const powered = values.map(v => this.round(Math.pow(v, this.value)));
    return Array.isArray(data) && data.length > 1 
      ? { result: powered, operation: 'power', value: this.value }
      : { result: powered[0] || 0, operation: 'power', value: this.value };
  }

  calculatePercentage(data) {
    if (this.value === null || this.value === 0) {
      throw new Error('Total value is required and cannot be zero for percentage');
    }
    const values = this.getNumericValues(data);
    const percentages = values.map(v => this.round((v / this.value) * 100));
    return Array.isArray(data) && data.length > 1 
      ? { result: percentages, operation: 'percentage', total: this.value }
      : { result: percentages[0] || 0, operation: 'percentage', total: this.value };
  }

  round(value) {
    const factor = Math.pow(10, this.precision);
    return Math.round(value * factor) / factor;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Math',
      description: 'Perform mathematical operations',
      icon: '🔢',
      color: '#8B5CF6',
      category: 'processors',
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'sum', label: 'Sum' },
            { value: 'average', label: 'Average' },
            { value: 'min', label: 'Minimum' },
            { value: 'max', label: 'Maximum' },
            { value: 'count', label: 'Count' },
            { value: 'add', label: 'Add Value' },
            { value: 'subtract', label: 'Subtract Value' },
            { value: 'multiply', label: 'Multiply' },
            { value: 'divide', label: 'Divide' },
            { value: 'round', label: 'Round' },
            { value: 'floor', label: 'Floor' },
            { value: 'ceil', label: 'Ceiling' },
            { value: 'abs', label: 'Absolute' },
            { value: 'modulo', label: 'Modulo' },
            { value: 'power', label: 'Power' },
            { value: 'percentage', label: 'Percentage' },
          ],
          default: 'sum',
        },
        field: {
          type: 'string',
          label: 'Field Path',
          placeholder: 'price',
          description: 'Dot path to numeric field (e.g. data.amount)',
        },
        value: {
          type: 'number',
          label: 'Value',
          description: 'Value for arithmetic operations',
        },
        precision: {
          type: 'number',
          label: 'Decimal Precision',
          default: 2,
          description: 'Number of decimal places',
        },
      },
    };
  }

  validateConfig(config) {
    const arithmeticOps = ['add', 'subtract', 'multiply', 'divide', 'modulo', 'power', 'percentage'];
    if (arithmeticOps.includes(config.operation) && config.value === undefined) {
      throw new Error(`Value is required for ${config.operation} operation`);
    }
    return super.validateConfig(config);
  }
}

module.exports = MathNode;
