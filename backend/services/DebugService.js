/**
 * DebugService - Manages workflow debugging with breakpoints and step-through execution
 * 
 * Features:
 * - Set/remove breakpoints on nodes
 * - Pause execution at breakpoints
 * - Step forward/backward through workflow
 * - Inspect and modify data at any point
 * - Debug session management
 */

const { SecureLogger } = require('../utils/securityUtils');
const WebSocketService = require('./WebSocketService');

class DebugService {
  constructor() {
    this.logger = new SecureLogger('DebugService');
    
    // Active debug sessions: executionId -> DebugSession
    this.debugSessions = new Map();
    
    // Breakpoint storage: workflowId -> Set<nodeId>
    this.breakpoints = new Map();
  }

  /**
   * Create a new debug session for an execution
   */
  createDebugSession(executionId, workflowId, userId, workflow) {
    const session = new DebugSession(executionId, workflowId, userId, workflow);
    this.debugSessions.set(executionId, session);
    
    // Apply workflow-level breakpoints to session
    const workflowBreakpoints = this.breakpoints.get(workflowId);
    if (workflowBreakpoints) {
      workflowBreakpoints.forEach(nodeId => {
        session.addBreakpoint(nodeId);
      });
    }
    
    this.logger.log('Debug session created', { executionId, workflowId });
    
    // Notify client
    if (userId) {
      WebSocketService.notifyDebugSessionCreated(userId, executionId, {
        breakpoints: Array.from(session.breakpoints),
        executionHistory: []
      });
    }
    
    return session;
  }

  /**
   * Get debug session for an execution
   */
  getDebugSession(executionId) {
    return this.debugSessions.get(executionId);
  }

  /**
   * End a debug session
   */
  endDebugSession(executionId) {
    const session = this.debugSessions.get(executionId);
    if (session) {
      session.cleanup();
      this.debugSessions.delete(executionId);
      this.logger.log('Debug session ended', { executionId });
      
      // Notify client
      if (session.userId) {
        WebSocketService.notifyDebugSessionEnded(session.userId, executionId);
      }
    }
  }

  /**
   * Set a breakpoint on a node (workflow-level, persists across executions)
   */
  setBreakpoint(workflowId, nodeId) {
    if (!this.breakpoints.has(workflowId)) {
      this.breakpoints.set(workflowId, new Set());
    }
    
    this.breakpoints.get(workflowId).add(nodeId);
    this.logger.log('Breakpoint set', { workflowId, nodeId });
    
    // Apply to active debug sessions for this workflow
    for (const [executionId, session] of this.debugSessions.entries()) {
      if (session.workflowId === workflowId) {
        session.addBreakpoint(nodeId);
        
        // Notify client
        if (session.userId) {
          WebSocketService.notifyBreakpointSet(session.userId, executionId, nodeId);
        }
      }
    }
    
    return true;
  }

  /**
   * Remove a breakpoint from a node
   */
  removeBreakpoint(workflowId, nodeId) {
    const workflowBreakpoints = this.breakpoints.get(workflowId);
    if (workflowBreakpoints) {
      workflowBreakpoints.delete(nodeId);
      
      if (workflowBreakpoints.size === 0) {
        this.breakpoints.delete(workflowId);
      }
    }
    
    this.logger.log('Breakpoint removed', { workflowId, nodeId });
    
    // Remove from active debug sessions
    for (const [executionId, session] of this.debugSessions.entries()) {
      if (session.workflowId === workflowId) {
        session.removeBreakpoint(nodeId);
        
        // Notify client
        if (session.userId) {
          WebSocketService.notifyBreakpointRemoved(session.userId, executionId, nodeId);
        }
      }
    }
    
    return true;
  }

  /**
   * Get all breakpoints for a workflow
   */
  getBreakpoints(workflowId) {
    const workflowBreakpoints = this.breakpoints.get(workflowId);
    return workflowBreakpoints ? Array.from(workflowBreakpoints) : [];
  }

  /**
   * Clear all breakpoints for a workflow
   */
  clearBreakpoints(workflowId) {
    this.breakpoints.delete(workflowId);
    this.logger.log('All breakpoints cleared', { workflowId });
    
    // Clear from active debug sessions
    for (const [executionId, session] of this.debugSessions.entries()) {
      if (session.workflowId === workflowId) {
        session.clearBreakpoints();
        
        // Notify client
        if (session.userId) {
          WebSocketService.notifyBreakpointsCleared(session.userId, executionId);
        }
      }
    }
    
    return true;
  }

