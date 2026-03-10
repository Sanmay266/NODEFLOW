/**
 * Advanced Workflow Features Routes
 * Variables, Schedules, Dependencies, Quotas, Execution Control
 */

const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware');
const WorkflowVariablesService = require('../services/WorkflowVariablesService');
const ExecutionScheduler = require('../services/ExecutionScheduler');
const WorkflowDependencyService = require('../services/WorkflowDependencyService');
const QuotaService = require('../services/QuotaService');
const ExecutionControlService = require('../services/ExecutionControlService');

// ============================================
// WORKFLOW VARIABLES
// ============================================

// Get all variables for a workflow
router.get('/:workflowId/variables', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const variables = await WorkflowVariablesService.getVariables(workflowId);
    res.json({ variables });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get a specific variable
router.get('/:workflowId/variables/:key', authenticateToken, async (req, res) => {
  try {
    const { workflowId, key } = req.params;
    const variable = await WorkflowVariablesService.getVariable(workflowId, key);

    if (!variable) {
      return res.status(404).json({ error: 'Variable not found' });
    }

    res.json({ variable });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Set a variable
router.put('/:workflowId/variables/:key', authenticateToken, async (req, res) => {
  try {
    const { workflowId, key } = req.params;
    const { value, type, isSecret, description } = req.body;

    // Validate variable name
    const validation = WorkflowVariablesService.validateVariableName(key);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const variable = await WorkflowVariablesService.setVariable(workflowId, key, value, {
      type,
      isSecret,
      description,
    });

    res.json({ variable, message: 'Variable saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a variable
router.delete('/:workflowId/variables/:key', authenticateToken, async (req, res) => {
  try {
    const { workflowId, key } = req.params;
    await WorkflowVariablesService.deleteVariable(workflowId, key);
    res.json({ message: 'Variable deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk set variables
router.post('/:workflowId/variables/bulk', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const { variables } = req.body;

    const results = await WorkflowVariablesService.setVariables(workflowId, variables);
    res.json({ variables: results, message: 'Variables saved' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// WORKFLOW SCHEDULES
// ============================================

// Get schedules for a workflow
router.get('/:workflowId/schedules', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const schedules = await ExecutionScheduler.getWorkflowSchedules(workflowId);
    res.json({ schedules });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a schedule
router.post('/:workflowId/schedules', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const scheduleConfig = req.body;

    const schedule = await ExecutionScheduler.createSchedule(workflowId, scheduleConfig);
    res.json({ schedule, message: 'Schedule created' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update a schedule
router.put('/:workflowId/schedules/:scheduleId', authenticateToken, async (req, res) => {
  try {
    const { scheduleId } = req.params;
    const updates = req.body;

    const schedule = await ExecutionScheduler.updateSchedule(scheduleId, updates);
    res.json({ schedule, message: 'Schedule updated' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete a schedule
router.delete('/:workflowId/schedules/:scheduleId', authenticateToken, async (req, res) => {
  try {
    const { scheduleId } = req.params;
    await ExecutionScheduler.deleteSchedule(scheduleId);
    res.json({ message: 'Schedule deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// WORKFLOW DEPENDENCIES
// ============================================

// Get dependencies for a workflow
router.get('/:workflowId/dependencies', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const dependencies = await WorkflowDependencyService.getWorkflowDependencies(workflowId);
    const dependents = await WorkflowDependencyService.getDependentWorkflows(workflowId);

    res.json({ dependencies, dependents });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get dependency graph
router.get('/:workflowId/dependencies/graph', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const graph = await WorkflowDependencyService.getDependencyGraph(workflowId);
    res.json({ graph });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add a dependency
router.post('/:workflowId/dependencies', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const { dependsOnWorkflowId, dependencyType, waitForCompletion, timeoutSeconds } = req.body;

    const dependency = await WorkflowDependencyService.addDependency(
      workflowId,
      dependsOnWorkflowId,
      { dependencyType, waitForCompletion, timeoutSeconds },
    );

    res.json({ dependency, message: 'Dependency added' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Remove a dependency
router.delete('/:workflowId/dependencies/:dependencyId', authenticateToken, async (req, res) => {
  try {
    const { dependencyId } = req.params;
    await WorkflowDependencyService.removeDependency(dependencyId);
    res.json({ message: 'Dependency removed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check if workflow can execute
router.get('/:workflowId/can-execute', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const result = await WorkflowDependencyService.canExecute(workflowId, req.user.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// USER QUOTAS
// ============================================

// Get user quotas
router.get('/quotas', authenticateToken, async (req, res) => {
  try {
    const quotas = await QuotaService.getUserQuotas(req.user.id);
    res.json({ quotas });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check if user can execute
router.get('/quotas/can-execute', authenticateToken, async (req, res) => {
  try {
    const result = await QuotaService.canExecute(req.user.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Set user quota (admin only)
router.put('/quotas/:quotaType', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied: Admin privileges required' });
    }

    const { quotaType } = req.params;
    const { limitValue, resetInterval } = req.body;

    await QuotaService.setQuota(req.user.id, quotaType, limitValue, resetInterval);
    res.json({ message: 'Quota updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// EXECUTION CONTROL
// ============================================

// Get priority levels
router.get('/execution-control/priority-levels', authenticateToken, (req, res) => {
  try {
    res.json({ 
      priorityLevels: ExecutionControlService.PRIORITY_LEVELS,
      description: {
        CRITICAL: 'System-level, highest priority (0)',
        HIGH: 'User-requested high priority (1)',
        NORMAL: 'Default priority (5)',
        LOW: 'Background/batch processing (10)',
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cancel an execution
router.post('/executions/:executionId/cancel', authenticateToken, async (req, res) => {
  try {
    const { executionId } = req.params;
    const { reason } = req.body;

    const result = await ExecutionControlService.cancelExecution(
      executionId,
      req.user.id,
      reason,
    );

    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Pause an execution
router.post('/executions/:executionId/pause', authenticateToken, async (req, res) => {
  try {
    const { executionId } = req.params;
    const result = await ExecutionControlService.pauseExecution(executionId, req.user.id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Resume an execution
router.post('/executions/:executionId/resume', authenticateToken, async (req, res) => {
  try {
    const { executionId } = req.params;
    const result = await ExecutionControlService.resumeExecution(executionId, req.user.id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Update execution priority
router.put('/executions/:executionId/priority', authenticateToken, async (req, res) => {
  try {
    const { executionId } = req.params;
    const { priority } = req.body;

    if (priority === undefined) {
      return res.status(400).json({ error: 'Priority is required' });
    }

    const result = ExecutionControlService.updatePriority(executionId, priority);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get execution control info
router.get('/executions/:executionId/control', authenticateToken, async (req, res) => {
  try {
    const { executionId } = req.params;
    const info = ExecutionControlService.getExecutionInfo(executionId);

    if (!info) {
      return res.status(404).json({ error: 'Execution not found or completed' });
    }

    res.json({ execution: info });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all active executions
router.get('/executions/active', authenticateToken, async (req, res) => {
  try {
    const executions = ExecutionControlService.getActiveExecutions();
    res.json({ executions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get queued executions
router.get('/executions/queued', authenticateToken, async (req, res) => {
  try {
    const executions = ExecutionControlService.getQueuedExecutions();
    res.json({ executions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get paused executions
router.get('/executions/paused', authenticateToken, async (req, res) => {
  try {
    const executions = ExecutionControlService.getPausedExecutions();
    res.json({ executions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Extend execution timeout
router.post('/executions/:executionId/extend-timeout', authenticateToken, async (req, res) => {
  try {
    const { executionId } = req.params;
    const { additionalSeconds } = req.body;

    if (!additionalSeconds || additionalSeconds <= 0) {
      return res.status(400).json({ error: 'additionalSeconds must be a positive number' });
    }

    const result = ExecutionControlService.extendTimeout(executionId, additionalSeconds);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Cancel all executions for a workflow
router.post('/workflows/:workflowId/cancel-all', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const { reason } = req.body;

    const result = await ExecutionControlService.cancelWorkflowExecutions(
      workflowId,
      req.user.id,
      reason || 'Bulk cancellation requested',
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// SERVICE STATUS
// ============================================

// Get scheduler status
router.get('/scheduler/status', authenticateToken, async (req, res) => {
  try {
    const status = ExecutionScheduler.getStatus();
    res.json({ scheduler: status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get dependency service status
router.get('/dependencies/status', authenticateToken, async (req, res) => {
  try {
    const status = WorkflowDependencyService.getStatus();
    res.json({ dependencies: status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get execution control status
router.get('/execution-control/status', authenticateToken, async (req, res) => {
  try {
    const status = ExecutionControlService.getStatus();
    res.json({ executionControl: status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
