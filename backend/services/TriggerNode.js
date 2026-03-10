/**
 * Base Trigger Node Class
 * For nodes that start workflows (webhooks, schedules, manual triggers, etc.)
 */

const BaseNode = require('./BaseNode');

class TriggerNode extends BaseNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.isTrigger = true;
    this.isActive = false;
    this.triggerCount = 0;
  }

  // Triggers don't have traditional inputs - they start workflows
  async execute(inputs = {}, context = {}) {
    // Override base execute to handle trigger-specific logic
    const startTime = performance.now();
    
    try {
      this.logger.log(`Trigger ${this.id} activated`, { type: this.type });
      
      // Execute trigger logic
      const result = await this.performTrigger(inputs, context);
      
      // Track performance
      const endTime = performance.now();
      const executionTime = endTime - startTime;
      this.updatePerformanceMetrics(executionTime);
      this.triggerCount++;
      
      this.logger.log(`Trigger ${this.id} completed`, { 
        executionTime: Math.round(executionTime),
        triggerCount: this.triggerCount,
      });
      
      return {
        success: true,
        data: result,
        nodeId: this.id,
        nodeType: this.type,
        executionTime,
        timestamp: new Date().toISOString(),
        triggerCount: this.triggerCount,
      };
      
    } catch (error) {
      this.logger.error(`Trigger ${this.id} failed`, error);
      throw new Error(`${this.type} trigger failed: ${error.message}`);
    }
  }

  // Abstract method for trigger logic
  async performTrigger(inputs, context) {
    throw new Error(`performTrigger method must be implemented by ${this.type} trigger`);
  }

  // Start the trigger (for continuous triggers like webhooks, schedules)
  async start() {
    if (this.isActive) {
      this.logger.warn(`Trigger ${this.id} is already active`);
      return;
    }
    
    this.isActive = true;
    this.logger.log(`Starting trigger ${this.id}`);
    
    try {
      await this.startTrigger();
    } catch (error) {
      this.isActive = false;
      this.logger.error(`Failed to start trigger ${this.id}`, error);
      throw error;
    }
  }

  // Stop the trigger
  async stop() {
    if (!this.isActive) {
      this.logger.warn(`Trigger ${this.id} is not active`);
      return;
    }
    
    this.isActive = false;
    this.logger.log(`Stopping trigger ${this.id}`);
    
    try {
      await this.stopTrigger();
    } catch (error) {
      this.logger.error(`Failed to stop trigger ${this.id}`, error);
      throw error;
    }
  }

  // Abstract methods for trigger lifecycle
  async startTrigger() {
    // Override in subclasses for continuous triggers
  }

  async stopTrigger() {
    // Override in subclasses for continuous triggers
  }

  // Get trigger metadata
  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      category: 'triggers',
      color: '#10B981', // Green for triggers
      isTrigger: true,
      inputs: [], // Triggers don't have inputs
      outputs: [
        {
          id: 'output',
          name: 'Trigger Output',
          type: 'any',
        },
      ],
    };
  }

  // Get trigger status
  getStatus() {
    return {
      ...super.getStatus(),
      isActive: this.isActive,
      triggerCount: this.triggerCount,
      status: this.isActive ? 'active' : 'inactive',
    };
  }

  // Validate trigger inputs (usually none)
  validateInputs(inputs) {
    // Triggers typically don't need input validation
    return true;
  }
}

module.exports = TriggerNode;
