/**
 * IF Else Node
 * Conditional branching with true/false outputs
 */

const ProcessorNode = require('../ProcessorNode');
const { validateUserCode } = require('../../utils/securityUtils');
const { evaluateCondition, evaluateExpression } = require('../../utils/sandboxExecutor');

class IfElseNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.condition = config.condition || 'inputs.value > 0';

    // Detect rules-based condition format (from workflow templates)
    if (config.conditions && config.conditions.rules && Array.isArray(config.conditions.rules)) {
      this.conditionType = 'rules';
      this.conditionsRules = config.conditions.rules;
      this.conditionsOperator = config.conditions.operator || 'AND';
    } else {
      this.conditionType = config.conditionType || 'expression'; // expression, code, simple
    }

    this.trueOutput = config.trueOutput || null; // Custom output for true branch
    this.falseOutput = config.falseOutput || null; // Custom output for false branch
    this.passThrough = config.passThrough !== false; // Pass input data through by default

    // Simple condition fields (for UI)
    this.simpleField = config.simpleField || 'value';
    this.simpleOperator = config.simpleOperator || 'equals';
    this.simpleValue = config.simpleValue || '';

    // Statistics
    this.trueCount = 0;
    this.falseCount = 0;
    this.errorCount = 0;
  }

  async performExecution(inputs, context) {
    try {
      // Extract the actual input data to check if it's an array
      const inputData = this.extractInputData(inputs);

      this.logger.info('[IfElseNode Debug] Inputs', { inputs: JSON.stringify(inputs).substring(0, 200) });
      this.logger.info('[IfElseNode Debug] Extracted inputData type', { type: typeof inputData });
      this.logger.info('[IfElseNode Debug] Is Array?', { isArray: Array.isArray(inputData) });
      if (Array.isArray(inputData)) {
        this.logger.info('[IfElseNode Debug] Array length', { length: inputData.length });
      } else {
        this.logger.info('[IfElseNode Debug] Single item', { item: JSON.stringify(inputData).substring(0, 200) });
      }

      // Handle array input (process each item individualy)
      if (Array.isArray(inputData)) {
        const trueItems = [];
        const falseItems = [];
        const results = [];

        for (const item of inputData) {
          // Create a mock inputs object for this item to reuse evaluate methods
          // We wrap it to match what extractInputData expects or pass directly
          // evaluateCondition usually calls extractInputData, so we need to be careful
          // But we can call evaluateSimpleCondition directly if we pass the item as "simulated extraction"

          let isMatch = false;

          // For simple conditions, we can check directly against the item
          // Standardize input structure: handle both wrapped and unwrapped items
          const itemInput = {
            items: [
              (item && typeof item === 'object' && item.json) ? item : { json: item },
            ],
          };

          if (this.conditionType === 'simple') {
            isMatch = this.evaluateSimpleCondition(itemInput);
          } else {
            // For expression/code, we need to pass it as inputs
            isMatch = await this.evaluateCondition(itemInput, context);
          }

          results.push(isMatch);

          if (isMatch) {
            trueItems.push(item);
          } else {
            falseItems.push(item);
          }
        }

        // Prepare outputs
        const trueOutput = trueItems.length > 0 ? trueItems : null;
        const falseOutput = falseItems.length > 0 ? falseItems : null;

        this.logger.log('Array condition evaluated', {
          total: inputData.length,
          trueCount: trueItems.length,
          falseCount: falseItems.length,
        });

        // Update statistics
        this.trueCount += trueItems.length;
        this.falseCount += falseItems.length;

        return {
          result: trueItems.length > 0, // Overall result
          branch: trueItems.length > 0 ? 'true' : 'false', // Primary branch
          data: trueOutput || falseOutput, // Main data
          outputs: {
            true: trueOutput,
            false: falseOutput,
          },
        };
      }

      // Original logic for single item
      // Evaluate the condition
      const conditionResult = await this.evaluateCondition(inputs, context);
      const isTrue = Boolean(conditionResult);

      // Update statistics
      if (isTrue) {
        this.trueCount++;
      } else {
        this.falseCount++;
      }

      this.logger.log('Condition evaluated', {
        result: isTrue,
        condition: this.getConditionSummary(),
      });

      // Prepare output data
      let outputData;
      if (isTrue && this.trueOutput) {
        outputData = await this.processCustomOutput(this.trueOutput, inputs, context);
      } else if (!isTrue && this.falseOutput) {
        outputData = await this.processCustomOutput(this.falseOutput, inputs, context);
      } else if (this.passThrough) {
        outputData = this.extractInputData(inputs);
      } else {
        outputData = { conditionResult: isTrue };
      }

      return {
        condition: conditionResult,
        result: isTrue,
        branch: isTrue ? 'true' : 'false',
        rule: this.getConditionSummary(),
        data: outputData,
        // Structured outputs for different branches
        outputs: {
          true: isTrue ? outputData : null,
          false: !isTrue ? outputData : null,
          result: isTrue,
        },
      };

    } catch (error) {
      this.errorCount++;
      const errorMessage = error?.message || error?.toString() || 'Unknown error';
      this.logger.error('Condition evaluation failed', {
        error: errorMessage,
        stack: error?.stack,
        inputs: inputs ? Object.keys(inputs) : 'null',
      });
      throw new Error(`IF condition failed: ${errorMessage}`);
    }
  }

  // Override to bypass parameter resolution
  async executeWithResolvedConfig(config, inputs, context) {
    return this.performExecution(inputs, context);
  }

  async evaluateCondition(inputs, context) {
    switch (this.conditionType) {
      case 'simple':
        return this.evaluateSimpleCondition(inputs);
      case 'rules':
        return this.evaluateRulesCondition(inputs);
      case 'expression':
        return this.evaluateExpression(inputs, context);
      case 'code':
        return this.evaluateCode(inputs, context);
      default:
        throw new Error(`Unknown condition type: ${this.conditionType}`);
    }
  }

  /**
   * Evaluate a rules-based condition array (from workflow templates).
   * Each rule: { field, operator, value, type }
   * Field can contain {{ $json.field }} template references.
   */
  evaluateRulesCondition(inputs) {
    const inputData = this.extractInputData(inputs);
    const rules = this.config?.conditions?.rules || this.conditionsRules || [];
    const logicOperator = (this.config?.conditions?.operator || this.conditionsOperator || 'AND').toUpperCase();

    this.logger.log('[IfElseNode Rules] Evaluating rules-based condition', {
      ruleCount: rules.length,
      operator: logicOperator,
      inputDataSample: JSON.stringify(inputData)?.substring(0, 200),
    });

    const resolveFieldValue = (fieldExpr) => {
      if (typeof fieldExpr !== 'string') return fieldExpr;
      // Resolve {{ $json.fieldName }} references
      return fieldExpr.replace(/\{\{\s*\$json\.([^}]+?)\s*\}\}/g, (match, path) => {
        const val = this.getNestedValue(inputData, path.trim());
        return val !== undefined ? val : match;
      });
    };

    const evalRule = (rule) => {
      const fieldValue = resolveFieldValue(rule.field);
      const compareValue = rule.value !== undefined ? rule.value : '';
      const op = rule.operator || 'equals';

      this.logger.log('[IfElseNode Rules] Evaluating rule', { field: rule.field, fieldValue, compareValue, op });

      switch (op) {
        case 'equals': return String(fieldValue) === String(compareValue);
        case 'not_equals': return String(fieldValue) !== String(compareValue);
        case 'contains': return String(fieldValue).includes(String(compareValue));
        case 'not_contains': return !String(fieldValue).includes(String(compareValue));
        case 'starts_with': return String(fieldValue).startsWith(String(compareValue));
        case 'ends_with': return String(fieldValue).endsWith(String(compareValue));
        case 'greater_than': return Number(fieldValue) > Number(compareValue);
        case 'less_than': return Number(fieldValue) < Number(compareValue);
        case 'greater_equal': return Number(fieldValue) >= Number(compareValue);
        case 'less_equal': return Number(fieldValue) <= Number(compareValue);
        case 'is_empty': return !fieldValue || fieldValue === '';
        case 'is_not_empty': return !!fieldValue && fieldValue !== '';
        case 'is_null': return fieldValue === null || fieldValue === undefined;
        case 'is_not_null': return fieldValue !== null && fieldValue !== undefined;
        default: return false;
      }
    };

    const results = rules.map(evalRule);
    const finalResult = logicOperator === 'OR'
      ? results.some(Boolean)
      : results.every(Boolean);

    this.logger.log('[IfElseNode Rules] Rules evaluation complete', { results, finalResult });
    return finalResult;
  }

  evaluateSimpleCondition(inputs) {
    this.logger.log('Evaluating simple condition', {
      simpleField: this.simpleField,
      simpleOperator: this.simpleOperator,
      simpleValue: this.simpleValue,
      inputKeys: inputs ? Object.keys(inputs) : 'null',
    });

    // Extract the actual data from n8n-style input format
    // inputs comes as { items: [{ json: {...} }, ...] }
    const inputData = this.extractInputData(inputs);

    // Debug: log the extracted data structure
    this.logger.log('Extracted input data', {
      inputDataKeys: inputData ? Object.keys(inputData) : 'null',
      inputDataType: typeof inputData,
      hasItems: inputs?.items?.length || 0,
      firstItemKeys: inputs?.items?.[0] ? Object.keys(inputs.items[0]) : 'none',
    });

    const fieldValue = this.getNestedValue(inputData, this.simpleField);
    const compareValue = this.parseValue(this.simpleValue);

    this.logger.log('Condition values', {
      fieldValue,
      compareValue,
      fieldValueType: typeof fieldValue,
      extractedDataSample: JSON.stringify(inputData).substring(0, 200),
    });

    switch (this.simpleOperator) {
      case 'equals':
        return fieldValue === compareValue;
      case 'not_equals':
        return fieldValue !== compareValue;
      case 'greater_than':
        return Number(fieldValue) > Number(compareValue);
      case 'less_than':
        return Number(fieldValue) < Number(compareValue);
      case 'greater_equal':
        return Number(fieldValue) >= Number(compareValue);
      case 'less_equal':
        return Number(fieldValue) <= Number(compareValue);
      case 'contains':
        return String(fieldValue).includes(String(compareValue));
      case 'not_contains':
        return !String(fieldValue).includes(String(compareValue));
      case 'starts_with':
        return String(fieldValue).startsWith(String(compareValue));
      case 'ends_with':
        return String(fieldValue).endsWith(String(compareValue));
      case 'is_empty':
        return !fieldValue || fieldValue === '' || (Array.isArray(fieldValue) && fieldValue.length === 0);
      case 'is_not_empty':
        return !!fieldValue && fieldValue !== '' && (!Array.isArray(fieldValue) || fieldValue.length > 0);
      case 'is_null':
        return fieldValue === null || fieldValue === undefined;
      case 'is_not_null':
        return fieldValue !== null && fieldValue !== undefined;
      default:
        throw new Error(`Unknown operator: ${this.simpleOperator}`);
    }
  }

  async evaluateExpression(inputs, context) {
    // Extract actual data from n8n-style input format
    const inputData = this.extractInputData(inputs);

    // Simple expression evaluation (like inputs.value > 10 or data.length > 5)
    // Provide both 'inputs' (raw) and 'data' (extracted) for flexibility
    const executionContext = {
      inputs,
      data: inputData,
      $json: inputData,
      context,
    };

    return await evaluateExpression(this.condition, executionContext, 3000);
  }

  async evaluateCode(inputs, context) {
    // Full code evaluation with return statement
    validateUserCode(this.condition);

    // Extract actual data from n8n-style input format
    const inputData = this.extractInputData(inputs);

    const executionContext = {
      inputs,
      data: inputData,
      $json: inputData,
      context,
    };

    return await evaluateExpression(this.condition, executionContext, 5000);
  }

  async processCustomOutput(outputConfig, inputs, context) {
    if (typeof outputConfig === 'string') {
      // Simple string template
      return this.processTemplate(outputConfig, inputs, context);
    } else if (typeof outputConfig === 'object') {
      // Object with possible templates
      const result = {};
      for (const [key, value] of Object.entries(outputConfig)) {
        if (typeof value === 'string') {
          result[key] = this.processTemplate(value, inputs, context);
        } else {
          result[key] = value;
        }
      }
      return result;
    }

    return outputConfig;
  }

  processTemplate(template, inputs, context) {
    if (!template.includes('{{')) return template;

    let result = template;

    // Replace {{inputs.field}} patterns
    const inputPattern = /\{\{inputs\.([^}]+)\}\}/g;
    result = result.replace(inputPattern, (match, path) => {
      const value = this.getNestedValue(inputs, path);
      return value !== undefined ? String(value) : match;
    });

    // Replace {{context.field}} patterns
    const contextPattern = /\{\{context\.([^}]+)\}\}/g;
    result = result.replace(contextPattern, (match, path) => {
      const value = this.getNestedValue(context, path);
      return value !== undefined ? String(value) : match;
    });

    return result;
  }

  /**
   * Extract actual data from n8n-style input format
   * Handles: { items: [{ json: {...} }] } -> the json data
   * Also handles direct data objects for backwards compatibility
   */
  extractInputData(inputs) {
    if (!inputs) return {};

    // 1. Handle n8n-style items array
    if (inputs.items && Array.isArray(inputs.items) && inputs.items.length > 0) {
      const flatItems = inputs.items.flat();
      if (flatItems.length > 1) {
        return flatItems.map(item => (item && item.json) ? item.json : item);
      }
      const firstItem = flatItems[0];
      return (firstItem && firstItem.json) ? firstItem.json : (firstItem || {});
    }

    // 2. Handle standard main inputs
    if (inputs.main && Array.isArray(inputs.main) && inputs.main.length > 0) {
      const flatInputs = inputs.main.flat();
      if (flatInputs.length > 1) {
        return flatInputs.map(item => (item && item.json) ? item.json : item);
      }
      const firstItem = flatInputs[0];
      return (firstItem && firstItem.json) ? firstItem.json : (firstItem || {});
    }

    // 3. Handle named handles (specifically 'input' as defined in metadata)
    if (inputs.handles && typeof inputs.handles === 'object') {
      // Check 'input' handle or just take the first available handle
      const handleKey = 'input' in inputs.handles ? 'input' : Object.keys(inputs.handles)[0];
      const handleData = inputs.handles[handleKey];

      if (handleData && Array.isArray(handleData) && handleData.length > 0) {
        const flatHandleData = handleData.flat();

        // Return array if multiple items, or single items
        // Important: If we have multiple items (like from Split), return the array
        if (flatHandleData.length > 1) {
          return flatHandleData.map(item => (item && item.json) ? item.json : item);
        }
        // Single item case
        const firstItem = flatHandleData[0];
        // If it's an array itself (raw data array passed through), return it
        if (Array.isArray(firstItem)) return firstItem;

        return (firstItem && firstItem.json) ? firstItem.json : (firstItem || {});
      }
    }

    // 4. Handle "Mangled Array" from BaseNode.processInputs
    // BaseNode spreads arrays into objects { 0: item, 1: item, _handle: 'name' } when attaching handles
    if (inputs && typeof inputs === 'object' && inputs._handle && !Array.isArray(inputs)) {
      const items = [];
      // Extract all numeric keys
      const keys = Object.keys(inputs).filter(k => !isNaN(parseInt(k))).sort((a, b) => parseInt(a) - parseInt(b));

      if (keys.length > 0) {
        for (const key of keys) {
          const item = inputs[key];
          items.push((item && item.json) ? item.json : item);
        }
        return items;
      }
    }

    // 5. Direct data object (backwards compatibility)
    return inputs;
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  parseValue(value) {
    // Try to parse as number, boolean, or keep as string
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null') return null;
    if (value === 'undefined') return undefined;

    const num = Number(value);
    if (!isNaN(num) && value !== '') return num;

    return value;
  }

  getConditionSummary() {
    switch (this.conditionType) {
      case 'rules':
        const rules = this.config?.conditions?.rules || this.conditionsRules || [];
        return rules.length ? `${rules.length} rule(s) (${this.config?.conditions?.operator || 'AND'})` : 'Empty rules';
      case 'simple':
        return `${this.simpleField} ${this.simpleOperator} ${this.simpleValue}`;
      case 'expression':
      case 'code':
        return this.condition.substring(0, 50) + (this.condition.length > 50 ? '...' : '');
      default:
        return 'Unknown condition';
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'IF Else',
      description: 'Conditional branching with true/false paths',
      icon: '🔀',
      color: '#8B5CF6',
      category: 'flow-control',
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
          id: 'true',
          name: 'True',
          type: 'any',
          condition: 'true',
        },
        {
          id: 'false',
          name: 'False',
          type: 'any',
          condition: 'false',
        },
      ],
      configSchema: {
        conditionType: {
          type: 'select',
          label: 'Condition Type',
          options: [
            { value: 'simple', label: 'Simple Comparison' },
            { value: 'expression', label: 'Expression' },
            { value: 'code', label: 'Custom Code' },
          ],
          default: 'simple',
        },
        // Simple condition fields
        simpleField: {
          type: 'string',
          label: 'Field Path',
          placeholder: 'value or data.field',
          showIf: { conditionType: 'simple' },
        },
        simpleOperator: {
          type: 'select',
          label: 'Operator',
          options: [
            { value: 'equals', label: 'Equals' },
            { value: 'not_equals', label: 'Not Equals' },
            { value: 'greater_than', label: 'Greater Than' },
            { value: 'less_than', label: 'Less Than' },
            { value: 'greater_equal', label: 'Greater or Equal' },
            { value: 'less_equal', label: 'Less or Equal' },
            { value: 'contains', label: 'Contains' },
            { value: 'not_contains', label: 'Does Not Contain' },
            { value: 'starts_with', label: 'Starts With' },
            { value: 'ends_with', label: 'Ends With' },
            { value: 'is_empty', label: 'Is Empty' },
            { value: 'is_not_empty', label: 'Is Not Empty' },
            { value: 'is_null', label: 'Is Null' },
            { value: 'is_not_null', label: 'Is Not Null' },
          ],
          default: 'equals',
          showIf: { conditionType: 'simple' },
        },
        simpleValue: {
          type: 'string',
          label: 'Compare Value',
          placeholder: 'Value to compare against',
          showIf: { conditionType: 'simple' },
        },
        // Expression/code fields
        condition: {
          type: 'textarea',
          label: 'Condition',
          placeholder: 'inputs.value > 10',
          showIf: { conditionType: ['expression', 'code'] },
        },
        // Output customization
        passThrough: {
          type: 'boolean',
          label: 'Pass Through Input Data',
          default: true,
          description: 'Pass input data to output branches',
        },
        trueOutput: {
          type: 'json',
          label: 'True Branch Output',
          placeholder: '{"status": "success"}',
          description: 'Custom output for true branch (optional)',
        },
        falseOutput: {
          type: 'json',
          label: 'False Branch Output',
          placeholder: '{"status": "failed"}',
          description: 'Custom output for false branch (optional)',
        },
      },
    };
  }

  validateConfig(config) {
    const conditionType = config.conditionType || 'expression';

    if (conditionType === 'simple') {
      if (!config.simpleField) {
        throw new Error('Field path is required for simple conditions');
      }
      if (!config.simpleOperator) {
        throw new Error('Operator is required for simple conditions');
      }
      // simpleValue is optional for operators like is_empty, is_null, etc.
    }

    if ((conditionType === 'expression' || conditionType === 'code') && !config.condition) {
      throw new Error('Condition is required for expression/code conditions');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    const total = this.trueCount + this.falseCount;

    return {
      ...super.getStatus(),
      conditionType: this.conditionType,
      condition: this.getConditionSummary(),
      trueCount: this.trueCount,
      falseCount: this.falseCount,
      errorCount: this.errorCount,
      trueRate: total > 0 ? ((this.trueCount / total) * 100).toFixed(1) + '%' : '0%',
      falseRate: total > 0 ? ((this.falseCount / total) * 100).toFixed(1) + '%' : '0%',
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      trueCount: this.trueCount,
      falseCount: this.falseCount,
      errorCount: this.errorCount,
    };
  }
}

module.exports = IfElseNode;
