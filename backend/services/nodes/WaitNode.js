/**
 * Wait Node
 * Pauses workflow execution for a specified duration or until a condition is met
 */

const ProcessorNode = require('../ProcessorNode');
const { validateUserCode } = require('../../utils/securityUtils');
const { evaluateExpression, evaluateCondition } = require('../../utils/sandboxExecutor');

class WaitNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.waitType = config.waitType || 'duration'; // duration, condition, webhook, manual
    this.duration = config.duration || 5000; // milliseconds
    this.condition = config.condition || null;
    this.maxWaitTime = config.maxWaitTime || 300000; // 5 minutes max
    this.checkInterval = config.checkInterval || 1000; // Check condition every second

    // Wait state
    this.isWaiting = false;
    this.waitStartTime = null;
    this.waitEndTime = null;
    this.waitCount = 0;
    this.totalWaitTime = 0;

    // For condition/webhook waiting
    this.conditionMet = false;
    this.webhookReceived = false;
    this.manualResume = false;
    this.waitData = null;
  }

  async performExecution(inputs, context) {
    try {
      this.waitStartTime = Date.now();
      this.isWaiting = true;
      this.conditionMet = false;
      this.webhookReceived = false;
      this.manualResume = false;

      this.logger.log('Starting wait', {
        waitType: this.waitType,
        duration: this.duration,
        condition: this.condition?.substring(0, 50),
      });

      // Save state
      context.setNodeState(this.id, {
        waitStartTime: this.waitStartTime,
        waitType: this.waitType,
        duration: this.duration,
        waitCount: this.waitCount,
        totalWaitTime: this.totalWaitTime,
      });

      let waitResult;

      switch (this.waitType) {
        case 'duration':
          waitResult = await this.waitForDuration();
          break;
        case 'condition':
          waitResult = await this.waitForCondition(inputs, context);
          break;
        case 'webhook':
          waitResult = await this.waitForWebhook();
          break;
        case 'manual':
          waitResult = await this.waitForManualResume();
          break;
        default:
          throw new Error(`Unknown wait type: ${this.waitType}`);
      }

      this.waitEndTime = Date.now();
      const actualWaitTime = this.waitEndTime - this.waitStartTime;
      this.totalWaitTime += actualWaitTime;
      this.waitCount++;
      this.isWaiting = false;

      this.logger.log('Wait completed', {
        waitType: this.waitType,
        actualWaitTime,
        success: waitResult.success,
      });

      return {
        waitType: this.waitType,
        waitTime: actualWaitTime,
        success: waitResult.success,
        reason: waitResult.reason,
        data: waitResult.data || inputs,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      this.isWaiting = false;
      this.logger.error('Wait execution failed', error);
      throw new Error(`Wait failed: ${error.message}`);
    }
  }

  async waitForDuration() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          reason: 'duration_completed',
          data: { waitedFor: this.duration },
        });
      }, this.duration);
    });
  }

  async waitForCondition(inputs, context) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const checkCondition = async () => {
        try {
          const elapsed = Date.now() - startTime;

          // Check timeout
          if (elapsed >= this.maxWaitTime) {
            resolve({
              success: false,
              reason: 'timeout',
              data: { elapsed, maxWaitTime: this.maxWaitTime },
            });
            return;
          }

          // Evaluate condition
          const conditionResult = await this.evaluateCondition(inputs, context);

          if (conditionResult) {
            this.conditionMet = true;
            resolve({
              success: true,
              reason: 'condition_met',
              data: { elapsed, conditionResult },
            });
          } else {
            // Schedule next check
            setTimeout(checkCondition, this.checkInterval);
          }

        } catch (error) {
          reject(error);
        }
      };

      // Start checking
      checkCondition();
    });
  }

  async waitForWebhook() {
    return new Promise((resolve) => {
      const startTime = Date.now();

      const checkWebhook = () => {
        const elapsed = Date.now() - startTime;

        // Check timeout
        if (elapsed >= this.maxWaitTime) {
          resolve({
            success: false,
            reason: 'timeout',
            data: { elapsed, maxWaitTime: this.maxWaitTime },
          });
          return;
        }

        // Check if webhook was received
        if (this.webhookReceived) {
          resolve({
            success: true,
            reason: 'webhook_received',
            data: { elapsed, webhookData: this.waitData },
          });
        } else {
          // Schedule next check
          setTimeout(checkWebhook, this.checkInterval);
        }
      };

      // Start checking
      checkWebhook();
    });
  }

  async waitForManualResume() {
    return new Promise((resolve) => {
      const startTime = Date.now();

      const checkManual = () => {
        const elapsed = Date.now() - startTime;

        // Check timeout
        if (elapsed >= this.maxWaitTime) {
          resolve({
            success: false,
            reason: 'timeout',
            data: { elapsed, maxWaitTime: this.maxWaitTime },
          });
          return;
        }

        // Check if manually resumed
        if (this.manualResume) {
          resolve({
            success: true,
            reason: 'manual_resume',
            data: { elapsed, resumeData: this.waitData },
          });
        } else {
          // Schedule next check
          setTimeout(checkManual, this.checkInterval);
        }
      };

      // Start checking
      checkManual();
    });
  }

  async evaluateCondition(inputs, context) {
    if (!this.condition) {
      throw new Error('No condition specified for condition wait');
    }

    validateUserCode(this.condition);

    const executionContext = {
      inputs,
      context,
    };

    return await evaluateCondition(this.condition, executionContext, 3000);
  }

  // Resume from saved state
  resume(state) {
    if (!state) return;

    if (state.waitStartTime) {
      this.waitStartTime = state.waitStartTime;
      this.isWaiting = true;

      // Re-calculate remaining duration if it was a duration wait
      if (this.waitType === 'duration' && this.duration) {
        const elapsed = Date.now() - this.waitStartTime;
        const remaining = this.duration - elapsed;

        if (remaining > 0) {
          this.logger.log('Resuming wait node', { originalDuration: this.duration, remaining });
          // We can't easily restart the setTimeout here because performExecution isn't called again automatically
          // The engine needs to handle re-execution or we need to handle it in performExecution
          // For now, we just restore state so if performExecution IS called (e.g. by engine resuming), it knows we were waiting
        } else {
          this.logger.log('Wait duration expired while offline');
        }
      }
    }

    if (state.waitCount !== undefined) this.waitCount = state.waitCount;
    if (state.totalWaitTime !== undefined) this.totalWaitTime = state.totalWaitTime;
  }

  // External methods to control wait state

  // Resume from webhook
  resumeFromWebhook(webhookData) {
    if (this.isWaiting && this.waitType === 'webhook') {
      this.webhookReceived = true;
      this.waitData = webhookData;
      this.logger.log('Wait resumed from webhook', { webhookData });
    }
  }

  // Resume manually
  resumeManually(resumeData = null) {
    if (this.isWaiting && this.waitType === 'manual') {
      this.manualResume = true;
      this.waitData = resumeData;
      this.logger.log('Wait resumed manually', { resumeData });
    }
  }

  // Force stop waiting
  forceStop() {
    if (this.isWaiting) {
      this.isWaiting = false;
      this.logger.log('Wait force stopped');
    }
  }

  // Get wait status
  getWaitStatus() {
    if (!this.isWaiting) {
      return { waiting: false };
    }

    const elapsed = Date.now() - this.waitStartTime;
    const remaining = this.maxWaitTime - elapsed;

    return {
      waiting: true,
      waitType: this.waitType,
      elapsed,
      remaining: Math.max(0, remaining),
      progress: (elapsed / this.maxWaitTime) * 100,
      startTime: new Date(this.waitStartTime).toISOString(),
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Wait',
      description: 'Pause workflow execution',
      icon: '⏸️',
      color: '#6B7280',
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
          id: 'output',
          name: 'Output',
          type: 'any',
        },
      ],
      configSchema: {
        waitType: {
          type: 'select',
          label: 'Wait Type',
          options: [
            { value: 'duration', label: 'Fixed Duration' },
            { value: 'condition', label: 'Until Condition' },
            { value: 'webhook', label: 'For Webhook' },
            { value: 'manual', label: 'Manual Resume' },
          ],
          default: 'duration',
        },
        duration: {
          type: 'number',
          label: 'Duration (ms)',
          default: 5000,
          min: 100,
          max: 3600000, // 1 hour
          showIf: { waitType: 'duration' },
        },
        condition: {
          type: 'textarea',
          label: 'Condition',
          placeholder: 'inputs.status === "ready"',
          showIf: { waitType: 'condition' },
        },
        maxWaitTime: {
          type: 'number',
          label: 'Max Wait Time (ms)',
          default: 300000,
          min: 1000,
          max: 3600000,
          showIf: { waitType: ['condition', 'webhook', 'manual'] },
          description: 'Maximum time to wait before timeout',
        },
        checkInterval: {
          type: 'number',
          label: 'Check Interval (ms)',
          default: 1000,
          min: 100,
          max: 60000,
          showIf: { waitType: ['condition', 'webhook', 'manual'] },
          description: 'How often to check the condition',
        },
      },
      uiComponent: 'WaitNodeUI',
    };
  }

  validateConfig(config) {
    if (config.waitType === 'condition' && !config.condition) {
      throw new Error('Condition is required for condition wait');
    }

    if (config.duration && (config.duration < 100 || config.duration > 3600000)) {
      throw new Error('Duration must be between 100ms and 1 hour');
    }

    if (config.maxWaitTime && (config.maxWaitTime < 1000 || config.maxWaitTime > 3600000)) {
      throw new Error('Max wait time must be between 1 second and 1 hour');
    }

    if (config.checkInterval && (config.checkInterval < 100 || config.checkInterval > 60000)) {
      throw new Error('Check interval must be between 100ms and 1 minute');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      waitType: this.waitType,
      isWaiting: this.isWaiting,
      waitCount: this.waitCount,
      totalWaitTime: this.totalWaitTime,
      averageWaitTime: this.waitCount > 0 ? Math.round(this.totalWaitTime / this.waitCount) : 0,
      currentWait: this.getWaitStatus(),
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      waitCount: this.waitCount,
      totalWaitTime: this.totalWaitTime,
      isWaiting: this.isWaiting,
      waitStatus: this.getWaitStatus(),
    };
  }
}

module.exports = WaitNode;