  /**
   * Check if execution should pause at a node (breakpoint hit)
   */
  async shouldPauseAtNode(executionId, nodeId) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      return false;
    }
    
    return session.shouldPauseAtNode(nodeId);
  }

  /**
   * Pause execution at a node (called by DataFlowEngine)
   */
  async pauseAtNode(executionId, nodeId, nodeData, context) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      return;
    }
    
    await session.pauseAtNode(nodeId, nodeData, context);
  }

  /**
   * Resume execution from current position
   */
  resumeExecution(executionId) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      throw new Error('Debug session not found');
    }
    
    return session.resume();
  }

  /**
   * Step to next node
   */
  stepForward(executionId) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      throw new Error('Debug session not found');
    }
    
    return session.stepForward();
  }

  /**
   * Step to previous node (replay from history)
   */
  stepBackward(executionId) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      throw new Error('Debug session not found');
    }
    
    return session.stepBackward();
  }

  /**
   * Get current execution state
   */
  getExecutionState(executionId) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      throw new Error('Debug session not found');
    }
    
    return session.getState();
  }

  /**
   * Modify data at current breakpoint
   */
  modifyNodeData(executionId, nodeId, newData) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      throw new Error('Debug session not found');
    }
    
    return session.modifyNodeData(nodeId, newData);
  }

  /**
   * Get execution history
   */
  getExecutionHistory(executionId) {
    const session = this.debugSessions.get(executionId);
    if (!session) {
      throw new Error('Debug session not found');
    }
    
    return session.getHistory();
  }
}

/**
 * DebugSession - Represents a single debug session for a workflow execution
 */
class DebugSession {
  constructor(executionId, workflowId, userId, workflow) {
    this.executionId = executionId;
    this.workflowId = workflowId;
    this.userId = userId;
    this.workflow = workflow;
    this.logger = new SecureLogger(`DebugSession:${executionId}`);
    
    // Breakpoints for this session
    this.breakpoints = new Set();
    
    // Execution state
    this.isPaused = false;
    this.currentNodeId = null;
    this.stepMode = false; // true = step through each node
    
    // Execution history for backward stepping
    this.executionHistory = []; // Array of { nodeId, inputs, outputs, timestamp }
    this.historyIndex = -1; // Current position in history (-1 = live execution)
    
    // Pause control
    this.pausePromise = null;
    this.pauseResolve = null;
    
    // Data modifications
    this.dataModifications = new Map(); // nodeId -> modified data
  }

  /**
   * Add a breakpoint
   */
  addBreakpoint(nodeId) {
    this.breakpoints.add(nodeId);
    this.logger.log('Breakpoint added to session', { nodeId });
  }

  /**
   * Remove a breakpoint
   */
  removeBreakpoint(nodeId) {
    this.breakpoints.delete(nodeId);
    this.logger.log('Breakpoint removed from session', { nodeId });
  }

  /**
   * Clear all breakpoints
   */
  clearBreakpoints() {
    this.breakpoints.clear();
    this.logger.log('All breakpoints cleared from session');
  }

  /**
   * Check if should pause at node
   */
  shouldPauseAtNode(nodeId) {
    // Pause if:
    // 1. Breakpoint is set on this node
    // 2. Step mode is enabled
    return this.breakpoints.has(nodeId) || this.stepMode;
  }

  /**
   * Pause execution at a node
   */
  async pauseAtNode(nodeId, nodeData, context) {
    this.isPaused = true;
    this.currentNodeId = nodeId;
    
    // Record in history
    const historyEntry = {
      nodeId,
      inputs: nodeData.inputs,
      outputs: null, // Will be filled when node completes
      timestamp: Date.now(),
      context: this.serializeContext(context)
    };
    
    this.executionHistory.push(historyEntry);
    this.historyIndex = this.executionHistory.length - 1;
    
    this.logger.log('Execution paused at node', { nodeId });
    
    // Notify client
    if (this.userId) {
      WebSocketService.notifyDebugPaused(this.userId, this.executionId, {
        nodeId,
        inputs: nodeData.inputs,
        breakpoint: this.breakpoints.has(nodeId),
        stepMode: this.stepMode,
        historyIndex: this.historyIndex,
        historyLength: this.executionHistory.length
      });
    }
    
    // Create a promise that will be resolved when resume/step is called
    this.pausePromise = new Promise((resolve) => {
      this.pauseResolve = resolve;
    });
    
    // Wait for resume/step command
    await this.pausePromise;
  }

