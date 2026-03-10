const express = require('express');
const { authenticateToken } = require('../middleware');
const DataFlowEngine = require('../services/DataFlowEngine');
const ExecutionReplayService = require('../services/ExecutionReplayService');
const executionLogService = require('../services/ExecutionLogService');
const executionCleanupService = require('../services/ExecutionCleanupService');
const executionCostService = require('../services/ExecutionCostService');
const supabase = require('../config/supabase');
const Workflow = require('../models/Workflow');
const Execution = require('../models/Execution');

const router = express.Router();
const engine = new DataFlowEngine();

// Trigger new workflow execution
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { workflowId, triggerData, priority } = req.body;

    if (!workflowId) {
      return res.status(400).json({ error: 'workflowId is required' });
    }

    const { v4: uuidv4 } = require('uuid');
    const executionId = uuidv4();

    // Verify workflow ownership
    const { data: workflow, error: workflowError } = await supabase
      .from('workflows')
      .select('*')
      .eq('id', workflowId)
      .eq('user_id', req.user.id)
      .single();

    if (workflowError || !workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Parse workflow definition
    let workflowDef;
    try {
      if (typeof workflow.nodes === 'string') {
        workflowDef = {
          nodes: JSON.parse(workflow.nodes),
          connections: JSON.parse(workflow.connections || '[]'),
        };
      } else {
        workflowDef = {
          nodes: workflow.nodes || [],
          connections: workflow.connections || [],
        };
      }
      workflowDef.id = workflowId; // Ensure ID matches
    } catch (e) {
      console.error('Workflow parsing error:', e);
      return res.status(500).json({ error: 'Invalid workflow definition in database' });
    }

    // Create execution record
    const { error: insertError } = await supabase
      .from('executions')
      .insert([{
        id: executionId,
        workflow_id: workflowId,
        status: 'queued',
        started_at: new Date().toISOString(),
      }]);

    if (insertError) {
      throw insertError;
    }

    // Queue execution
    const result = await engine.executeBackground(workflowDef, {
      userId: req.user.id,
      executionId,
      triggerData,
      priority,
    });

    res.json({
      success: true,
      executionId,
      jobId: result.jobId,
      status: 'queued',
    });

  } catch (error) {
    console.error('Error triggering execution:', error);
    res.status(500).json({ error: 'Failed to trigger execution' });
  }
});

// Get all executions for authenticated user
router.get('/', authenticateToken, async (req, res) => {
  try {
    // Join with workflows to ensure user ownership
    const { data: executions, error } = await supabase
      .from('executions')
      .select('*, workflows!inner(name, user_id)')
      .eq('workflows.user_id', req.user.id)
      .order('started_at', { ascending: false });

    if (error) throw error;

    const formattedExecutions = executions.map(execution => ({
      ...execution,
      workflow_name: execution.workflows?.name,
      logs: typeof execution.logs === 'string' ? JSON.parse(execution.logs) : execution.logs || [],
    }));

    res.json(formattedExecutions);
  } catch (error) {
    // Check for timeout or network error (Offline mode)
    if (error.message && (error.message.includes('timed out') || error.message.includes('Network request failed'))) {
      console.warn('Offline mode: Failed to fetch executions (returning empty list)');
      return res.json([]);
    }

    console.error('Error fetching executions:', error);
    res.status(500).json({ error: 'Failed to fetch executions' });
  }
});

