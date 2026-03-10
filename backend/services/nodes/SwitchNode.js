/**
 * Switch Node
 * Multi-way branching based on value matching
 */

const ProcessorNode = require('../ProcessorNode');
const { validateUserCode } = require('../../utils/securityUtils');
const { evaluateCondition, evaluateExpression } = require('../../utils/sandboxExecutor');

class SwitchNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.switchField = config.switchField || 'value';
    this.switchType = config.switchType || 'value'; // value, expression, code
    this.cases = config.cases || []; // Array of {value, output, label}
    this.defaultCase = config.defaultCase || null;
    this.passThrough = config.passThrough !== false;

    // Statistics
    this.caseStats = new Map();
    this.defaultCount = 0;
    this.totalSwitches = 0;
  }

  async performExecution(inputs, context) {
    try {
      // Get the switch value
      const switchValue = await this.getSwitchValue(inputs, context);

      // Find matching case
      const matchedCase = await this.findMatchingCase(switchValue, inputs, context);

      this.totalSwitches++;

      let outputData;
      let caseLabel;

      if (matchedCase) {
        // Update case statistics
        const caseKey = matchedCase.label || matchedCase.value;
        this.caseStats.set(caseKey, (this.caseStats.get(caseKey) || 0) + 1);

        caseLabel = caseKey;
        outputData = await this.processOutput(matchedCase.output, inputs, context);

        this.logger.log('Switch matched case', {
          switchValue,
          matchedCase: caseLabel,
        });
      } else {
        // Use default case
        this.defaultCount++;
        caseLabel = 'default';

        if (this.defaultCase) {
          outputData = await this.processOutput(this.defaultCase, inputs, context);
        } else if (this.passThrough) {
          outputData = inputs;
        } else {
          outputData = { switchValue, matched: false };
        }

        this.logger.log('Switch used default case', { switchValue });
      }

      // Set proper output structure for DataFlowEngine branching
      const branchOutputs = {
        switchValue,
        matched: !!matchedCase,
      };

      // DataFlowEngine looks for exact match or 'default' in branchOutputs
      if (matchedCase) {
        branchOutputs[caseLabel] = outputData;
      } else {
        branchOutputs['default'] = outputData;
      }

      return {
        switchValue,
        matchedCase: caseLabel,
        data: outputData,
        // Structured outputs for routing
        outputs: branchOutputs,
      };

    } catch (error) {
      this.logger.error('Switch evaluation failed', error);
      throw new Error(`Switch failed: ${error.message}`);
    }
  }

  /**
   * Extract actual data from n8n-style input format
   */
  extractInputData(inputs) {
    if (!inputs) return {};

    // If inputs has items array (n8n-style format from BaseNode.processInputs)
    if (inputs.items && Array.isArray(inputs.items) && inputs.items.length > 0) {
      const firstItem = inputs.items[0];
      if (firstItem && firstItem.json) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    // If inputs has main array (raw format from ExecutionContext.getNodeInputs)
    if (inputs.main && Array.isArray(inputs.main) && inputs.main.length > 0) {
      const firstItem = inputs.main[0];
      if (firstItem && firstItem.json) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    // Direct data object (backwards compatibility)
    return inputs;
  }

  async getSwitchValue(inputs, context) {
    // Extract actual data from n8n-style input format
    const inputData = this.extractInputData(inputs);

    switch (this.switchType) {
      case 'value':
        return this.getNestedValue(inputData, this.switchField);
      case 'expression':
        return this.evaluateExpression(inputs, inputData, context);
      case 'code':
        return this.evaluateCode(inputs, inputData, context);
      default:
        throw new Error(`Unknown switch type: ${this.switchType}`);
    }
  }

  async evaluateExpression(inputs, inputData, context) {
    const executionContext = {
      inputs,
      data: inputData,
      $json: inputData,
      context,
    };

    return await evaluateExpression(this.switchField, executionContext, 3000);
  }

  async evaluateCode(inputs, inputData, context) {
    validateUserCode(this.switchField);

    const executionContext = {
      inputs,
      data: inputData,
      $json: inputData,
      context,
    };

    return await evaluateExpression(this.switchField, executionContext, 5000);
  }

  async findMatchingCase(switchValue, inputs, context) {
    for (const caseItem of this.cases) {
      if (await this.matchesCase(switchValue, caseItem, inputs, context)) {
        return caseItem;
      }
    }
    return null;
  }

  async matchesCase(switchValue, caseItem, inputs, context) {
    const caseValue = caseItem.value;
    const matchType = caseItem.matchType || 'equals';

    switch (matchType) {
      case 'equals':
        return switchValue === this.parseValue(caseValue);
      case 'not_equals':
        return switchValue !== this.parseValue(caseValue);
      case 'greater_than':
        return Number(switchValue) > Number(caseValue);
      case 'less_than':
        return Number(switchValue) < Number(caseValue);
      case 'greater_equal':
        return Number(switchValue) >= Number(caseValue);
      case 'less_equal':
        return Number(switchValue) <= Number(caseValue);
      case 'contains':
        return String(switchValue).includes(String(caseValue));
      case 'regex':
        const regex = new RegExp(caseValue);
        return regex.test(String(switchValue));
      case 'in_array':
        const array = Array.isArray(caseValue) ? caseValue : [caseValue];
        return array.includes(switchValue);
      case 'range':
        // Expect caseValue to be "min,max"
        const [min, max] = String(caseValue).split(',').map(Number);
        return Number(switchValue) >= min && Number(switchValue) <= max;
      case 'custom':
        // Custom expression evaluation
        return this.evaluateCustomMatch(switchValue, caseValue, inputs, context);
      default:
        return switchValue === this.parseValue(caseValue);
    }
  }

  async evaluateCustomMatch(switchValue, expression, inputs, context) {
    const executionContext = {
      switchValue,
      inputs,
      context,
    };

    return await evaluateCondition(expression, executionContext, 3000);
  }

  async processOutput(outputConfig, inputs, context) {
    if (!outputConfig) {
      return this.passThrough ? inputs : { switched: true };
    }

    let result;
    if (typeof outputConfig === 'string') {
      result = { value: this.processTemplate(outputConfig, inputs, context) };
    } else if (typeof outputConfig === 'object') {
      result = {};
      for (const [key, value] of Object.entries(outputConfig)) {
        if (typeof value === 'string') {
          result[key] = this.processTemplate(value, inputs, context);
        } else {
          result[key] = value;
        }
      }
    } else {
      result = { value: outputConfig };
    }

    // Check if we need to pass through original inputs
    if (this.passThrough && typeof inputs === 'object') {
      return { ...inputs, ...result };
    }

    return result;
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

    return result;
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  parseValue(value) {
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null') return null;
    if (value === 'undefined') return undefined;

    const num = Number(value);
    if (!isNaN(num) && value !== '') return num;

    return value;
  }

  // Add a new case
  addCase(caseConfig) {
    this.cases.push({
      value: caseConfig.value,
      output: caseConfig.output,
      label: caseConfig.label || caseConfig.value,
      matchType: caseConfig.matchType || 'equals',
    });
  }

  // Remove a case
  removeCase(index) {
    if (index >= 0 && index < this.cases.length) {
      this.cases.splice(index, 1);
    }
  }

  // Update a case
  updateCase(index, caseConfig) {
    if (index >= 0 && index < this.cases.length) {
      this.cases[index] = {
        ...this.cases[index],
        ...caseConfig,
      };
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Switch',
      description: 'Multi-way branching based on value',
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
          id: 'case1',
          name: 'Case 1',
          type: 'any',
        },
        {
          id: 'case2',
          name: 'Case 2',
          type: 'any',
        },
        {
          id: 'default',
          name: 'Default',
          type: 'any',
        },
      ],
      configSchema: {
        switchType: {
          type: 'select',
          label: 'Switch Type',
          options: [
            { value: 'value', label: 'Field Value' },
            { value: 'expression', label: 'Expression' },
            { value: 'code', label: 'Custom Code' },
          ],
          default: 'value',
        },
        switchField: {
          type: 'string',
          label: 'Switch Field/Expression',
          placeholder: 'value or inputs.status',
          required: true,
        },
        cases: {
          type: 'array',
          label: 'Cases',
          items: {
            type: 'object',
            properties: {
              value: {
                type: 'string',
                label: 'Case Value',
                required: true,
              },
              label: {
                type: 'string',
                label: 'Case Label',
                placeholder: 'Optional label',
              },
              matchType: {
                type: 'select',
                label: 'Match Type',
                options: [
                  { value: 'equals', label: 'Equals' },
                  { value: 'not_equals', label: 'Not Equals' },
                  { value: 'greater_than', label: 'Greater Than' },
                  { value: 'less_than', label: 'Less Than' },
                  { value: 'contains', label: 'Contains' },
                  { value: 'regex', label: 'Regex Match' },
                  { value: 'in_array', label: 'In Array' },
                  { value: 'range', label: 'In Range' },
                  { value: 'custom', label: 'Custom Expression' },
                ],
                default: 'equals',
              },
              output: {
                type: 'json',
                label: 'Output',
                placeholder: '{"result": "case1"}',
              },
            },
          },
        },
        defaultCase: {
          type: 'json',
          label: 'Default Output',
          placeholder: '{"result": "default"}',
          description: 'Output when no cases match',
        },
        passThrough: {
          type: 'boolean',
          label: 'Pass Through Input Data',
          default: true,
          description: 'Include input data in output',
        },
      },
      uiComponent: 'SwitchNodeUI',
    };
  }

  validateConfig(config) {
    if (!config.switchField) {
      throw new Error('Switch field is required');
    }

    if (!config.cases || !Array.isArray(config.cases)) {
      throw new Error('Cases must be an array');
    }

    if (config.cases.length === 0) {
      throw new Error('At least one case is required');
    }

    // Validate each case
    for (let i = 0; i < config.cases.length; i++) {
      const caseItem = config.cases[i];
      if (!caseItem.value && caseItem.value !== 0 && caseItem.value !== false) {
        throw new Error(`Case ${i + 1} must have a value`);
      }
    }

    return super.validateConfig(config);
  }

  getStatus() {
    const caseStatsArray = Array.from(this.caseStats.entries()).map(([label, count]) => ({
      label,
      count,
      percentage: this.totalSwitches > 0 ? ((count / this.totalSwitches) * 100).toFixed(1) + '%' : '0%',
    }));

    return {
      ...super.getStatus(),
      switchType: this.switchType,
      switchField: this.switchField,
      totalSwitches: this.totalSwitches,
      defaultCount: this.defaultCount,
      caseCount: this.cases.length,
      caseStats: caseStatsArray,
      defaultRate: this.totalSwitches > 0 ? ((this.defaultCount / this.totalSwitches) * 100).toFixed(1) + '%' : '0%',
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      totalSwitches: this.totalSwitches,
      defaultCount: this.defaultCount,
      caseStats: Object.fromEntries(this.caseStats),
    };
  }
}

module.exports = SwitchNode;
