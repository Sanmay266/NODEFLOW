/**
 * Regex Node
 * Pattern matching and text extraction using regular expressions
 */

const ProcessorNode = require('../ProcessorNode');

class RegexNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.operation = config.operation || 'match';
    this.pattern = config.pattern || '';
    this.flags = config.flags || 'g';
    this.field = config.field || null;
    this.replacement = config.replacement || '';
    this.outputField = config.outputField || null;
  }

  reset() {
    super.reset && super.reset();
  }

  applyOutput(resultObj, value) {
    if (this.outputField && typeof resultObj === 'object' && resultObj !== null && !Array.isArray(resultObj)) {
      return this.setNestedValue(resultObj, this.outputField, value);
    }
    return resultObj;
  }

  async performExecution(inputs, context) {
    try {
      const inputData = this.extractInputData(inputs);

      this.logger.log('Regex node performExecution', {
        operation: this.operation,
        pattern: this.pattern,
        flags: this.flags,
        field: this.field,
        inputType: typeof inputData,
        isArray: Array.isArray(inputData),
      });

      if (!this.pattern) {
        throw new Error('Pattern is required');
      }

      // Create regex
      let regex;
      try {
        regex = new RegExp(this.pattern, this.flags);
      } catch (e) {
        throw new Error(`Invalid regex pattern: ${e.message}`);
      }

      // Handle array input
      if (Array.isArray(inputData)) {
        const results = inputData.map(item => this.processItem(item, regex));
        return results;
      }

      return this.processItem(inputData, regex);

    } catch (error) {
      this.logger.error('Regex operation failed', error);
      throw new Error(`Regex operation failed: ${error.message}`);
    }
  }

  processItem(item, regex) {
    // Get the text to process
    let text;
    if (this.field && typeof item === 'object') {
      text = this.getNestedValue(item, this.field);
    } else if (typeof item === 'string') {
      text = item;
    } else if (typeof item === 'object' && item !== null) {
      text = JSON.stringify(item);
    } else {
      text = String(item || '');
    }

    if (typeof text !== 'string') {
      text = String(text || '');
    }

    let result;

    switch (this.operation) {
      case 'match':
        result = this.matchOperation(text, regex, item);
        break;
      case 'test':
        result = this.testOperation(text, regex, item);
        break;
      case 'replace':
        result = this.replaceOperation(text, regex, item);
        break;
      case 'split':
        result = this.splitOperation(text, regex, item);
        break;
      case 'extract':
        result = this.extractOperation(text, regex, item);
        break;
      case 'extractAll':
        result = this.extractAllOperation(text, regex, item);
        break;
      case 'count':
        result = this.countOperation(text, regex, item);
        break;
      default:
        throw new Error(`Unsupported operation: ${this.operation}`);
    }

    return result;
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

  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  setNestedValue(obj, path, value) {
    if (!obj || !path) return obj;
    const result = { ...obj };
    const keys = path.split('.');
    let current = result;

    for (let i = 0; i < keys.length - 1; i++) {
      if (!(keys[i] in current)) {
        current[keys[i]] = {};
      }
      current = current[keys[i]];
    }

    current[keys[keys.length - 1]] = value;
    return result;
  }

  // Match operation - returns all matches
  matchOperation(text, regex, originalItem) {
    const matches = text.match(regex) || [];

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          matches,
          count: matches.length,
          pattern: this.pattern,
          matched: matches.length > 0,
        },
      };
      return this.applyOutput(resultObj, matches);
    }

    return {
      input: text,
      matches,
      count: matches.length,
      pattern: this.pattern,
      matched: matches.length > 0,
    };
  }

  // Test operation - returns boolean
  testOperation(text, regex, originalItem) {
    // Reset lastIndex for global regex
    regex.lastIndex = 0;
    const matched = regex.test(text);

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          matched,
          pattern: this.pattern,
        },
      };
      return this.applyOutput(resultObj, matched);
    }

    return {
      input: text,
      matched,
      pattern: this.pattern,
    };
  }

  // Replace operation
  replaceOperation(text, regex, originalItem) {
    const replaced = text.replace(regex, this.replacement);

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          original: text,
          replaced,
          pattern: this.pattern,
          replacement: this.replacement,
        },
      };

      if (this.outputField) {
        return this.setNestedValue(resultObj, this.outputField, replaced);
      } else if (this.field) {
        return this.setNestedValue(resultObj, this.field, replaced);
      }
      return resultObj;
    }

    return {
      original: text,
      replaced,
      pattern: this.pattern,
      replacement: this.replacement,
    };
  }

  // Split operation
  splitOperation(text, regex, originalItem) {
    const parts = text.split(regex);

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          parts,
          count: parts.length,
          pattern: this.pattern,
        },
      };
      return this.applyOutput(resultObj, parts);
    }

    return {
      input: text,
      parts,
      count: parts.length,
      pattern: this.pattern,
    };
  }

  // Extract operation - returns first capture group
  extractOperation(text, regex, originalItem) {
    regex.lastIndex = 0;
    const match = regex.exec(text);
    const extracted = match ? (match[1] || match[0]) : null;

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          extracted,
          groups: match ? match.slice(1) : [],
          pattern: this.pattern,
          found: match !== null,
        },
      };
      return this.applyOutput(resultObj, extracted);
    }

    return {
      input: text,
      extracted,
      groups: match ? match.slice(1) : [],
      pattern: this.pattern,
      found: match !== null,
    };
  }

  // Extract all operation - returns all capture groups
  extractAllOperation(text, regex, originalItem) {
    const allMatches = [];
    let match;

    // Ensure global flag for extractAll
    const globalRegex = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');

    while ((match = globalRegex.exec(text)) !== null) {
      allMatches.push({
        full: match[0],
        groups: match.slice(1),
        index: match.index,
      });

      // Prevent infinite loop for zero-length matches
      if (match.index === globalRegex.lastIndex) {
        globalRegex.lastIndex++;
      }
    }

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          matches: allMatches,
          count: allMatches.length,
          pattern: this.pattern,
        },
      };
      return this.applyOutput(resultObj, allMatches);
    }

    return {
      input: text,
      matches: allMatches,
      count: allMatches.length,
      pattern: this.pattern,
    };
  }

  // Count operation - returns number of matches
  countOperation(text, regex, originalItem) {
    const matches = text.match(regex) || [];

    if (typeof originalItem === 'object' && originalItem !== null) {
      const resultObj = {
        ...originalItem,
        _regex: {
          count: matches.length,
          pattern: this.pattern,
        },
      };
      return this.applyOutput(resultObj, matches.length);
    }

    return {
      input: text,
      count: matches.length,
      pattern: this.pattern,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Regex',
      description: 'Pattern matching and text extraction',
      icon: '🔤',
      color: '#EC4899',
      category: 'processors',
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'match', label: 'Match (find all)' },
            { value: 'test', label: 'Test (true/false)' },
            { value: 'replace', label: 'Replace' },
            { value: 'split', label: 'Split' },
            { value: 'extract', label: 'Extract (first group)' },
            { value: 'extractAll', label: 'Extract All' },
            { value: 'count', label: 'Count Matches' },
          ],
          default: 'match',
        },
        pattern: {
          type: 'string',
          label: 'Pattern',
          placeholder: '\\d+',
          description: 'Regular expression pattern',
        },
        flags: {
          type: 'string',
          label: 'Flags',
          default: 'g',
          description: 'Regex flags: g (global), i (case-insensitive), m (multiline)',
        },
        field: {
          type: 'string',
          label: 'Field Path',
          placeholder: 'text',
          description: 'Dot path to field containing text (optional)',
        },
        replacement: {
          type: 'string',
          label: 'Replacement',
          placeholder: 'new text',
          description: 'Replacement string (for replace operation). Use $1, $2 for groups.',
        },
        outputField: {
          type: 'string',
          label: 'Output Field',
          placeholder: 'regex_result',
          description: 'Dot path to store the processed extraction/match. If empty, the result will only be stored in _regex under the input object.',
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.pattern) {
      throw new Error('Pattern is required');
    }

    // Validate regex pattern
    try {
      new RegExp(config.pattern, config.flags || 'g');
    } catch (e) {
      throw new Error(`Invalid regex pattern: ${e.message}`);
    }

    if (config.operation === 'replace' && config.replacement === undefined) {
      throw new Error('Replacement is required for replace operation');
    }

    return super.validateConfig(config);
  }
}

module.exports = RegexNode;