  /**
   * Resume execution
   */
  resume() {
    if (!this.isPaused) {
      throw new Error('Execution is not paused');
    }
    
    this.isPaused = false;
    this.stepMode = false;
    this.currentNodeId = null;
    
    this.logger.log('Execution resumed');
    
    // Notify client
    if (this.userId) {
      WebSocketService.notifyDebugResumed(this.userId, this.executionId);
    }
    
    // Resolve the pause promise
    if (this.pauseResolve) {
      this.pauseResolve({ action: 'resume' });
      this.pauseResolve = null;
      this.pausePromise = null;
    }
    
    return { action: 'resume' };
  }

  /**
   * Step forward to next node
   */
  stepForward() {
    if (!this.isPaused) {
      throw new Error('Execution is not paused');
    }
    
    this.isPaused = false;
    this.stepMode = true; // Enable step mode to pause at next node
    
    this.logger.log('Stepping forward');
    
    // Notify client
    if (this.userId) {
      WebSocketService.notifyDebugStepForward(this.userId, this.executionId);
    }
    
    // Resolve the pause promise
    if (this.pauseResolve) {
      this.pauseResolve({ action: 'stepForward' });
      this.pauseResolve = null;
      this.pausePromise = null;
    }
    
    return { action: 'stepForward' };
  }

  /**
   * Step backward to previous node (replay from history)
   */
  stepBackward() {
    if (!this.isPaused) {
      throw new Error('Execution is not paused');
    }
    
    if (this.historyIndex <= 0) {
      throw new Error('Already at the beginning of execution history');
    }
    
    this.historyIndex--;
    const previousEntry = this.executionHistory[this.historyIndex];
    this.currentNodeId = previousEntry.nodeId;
    
    this.logger.log('Stepping backward', { 
      nodeId: previousEntry.nodeId,
      historyIndex: this.historyIndex 
    });
    
    // Notify client with previous state
    if (this.userId) {
      WebSocketService.notifyDebugStepBackward(this.userId, this.executionId, {
        nodeId: previousEntry.nodeId,
        inputs: previousEntry.inputs,
        outputs: previousEntry.outputs,
        historyIndex: this.historyIndex,
        historyLength: this.executionHistory.length
      });
    }
    
    return {
      action: 'stepBackward',
      nodeId: previousEntry.nodeId,
      state: previousEntry
    };
  }

  /**
   * Modify node data at current breakpoint
   */
  modifyNodeData(nodeId, newData) {
    if (!this.isPaused) {
      throw new Error('Can only modify data when execution is paused');
    }
    
    if (nodeId !== this.currentNodeId) {
      throw new Error('Can only modify data for the current node');
    }
    
    this.dataModifications.set(nodeId, newData);
    
    this.logger.log('Node data modified', { nodeId });
    
    // Notify client
    if (this.userId) {
      WebSocketService.notifyDebugDataModified(this.userId, this.executionId, {
        nodeId,
        newData
      });
    }
    
    return { success: true, nodeId, newData };
  }

  /**
   * Get modified data for a node (if any)
   */
  getModifiedData(nodeId) {
    return this.dataModifications.get(nodeId);
  }

  /**
   * Record node output in history
   */
  recordNodeOutput(nodeId, outputs) {
    // Find the history entry for this node and update outputs
    const entry = this.executionHistory.find(e => e.nodeId === nodeId);
    if (entry) {
      entry.outputs = outputs;
    }
  }

  /**
   * Get current execution state
   */
  getState() {
    return {
      executionId: this.executionId,
      workflowId: this.workflowId,
      isPaused: this.isPaused,
      currentNodeId: this.currentNodeId,
      stepMode: this.stepMode,
      breakpoints: Array.from(this.breakpoints),
      historyIndex: this.historyIndex,
      historyLength: this.executionHistory.length,
      currentHistory: this.historyIndex >= 0 ? this.executionHistory[this.historyIndex] : null
    };
  }

  /**
   * Get execution history
   */
  getHistory() {
    return this.executionHistory.map((entry, index) => ({
      ...entry,
      isCurrent: index === this.historyIndex
    }));
  }

  /**
   * Serialize execution context for history
   */
  serializeContext(context) {
    return {
      nodeResults: Object.fromEntries(context.nodeResults),
      executionOrder: [...context.executionOrder],
      globalVariables: Object.fromEntries(context.globalVariables)
    };
  }

  /**
   * Cleanup session resources
   */
  cleanup() {
    // Resolve any pending pause promise
    if (this.pauseResolve) {
      this.pauseResolve({ action: 'cleanup' });
    }
    
    this.breakpoints.clear();
    this.executionHistory = [];
    this.dataModifications.clear();
    
    this.logger.log('Debug session cleaned up');
  }
}

// Singleton instance
const debugService = new DebugService();

module.exports = debugService;