// Get single execution
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const executionId = req.params.id;

    // 1. Check active executions (in-memory) for real-time status
    const activeStatus = engine.getExecutionStatus(executionId);

    if (activeStatus) {
      return res.json({
        ...activeStatus,
        isRealTime: true,
      });
    }

    // 2. Fallback to database for completed/queued executions
    const { data: execution, error } = await supabase
      .from('executions')
      .select('*, workflows!inner(name, user_id)')
      .eq('id', executionId)
      .eq('workflows.user_id', req.user.id)
      .single();

    if (error || !execution) {
      return res.status(404).json({ error: 'Execution not found' });
    }

    // Parse logs/state if needed
    const formattedExecution = {
      ...execution,
      workflow_name: execution.workflows?.name,
      logs: typeof execution.logs === 'string' ? JSON.parse(execution.logs) : execution.logs || [],
      state: typeof execution.state === 'string' ? JSON.parse(execution.state) : execution.state || null,
    };

    res.json(formattedExecution);
  } catch (error) {
    console.error('Error fetching execution:', error);
    res.status(500).json({ error: 'Failed to fetch execution' });
  }
});

// ============================================
// EXECUTION SUMMARY ENDPOINT
// ============================================

// Get execution summary with full node data, logs, and errors
router.get('/:id/summary', authenticateToken, async (req, res) => {
  try {
    const executionId = req.params.id;

    // 1. First check if we have real-time data in ExecutionLogService
    const realtimeSummary = executionLogService.getExecutionSummary(executionId);

    if (realtimeSummary) {
      // Verify user ownership by checking the userId
      if (realtimeSummary.userId && realtimeSummary.userId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      return res.json(realtimeSummary);
    }

    // 2. Check active executions in DataFlowEngine
    const activeStatus = engine.getExecutionStatus(executionId);

    if (activeStatus) {
      // Build summary from active execution status
      const summary = {
        executionId,
        workflowId: activeStatus.workflowId,
        status: activeStatus.status,
        startedAt: activeStatus.startTime ? new Date(activeStatus.startTime).toISOString() : null,
        completedAt: null,
        duration: activeStatus.startTime ? Date.now() - activeStatus.startTime : null,
        nodes: Object.entries(activeStatus.nodeResults || {}).map(([nodeId, result]) => ({
          nodeId,
          nodeName: result.nodeName || nodeId,
          nodeType: result.nodeType || 'unknown',
          status: result.success ? 'success' : (result.error ? 'error' : 'pending'),
          inputs: result.inputs || null,
          outputs: result.data || null,
          error: result.error || null,
          executionTime: result.executionTime || 0,
        })),
        logs: [],
        errors: activeStatus.errors || [],
        totalNodes: activeStatus.nodesExecuted || 0,
        completedNodes: activeStatus.nodesExecuted || 0,
        failedNodes: (activeStatus.errors || []).length,
        isRealTime: true,
      };

      return res.json(summary);
    }

    // 4. Fallback to database for completed executions
    const { data: execution, error } = await supabase
      .from('executions')
      .select('*, workflows!inner(name, user_id, nodes)')
      .eq('id', executionId)
      .eq('workflows.user_id', req.user.id)
      .single();

    if (error || !execution) {
      return res.status(404).json({ error: 'Execution not found' });
    }

    // Parse state and logs
    const state = typeof execution.state === 'string'
      ? JSON.parse(execution.state)
      : execution.state;
    const logs = typeof execution.logs === 'string'
      ? JSON.parse(execution.logs)
      : execution.logs || [];
    const workflowNodes = typeof execution.workflows.nodes === 'string'
      ? JSON.parse(execution.workflows.nodes)
      : execution.workflows.nodes || [];

    // Build summary
    const summary = {
      executionId: execution.id,
      workflowId: execution.workflow_id,
      workflowName: execution.workflows?.name,
      status: execution.status,
      startedAt: execution.started_at,
      completedAt: execution.completed_at,
      duration: execution.completed_at
        ? new Date(execution.completed_at) - new Date(execution.started_at)
        : null,
      nodes: state?.nodeResults
        ? Object.entries(state.nodeResults).map(([nodeId, result]) => ({
          nodeId,
          nodeName: result.nodeName || nodeId,
          nodeType: result.nodeType || 'unknown',
          status: result.success ? 'success' : (result.error ? 'error' : 'pending'),
          inputs: result.inputs || null,
          outputs: result.data || null,
          error: result.error || null,
          executionTime: result.executionTime || 0,
        }))
        : [],
      logs,
      errors: logs.filter(l => l.level === 'error').map(l => ({
        nodeId: l.nodeId,
        nodeName: l.nodeName,
        message: l.message,
        stack: l.stack,
        inputData: l.inputData,
        timestamp: l.timestamp,
      })),
      totalNodes: workflowNodes.length,
      completedNodes: state?.executionOrder?.length || 0,
      failedNodes: state?.errors?.length || 0,
    };

    res.json(summary);
  } catch (error) {
    console.error('Error fetching execution summary:', error);
    res.status(500).json({ error: 'Failed to fetch execution summary' });
  }
});

// Get logs for an execution
router.get('/:id/logs', authenticateToken, async (req, res) => {
  try {
    const executionId = req.params.id;
    const { level, limit = 100 } = req.query;

    // 1. Check ExecutionLogService first
    let logs = executionLogService.getLogs(executionId);

    if (logs.length === 0) {
      // 2. Try to get from database
      const { data: execution, error } = await supabase
        .from('executions')
        .select('logs, workflows!inner(user_id)')
        .eq('id', executionId)
        .eq('workflows.user_id', req.user.id)
        .single();

      if (!error && execution) {
        logs = typeof execution.logs === 'string'
          ? JSON.parse(execution.logs)
          : execution.logs || [];
      }
    }

    // Filter by level if specified
    if (level && level !== 'all') {
      logs = logs.filter(l => l.level === level);
    }

    // Limit results
    logs = logs.slice(-parseInt(limit));

    res.json(logs);
  } catch (error) {
    console.error('Error fetching execution logs:', error);
    res.status(500).json({ error: 'Failed to fetch execution logs' });
  }
});

// ============================================
// EXECUTION REPLAY/DEBUG ENDPOINTS
// ============================================

// Start replay session for an execution
router.post('/:id/replay', authenticateToken, async (req, res) => {
  try {
    const result = await ExecutionReplayService.startReplay(req.params.id, req.user.id);
    res.json(result);
  } catch (error) {
    console.error('Error starting replay:', error);
    res.status(error.message === 'Execution not found' ? 404 : 500)
      .json({ error: error.message || 'Failed to start replay' });
  }
});

// Get current step in replay session
router.get('/replay/:sessionId', authenticateToken, async (req, res) => {
  try {
    const result = ExecutionReplayService.getStepDetails(req.params.sessionId);
    res.json(result);
  } catch (error) {
    console.error('Error getting replay step:', error);
    res.status(404).json({ error: error.message || 'Replay session not found' });
  }
});

// Step forward in replay
router.post('/replay/:sessionId/forward', authenticateToken, async (req, res) => {
  try {
    const result = ExecutionReplayService.stepForward(req.params.sessionId);
    res.json(result);
  } catch (error) {
    console.error('Error stepping forward:', error);
    res.status(404).json({ error: error.message || 'Replay session not found' });
  }
});

// Step backward in replay
router.post('/replay/:sessionId/backward', authenticateToken, async (req, res) => {
  try {
    const result = ExecutionReplayService.stepBackward(req.params.sessionId);
    res.json(result);
  } catch (error) {
    console.error('Error stepping backward:', error);
    res.status(404).json({ error: error.message || 'Replay session not found' });
  }
});

// Jump to specific step
router.post('/replay/:sessionId/jump', authenticateToken, async (req, res) => {
  try {
    const { step } = req.body;
    if (typeof step !== 'number') {
      return res.status(400).json({ error: 'Step number required' });
    }
    const result = ExecutionReplayService.jumpToStep(req.params.sessionId, step);
    res.json(result);
  } catch (error) {
    console.error('Error jumping to step:', error);
    res.status(400).json({ error: error.message || 'Failed to jump to step' });
  }
});

// Get all states in replay session
router.get('/replay/:sessionId/states', authenticateToken, async (req, res) => {
  try {
    const result = ExecutionReplayService.getAllStates(req.params.sessionId);
    res.json(result);
  } catch (error) {
    console.error('Error getting all states:', error);
    res.status(404).json({ error: error.message || 'Replay session not found' });
  }
});

// Get specific node data in replay
router.get('/replay/:sessionId/node/:nodeId', authenticateToken, async (req, res) => {
  try {
    const result = ExecutionReplayService.getNodeData(req.params.sessionId, req.params.nodeId);
    res.json(result);
  } catch (error) {
    console.error('Error getting node data:', error);
    res.status(404).json({ error: error.message || 'Node not found' });
  }
});

// End replay session
router.delete('/replay/:sessionId', authenticateToken, async (req, res) => {
  try {
    const result = ExecutionReplayService.endReplay(req.params.sessionId);
    res.json(result);
  } catch (error) {
    console.error('Error ending replay:', error);
    res.status(404).json({ error: error.message || 'Replay session not found' });
  }
});

// Get user's active replay sessions
router.get('/replay', authenticateToken, async (req, res) => {
  try {
    const sessions = ExecutionReplayService.getUserSessions(req.user.id);
    res.json(sessions);
  } catch (error) {
    console.error('Error getting replay sessions:', error);
    res.status(500).json({ error: 'Failed to get replay sessions' });
  }
});

// ============================================
// EXECUTION CLEANUP ENDPOINTS
// ============================================

// Get cleanup statistics for user
router.get('/cleanup/stats', authenticateToken, async (req, res) => {
  try {
    const stats = await executionCleanupService.getCleanupStats(req.user.id);
    res.json(stats);
  } catch (error) {
    console.error('Error getting cleanup stats:', error);
    res.status(500).json({ error: 'Failed to get cleanup statistics' });
  }
});

// Trigger manual cleanup for user
router.post('/cleanup', authenticateToken, async (req, res) => {
  try {
    const { retentionDays } = req.body;
    const result = await executionCleanupService.cleanupForUser(req.user.id, retentionDays);
    res.json(result);
  } catch (error) {
    console.error('Error running cleanup:', error);
    res.status(500).json({ error: 'Failed to run cleanup' });
  }
});

// ============================================
// EXECUTION COST ENDPOINTS
// ============================================

// Get cost for a specific execution
router.get('/:id/cost', authenticateToken, async (req, res) => {
  try {
    const executionId = req.params.id;

    // Get execution data
    let nodeResults = {};

    const { data: execution, error } = await supabase
      .from('executions')
      .select('state, workflows!inner(user_id)')
      .eq('id', executionId)
      .eq('workflows.user_id', req.user.id)
      .single();

    if (!error && execution?.state) {
      const state = typeof execution.state === 'string'
        ? JSON.parse(execution.state)
        : execution.state;
      nodeResults = state.nodeResults || {};
    }

    const cost = executionCostService.calculateExecutionCost(nodeResults);
    res.json(cost);
  } catch (error) {
    console.error('Error calculating execution cost:', error);
    res.status(500).json({ error: 'Failed to calculate execution cost' });
  }
});

// Get cost estimate for a workflow
router.post('/cost/estimate', authenticateToken, async (req, res) => {
  try {
    const { nodes } = req.body;
    if (!nodes || !Array.isArray(nodes)) {
      return res.status(400).json({ error: 'Nodes array required' });
    }
    const estimate = executionCostService.estimateWorkflowCost(nodes);
    res.json(estimate);
  } catch (error) {
    console.error('Error estimating cost:', error);
    res.status(500).json({ error: 'Failed to estimate cost' });
  }
});

// Get cost rates
router.get('/cost/rates', authenticateToken, async (req, res) => {
  try {
    const rates = executionCostService.getCostRates();
    res.json(rates);
  } catch (error) {
    console.error('Error getting cost rates:', error);
    res.status(500).json({ error: 'Failed to get cost rates' });
  }
});

module.exports = router;