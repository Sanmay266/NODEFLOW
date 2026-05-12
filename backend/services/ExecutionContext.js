/**
 * ExecutionContext - Manages workflow execution state and data flow
 * Tracks node results, execution order, and provides data access
 */

const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../utils/securityUtils');

class ExecutionContext {
  constructor(workflowId, userId = null, executionId = null) {
    this.workflowId = workflowId;
    this.executionId = executionId || uuidv4();
    this.userId = userId;
    this.logger = new SecureLogger('ExecutionContext');

    // Execution state
    this.status = 'initializing'; // initializing, running, completed, failed, paused, cancelled
    this.startTime = Date.now();
    this.endTime = null;
    this.currentNodeId = null;

    // Data storage
    this.nodeResults = new Map(); // nodeId -> { success: boolean, data: any, error?: string }
    this.executionOrder = []; // Array of executed node IDs
    this.skippedNodes = new Set(); // Set of skipped node IDs
    this.nodeExecutionTimes = new Map(); // nodeId -> execution time in ms

    // Global context data
    this.globalVariables = new Map();
    this.credentials = new Map();
    this.environment = process.env.NODE_ENV || 'development';

    // Error tracking
    this.errors = [];
    this.warnings = [];

    this.logger.log('ExecutionContext created', {
      workflowId: this.workflowId,
      executionId: this.executionId,
      userId: this.userId,
    });
  }

  // Node result management
  setNodeResult(nodeId, result) {
    const timestamp = Date.now();

    this.nodeResults.set(nodeId, {
      ...result,
      timestamp,
      executionOrder: this.executionOrder.length,
    });

    this.executionOrder.push(nodeId);

    this.logger.log('Node result stored', {
      nodeId,
      success: result.success,
      hasData: !!result.data,
      executionOrder: this.executionOrder.length,
    });
  }

  getNodeResult(nodeId) {
    return this.nodeResults.get(nodeId);
  }

  getNodeData(nodeId) {
    const result = this.nodeResults.get(nodeId);
    return result?.success ? result.data : null;
  }

  hasNodeExecuted(nodeId) {
    return this.nodeResults.has(nodeId) || this.skippedNodes.has(nodeId);
  }

  markNodeSkipped(nodeId) {
    this.skippedNodes.add(nodeId);
    this.logger.log(`Node skipped: ${nodeId}`);
  }

  // Get inputs for a specific node from its connected predecessors
  getNodeInputs(nodeId, nodeInputConnections) {
    const inputs = {
      main: [], // Main input data array
      handles: {}, // Named handle inputs
    };

    // nodeInputConnections is an array of { sourceNodeId, sourceHandle, targetHandle, connectionId }
    // from ConnectionMapper
    for (const connection of nodeInputConnections) {
      // Support both 'source' and 'sourceNodeId' formats
      const sourceId = connection.sourceNodeId || connection.source;
      const sourceNodeResult = this.getNodeResult(sourceId);

      if (sourceNodeResult && sourceNodeResult.success) {
        const sourceData = sourceNodeResult.data;

        // Handle different output formats
        let outputData = sourceData;

        // If source has multiple outputs, get specific handle data
        if (connection.sourceHandle && sourceData && typeof sourceData === 'object') {
          if (sourceData.outputs && connection.sourceHandle in sourceData.outputs) {
            const handleOutput = sourceData.outputs[connection.sourceHandle];
            if (handleOutput === null || handleOutput === undefined) {
              // Branch not taken — skip this connection entirely
              continue;
            }
            outputData = handleOutput;
          }
        }

        // Format data for consumption
        const formattedData = this.formatNodeData(outputData);

        // Add to appropriate input
        const targetHandle = connection.targetHandle;
        if (targetHandle && targetHandle !== 'main') {
          // Named handle input
          if (!inputs.handles[targetHandle]) {
            inputs.handles[targetHandle] = [];
          }
          inputs.handles[targetHandle].push(formattedData);
        } else {
          // Main input
          inputs.main.push(formattedData);
        }
      }
    }

    this.logger.log('Inputs prepared for node', {
      nodeId,
      mainInputs: inputs.main.length,
      namedHandles: Object.keys(inputs.handles).length,
      inputConnections: nodeInputConnections.length,
    });

    return inputs;
  }

  // Format data for node consumption (n8n-style format)
  formatNodeData(data) {
    if (data === null || data === undefined) {
      return { json: {} };
    }

    // If already wrapped in n8n format, return as-is
    if (typeof data === 'object' && data.json !== undefined && data.binary !== undefined) {
      return data;
    }

    // If data has a 'json' property but no 'binary', it might be wrapped
    // Check if it looks like wrapped data
    if (typeof data === 'object' && data.json !== undefined && Object.keys(data).length <= 2) {
      // Likely already wrapped, return as-is
      return data;
    }

    // For plain data, wrap it in n8n-style format
    return {
      json: data,
      binary: {}, // For future binary data support
    };
  }

  // Global variables and credentials
  setGlobalVariable(key, value) {
    this.globalVariables.set(key, value);
    this.logger.log(`Global variable set: ${key}`);
  }

  getGlobalVariable(key) {
    return this.globalVariables.get(key);
  }

  setCredential(key, value) {
    this.credentials.set(key, value);
    this.logger.log(`Credential set: ${key}`);
  }

  getCredential(key) {
    return this.credentials.get(key);
  }

