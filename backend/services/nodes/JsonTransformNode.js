/**
 * JSON Transform Node - Enhanced
 * Transform data using JSONata, JMESPath, or preset operations
 * 
 * Features:
 * - JSONata expressions for complex transformations
 * - JMESPath queries for data extraction
 * - Preset operations for common tasks (no code needed)
 * - Custom JavaScript transforms (sandboxed)
 */

const ProcessorNode = require('../ProcessorNode');
const jsonata = require('jsonata');
let jmespath;
try { jmespath = require('jmespath'); } catch (e) { /* will be installed */ }
const { executeInSandbox } = require('../../utils/sandboxExecutor');

class JsonTransformNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.transformType = config.transformType || 'preset';
    this.expression = config.expression || '';
    this.transformsCount = 0;
    this.transformsSuccessful = 0;
    this.transformsFailed = 0;
  }

  async performExecution(inputs, context) {
    try {
      let result;

      switch (this.transformType) {
        case 'preset':
          result = await this.presetTransform(inputs);
          break;
        case 'jsonata':
          result = await this.transformWithJSONata(inputs);
          break;
        case 'jmespath':
          result = await this.transformWithJMESPath(inputs);
          break;
        case 'custom':
          result = await this.customTransform(inputs, context);
          break;
        default:
          throw new Error(`Unsupported transform type: ${this.transformType}`);
      }

      this.transformsCount++;
      this.transformsSuccessful++;
      return result;

    } catch (error) {
      this.transformsCount++;
      this.transformsFailed++;
      this.logger.error('JSON transform failed', error);
      throw new Error(`JSON transform failed: ${error.message}`);
    }
  }

  async presetTransform(inputs) {
    const operation = this.config.presetOperation || 'pick';
    const data = Array.isArray(inputs) ? inputs : [inputs];
    
    switch (operation) {
      case 'pick': {
        // Pick specific fields
        const fields = (this.config.fields || '').split(',').map(f => f.trim()).filter(Boolean);
        if (fields.length === 0) return inputs;
        return data.map(item => {
          const result = {};
          fields.forEach(field => {
            if (item[field] !== undefined) result[field] = item[field];
          });
          return result;
        });
      }
      
      case 'omit': {
        // Remove specific fields
        const fields = (this.config.fields || '').split(',').map(f => f.trim()).filter(Boolean);
        return data.map(item => {
          const result = { ...item };
          fields.forEach(field => delete result[field]);
          return result;
        });
      }
      
      case 'rename': {
        // Rename fields: {"oldName": "newName"}
        let mapping = this.config.renameMapping || {};
        if (typeof mapping === 'string') mapping = JSON.parse(mapping);
        return data.map(item => {
          const result = {};
          Object.entries(item).forEach(([key, value]) => {
            result[mapping[key] || key] = value;
          });
          return result;
        });
      }
      
      case 'flatten': {
        // Flatten nested objects
        const separator = this.config.separator || '.';
        return data.map(item => this.flattenObject(item, separator));
      }
      
      case 'unflatten': {
        // Unflatten dot-notation keys
        const separator = this.config.separator || '.';
        return data.map(item => this.unflattenObject(item, separator));
      }
      
      case 'group': {
        // Group array by field
        const groupBy = this.config.groupByField;
        if (!groupBy) throw new Error('groupByField required');
        const grouped = {};
        data.forEach(item => {
          const key = item[groupBy] || 'undefined';
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(item);
        });
        return grouped;
      }
      
      case 'sort': {
        // Sort array by field
        const sortBy = this.config.sortByField;
        const order = this.config.sortOrder || 'asc';
        if (!sortBy) return data;
        return [...data].sort((a, b) => {
          const aVal = a[sortBy], bVal = b[sortBy];
          const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
          return order === 'desc' ? -cmp : cmp;
        });
      }
      
      case 'unique': {
        // Remove duplicates by field
        const uniqueBy = this.config.uniqueByField;
        if (!uniqueBy) return [...new Set(data.map(JSON.stringify))].map(JSON.parse);
        const seen = new Set();
        return data.filter(item => {
          const key = item[uniqueBy];
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      
      case 'merge': {
        // Merge all objects into one
        return Object.assign({}, ...data);
      }
      
      case 'wrap': {
        // Wrap data in object with key
        const key = this.config.wrapKey || 'data';
        return { [key]: Array.isArray(inputs) ? inputs : data };
      }
      
      case 'unwrap': {
        // Unwrap data from key
        const key = this.config.unwrapKey || 'data';
        const first = data[0];
        return first && first[key] !== undefined ? first[key] : inputs;
      }
      
      case 'addField': {
        // Add a new field with value
        const fieldName = this.config.newFieldName;
        const fieldValue = this.config.newFieldValue;
        if (!fieldName) throw new Error('newFieldName required');
        return data.map(item => ({ ...item, [fieldName]: fieldValue }));
      }
      
      case 'setNull': {
        // Replace empty strings with null
        return data.map(item => {
          const result = {};
          Object.entries(item).forEach(([key, value]) => {
            result[key] = value === '' ? null : value;
          });
          return result;
        });
      }
      
      case 'removeNull': {
        // Remove null/undefined fields
        return data.map(item => {
          const result = {};
          Object.entries(item).forEach(([key, value]) => {
            if (value !== null && value !== undefined) result[key] = value;
          });
          return result;
        });
      }
      
      case 'toArray': {
        // Convert object to array of {key, value}
        if (Array.isArray(inputs)) return inputs;
        return Object.entries(inputs).map(([key, value]) => ({ key, value }));
      }
      
      case 'toObject': {
        // Convert array of {key, value} to object
        const keyField = this.config.keyField || 'key';
        const valueField = this.config.valueField || 'value';
        const result = {};
        data.forEach(item => {
          if (item[keyField] !== undefined) {
            result[item[keyField]] = item[valueField];
          }
        });
        return result;
      }
      
      default:
        return inputs;
    }
  }

  flattenObject(obj, separator = '.', prefix = '') {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      const newKey = prefix ? `${prefix}${separator}${key}` : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        Object.assign(result, this.flattenObject(value, separator, newKey));
      } else {
        result[newKey] = value;
      }
    }
    return result;
  }

  unflattenObject(obj, separator = '.') {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      const parts = key.split(separator);
      let current = result;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!current[parts[i]]) current[parts[i]] = {};
        current = current[parts[i]];
      }
      current[parts[parts.length - 1]] = value;
    }
    return result;
  }

  async transformWithJSONata(inputs) {
    if (!this.expression) throw new Error('Expression required');
    try {
      const expression = jsonata(this.expression);
      return await expression.evaluate(inputs);
    } catch (error) {
      throw new Error(`JSONata error: ${error.message}`);
    }
  }

  async transformWithJMESPath(inputs) {
    if (!this.expression) throw new Error('Expression required');
    try {
      if (!jmespath) jmespath = require('jmespath');
      return jmespath.search(inputs, this.expression);
    } catch (error) {
      throw new Error(`JMESPath error: ${error.message}`);
    }
  }

  async customTransform(inputs, context) {
    if (!this.expression) throw new Error('Expression required');
    try {
      const executionContext = { inputs, context, $json: inputs, $now: new Date().toISOString() };
      let code = this.expression;
      if (!code.includes('return') && !code.includes(';')) code = `return ${code};`;
      return await executeInSandbox(code, executionContext, { timeout: 5000, memoryLimit: 128 });
    } catch (error) {
      throw new Error(`Custom transform error: ${error.message}`);
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'JSON Transform',
      description: 'Transform data with presets, JSONata, or JMESPath',
      icon: '🔄',
      color: '#F59E0B',
      category: 'processors',
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
      configSchema: {
        transformType: {
          type: 'select', label: 'Transform Type', default: 'preset',
          options: [
            { value: 'preset', label: 'Preset Operations (No Code)' },
            { value: 'jsonata', label: 'JSONata Expression' },
            { value: 'jmespath', label: 'JMESPath Query' },
            { value: 'custom', label: 'Custom JavaScript' },
          ],
        },
        presetOperation: {
          type: 'select', label: 'Operation', default: 'pick',
          showIf: { transformType: 'preset' },
          options: [
            { value: 'pick', label: 'Pick Fields' },
            { value: 'omit', label: 'Omit Fields' },
            { value: 'rename', label: 'Rename Fields' },
            { value: 'flatten', label: 'Flatten Object' },
            { value: 'unflatten', label: 'Unflatten Object' },
            { value: 'group', label: 'Group By Field' },
            { value: 'sort', label: 'Sort By Field' },
            { value: 'unique', label: 'Remove Duplicates' },
            { value: 'merge', label: 'Merge Objects' },
            { value: 'wrap', label: 'Wrap in Object' },
            { value: 'unwrap', label: 'Unwrap from Key' },
            { value: 'addField', label: 'Add Field' },
            { value: 'setNull', label: 'Empty to Null' },
            { value: 'removeNull', label: 'Remove Null Fields' },
            { value: 'toArray', label: 'Object to Array' },
            { value: 'toObject', label: 'Array to Object' },
          ],
        },
        fields: { type: 'string', label: 'Fields', description: 'Comma-separated field names', showIf: { presetOperation: ['pick', 'omit'] } },
        renameMapping: { type: 'string', label: 'Rename Mapping', description: 'JSON: {"old": "new"}', showIf: { presetOperation: 'rename' } },
        separator: { type: 'string', label: 'Separator', default: '.', showIf: { presetOperation: ['flatten', 'unflatten'] } },
        groupByField: { type: 'string', label: 'Group By Field', showIf: { presetOperation: 'group' } },
        sortByField: { type: 'string', label: 'Sort By Field', showIf: { presetOperation: 'sort' } },
        sortOrder: { type: 'select', label: 'Sort Order', options: ['asc', 'desc'], default: 'asc', showIf: { presetOperation: 'sort' } },
        uniqueByField: { type: 'string', label: 'Unique By Field', showIf: { presetOperation: 'unique' } },
        wrapKey: { type: 'string', label: 'Wrap Key', default: 'data', showIf: { presetOperation: 'wrap' } },
        unwrapKey: { type: 'string', label: 'Unwrap Key', default: 'data', showIf: { presetOperation: 'unwrap' } },
        newFieldName: { type: 'string', label: 'Field Name', showIf: { presetOperation: 'addField' } },
        newFieldValue: { type: 'string', label: 'Field Value', showIf: { presetOperation: 'addField' } },
        keyField: { type: 'string', label: 'Key Field', default: 'key', showIf: { presetOperation: 'toObject' } },
        valueField: { type: 'string', label: 'Value Field', default: 'value', showIf: { presetOperation: 'toObject' } },
        expression: { type: 'textarea', label: 'Expression', placeholder: '$.items[*].name', showIf: { transformType: ['jsonata', 'jmespath', 'custom'] } },
      },
    };
  }

  validateConfig(config) {
    const validTypes = ['preset', 'jsonata', 'jmespath', 'custom'];
    if (config.transformType && !validTypes.includes(config.transformType)) {
      throw new Error(`Invalid transform type: ${config.transformType}`);
    }

    if ((config.transformType === 'jsonata' || config.transformType === 'jmespath' || config.transformType === 'custom') && !config.expression) {
      throw new Error('Expression required for this transform type');
    }

    if (config.transformType === 'jsonata' && config.expression) {
      try { jsonata(config.expression); } catch (e) { throw new Error(`Invalid JSONata: ${e.message}`); }
    }

    if (config.transformType === 'custom' && config.expression) {
      const dangerous = ['require(', 'import(', 'eval(', 'Function(', 'process.', 'child_process'];
      for (const p of dangerous) {
        if (config.expression.includes(p)) throw new Error(`Cannot use "${p}" in custom transform`);
      }
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      transformType: this.transformType,
      transformsCount: this.transformsCount,
      transformsSuccessful: this.transformsSuccessful,
      transformsFailed: this.transformsFailed,
      successRate: this.transformsCount > 0 ? ((this.transformsSuccessful / this.transformsCount) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = JsonTransformNode;

