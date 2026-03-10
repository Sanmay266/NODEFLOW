/**
 * Schedule Trigger Node
 * Triggers workflows based on cron schedules
 */

const TriggerNode = require('../TriggerNode');
const cron = require('node-cron');

class ScheduleTriggerNode extends TriggerNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.cronExpression = config.cronExpression || '0 * * * *'; // Every hour by default
    this.timezone = config.timezone || 'UTC';
    this.enabled = config.enabled !== false;
    this.maxExecutions = config.maxExecutions || null; // null = unlimited
    
    // Schedule tracking
    this.cronTask = null;
    this.executionHistory = [];
    this.maxHistorySize = 100;
    this.scheduledExecutions = 0;
    this.nextExecution = null;
  }

  async performTrigger(inputs, context) {
    const triggerData = {
      scheduledTime: new Date().toISOString(),
      cronExpression: this.cronExpression,
      timezone: this.timezone,
      executionNumber: this.scheduledExecutions + 1,
      triggeredBy: 'schedule',
    };

    this.scheduledExecutions++;
    this.addToHistory(triggerData);

    this.logger.log('Schedule trigger executed', {
      cronExpression: this.cronExpression,
      executionNumber: this.scheduledExecutions,
      nextExecution: this.getNextExecutionTime(),
    });

    // Check if we've reached max executions
    if (this.maxExecutions && this.scheduledExecutions >= this.maxExecutions) {
      this.logger.log('Max executions reached, stopping schedule', {
        maxExecutions: this.maxExecutions,
      });
      await this.stop();
    }

    return triggerData;
  }

  async startTrigger() {
    if (this.cronTask) {
      this.logger.warn('Schedule trigger already started');
      return;
    }

    if (!this.enabled) {
      this.logger.warn('Schedule trigger is disabled');
      return;
    }

    // Validate cron expression
    if (!cron.validate(this.cronExpression)) {
      throw new Error(`Invalid cron expression: ${this.cronExpression}`);
    }

    this.logger.log('Starting schedule trigger', {
      cronExpression: this.cronExpression,
      timezone: this.timezone,
      nextExecution: this.getNextExecutionTime(),
    });

    // Create cron task
    this.cronTask = cron.schedule(this.cronExpression, async () => {
      try {
        await this.execute({}, {
          workflowId: this.workflowId,
          triggeredBy: 'schedule',
        });
      } catch (error) {
        this.logger.error('Scheduled execution failed', error);
      }
    }, {
      scheduled: false,
      timezone: this.timezone,
    });

    // Start the task
    this.cronTask.start();
    this.updateNextExecution();
  }

  async stopTrigger() {
    if (this.cronTask) {
      this.cronTask.stop();
      this.cronTask.destroy();
      this.cronTask = null;
      this.nextExecution = null;
      
      this.logger.log('Schedule trigger stopped');
    }
  }

  // Enable/disable the schedule
  async setEnabled(enabled) {
    this.enabled = enabled;
    
    if (enabled && this.isActive && !this.cronTask) {
      await this.startTrigger();
    } else if (!enabled && this.cronTask) {
      await this.stopTrigger();
    }
    
    this.logger.log(`Schedule trigger ${enabled ? 'enabled' : 'disabled'}`);
  }

  // Update cron expression
  async updateCronExpression(newExpression) {
    if (!cron.validate(newExpression)) {
      throw new Error(`Invalid cron expression: ${newExpression}`);
    }

    const wasActive = this.isActive && this.cronTask;
    
    if (wasActive) {
      await this.stopTrigger();
    }
    
    this.cronExpression = newExpression;
    
    if (wasActive) {
      await this.startTrigger();
    }
    
    this.logger.log('Cron expression updated', { 
      newExpression,
      nextExecution: this.getNextExecutionTime(),
    });
  }

  // Get next execution time
  getNextExecutionTime() {
    if (!this.cronTask || !this.enabled) return null;
    
    try {
      // This is a simplified calculation - in a real implementation,
      // you'd use a proper cron parser library
      return this.calculateNextExecution();
    } catch (error) {
      this.logger.error('Failed to calculate next execution time', error);
      return null;
    }
  }

  calculateNextExecution() {
    // Simplified next execution calculation
    // In production, use a library like 'cron-parser'
    const now = new Date();
    const parts = this.cronExpression.split(' ');
    
    if (parts.length !== 5) {
      return null;
    }
    
    // This is a very basic implementation
    // For production, use proper cron parsing
    const next = new Date(now);
    next.setMinutes(next.getMinutes() + 1); // Simplified: next minute
    
    return next.toISOString();
  }

  updateNextExecution() {
    this.nextExecution = this.getNextExecutionTime();
  }

  // Add execution to history
  addToHistory(executionData) {
    this.executionHistory.unshift({
      ...executionData,
      timestamp: new Date().toISOString(),
    });
    
    if (this.executionHistory.length > this.maxHistorySize) {
      this.executionHistory = this.executionHistory.slice(0, this.maxHistorySize);
    }
  }

  // Get execution history
  getExecutionHistory(limit = 10) {
    return this.executionHistory.slice(0, limit);
  }

  // Get schedule statistics
  getScheduleStats() {
    const now = Date.now();
    const last24h = this.executionHistory.filter(
      exec => now - new Date(exec.timestamp).getTime() < 24 * 60 * 60 * 1000,
    );
    
    return {
      totalExecutions: this.scheduledExecutions,
      executionsLast24h: last24h.length,
      averageExecutionsPerDay: this.executionHistory.length > 0 ? 
        (this.executionHistory.length / Math.max(1, (now - new Date(this.executionHistory[this.executionHistory.length - 1].timestamp).getTime()) / (24 * 60 * 60 * 1000))) : 0,
      nextExecution: this.nextExecution,
      isActive: this.isActive && !!this.cronTask,
      enabled: this.enabled,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Schedule Trigger',
      description: 'Trigger workflow on a schedule (cron)',
      icon: '⏰',
      color: '#10B981',
      outputs: [
        {
          id: 'scheduled',
          name: 'Scheduled Execution',
          type: 'object',
        },
      ],
      configSchema: {
        cronExpression: {
          type: 'string',
          label: 'Cron Expression',
          required: true,
          default: '0 * * * *',
          placeholder: '0 * * * * (every hour)',
          description: 'Cron expression for schedule (minute hour day month weekday)',
        },
        timezone: {
          type: 'select',
          label: 'Timezone',
          options: [
            'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London',
            'Europe/Paris', 'Asia/Tokyo', 'Asia/Shanghai', 'Australia/Sydney',
          ],
          default: 'UTC',
        },
        enabled: {
          type: 'boolean',
          label: 'Enabled',
          default: true,
          description: 'Enable or disable this schedule',
        },
        maxExecutions: {
          type: 'number',
          label: 'Max Executions',
          min: 1,
          description: 'Maximum number of executions (leave empty for unlimited)',
        },
      },
      uiComponent: 'ScheduleTriggerUI',
    };
  }

  validateConfig(config) {
    if (!config.cronExpression) {
      throw new Error('Cron expression is required');
    }

    if (!cron.validate(config.cronExpression)) {
      throw new Error(`Invalid cron expression: ${config.cronExpression}`);
    }

    if (config.maxExecutions && config.maxExecutions < 1) {
      throw new Error('maxExecutions must be greater than 0');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      cronExpression: this.cronExpression,
      timezone: this.timezone,
      enabled: this.enabled,
      scheduledExecutions: this.scheduledExecutions,
      nextExecution: this.nextExecution,
      isScheduled: !!this.cronTask,
      stats: this.getScheduleStats(),
    };
  }

  // Get UI data for schedule display
  getUIData() {
    return {
      cronExpression: this.cronExpression,
      timezone: this.timezone,
      enabled: this.enabled,
      nextExecution: this.nextExecution,
      executionCount: this.scheduledExecutions,
      recentExecutions: this.getExecutionHistory(5),
      stats: this.getScheduleStats(),
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      cronExpression: this.cronExpression,
      timezone: this.timezone,
      enabled: this.enabled,
      scheduledExecutions: this.scheduledExecutions,
      executionHistory: this.executionHistory.slice(0, 10),
    };
  }
}

module.exports = ScheduleTriggerNode;
