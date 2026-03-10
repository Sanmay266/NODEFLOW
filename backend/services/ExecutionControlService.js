/**
 * ExecutionControlService
 * Handles execution cancellation, pause/resume, priority management, and timeout handling
 * 
 * Features:
 * - Execution Priority: high (1), normal (5), low (10) - lower number = higher priority
 * - Execution Cancellation: Full cancellation with cleanup and notifications
 * - Execution Pause/Resume: Pause running executions and resume from checkpoint
 * - Timeout Management: Per-execution timeouts with extension support
 */

const supabase = require('../config/supabase');
const { SecureLogger } = require('../utils/securityUtils');
const EventEmitter = require('events');


// Priority levels - lower number = higher priority
const PRIORITY_LEVELS = {
  HIGH: 1,
  NORMAL: 5,
  LOW: 10,
  CRITICAL: 0, // For system-level executions
};

class ExecutionControlService extends EventEmitter {
  constructor() {
    super();
    this.logger = new SecureLogger('ExecutionControlService');
    this.activeExecutions = new Map(); // executionId -> ExecutionState
    this.pausedExecutions = new Map(); // executionId -> PausedState
    this.executionQueue = []; // Priority queue for pending executions
    this.maxConcurrentExecutions = parseInt(process.env.MAX_CONCURRENT_EXECUTIONS) || 10;
    this.runningCount = 0;

    this.supabase = supabase;

    if (process.env.NODE_ENV !== 'test') {
      this.startQueueProcessor();
    }
  }

  /**
   * Start the queue processor that manages execution priority
   */
  startQueueProcessor() {
    this.queueProcessorInterval = setInterval(() => {
      this.processQueue();
    }, 100); // Check every 100ms
    this.queueProcessorInterval.unref?.();
  }

  /**
   * Stop the queue processor
   */
  stopQueueProcessor() {
    if (this.queueProcessorInterval) {
      clearInterval(this.queueProcessorInterval);
      this.queueProcessorInterval = null;
    }
  }

