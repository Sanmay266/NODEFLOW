/**
 * ExecutionLogService - Manages execution logs and provides execution summaries
 * 
 * Features:
 * - Store logs per execution in memory with optional persistence
 * - Provide getLogs and getExecutionSummary methods
 * - Stream logs via WebSocket for real-time updates
 * - Track node execution status, inputs, outputs, and errors
 */

const { v4: uuidv4 } = require('uuid');
const WebSocketService = require('./WebSocketService');

// Helper to truncate massive payloads for WebSocket broadcast
const truncatePayload = (data, maxSize = 100 * 1024, maxDepth = 3) => {
  if (!data) return data;

  // Handle strings
  if (typeof data === 'string') {
    if (data.length > 5000) {
      return data.substring(0, 5000) + '... [TRUNCATED]';
    }
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    if (data.length > 100) {
      // Return first 100 items plus summary
      const truncated = data.slice(0, 100).map(item => truncatePayload(item, maxSize, maxDepth - 1));
      truncated.push({
        _truncated: true,
        message: `... ${data.length - 100} more items hidden for performance`,
      });
      return truncated;
    }
    return data.map(item => truncatePayload(item, maxSize, maxDepth - 1));
  }

  // Handle objects
  if (typeof data === 'object') {
    if (maxDepth <= 0) return '[Max Depth]';

    // Check approximate size
    try {
      const size = JSON.stringify(data).length;
      if (size > maxSize) {
        return {
          _truncated: true,
          message: `Object too large (${Math.round(size / 1024)}KB) for real-time preview`,
          preview: Object.keys(data).slice(0, 5),
        };
      }
    } catch (e) {
      // Circular reference or other error
      return '[Complex Object]';
    }

    const result = {};
    for (const [key, value] of Object.entries(data)) {
      result[key] = truncatePayload(value, maxSize, maxDepth - 1);
    }
    return result;
  }

  return data;
};

class ExecutionLogService {
  constructor() {
    // In-memory storage for execution logs
    // Map<executionId, LogEntry[]>
    this.executionLogs = new Map();

    // In-memory storage for execution summaries
    // Map<executionId, ExecutionSummary>
    this.executionSummaries = new Map();

    // Maximum logs to keep per execution (prevent memory bloat)
    this.maxLogsPerExecution = 10000;

    // Maximum executions to keep in memory
    this.maxExecutions = 100;

    // Cleanup interval (5 minutes)
    this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    this.cleanupInterval.unref?.();
  }

  /**
   * Initialize or get execution summary
   * @param {string} executionId 
   * @param {Object} options - Initial execution options
   * @returns {Object} ExecutionSummary
   */
  initializeExecution(executionId, options = {}) {
    const { workflowId, workflowName, userId, nodes = [] } = options;

    const summary = {
      executionId,
      workflowId,
      workflowName,
      userId,
      status: 'running',
      startedAt: new Date().toISOString(),
      completedAt: null,
      duration: null,
      nodes: nodes.map(node => ({
        nodeId: node.id,
        nodeName: node.data?.label || node.type || node.id,
        nodeType: node.type,
        status: 'pending',
        inputs: null,
        outputs: null,
        error: null,
        executionTime: 0,
        startedAt: null,
        completedAt: null,
      })),
      logs: [],
      errors: [],
      totalNodes: nodes.length,
      completedNodes: 0,
      failedNodes: 0,
    };

    this.executionSummaries.set(executionId, summary);
    this.executionLogs.set(executionId, []);

    // Enforce max executions limit
    this.enforceExecutionLimit();

    return summary;
  }


  /**
   * Add a log entry for an execution
   * @param {string} executionId 
   * @param {Object} entry - Log entry data
   * @returns {Object} The created log entry
   */
  addLog(executionId, entry) {
    const logEntry = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      level: entry.level || 'info',
      nodeId: entry.nodeId || null,
      nodeName: entry.nodeName || null,
      message: entry.message,
      data: entry.data || null,
    };

    let logs = this.executionLogs.get(executionId);
    if (!logs) {
      logs = [];
      this.executionLogs.set(executionId, logs);
    }

