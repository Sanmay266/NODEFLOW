/**
 * ExecutionReplayService - Step-by-step execution replay and debug mode
 * Allows replaying executions with input/output inspection per node
 */

const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../utils/securityUtils');


class ExecutionReplayService {
  constructor() {
    this.logger = new SecureLogger('ExecutionReplayService');
    this.activeSessions = new Map();
  }

  /**
   * Start a replay session for an execution
   */
  async startReplay(executionId, userId) {
    const Execution = require('../models/Execution');
    const execution = await Execution.findById(executionId, userId);

    if (!execution) {
      throw new Error('Execution not found');
    }

    const sessionId = uuidv4();
    const session = {
      id: sessionId,
      executionId,
      userId,
      currentStep: 0,
      status: 'paused',
      logs: execution.logs || [],
      nodeStates: this.extractNodeStates(execution.logs),
      createdAt: new Date().toISOString(),
    };

    this.activeSessions.set(sessionId, session);

    this.logger.log('Replay session started', { sessionId, executionId });

    return {
      sessionId,
      totalSteps: session.nodeStates.length,
      status: session.status,
      currentStep: session.currentStep,
    };
  }

  /**
   * Extract node execution states from logs
   */
  extractNodeStates(logs) {
    if (!logs || !Array.isArray(logs)) return [];

    const states = [];
    const nodeResults = logs.nodeResults || {};
    const executionOrder = logs.executionOrder || [];

    for (const nodeId of executionOrder) {
      const result = nodeResults[nodeId];
      if (result) {
        states.push({
          nodeId,
          step: states.length,
          inputs: result.inputs || {},
          outputs: result.data || {},
          success: result.success,
          error: result.error || null,
          executionTime: result.executionTime || 0,
          fromCache: result.fromCache || false,
        });
      }
    }

    return states;
  }


  /**
   * Get current step details
   */
  getStepDetails(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    if (session.currentStep >= session.nodeStates.length) {
      return {
        sessionId,
        status: 'completed',
        currentStep: session.currentStep,
        totalSteps: session.nodeStates.length,
        node: null,
      };
    }

    const nodeState = session.nodeStates[session.currentStep];
    return {
      sessionId,
      status: session.status,
      currentStep: session.currentStep,
      totalSteps: session.nodeStates.length,
      node: nodeState,
    };
  }

  /**
   * Step forward in replay
   */
  stepForward(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    if (session.currentStep < session.nodeStates.length) {
      session.currentStep++;
    }

    return this.getStepDetails(sessionId);
  }

  /**
   * Step backward in replay
   */
  stepBackward(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    if (session.currentStep > 0) {
      session.currentStep--;
    }

    return this.getStepDetails(sessionId);
  }

  /**
   * Jump to specific step
   */
  jumpToStep(sessionId, step) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    if (step < 0 || step > session.nodeStates.length) {
      throw new Error('Invalid step number');
    }

    session.currentStep = step;
    return this.getStepDetails(sessionId);
  }

  /**
   * Get all node states for the execution
   */
  getAllStates(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    return {
      sessionId,
      executionId: session.executionId,
      totalSteps: session.nodeStates.length,
      states: session.nodeStates,
    };
  }

  /**
   * Get specific node's input/output data
   */
  getNodeData(sessionId, nodeId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    const nodeState = session.nodeStates.find(s => s.nodeId === nodeId);
    if (!nodeState) {
      throw new Error('Node not found in execution');
    }

    return {
      sessionId,
      nodeId,
      step: nodeState.step,
      inputs: nodeState.inputs,
      outputs: nodeState.outputs,
      success: nodeState.success,
      error: nodeState.error,
      executionTime: nodeState.executionTime,
      fromCache: nodeState.fromCache,
    };
  }

  /**
   * End replay session
   */
  endReplay(sessionId) {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Replay session not found');
    }

    this.activeSessions.delete(sessionId);

    this.logger.log('Replay session ended', { sessionId });

    return { success: true, sessionId };
  }

  /**
   * Get all active replay sessions for a user
   */
  getUserSessions(userId) {
    const sessions = [];
    for (const [sessionId, session] of this.activeSessions) {
      if (session.userId === userId) {
        sessions.push({
          sessionId,
          executionId: session.executionId,
          currentStep: session.currentStep,
          totalSteps: session.nodeStates.length,
          status: session.status,
          createdAt: session.createdAt,
        });
      }
    }
    return sessions;
  }

  /**
   * Cleanup old sessions (call periodically)
   */
  cleanup(maxAgeMs = 3600000) {
    const now = Date.now();
    for (const [sessionId, session] of this.activeSessions) {
      if (now - new Date(session.createdAt).getTime() > maxAgeMs) {
        this.activeSessions.delete(sessionId);

      }
    }
  }
}

// Singleton instance
module.exports = new ExecutionReplayService();