  setNodeCredentials(nodeId, credentials) {
    // Store credentials keyed by nodeId
    // We prefix to avoid collision with global credentials if any
    this.credentials.set(`node:${nodeId}`, credentials);
  }

  getNodeCredentials(nodeId) {
    return this.credentials.get(`node:${nodeId}`);
  }

  // Execution state management
  setStatus(status) {
    const previousStatus = this.status;
    this.status = status;

    if (status === 'completed' || status === 'failed') {
      this.endTime = Date.now();
    }

    this.logger.log('Execution status changed', {
      from: previousStatus,
      to: status,
      executionTime: this.endTime ? this.endTime - this.startTime : null,
    });
  }

  setCurrentNode(nodeId) {
    this.currentNodeId = nodeId;
  }

  // Error and warning management
  addError(nodeId, error) {
    const errorEntry = {
      nodeId,
      error: error.message || error,
      stack: error.stack,
      timestamp: Date.now(),
    };

    this.errors.push(errorEntry);
    this.logger.error(`Execution error in node ${nodeId}`, errorEntry);
  }

  addWarning(nodeId, warning) {
    const warningEntry = {
      nodeId,
      warning,
      timestamp: Date.now(),
    };

    this.warnings.push(warningEntry);
    this.logger.warn(`Execution warning in node ${nodeId}`, warningEntry);
  }

  // Node state persistence
  setNodeState(nodeId, state) {
    if (!this.nodeStates) {
      this.nodeStates = new Map();
    }
    this.nodeStates.set(nodeId, state);
    this.logger.log(`Node state saved for ${nodeId}`);
  }

  getNodeState(nodeId) {
    if (!this.nodeStates) {
      return null;
    }
    return this.nodeStates.get(nodeId);
  }

  // Performance tracking
  setNodeExecutionTime(nodeId, executionTime) {
    this.nodeExecutionTimes.set(nodeId, executionTime);
  }

  getNodeExecutionTime(nodeId) {
    return this.nodeExecutionTimes.get(nodeId) || 0;
  }

  // Error trigger data — populated by DataFlowEngine when a node fails so
  // ErrorTriggerNode can read it from context.errorData
  setErrorData(data) {
    this.errorData = data;
  }

  // Webhook response object — set when a workflow is triggered by a webhook
  // so HttpResponseNode can call res.send() directly
  setWebhookResponse(res) {
    this.webhookResponse = res;
  }

  // Cost tracking
  setCost(cost) {
    this.cost = cost;
    this.logger.log('Execution cost set', { cost });
  }

  getCost() {
    return this.cost || 0;
  }

  // Summary and statistics
  getSummary() {
    const totalTime = this.endTime ? this.endTime - this.startTime : Date.now() - this.startTime;

    return {
      executionId: this.executionId,
      workflowId: this.workflowId,
      status: this.status,
      startTime: this.startTime,
      endTime: this.endTime,
      totalTime,
      nodesExecuted: this.executionOrder.length,
      nodesSkipped: this.skippedNodes.size,
      executionOrder: this.executionOrder,
      errors: this.errors.length,
      warnings: this.warnings.length,
      nodeResults: Object.fromEntries(this.nodeResults),
      nodeExecutionTimes: Object.fromEntries(this.nodeExecutionTimes),
      cost: this.cost || 0,
      // nodeStates is internal, but could be exposed if needed for debugging
    };
  }

  // Persistence methods
  toJSON() {
    return {
      workflowId: this.workflowId,
      executionId: this.executionId,
      userId: this.userId,
      status: this.status,
      startTime: this.startTime,
      endTime: this.endTime,
      currentNodeId: this.currentNodeId,
      nodeResults: Object.fromEntries(this.nodeResults),
      executionOrder: this.executionOrder,
      skippedNodes: Array.from(this.skippedNodes),
      nodeExecutionTimes: Array.from(this.nodeExecutionTimes.entries()),
      globalVariables: Array.from(this.globalVariables.entries()),
      nodeStates: this.nodeStates ? Array.from(this.nodeStates.entries()) : [],
      errors: this.errors,
      warnings: this.warnings,
      cost: this.cost || 0,
    };
  }

  static fromJSON(json) {
    const context = new ExecutionContext(json.workflowId, json.userId);
    context.executionId = json.executionId;
    context.status = json.status;
    context.startTime = json.startTime;
    context.endTime = json.endTime;
    context.currentNodeId = json.currentNodeId;
    
    // Handle both Array (old stringified format) and Object (new dashboard-compatible format)
    if (Array.isArray(json.nodeResults)) {
      context.nodeResults = new Map(json.nodeResults);
    } else if (json.nodeResults && typeof json.nodeResults === 'object') {
      context.nodeResults = new Map(Object.entries(json.nodeResults));
    } else {
      context.nodeResults = new Map();
    }
    
    context.executionOrder = json.executionOrder;
    context.skippedNodes = new Set(json.skippedNodes);
    context.nodeExecutionTimes = new Map(json.nodeExecutionTimes);
    context.globalVariables = new Map(json.globalVariables);
    context.nodeStates = json.nodeStates ? new Map(json.nodeStates) : new Map();
    context.errors = json.errors;
    context.warnings = json.warnings;
    context.cost = json.cost || 0;
    return context;
  }

  // Cleanup
  cleanup() {
    this.logger.log('ExecutionContext cleanup', {
      executionId: this.executionId,
      nodesExecuted: this.executionOrder.length,
    });

    // Clear sensitive data
    this.credentials.clear();
    this.nodeResults.clear();
  }
}

module.exports = ExecutionContext;
