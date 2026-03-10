/**
 * Manual Trigger Node
 * Triggers workflows manually via button click or API call
 */

const TriggerNode = require('../TriggerNode');

class ManualTriggerNode extends TriggerNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.buttonText = config.buttonText || 'Execute Workflow';
    this.description = config.description || 'Click to start workflow';
    this.confirmBeforeRun = config.confirmBeforeRun || false;
    this.customInputs = config.customInputs || {};

    // Track manual executions
    this.manualExecutions = [];
    this.maxExecutionHistory = 50;
  }

  async performTrigger(inputs = {}, context = {}) {
    // Manual triggers can accept custom inputs
    const triggerData = {
      triggeredBy: context.userId || 'system',
      triggerType: 'manual',
      customInputs: inputs.customInputs || this.customInputs,
      data: inputs.customInputs || this.customInputs, // Required for validation
      timestamp: new Date().toISOString(),
      executionId: context.executionId,
    };

    // Store execution in history
    this.addExecutionToHistory(triggerData);

    this.logger.log('Manual trigger executed', {
      triggeredBy: triggerData.triggeredBy,
      hasCustomInputs: Object.keys(triggerData.customInputs).length > 0,
    });

    return triggerData;
  }

  // Execute manual trigger (called from UI or API)
  async executeManually(customInputs = {}, context = {}) {
    try {
      const inputs = { customInputs };
      return await this.execute(inputs, context);
    } catch (error) {
      this.logger.error('Manual execution failed', error);
      throw error;
    }
  }

  // Add execution to history
  addExecutionToHistory(executionData) {
    this.manualExecutions.unshift(executionData);
    if (this.manualExecutions.length > this.maxExecutionHistory) {
      this.manualExecutions = this.manualExecutions.slice(0, this.maxExecutionHistory);
    }
  }

  // Get execution history
  getExecutionHistory(limit = 10) {
    return this.manualExecutions.slice(0, limit);
  }

  // Get last execution
  getLastExecution() {
    return this.manualExecutions[0] || null;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Manual Trigger',
      description: 'Start workflow manually with a button',
      icon: '▶️',
      color: '#10B981',
      outputs: [
        {
          id: 'output',
          name: 'Trigger Data',
          type: 'object',
        },
      ],
      configSchema: {
        buttonText: {
          type: 'string',
          label: 'Button Text',
          default: 'Execute Workflow',
          placeholder: 'Enter button text',
        },
        description: {
          type: 'textarea',
          label: 'Description',
          placeholder: 'Describe what this workflow does',
          default: 'Click to start workflow',
        },
        confirmBeforeRun: {
          type: 'boolean',
          label: 'Confirm Before Run',
          description: 'Show confirmation dialog before execution',
          default: false,
        },
        customInputs: {
          type: 'json',
          label: 'Custom Inputs',
          description: 'Default inputs to pass to the workflow',
          placeholder: '{"key": "value"}',
        },
      },
      uiComponent: 'ManualTriggerUI', // Special UI component for manual triggers
    };
  }

  validateConfig(config) {
    if (config.buttonText && typeof config.buttonText !== 'string') {
      throw new Error('buttonText must be a string');
    }

    if (config.buttonText && config.buttonText.length > 50) {
      throw new Error('buttonText must be 50 characters or less');
    }

    if (config.customInputs && typeof config.customInputs !== 'object') {
      throw new Error('customInputs must be an object');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    const lastExecution = this.getLastExecution();

    return {
      ...super.getStatus(),
      buttonText: this.buttonText,
      lastExecution: lastExecution?.timestamp || null,
      executionCount: this.manualExecutions.length,
      status: 'ready', // Manual triggers are always ready
    };
  }

  // Get UI data for the manual trigger button
  getUIData() {
    return {
      buttonText: this.buttonText,
      description: this.description,
      confirmBeforeRun: this.confirmBeforeRun,
      isReady: true,
      lastExecution: this.getLastExecution(),
      executionCount: this.manualExecutions.length,
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      buttonText: this.buttonText,
      description: this.description,
      executionHistory: this.manualExecutions.slice(0, 10), // Only serialize recent history
    };
  }
}

module.exports = ManualTriggerNode;