  /**
   * Process the execution queue based on priority
   */
  processQueue() {
    if (this.executionQueue.length === 0) return;
    if (this.runningCount >= this.maxConcurrentExecutions) return;

    // Sort by priority (lower number = higher priority), then by timestamp
    this.executionQueue.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return a.queuedAt - b.queuedAt;
    });

    // Start next execution
    const next = this.executionQueue.shift();
    if (next && next.startCallback) {
      this.runningCount++;
      next.startCallback();
    }
  }

  /**
   * Queue an execution with priority
   */
  queueExecution(executionId, priority = PRIORITY_LEVELS.NORMAL, startCallback) {
    const queueEntry = {
      executionId,
      priority: this.normalizePriority(priority),
      queuedAt: Date.now(),
      startCallback,
    };

    this.executionQueue.push(queueEntry);
    this.logger.log('Execution queued', { executionId, priority: queueEntry.priority, queuePosition: this.executionQueue.length });

    // Emit event
    this.emit('execution:queued', { executionId, priority: queueEntry.priority, queuePosition: this.executionQueue.length });

    return queueEntry;
  }

  /**
   * Normalize priority value
   */
  normalizePriority(priority) {
    if (typeof priority === 'string') {
      const upperPriority = priority.toUpperCase();
      return PRIORITY_LEVELS[upperPriority] ?? PRIORITY_LEVELS.NORMAL;
    }
    if (typeof priority === 'number') {
      return Math.max(0, Math.min(10, priority));
    }
    return PRIORITY_LEVELS.NORMAL;
  }

  /**
   * Update execution priority (can promote/demote in queue)
   */
  updatePriority(executionId, newPriority) {
    const normalizedPriority = this.normalizePriority(newPriority);

    // Check if in queue
    const queueEntry = this.executionQueue.find(e => e.executionId === executionId);
    if (queueEntry) {
      const oldPriority = queueEntry.priority;
      queueEntry.priority = normalizedPriority;
      this.logger.log('Queue priority updated', { executionId, oldPriority, newPriority: normalizedPriority });
      this.emit('execution:priorityChanged', { executionId, oldPriority, newPriority: normalizedPriority });
      return { success: true, message: 'Queue priority updated', inQueue: true };
    }

    // Check if active
    const execution = this.activeExecutions.get(executionId);
    if (execution) {
      const oldPriority = execution.priority;
      execution.priority = normalizedPriority;
      this.logger.log('Active execution priority updated', { executionId, oldPriority, newPriority: normalizedPriority });
      this.emit('execution:priorityChanged', { executionId, oldPriority, newPriority: normalizedPriority });
      return { success: true, message: 'Execution priority updated', inQueue: false };
    }

    throw new Error('Execution not found in queue or active executions');
  }

  /**
   * Get queue position for an execution
   */
  getQueuePosition(executionId) {
    // Sort queue by priority first
    const sortedQueue = [...this.executionQueue].sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.queuedAt - b.queuedAt;
    });

    const position = sortedQueue.findIndex(e => e.executionId === executionId);
    return position === -1 ? null : position + 1;
  }

  /**
   * Remove execution from queue
   */
  removeFromQueue(executionId) {
    const index = this.executionQueue.findIndex(e => e.executionId === executionId);
    if (index !== -1) {
      this.executionQueue.splice(index, 1);
      this.logger.log('Execution removed from queue', { executionId });
      return true;
    }
    return false;
  }

  /**
   * Register an active execution
   */
  registerExecution(executionId, options = {}) {
    const {
      timeout = 300, // 5 minutes default
      canCancel = true,
      canPause = true,
      priority = PRIORITY_LEVELS.NORMAL,
      userId = null,
      workflowId = null,
      workflowName = null,
    } = options;

    const controller = new AbortController();
    const timeoutHandle = timeout > 0 ? setTimeout(() => {
      this.handleTimeout(executionId);
    }, timeout * 1000) : null;
    timeoutHandle?.unref?.();

    const executionState = {
      status: 'running',
      controller,
      timeoutHandle,
      canCancel,
      canPause,
      priority: this.normalizePriority(priority),
      startedAt: Date.now(),
      userId,
      workflowId,
      workflowName,
      currentNodeId: null,
      completedNodes: [],
      pauseRequested: false,
      resumePromise: null,
      resumeResolve: null,
      checkpointData: null,
    };

    this.activeExecutions.set(executionId, executionState);
    this.logger.log('Execution registered', { executionId, timeout, priority: executionState.priority });

    // Emit event
    this.emit('execution:registered', { executionId, ...executionState });
  }

  /**
   * Unregister an execution (completed/failed)
   */
  unregisterExecution(executionId) {
    const execution = this.activeExecutions.get(executionId);
    if (execution) {
      if (execution.timeoutHandle) {
        clearTimeout(execution.timeoutHandle);
      }
      // Resolve any pending resume promise
      if (execution.resumeResolve) {
        execution.resumeResolve({ cancelled: true });
      }
      this.activeExecutions.delete(executionId);
      this.runningCount = Math.max(0, this.runningCount - 1);
      this.logger.log('Execution unregistered', { executionId });

      // Emit event
      this.emit('execution:unregistered', { executionId });
    }
  }

  /**
   * Cancel an execution with full cleanup
   */
  async cancelExecution(executionId, userId, reason = null) {
    // Check if in queue first
    if (this.removeFromQueue(executionId)) {
      this.logger.log('Queued execution cancelled', { executionId, userId, reason });
      this.emit('execution:cancelled', { executionId, userId, reason, wasQueued: true });
      return { success: true, message: 'Queued execution cancelled', wasQueued: true };
    }

    const execution = this.activeExecutions.get(executionId);

    if (!execution) {
      throw new Error('Execution not found or already completed');
    }

    if (!execution.canCancel) {
      throw new Error('This execution cannot be cancelled');
    }

    // Abort the execution
    execution.controller.abort();
    execution.status = 'cancelled';

    // Clear timeout
    if (execution.timeoutHandle) {
      clearTimeout(execution.timeoutHandle);
    }

    // Resolve any pending pause/resume
    if (execution.resumeResolve) {
      execution.resumeResolve({ cancelled: true });
    }

    // Update database
    await this.updateExecutionStatus(executionId, 'cancelled', {
      cancelled_at: new Date().toISOString(),
      cancelled_by: userId,
      cancellation_reason: reason,
      completed_nodes: execution.completedNodes,
      last_node_id: execution.currentNodeId,
    });

    // Emit event with detailed info
    this.emit('execution:cancelled', {
      executionId,
      userId,
      reason,
      wasQueued: false,
      completedNodes: execution.completedNodes,
      currentNodeId: execution.currentNodeId,
      runningTime: Date.now() - execution.startedAt,
    });

    this.logger.log('Execution cancelled', {
      executionId,
      userId,
      reason,
      completedNodes: execution.completedNodes.length,
    });

    // Cleanup
    this.unregisterExecution(executionId);

    return {
      success: true,
      message: 'Execution cancelled',
      completedNodes: execution.completedNodes,
      runningTime: Date.now() - execution.startedAt,
    };
  }

  /**
   * Pause an execution - waits for current node to complete then pauses
   */
  async pauseExecution(executionId, userId = null) {
    const execution = this.activeExecutions.get(executionId);

    if (!execution) {
      throw new Error('Execution not found or already completed');
    }

    if (!execution.canPause) {
      throw new Error('This execution cannot be paused');
    }

    if (execution.status === 'paused') {
      throw new Error('Execution is already paused');
    }

    if (execution.pauseRequested) {
      throw new Error('Pause already requested, waiting for current node to complete');
    }

    // Request pause - will take effect after current node completes
    execution.pauseRequested = true;
    execution.status = 'pausing';

    // Create a promise that will be resolved when execution actually pauses
    const pausePromise = new Promise((resolve) => {
      execution.pauseResolveCallback = resolve;
    });

    this.logger.log('Pause requested', { executionId, currentNode: execution.currentNodeId });

    // Emit event
    this.emit('execution:pauseRequested', { executionId, currentNodeId: execution.currentNodeId });

    // Wait for the pause to actually happen (or timeout after 60s)
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Pause timeout - node took too long')), 60000);
    });

    try {
      await Promise.race([pausePromise, timeoutPromise]);
    } catch (error) {
      // If timeout, still mark as paused but log warning
      this.logger.warn('Pause timeout', { executionId });
    }

    // Store paused state
    this.pausedExecutions.set(executionId, {
      pausedAt: Date.now(),
      pausedBy: userId,
      state: {
        completedNodes: [...execution.completedNodes],
        currentNodeId: execution.currentNodeId,
        checkpointData: execution.checkpointData,
        priority: execution.priority,
        workflowId: execution.workflowId,
        workflowName: execution.workflowName,
      },
    });

    execution.status = 'paused';

    // Update database
    await this.updateExecutionStatus(executionId, 'paused', {
      paused_at: new Date().toISOString(),
      paused_by: userId,
      completed_nodes: execution.completedNodes,
      checkpoint_data: execution.checkpointData,
    });

    // Emit event
    this.emit('execution:paused', {
      executionId,
      userId,
      completedNodes: execution.completedNodes,
      pausedAt: Date.now(),
    });

    this.logger.log('Execution paused', {
      executionId,
      completedNodes: execution.completedNodes.length,
    });

    return {
      success: true,
      message: 'Execution paused',
      completedNodes: execution.completedNodes,
      canResume: true,
    };
  }

  /**
   * Check if pause is requested for an execution (called by DataFlowEngine between nodes)
   */
  async checkPausePoint(executionId, nodeId) {
    const execution = this.activeExecutions.get(executionId);
    if (!execution) return { shouldPause: false };

    // Update current node
    execution.currentNodeId = nodeId;

    if (!execution.pauseRequested) {
      return { shouldPause: false };
    }

    // Pause is requested - create resume promise
    execution.resumePromise = new Promise((resolve) => {
      execution.resumeResolve = resolve;
    });

    // Resolve the pause callback if waiting
    if (execution.pauseResolveCallback) {
      execution.pauseResolveCallback();
      execution.pauseResolveCallback = null;
    }

    this.logger.log('Execution paused at checkpoint', { executionId, nodeId });

    // Wait for resume signal
    const result = await execution.resumePromise;

    // Check if cancelled while paused
    if (result?.cancelled) {
      throw new Error('Execution cancelled while paused');
    }

    return { shouldPause: false, resumed: true };
  }

  /**
   * Mark a node as completed (for tracking during pause/resume)
   */
  markNodeCompleted(executionId, nodeId, nodeResult = null) {
    const execution = this.activeExecutions.get(executionId);
    if (execution) {
      if (!execution.completedNodes.includes(nodeId)) {
        execution.completedNodes.push(nodeId);
      }
      // Store checkpoint data for resume
      if (nodeResult) {
        if (!execution.checkpointData) {
          execution.checkpointData = {};
        }
        execution.checkpointData[nodeId] = nodeResult;
      }
    }
  }

  /**
   * Resume a paused execution
   */
  async resumeExecution(executionId, userId = null) {
    const execution = this.activeExecutions.get(executionId);

    if (!execution) {
      throw new Error('Execution not found');
    }

    if (execution.status !== 'paused' && !execution.pauseRequested) {
      throw new Error('Execution is not paused');
    }

    // Clear pause request
    execution.pauseRequested = false;
    execution.status = 'running';

    // Resolve the resume promise to continue execution
    if (execution.resumeResolve) {
      execution.resumeResolve({ resumed: true });
      execution.resumeResolve = null;
      execution.resumePromise = null;
    }

    // Remove from paused
    this.pausedExecutions.delete(executionId);

    // Update database
    await this.updateExecutionStatus(executionId, 'running', {
      resumed_at: new Date().toISOString(),
      resumed_by: userId,
    });

    // Emit event
    this.emit('execution:resumed', {
      executionId,
      userId,
      completedNodes: execution.completedNodes,
    });

    this.logger.log('Execution resumed', { executionId });

    return {
      success: true,
      message: 'Execution resumed',
      completedNodes: execution.completedNodes,
    };
  }

  /**
   * Handle execution timeout
   */
  async handleTimeout(executionId) {
    const execution = this.activeExecutions.get(executionId);

    if (!execution) return;

    // Abort the execution
    execution.controller.abort();
    execution.status = 'timeout';

    // Resolve any pending pause/resume
    if (execution.resumeResolve) {
      execution.resumeResolve({ cancelled: true, timeout: true });
    }

    // Update database
    await this.updateExecutionStatus(executionId, 'failed', {
      timed_out: true,
      timeout_at: new Date().toISOString(),
      error: 'Execution timed out',
      completed_nodes: execution.completedNodes,
      last_node_id: execution.currentNodeId,
    });

    // Emit event
    this.emit('execution:timeout', {
      executionId,
      completedNodes: execution.completedNodes,
      currentNodeId: execution.currentNodeId,
      runningTime: Date.now() - execution.startedAt,
    });

    this.logger.warn('Execution timed out', {
      executionId,
      completedNodes: execution.completedNodes.length,
    });

    // Cleanup
    this.unregisterExecution(executionId);
  }

  /**
   * Check if execution is cancelled
   */
  isCancelled(executionId) {
    const execution = this.activeExecutions.get(executionId);
    return execution ? execution.controller.signal.aborted : false;
  }

  /**
   * Check if execution is paused
   */
  isPaused(executionId) {
    const execution = this.activeExecutions.get(executionId);
    return execution ? (execution.status === 'paused' || execution.pauseRequested) : false;
  }

  /**
   * Get abort signal for execution
   */
  getAbortSignal(executionId) {
    const execution = this.activeExecutions.get(executionId);
    return execution ? execution.controller.signal : null;
  }

  /**
   * Update execution status in database
   */
  async updateExecutionStatus(executionId, status, additionalFields = {}) {

    try {
      const { error } = await this.supabase
        .from('executions')
        .update({
          status,
          ...additionalFields,
          updated_at: new Date().toISOString(),
        })
        .eq('id', executionId);

      if (error) {
        this.logger.warn('Failed to update execution status in DB (offline?)', { error: error.message });
      }
    } catch (err) {
      this.logger.warn('Failed to connect to Supabase for status update (offline?)', { error: err.message });
    }
  }

  /**
   * Get execution control info
   */
  getExecutionInfo(executionId) {
    const execution = this.activeExecutions.get(executionId);
    if (!execution) {
      // Check if in queue
      const queuePosition = this.getQueuePosition(executionId);
      if (queuePosition) {
        const queueEntry = this.executionQueue.find(e => e.executionId === executionId);
        return {
          executionId,
          status: 'queued',
          queuePosition,
          priority: queueEntry?.priority,
          queuedAt: queueEntry?.queuedAt,
        };
      }
      return null;
    }

    return {
      executionId,
      status: execution.status,
      canCancel: execution.canCancel,
      canPause: execution.canPause,
      priority: execution.priority,
      startedAt: execution.startedAt,
      runningTime: Date.now() - execution.startedAt,
      currentNodeId: execution.currentNodeId,
      completedNodes: execution.completedNodes,
      pauseRequested: execution.pauseRequested,
      workflowId: execution.workflowId,
      workflowName: execution.workflowName,
    };
  }

  /**
   * Get all active executions
   */
  getActiveExecutions() {
    const executions = [];
    for (const [id, execution] of this.activeExecutions.entries()) {
      executions.push({
        executionId: id,
        status: execution.status,
        priority: execution.priority,
        runningTime: Date.now() - execution.startedAt,
        currentNodeId: execution.currentNodeId,
        completedNodesCount: execution.completedNodes.length,
        workflowId: execution.workflowId,
        workflowName: execution.workflowName,
        canCancel: execution.canCancel,
        canPause: execution.canPause,
      });
    }
    // Sort by priority
    return executions.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Get queued executions
   */
  getQueuedExecutions() {
    return this.executionQueue
      .map((entry, index) => ({
        executionId: entry.executionId,
        priority: entry.priority,
        queuePosition: index + 1,
        queuedAt: entry.queuedAt,
        waitTime: Date.now() - entry.queuedAt,
      }))
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return a.queuedAt - b.queuedAt;
      });
  }

  /**
   * Get paused executions
   */
  getPausedExecutions() {
    const executions = [];
    for (const [id, data] of this.pausedExecutions.entries()) {
      executions.push({
        executionId: id,
        pausedAt: data.pausedAt,
        pausedBy: data.pausedBy,
        pausedDuration: Date.now() - data.pausedAt,
        completedNodes: data.state?.completedNodes || [],
        workflowId: data.state?.workflowId,
        workflowName: data.state?.workflowName,
        canResume: true,
      });
    }
    return executions;
  }

  /**
   * Extend execution timeout
   */
  extendTimeout(executionId, additionalSeconds) {
    const execution = this.activeExecutions.get(executionId);
    if (!execution) {
      throw new Error('Execution not found');
    }

    // Clear existing timeout
    if (execution.timeoutHandle) {
      clearTimeout(execution.timeoutHandle);
    }

    // Set new timeout
    execution.timeoutHandle = setTimeout(() => {
      this.handleTimeout(executionId);
    }, additionalSeconds * 1000);

    this.logger.log('Execution timeout extended', { executionId, additionalSeconds });

    return { success: true, message: `Timeout extended by ${additionalSeconds} seconds` };
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      activeExecutions: this.activeExecutions.size,
      pausedExecutions: this.pausedExecutions.size,
      queuedExecutions: this.executionQueue.length,
      runningCount: this.runningCount,
      maxConcurrent: this.maxConcurrentExecutions,
      executions: this.getActiveExecutions(),
      queued: this.getQueuedExecutions(),
      paused: this.getPausedExecutions(),
      priorityLevels: PRIORITY_LEVELS,
    };
  }

  /**
   * Cleanup completed executions
   */
  cleanup() {
    const now = Date.now();
    const maxAge = 60 * 60 * 1000; // 1 hour

    for (const [id, execution] of this.activeExecutions.entries()) {
      if (now - execution.startedAt > maxAge) {
        this.logger.warn('Cleaning up stale execution', { executionId: id });
        this.unregisterExecution(id);
      }
    }

    // Cleanup old paused executions (24 hours)
    const maxPausedAge = 24 * 60 * 60 * 1000;
    for (const [id, data] of this.pausedExecutions.entries()) {
      if (now - data.pausedAt > maxPausedAge) {
        this.logger.warn('Cleaning up stale paused execution', { executionId: id });
        this.pausedExecutions.delete(id);
      }
    }
  }

  /**
   * Cancel all executions for a workflow
   */
  async cancelWorkflowExecutions(workflowId, userId, reason = 'Workflow cancelled') {
    const cancelled = [];

    // Cancel queued
    const queuedToCancel = this.executionQueue.filter(e => {
      const exec = this.activeExecutions.get(e.executionId);
      return exec?.workflowId === workflowId;
    });

    for (const entry of queuedToCancel) {
      this.removeFromQueue(entry.executionId);
      cancelled.push({ executionId: entry.executionId, wasQueued: true });
    }

    // Cancel active
    for (const [id, execution] of this.activeExecutions.entries()) {
      if (execution.workflowId === workflowId) {
        try {
          await this.cancelExecution(id, userId, reason);
          cancelled.push({ executionId: id, wasQueued: false });
        } catch (error) {
          this.logger.warn('Failed to cancel execution', { executionId: id, error: error.message });
        }
      }
    }

    return { cancelled, count: cancelled.length };
  }

  /**
   * Get priority levels constant
   */
  static get PRIORITY_LEVELS() {
    return PRIORITY_LEVELS;
  }
}

// Export singleton and priority levels
const executionControlService = new ExecutionControlService();
executionControlService.PRIORITY_LEVELS = PRIORITY_LEVELS;

module.exports = executionControlService;
