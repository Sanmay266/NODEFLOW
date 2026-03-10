/**
 * Aggregate Node - Enhanced (n8n-style)
 * Combine multiple items with grouping and aggregation
 * 
 * Operations:
 * - array: Collect all items into array
 * - sum/average/min/max/count: Aggregate numeric field
 * - groupBy: Group items by field value
 * - first/last: Get first or last item
 * - distinct: Get unique values
 * - concat: Concatenate string fields
 */

const ProcessorNode = require('../ProcessorNode');

class AggregateNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    this.itemsAggregated = 0;
    this.aggregationsCount = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.aggregateMode = config.aggregateMode || config.operation || 'array';
    this.field = config.field || '';
    this.groupByField = config.groupByField || config.groupBy || '';
    this.outputField = config.outputField || 'result';
  }

  reset() {
    super.reset && super.reset();
    this.itemsAggregated = 0;
    this.aggregationsCount = 0;
  }

  async performExecution(inputs) {
    const items = this.extractInputItems(inputs);
    let result;

    switch (this.aggregateMode) {
      case 'array':
      case 'collect':
        result = this.collectAsArray(items);
        break;
      case 'sum':
        result = this.sumValues(items);
        break;
      case 'average':
        result = this.averageValues(items);
        break;
      case 'min':
        result = this.minValue(items);
        break;
      case 'max':
        result = this.maxValue(items);
        break;
      case 'count':
        result = this.countItems(items);
        break;
      case 'groupBy':
        result = this.groupByField ? this.groupItems(items) : items;
        break;
      case 'first':
        result = this.getFirst(items);
        break;
      case 'last':
        result = this.getLast(items);
        break;
      case 'distinct':
        result = this.getDistinct(items);
        break;
      case 'concat':
        result = this.concatValues(items);
        break;
      case 'flatten':
        result = this.flattenItems(items);
        break;
      case 'merge':
        result = this.mergeItems(items);
        break;
      default:
        throw new Error(`Unsupported aggregate mode: ${this.aggregateMode}`);
    }

    this.itemsAggregated += items.length;
    this.aggregationsCount++;

    return result;
  }

  extractInputItems(inputs) {
    if (inputs?.main && Array.isArray(inputs.main)) {
      return inputs.main.map(item => item?.json !== undefined ? item.json : item).flat();
    }
    if (Array.isArray(inputs)) {
      return inputs.map(item => item?.json !== undefined ? item.json : item).flat();
    }
    if (inputs?.json !== undefined) return [inputs.json];
    return [inputs];
  }

  async executeWithResolvedConfig(config, inputs) {
    return this.performExecution(inputs);
  }

  getNestedValue(obj, path) {
    if (!path) return obj;
    return path.split('.').reduce((o, k) => o?.[k], obj);
  }

  // ==================== OPERATIONS ====================
  collectAsArray(items) {
    // Return the flattened items directly as an array
    // This ensures downstream nodes receive the actual data items
    const flattenedItems = items.flat();
    
    // For single item, return as object; for multiple, return as array
    // This matches the expected input format for downstream nodes
    return flattenedItems;
  }

  sumValues(items) {
    if (!this.field) throw new Error('Field is required for sum');
    const sum = items.reduce((total, item) => {
      const val = this.getNestedValue(item, this.field);
      return total + (Number(val) || 0);
    }, 0);
    return { sum, count: items.length, field: this.field };
  }

  averageValues(items) {
    if (!this.field) throw new Error('Field is required for average');
    const sum = items.reduce((total, item) => {
      const val = this.getNestedValue(item, this.field);
      return total + (Number(val) || 0);
    }, 0);
    const avg = items.length > 0 ? sum / items.length : 0;
    return { average: avg, sum, count: items.length, field: this.field };
  }

  minValue(items) {
    if (!this.field) throw new Error('Field is required for min');
    const values = items.map(item => Number(this.getNestedValue(item, this.field))).filter(v => !isNaN(v));
    const min = values.length ? Math.min(...values) : null;
    return { min, count: items.length, field: this.field };
  }

  maxValue(items) {
    if (!this.field) throw new Error('Field is required for max');
    const values = items.map(item => Number(this.getNestedValue(item, this.field))).filter(v => !isNaN(v));
    const max = values.length ? Math.max(...values) : null;
    return { max, count: items.length, field: this.field };
  }

  countItems(items) {
    return { count: items.length, countedAt: new Date().toISOString() };
  }

  groupItems(items) {
    const groups = {};
    items.forEach(item => {
      const key = String(this.getNestedValue(item, this.groupByField) ?? 'undefined');
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    });

    // If aggregating within groups
    if (this.field && ['sum', 'average', 'min', 'max', 'count'].includes(this.config.groupAggregation)) {
      const result = {};
      for (const [key, groupItems] of Object.entries(groups)) {
        switch (this.config.groupAggregation) {
          case 'sum':
            result[key] = groupItems.reduce((t, i) => t + (Number(this.getNestedValue(i, this.field)) || 0), 0);
            break;
          case 'average':
            const groupSum = groupItems.reduce((t, i) => t + (Number(this.getNestedValue(i, this.field)) || 0), 0);
            result[key] = groupItems.length ? groupSum / groupItems.length : 0;
            break;
          case 'min':
            const mins = groupItems.map(i => Number(this.getNestedValue(i, this.field))).filter(v => !isNaN(v));
            result[key] = mins.length ? Math.min(...mins) : null;
            break;
          case 'max':
            const maxs = groupItems.map(i => Number(this.getNestedValue(i, this.field))).filter(v => !isNaN(v));
            result[key] = maxs.length ? Math.max(...maxs) : null;
            break;
          case 'count':
            result[key] = groupItems.length;
            break;
        }
      }
      return { groups: result, groupBy: this.groupByField, aggregation: this.config.groupAggregation, operation: 'groupBy' };
    }

    return { groups, groupBy: this.groupByField, groupCount: Object.keys(groups).length, operation: 'groupBy' };
  }

  getFirst(items) {
    if (items.length === 0) return { [this.outputField]: null, operation: 'first' };
    return items[0];
  }

  getLast(items) {
    if (items.length === 0) return { [this.outputField]: null, operation: 'last' };
    return items[items.length - 1];
  }

  getDistinct(items) {
    if (!this.field) {
      // Distinct on entire objects (by JSON string)
      const seen = new Set();
      const distinct = items.filter(item => {
        const key = JSON.stringify(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return { [this.outputField]: distinct, originalCount: items.length, distinctCount: distinct.length, operation: 'distinct' };
    }

    // Distinct on specific field
    const seen = new Set();
    const distinct = [];
    items.forEach(item => {
      const val = this.getNestedValue(item, this.field);
      if (!seen.has(val)) {
        seen.add(val);
        distinct.push(item);
      }
    });
    return { [this.outputField]: distinct, field: this.field, originalCount: items.length, distinctCount: distinct.length, operation: 'distinct' };
  }

  concatValues(items) {
    if (!this.field) throw new Error('Field is required for concat');
    const separator = this.config.separator || ', ';
    const values = items.map(item => this.getNestedValue(item, this.field)).filter(v => v != null);
    return { [this.outputField]: values.join(separator), count: values.length, field: this.field, operation: 'concat' };
  }

  flattenItems(items) {
    const flatten = (arr, depth = Infinity) => {
      return arr.reduce((flat, item) => {
        if (Array.isArray(item) && depth > 0) {
          return flat.concat(flatten(item, depth - 1));
        }
        return flat.concat(item);
      }, []);
    };
    const depth = this.config.flattenDepth || Infinity;
    const flattened = flatten(items, depth);
    return { [this.outputField]: flattened, originalCount: items.length, flattenedCount: flattened.length, operation: 'flatten' };
  }

  mergeItems(items) {
    if (items.length === 0) return { [this.outputField]: {}, operation: 'merge' };
    const merged = items.reduce((acc, item) => {
      if (typeof item === 'object' && item !== null) {
        return { ...acc, ...item };
      }
      return acc;
    }, {});
    return { [this.outputField]: merged, mergedCount: items.length, operation: 'merge' };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Aggregate',
      description: 'Combine items: array, sum, group, distinct, first/last',
      icon: '📦',
      color: '#10B981',
      category: 'processors',
      outputs: [{ id: 'output', name: 'Result', type: 'any' }],
      configSchema: {
        aggregateMode: {
          type: 'select', label: 'Mode',
          options: [
            { value: 'array', label: 'Collect as Array' },
            { value: 'sum', label: 'Sum Values' },
            { value: 'average', label: 'Average Values' },
            { value: 'min', label: 'Minimum Value' },
            { value: 'max', label: 'Maximum Value' },
            { value: 'count', label: 'Count Items' },
            { value: 'groupBy', label: 'Group By Field' },
            { value: 'first', label: 'First Item' },
            { value: 'last', label: 'Last Item' },
            { value: 'distinct', label: 'Distinct/Unique' },
            { value: 'concat', label: 'Concatenate Strings' },
            { value: 'flatten', label: 'Flatten Arrays' },
            { value: 'merge', label: 'Merge Objects' },
          ],
          default: 'array',
        },
        field: {
          type: 'string', label: 'Field',
          placeholder: 'price', description: 'Field to aggregate',
          showIf: { aggregateMode: ['sum', 'average', 'min', 'max', 'distinct', 'concat'] },
        },
        groupByField: {
          type: 'string', label: 'Group By Field',
          placeholder: 'category',
          showIf: { aggregateMode: 'groupBy' },
        },
        groupAggregation: {
          type: 'select', label: 'Group Aggregation',
          options: [
            { value: '', label: 'None (keep items)' },
            { value: 'sum', label: 'Sum' },
            { value: 'average', label: 'Average' },
            { value: 'min', label: 'Min' },
            { value: 'max', label: 'Max' },
            { value: 'count', label: 'Count' },
          ],
          showIf: { aggregateMode: 'groupBy' },
        },
        separator: {
          type: 'string', label: 'Separator',
          default: ', ',
          showIf: { aggregateMode: 'concat' },
        },
        flattenDepth: {
          type: 'number', label: 'Flatten Depth',
          default: 1, description: 'How deep to flatten (use large number for infinite)',
          showIf: { aggregateMode: 'flatten' },
        },
        outputField: {
          type: 'string', label: 'Output Field Name',
          default: 'result', description: 'Name of the output field',
        },
      },
    };
  }
}

module.exports = AggregateNode;
