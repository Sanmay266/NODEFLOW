/**
 * Code Node
 * Execute custom JavaScript code
 */

const ProcessorNode = require('../ProcessorNode');
const { validateUserCode } = require('../../utils/securityUtils');
const { executeInSandbox } = require('../../utils/sandboxExecutor');

class CodeNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.code = config.code || '';
    this.timeout = config.timeout || 5000;

    // Statistics
    this.executionsCount = 0;
    this.executionsSuccessful = 0;
    this.executionsFailed = 0;
  }

  async performExecution(inputs, context) {
    try {
      if (!this.code) {
        throw new Error('Code is required');
      }

      let codeToExecute = this.code;

      // Validate code for security
      validateUserCode(codeToExecute);





      // this.logger.log('Code to execute:', { codeSnippet: codeToExecute.substring(0, 100) + '...' });

      // Log inputs to help diagnose "empty" data issues
      this.logger.log('Execution Inputs Config:', {
        isArray: Array.isArray(inputs),
        keys: inputs ? Object.keys(inputs) : [],
        rawSample: JSON.stringify(inputs).substring(0, 200),
      });

      // Handle DataFlowEngine input format (potentially mangled by BaseNode)
      let executionInputs = [];

      // Helper to demangle BaseNode's spread array
      const demangle = (item) => {
        if (item && typeof item === 'object' && item._handle && !Array.isArray(item)) {
          const keys = Object.keys(item).filter(k => !isNaN(parseInt(k))).sort((a, b) => parseInt(a) - parseInt(b));
          if (keys.length > 0) {
            return keys.map(k => {
              const sub = item[k];
              return (sub && sub.json) ? sub.json : sub;
            });
          }
        }
        return [(item && item.json) ? item.json : item];
      };

      if (Array.isArray(inputs)) {
        // Flatten each item
        inputs.forEach(item => {
          executionInputs.push(...demangle(item));
        });
      } else {
        // Single item (could be mangled array)
        executionInputs.push(...demangle(inputs));
      }

      // Fallback
      if (executionInputs.length === 0) executionInputs = [];

      // Determine primary item for convenience variables
      const primaryItem = executionInputs.length > 0 ? executionInputs[0] : {};

      // Create execution context with n8n-like helper variables
      const executionContext = {
        // n8n-style convenience variables
        $json: primaryItem,
        $item: primaryItem,
        $items: executionInputs,
        $input: primaryItem,
        $workflow: {
          id: context.workflowId,
          ...(context.workflow || {}),
        },
        $execution: {
          id: context.executionId,
          startedAt: context.startedAt,
          nodeId: this.id,
        },
        $now: new Date().toISOString(),
        $timestamp: Date.now(),

        // Original variables kept for backwards compatibility
        inputs: executionInputs, // Use processed inputs
        context: {
          executionId: context.executionId,
          workflow: context.workflow,
          timestamp: new Date().toISOString(),
          nodeId: this.id,
        },
      };

      // Safely get keys for logging
      const safeGetKeys = (obj) => {
        if (obj && typeof obj === 'object') {
          return Object.keys(obj);
        }
        return [];
      };

      this.logger.log('Executing custom code', {
        codeLength: codeToExecute.length,
        timeout: this.timeout,
        inputCount: executionInputs.length,
        inputSampleKeys: executionInputs.length > 0 ? safeGetKeys(executionInputs[0]) : [],
      });

      // Execute code in isolated sandbox
      const result = await executeInSandbox(codeToExecute, executionContext, {
        timeout: this.timeout,
        memoryLimit: 128,
      });

      // Log the result to debug "no output" issue
      this.logger.log('Execution result:', {
        type: typeof result,
        isNull: result === null,
        isUndefined: result === undefined,
        preview: result && typeof result === 'object' ? JSON.stringify(result).substring(0, 100) : result,
      });

      // Check for undefined result (common user error)
      if (result === undefined) {
        throw new Error('Code executed successfully but returned no output. Did you forget a "return" statement?');
      }

      this.executionsCount++;
      this.executionsSuccessful++;

      return result;

    } catch (error) {
      this.executionsCount++;
      this.executionsFailed++;

      this.logger.error('Code execution failed', error);

      if (this.config.onError === 'continue') {
        this.logger.warn('Using fallback value due to execution error');
        const fallback = this.config.fallbackValue !== undefined ? this.config.fallbackValue : null;
        this.logger.log('Returning fallback value:', { fallback });
        return fallback;
      }

      throw new Error(`Code execution failed: ${error.message}`);
    }
  }

  // Override to bypass parameter resolution
  async executeWithResolvedConfig(config, inputs, context) {
    return this.performExecution(inputs, context);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Code',
      description: 'Execute custom JavaScript code',
      icon: '💻',
      color: '#8B5CF6', // Violet 500
      category: 'processors',
      outputs: [
        {
          id: 'output',
          name: 'Output',
          type: 'any',
        },
      ],
      configSchema: {
        code: {
          type: 'code',
          label: 'JavaScript Code',
          required: true,
          placeholder: 'return { result: inputs.value * 2 };',
          description: 'Return the output data',
        },
        timeout: {
          type: 'number',
          label: 'Timeout (ms)',
          default: 5000,
          min: 100,
          max: 30000,
        },
        onError: {
          type: 'select',
          label: 'On Error',
          options: [
            { value: 'fail', label: 'Fail Execution' },
            { value: 'continue', label: 'Continue with Fallback' },
          ],
          default: 'fail',
        },
        fallbackValue: {
          type: 'json',
          label: 'Fallback Value',
          description: 'Value to return if code execution fails',
          showIf: { onError: 'continue' },
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.code) {
      throw new Error('Code is required');
    }

    if (config.timeout && (config.timeout < 100 || config.timeout > 30000)) {
      throw new Error('Timeout must be between 100ms and 30000ms');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      executionsCount: this.executionsCount,
      executionsSuccessful: this.executionsSuccessful,
      executionsFailed: this.executionsFailed,
      successRate: this.executionsCount > 0 ?
        ((this.executionsSuccessful / this.executionsCount) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = CodeNode;
