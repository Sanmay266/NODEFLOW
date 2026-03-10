/**
 * Compare Node
 * Compare two datasets and find differences, matches, or merge them
 */

const ActionNode = require('../ActionNode');

class CompareNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'findDifferences';
    this.inputField1 = config.inputField1 || 'input1';
    this.inputField2 = config.inputField2 || 'input2';
    this.compareKey = config.compareKey || 'id';
    this.caseSensitive = config.caseSensitive !== false;
    this.deepCompare = config.deepCompare !== false;
  }

  async performExecution(inputs, context) {
    const inputData = this.extractInputData(inputs);

    // Get the two datasets to compare
    let data1 = inputData[this.inputField1] || inputData.input1 || inputData.left;
    let data2 = inputData[this.inputField2] || inputData.input2 || inputData.right;

    // Handle single items vs arrays
    if (!Array.isArray(data1)) data1 = data1 ? [data1] : [];
    if (!Array.isArray(data2)) data2 = data2 ? [data2] : [];

    try {
      let result;

      switch (this.operation) {
        case 'findDifferences':
          result = this.findDifferences(data1, data2);
          break;
        case 'findMatches':
          result = this.findMatches(data1, data2);
          break;
        case 'findUnique':
          result = this.findUnique(data1, data2);
          break;
        case 'merge':
          result = this.mergeDatasets(data1, data2);
          break;
        case 'intersect':
          result = this.intersect(data1, data2);
          break;
        case 'diff':
          result = this.detailedDiff(data1, data2);
          break;
        default:
          throw new Error(`Unknown operation: ${this.operation}`);
      }

      return {
        success: true,
        operation: this.operation,
        compareKey: this.compareKey,
        stats: {
          input1Count: data1.length,
          input2Count: data2.length,
          resultCount: Array.isArray(result) ? result.length : Object.keys(result).length,
        },
        ...result,
      };
    } catch (error) {
      throw new Error(`Compare operation failed: ${error.message}`);
    }
  }

  getKeyValue(item) {
    if (typeof item !== 'object' || item === null) {
      return this.caseSensitive ? String(item) : String(item).toLowerCase();
    }
    const value = item[this.compareKey];
    return this.caseSensitive ? String(value) : String(value).toLowerCase();
  }

  areEqual(item1, item2) {
    if (this.deepCompare) {
      return JSON.stringify(item1) === JSON.stringify(item2);
    }
    return this.getKeyValue(item1) === this.getKeyValue(item2);
  }

  findDifferences(data1, data2) {
    const keys2 = new Set(data2.map(item => this.getKeyValue(item)));
    const onlyInFirst = data1.filter(item => !keys2.has(this.getKeyValue(item)));

    const keys1 = new Set(data1.map(item => this.getKeyValue(item)));
    const onlyInSecond = data2.filter(item => !keys1.has(this.getKeyValue(item)));

    return {
      onlyInFirst,
      onlyInSecond,
      different: [...onlyInFirst, ...onlyInSecond],
    };
  }

  findMatches(data1, data2) {
    const keys2 = new Set(data2.map(item => this.getKeyValue(item)));
    const matches = data1.filter(item => keys2.has(this.getKeyValue(item)));

    return { matches };
  }

  findUnique(data1, data2) {
    const combined = [...data1, ...data2];
    const seen = new Map();

    combined.forEach(item => {
      const key = this.getKeyValue(item);
      seen.set(key, (seen.get(key) || 0) + 1);
    });

    const unique = combined.filter(item => seen.get(this.getKeyValue(item)) === 1);

    return { unique };
  }

  mergeDatasets(data1, data2) {
    const merged = new Map();

    data1.forEach(item => {
      merged.set(this.getKeyValue(item), item);
    });

    data2.forEach(item => {
      const key = this.getKeyValue(item);
      if (merged.has(key)) {
        // Merge objects
        merged.set(key, { ...merged.get(key), ...item });
      } else {
        merged.set(key, item);
      }
    });

    return { merged: Array.from(merged.values()) };
  }

  intersect(data1, data2) {
    const keys1 = new Set(data1.map(item => this.getKeyValue(item)));
    const keys2 = new Set(data2.map(item => this.getKeyValue(item)));

    const intersectionKeys = new Set([...keys1].filter(k => keys2.has(k)));
    const intersection = data1.filter(item => intersectionKeys.has(this.getKeyValue(item)));

    return { intersection };
  }

  detailedDiff(data1, data2) {
    const map1 = new Map(data1.map(item => [this.getKeyValue(item), item]));
    const map2 = new Map(data2.map(item => [this.getKeyValue(item), item]));

    const added = [];
    const removed = [];
    const modified = [];
    const unchanged = [];

    // Check items in data1
    map1.forEach((item, key) => {
      if (!map2.has(key)) {
        removed.push(item);
      } else {
        const item2 = map2.get(key);
        if (this.areEqual(item, item2)) {
          unchanged.push(item);
        } else {
          modified.push({
            key,
            before: item,
            after: item2,
            changes: this.getChanges(item, item2),
          });
        }
      }
    });

    // Check items only in data2
    map2.forEach((item, key) => {
      if (!map1.has(key)) {
        added.push(item);
      }
    });

    return { added, removed, modified, unchanged };
  }

  getChanges(obj1, obj2) {
    const changes = {};
    const allKeys = new Set([...Object.keys(obj1 || {}), ...Object.keys(obj2 || {})]);

    allKeys.forEach(key => {
      const val1 = obj1?.[key];
      const val2 = obj2?.[key];
      if (JSON.stringify(val1) !== JSON.stringify(val2)) {
        changes[key] = { before: val1, after: val2 };
      }
    });

    return changes;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Compare',
      description: 'Compare two datasets',
      icon: '⚖️',
      color: '#6366F1',
      category: 'processors',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'findDifferences', label: 'Find Differences' },
            { value: 'findMatches', label: 'Find Matches' },
            { value: 'findUnique', label: 'Find Unique Items' },
            { value: 'merge', label: 'Merge Datasets' },
            { value: 'intersect', label: 'Intersection' },
            { value: 'diff', label: 'Detailed Diff' },
          ],
          default: 'findDifferences',
        },
        inputField1: {
          type: 'string',
          label: 'First Input Field',
          default: 'input1',
          description: 'Field name for first dataset',
        },
        inputField2: {
          type: 'string',
          label: 'Second Input Field',
          default: 'input2',
          description: 'Field name for second dataset',
        },
        compareKey: {
          type: 'string',
          label: 'Compare Key',
          default: 'id',
          description: 'Property to use for matching items',
        },
        caseSensitive: {
          type: 'boolean',
          label: 'Case Sensitive',
          default: true,
        },
        deepCompare: {
          type: 'boolean',
          label: 'Deep Compare',
          default: true,
          description: 'Compare all properties, not just the key',
        },
      },
    };
  }
}

module.exports = CompareNode;