    logs.push(logEntry);

    // Enforce max logs limit
    if (logs.length > this.maxLogsPerExecution) {
      logs.shift(); // Remove oldest log
    }

    // Also add to summary logs
    const summary = this.executionSummaries.get(executionId);
    if (summary) {
      summary.logs.push(logEntry);

      // If it's an error, add to errors array
      if (logEntry.level === 'error' && logEntry.nodeId) {
        const existingError = summary.errors.find(e => e.nodeId === logEntry.nodeId);
        if (!existingError) {
          summary.errors.push({
            nodeId: logEntry.nodeId,
            nodeName: logEntry.nodeName,
            message: logEntry.message,
            stack: entry.stack || null,
            inputData: entry.inputData || null,
            timestamp: logEntry.timestamp,
          });
        }
      }
    }

    // Stream log via WebSocket
    if (summary?.userId) {
      WebSocketService.sendToUser(summary.userId, {
        type: 'log',
        executionId,
        entry: logEntry,
      });
    }

    return logEntry;
  }

  /**
   * Update node status in execution summary
   * @param {string} executionId 
   * @param {string} nodeId 
   * @param {Object} update - Node status update
   */
  updateNodeStatus(executionId, nodeId, update) {
    const summary = this.executionSummaries.get(executionId);
    if (!summary) return;

    const node = summary.nodes.find(n => n.nodeId === nodeId);
    if (!node) return;

    const previousStatus = node.status;

    // Update node properties
    if (update.status) node.status = update.status;
    if (update.inputs !== undefined) node.inputs = update.inputs;
    if (update.outputs !== undefined) node.outputs = update.outputs;
    if (update.error !== undefined) node.error = update.error;
    if (update.executionTime !== undefined) node.executionTime = update.executionTime;
    if (update.startedAt) node.startedAt = update.startedAt;
    if (update.completedAt) node.completedAt = update.completedAt;

    // Update summary counts
    if (previousStatus !== 'success' && update.status === 'success') {
      summary.completedNodes++;
    }
    if (previousStatus !== 'error' && update.status === 'error') {
      summary.failedNodes++;

      // Add to errors array if not already present
      if (update.error && !summary.errors.find(e => e.nodeId === nodeId)) {
        summary.errors.push({
          nodeId,
          nodeName: node.nodeName,
          message: update.error,
          stack: update.stack || null,
          inputData: node.inputs,
          timestamp: new Date().toISOString(),
        });
      }
    }

    // Send WebSocket update
    if (summary.userId) {
      try {
        WebSocketService.sendToUser(summary.userId, {
          type: 'nodeStatus',
          executionId,
          nodeId,
          status: node.status,
          data: {
            inputs: truncatePayload(node.inputs),
            outputs: truncatePayload(node.outputs),
            error: node.error,
            executionTime: node.executionTime,
          },
        });
      } catch (wsError) {
        console.warn('Failed to send node status update:', wsError);
      }
    }
  }

  /**
   * Mark execution as complete
   * @param {string} executionId 
   * @param {string} status - 'completed' or 'failed'
   * @param {Object} result - Final execution result
   */
  completeExecution(executionId, status, result = null) {
    const summary = this.executionSummaries.get(executionId);
    if (!summary) return;

    summary.status = status;
    summary.completedAt = new Date().toISOString();
    summary.duration = new Date(summary.completedAt) - new Date(summary.startedAt);

    // Send WebSocket completion event
    if (summary.userId) {
      try {
        const fullSummary = this.getExecutionSummary(executionId);
        // Create a lightweight summary for broadcast
        const broadcastSummary = {
          ...fullSummary,
          nodes: fullSummary.nodes.map(n => ({
            ...n,
            inputs: truncatePayload(n.inputs),
            outputs: truncatePayload(n.outputs),
          })),
          logs: fullSummary.logs.map(l => ({
            ...l,
            data: truncatePayload(l.data),
          })),
        };

        WebSocketService.sendToUser(summary.userId, {
          type: 'executionComplete',
          executionId,
          summary: broadcastSummary,
        });
      } catch (wsError) {
        console.warn('Failed to send completion event:', wsError);
      }
    }
  }

  /**
   * Get all logs for an execution
   * @param {string} executionId 
   * @returns {Array} Log entries
   */
  getLogs(executionId) {
    return this.executionLogs.get(executionId) || [];
  }

  /**
   * Get execution summary with all node data
   * @param {string} executionId 
   * @returns {Object|null} ExecutionSummary
   */
  getExecutionSummary(executionId) {
    const summary = this.executionSummaries.get(executionId);
    if (!summary) return null;

    return {
      ...summary,
      logs: this.getLogs(executionId),
    };
  }


  /**
   * Get recent executions for a workflow
   * @param {string} workflowId 
   * @param {number} limit 
   * @returns {Array} Recent execution summaries (without full logs)
   */
  getRecentExecutions(workflowId, limit = 10) {
    const executions = [];

    for (const [executionId, summary] of this.executionSummaries) {
      if (summary.workflowId === workflowId) {
        executions.push({
          executionId: summary.executionId,
          status: summary.status,
          startedAt: summary.startedAt,
          completedAt: summary.completedAt,
          duration: summary.duration,
          totalNodes: summary.totalNodes,
          completedNodes: summary.completedNodes,
          failedNodes: summary.failedNodes,
          errorCount: summary.errors.length,
        });
      }
    }

    // Sort by startedAt descending
    executions.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));

    return executions.slice(0, limit);
  }

  /**
   * Stream logs via callback (for WebSocket streaming)
   * @param {string} executionId 
   * @param {Function} callback - Called for each new log entry
   * @returns {Function} Unsubscribe function
   */
  streamLogs(executionId, callback) {
    // Send existing logs first
    const existingLogs = this.getLogs(executionId);
    existingLogs.forEach(log => callback(log));

    // Return unsubscribe function (in a real implementation, 
    // this would set up a listener for new logs)
    return () => {
      // Cleanup if needed
    };
  }

  /**
   * Check if execution exists
   * @param {string} executionId 
   * @returns {boolean}
   */
  hasExecution(executionId) {
    return this.executionSummaries.has(executionId);
  }

  /**
   * Delete execution logs and summary
   * @param {string} executionId 
   */
  deleteExecution(executionId) {
    this.executionLogs.delete(executionId);
    this.executionSummaries.delete(executionId);
  }

  /**
   * Enforce maximum executions limit (remove oldest)
   */
  enforceExecutionLimit() {
    if (this.executionSummaries.size <= this.maxExecutions) return;

    // Get all executions sorted by startedAt
    const executions = Array.from(this.executionSummaries.entries())
      .map(([id, summary]) => ({ id, startedAt: summary.startedAt }))
      .sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));

    // Remove oldest executions until we're under the limit
    const toRemove = executions.slice(0, executions.length - this.maxExecutions);
    toRemove.forEach(({ id }) => this.deleteExecution(id));
  }

  /**
   * Cleanup old completed executions (called periodically)
   */
  cleanup() {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    for (const [executionId, summary] of this.executionSummaries) {
      // Remove completed executions older than 1 hour
      if (summary.status !== 'running' && new Date(summary.startedAt) < oneHourAgo) {
        this.deleteExecution(executionId);
      }
    }
  }

  /**
   * Get service statistics
   * @returns {Object}
   */
  getStats() {
    let totalLogs = 0;
    for (const logs of this.executionLogs.values()) {
      totalLogs += logs.length;
    }

    return {
      activeExecutions: Array.from(this.executionSummaries.values())
        .filter(s => s.status === 'running').length,
      totalExecutions: this.executionSummaries.size,
      totalLogs,
      maxLogsPerExecution: this.maxLogsPerExecution,
      maxExecutions: this.maxExecutions,
    };
  }

  /**
   * Shutdown service (cleanup interval)
   */
  shutdown() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

// Singleton instance
const executionLogService = new ExecutionLogService();

module.exports = executionLogService;
