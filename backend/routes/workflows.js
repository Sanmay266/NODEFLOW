
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware');
const { workflowValidation } = require('../middleware/validation');
const { executionLimiter } = require('../middleware/rateLimiter');
const DataFlowEngine = require('../services/DataFlowEngine');
const Workflow = require('../models/Workflow');
const WorkflowVersion = require('../models/WorkflowVersion');
const Execution = require('../models/Execution');
const WorkflowImportExportService = require('../services/WorkflowImportExportService');
const auditService = require('../services/AuditService');
const logger = require('../utils/logger');

const router = express.Router();

// Get all workflows for authenticated user (with pagination)
router.get('/', authenticateToken, async (req, res) => {
  try {
    // Parse pagination parameters
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100); // Max 100 per page
    const sort = req.query.sort || 'updated_at';
    const order = req.query.order === 'asc' ? 'asc' : 'desc';
    const search = req.query.search || '';

    // Get all workflows using the model (handles dev mode)
    let allWorkflows = await Workflow.findByUserId(req.user.id);

    // Apply search filter if provided
    if (search) {
      const searchLower = search.toLowerCase();
      allWorkflows = allWorkflows.filter(w =>
        w.name.toLowerCase().includes(searchLower) ||
        (w.description && w.description.toLowerCase().includes(searchLower)),
      );
    }

    // Apply sorting
    allWorkflows.sort((a, b) => {
      const aVal = a[sort] || '';
      const bVal = b[sort] || '';
      if (order === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    // Apply pagination
    const total = allWorkflows.length;
    const offset = (page - 1) * limit;
    const workflows = allWorkflows.slice(offset, offset + limit);

    res.json({
      workflows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore: offset + workflows.length < total,
      },
    });
  } catch (error) {
    logger.error('Error fetching workflows:', { error: error.message, userId: req.user.id });
    res.status(500).json({ error: 'Failed to fetch workflows' });
  }
});

// Get single workflow
router.get('/:id', authenticateToken, workflowValidation.get, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    res.json(workflow);
  } catch (error) {
    logger.error('Error fetching workflow:', { error: error.message, workflowId: req.params.id });
    res.status(500).json({ error: 'Failed to fetch workflow' });
  }
});

// Create new workflow
router.post('/', authenticateToken, workflowValidation.create, async (req, res) => {
  try {
    const { name, description, nodes = [], connections = [] } = req.body;
    const workflowId = uuidv4();

    const newWorkflow = await Workflow.create({
      id: workflowId,
      user_id: req.user.id,
      name: name || 'Untitled Workflow',
      description: description || '',
      nodes,
      connections,
    });

    // Create initial version
    await WorkflowVersion.createVersion(workflowId, nodes, connections, req.user.id, 'Initial version');

    // Sync schedules
    try {
      const schedulerService = require('../services/SchedulerService');
      await schedulerService.syncWorkflowSchedules(workflowId, req.user.id, nodes, newWorkflow.name);
    } catch (syncError) {
      logger.error('Failed to sync schedules during workflow creation', syncError);
    }

    // Audit log
    await auditService.log({
      eventType: 'workflow.create',
      userId: req.user.id,
      resource: 'workflow',
      resourceId: workflowId,
      resourceName: newWorkflow.name,
    });

    logger.info('Workflow created', { workflowId, userId: req.user.id });
    res.status(201).json(newWorkflow);
  } catch (error) {
    logger.error('Error creating workflow:', { error: error.message, userId: req.user.id });
    res.status(500).json({ error: 'Failed to create workflow', details: error.message });
  }
});

// Update workflow
router.put('/:id', authenticateToken, workflowValidation.update, async (req, res) => {
  try {
    const { name, description, nodes, connections, is_active, versionMessage } = req.body;

    const workflow = await Workflow.findById(req.params.id, req.user.id);

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Track changes for audit
    const changes = {};
    if (name && name !== workflow.name) changes.name = { from: workflow.name, to: name };
    if (is_active !== undefined && is_active !== workflow.is_active) {
      changes.is_active = { from: workflow.is_active, to: is_active };
    }
    if (nodes) changes.nodes = { count: nodes.length };
    if (connections) changes.connections = { count: connections.length };

    // Create version before update (if nodes/connections changed)
    if (nodes || connections) {
      await WorkflowVersion.createVersion(
        req.params.id,
        nodes || workflow.nodes,
        connections || workflow.connections,
        req.user.id,
        versionMessage || 'Updated workflow',
      );
    }

    workflow.name = name || workflow.name;
    workflow.description = description !== undefined ? description : workflow.description;
    workflow.nodes = nodes || workflow.nodes;
    workflow.connections = connections || workflow.connections;
    if (is_active !== undefined) {
      workflow.is_active = is_active;
    }

    await workflow.save();

    // Sync schedules
    try {
      const schedulerService = require('../services/SchedulerService');
      await schedulerService.syncWorkflowSchedules(req.params.id, req.user.id, workflow.nodes, workflow.name);
    } catch (syncError) {
      logger.error('Failed to sync schedules during workflow update', syncError);
    }

    // Audit log
    await auditService.log({
      eventType: 'workflow.update',
      userId: req.user.id,
      resource: 'workflow',
      resourceId: req.params.id,
      resourceName: workflow.name,
      changes,
    });

    logger.info('Workflow updated', { workflowId: req.params.id, userId: req.user.id, changes });
    res.json({ message: 'Workflow updated successfully', workflow });
  } catch (error) {
    logger.error('Error updating workflow:', { error: error.message, workflowId: req.params.id });
    res.status(500).json({ error: 'Failed to update workflow' });
  }
});

// Delete workflow
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const workflowName = workflow.name;
    await workflow.delete();

    // Audit log
    await auditService.log({
      eventType: 'workflow.delete',
      userId: req.user.id,
      resource: 'workflow',
      resourceId: req.params.id,
      resourceName: workflowName,
    });

    res.json({ message: 'Workflow deleted successfully' });
  } catch (error) {
    console.error('Error deleting workflow:', error);
    res.status(500).json({ error: 'Failed to delete workflow' });
  }
});

// Validate workflow before execution
router.post('/:id/validate', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const nodeValidationService = require('../services/NodeValidationService');
    const validation = nodeValidationService.validateWorkflow(workflow);

    res.json({
      valid: validation.valid,
      errors: validation.errors,
      warnings: validation.warnings || [],
      details: validation.details,
    });
  } catch (error) {
    console.error('Error validating workflow:', error);
    res.status(500).json({ error: 'Failed to validate workflow' });
  }
});

// Execute workflow
router.post('/:id/execute', authenticateToken, executionLimiter, workflowValidation.execute, async (req, res) => {
  try {
    let workflow;

    // Check if workflow definition is provided in request body (for unsaved/offline execution)
    if (req.body.workflow && req.body.workflow.nodes && req.body.workflow.connections) {
      workflow = req.body.workflow;
      // Ensure ID matches
      if (workflow.id !== req.params.id) {
        workflow.id = req.params.id;
      }
      logger.info('Executing workflow from request body (in-memory/offline mode)', { workflowId: req.params.id });
    } else {
      // Load from database
      workflow = await Workflow.findById(req.params.id, req.user.id);
    }

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Create execution record
    const executionId = uuidv4();

    // Try to create execution record in DB, but don't block if it fails (offline mode)
    let execution = null;
    try {
      execution = await Execution.create({
        id: executionId,
        workflow_id: req.params.id,
        status: 'running',
      });
    } catch (dbError) {
      logger.warn('Failed to create execution record in DB, proceeding with in-memory execution', { error: dbError.message });
      // Create in-memory execution object if DB fails
      execution = new Execution({
        id: executionId,
        workflow_id: req.params.id,
        status: 'running',
        started_at: new Date().toISOString(),
      });
    }

    logger.info('Workflow execution started', { executionId, workflowId: req.params.id, userId: req.user.id });

    // Execute workflow using new DataFlowEngine
    const dataFlowEngine = new DataFlowEngine();
    const result = await dataFlowEngine.executeWorkflow(workflow, {
      userId: req.user.id,
      triggerData: req.body.triggerData || null,
      executionMode: req.body.executionMode || 'sequential',
      executionId: executionId, // Pass the generated executionId
    });

    // Update execution record
    try {
      if (execution) {
        await execution.complete(
          result.success ? 'completed' : 'failed',
          result.summary || {},
        );
      }
    } catch (dbError) {
      logger.warn('Failed to update execution record in DB', { error: dbError.message });
    }

    logger.info('Workflow execution completed', { executionId, success: result.success });
    res.json({
      executionId,
      ...result,
    });
  } catch (error) {
    logger.error('Error executing workflow:', { error: error.message, workflowId: req.params.id });
    res.status(500).json({ error: 'Failed to execute workflow' });
  }
});

// Execute upstream nodes (partial execution)
router.post('/:id/execute-upstream', authenticateToken, executionLimiter, async (req, res) => {
  try {
    const { targetNodeId, nodeIds, nodes: nodesOverride, connections: connectionsOverride } = req.body;

    if (!targetNodeId || !nodeIds || !Array.isArray(nodeIds)) {
      return res.status(400).json({ error: 'targetNodeId and nodeIds array are required' });
    }

    // Get workflow base (for ID and metadata)
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Determine which node definition to use (Override > DB)
    const nodes = nodesOverride || workflow.nodes || [];
    const connections = connectionsOverride || workflow.connections || [];

    // Filter nodes and connections to create the upstream subgraph
    const subgraphNodes = nodes.filter(n => nodeIds.includes(n.id));
    const subgraphConnections = connections.filter(c =>
      nodeIds.includes(c.source) && nodeIds.includes(c.target),
    );

    // Create a temporary workflow object for execution
    const tempWorkflow = {
      id: workflow.id,
      user_id: req.user.id,
      name: `${workflow.name} (Partial Execution)`,
      nodes: subgraphNodes,
      connections: subgraphConnections,
    };

    // Execute the subgraph
    // We use 'sequential' mode for predictability in partial runs, or default
    const executionId = uuidv4();
    const dataFlowEngine = new DataFlowEngine();

    logger.info('Partial workflow execution started', {
      executionId,
      workflowId: req.params.id,
      targetNodeId,
      nodeCount: subgraphNodes.length,
    });

    const result = await dataFlowEngine.executeWorkflow(tempWorkflow, {
      userId: req.user.id,
      executionId,
      executionMode: req.body.executionMode || 'sequential',
      enableCaching: true,
      skipValidation: true, // Allow execution without trigger nodes
    });

    logger.info('Workflow execution result:', { executionId, status: result.status });

    res.json({
      executionId,
      nodeResults: result.result?.nodeResults ? Object.entries(result.result.nodeResults).reduce((acc, [nodeId, nodeResult]) => {
        acc[nodeId] = {
          data: nodeResult.data,
          success: nodeResult.success,
          error: nodeResult.error,
          executedAt: new Date().toISOString(),
        };
        return acc;
      }, {}) : {},
      success: result.success,
    });

  } catch (error) {
    logger.error('Error executing upstream:', { error: error.message, workflowId: req.params.id });
    res.status(500).json({ error: 'Failed to execute upstream nodes' });
  }
});

// Get workflow executions (with pagination)
router.get('/:id/executions', authenticateToken, async (req, res) => {
  try {
    // Verify workflow ownership first
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Parse pagination parameters
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const offset = (page - 1) * limit;

    const supabase = require('../config/supabase');
    const { data, error, count } = await supabase
      .from('executions')
      .select('*', { count: 'exact' })
      .eq('workflow_id', req.params.id)
      .order('started_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw error;
    }

    const executions = data.map(row => new Execution(row));
    const total = count || 0;

    res.json({
      executions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore: offset + executions.length < total,
      },
    });
  } catch (error) {
    // Check for timeout or network error (Offline mode)
    if (error.message && (error.message.includes('timed out') || error.message.includes('Network request failed'))) {
      logger.warn('Offline mode: Failed to fetch workflow executions (returning empty list)', { workflowId: req.params.id });
      return res.json({
        executions: [],
        pagination: {
          page: parseInt(req.query.page) || 1,
          limit: Math.min(parseInt(req.query.limit) || 50, 100),
          total: 0,
          totalPages: 0,
          hasMore: false,
        },
      });
    }

    logger.error('Error fetching executions:', { error: error.message, workflowId: req.params.id });
    res.status(500).json({ error: 'Failed to fetch executions' });
  }
});

// ============================================
// WORKFLOW VERSIONING ENDPOINTS
// ============================================

// Get workflow versions
router.get('/:id/versions', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const limit = parseInt(req.query.limit) || 50;
    const versions = await WorkflowVersion.getVersions(req.params.id, limit);
    res.json(versions);
  } catch (error) {
    logger.error('Error fetching versions:', { error: error.message, workflowId: req.params.id });
    res.status(500).json({ error: 'Failed to fetch versions' });
  }
});

// Compare two versions (diff) — must be before /:versionId to avoid "diff" matching as a param
router.get('/:id/versions/diff', authenticateToken, async (req, res) => {
  try {
    const { v1, v2 } = req.query;
    if (!v1 || !v2) {
      return res.status(400).json({ error: 'Both v1 and v2 version IDs required' });
    }

    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const diff = await WorkflowVersion.diff(v1, v2);
    res.json(diff);
  } catch (error) {
    logger.error('Error comparing versions:', { error: error.message });
    res.status(500).json({ error: error.message || 'Failed to compare versions' });
  }
});

// Get specific version
router.get('/:id/versions/:versionId', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const version = await WorkflowVersion.findById(req.params.versionId);
    if (!version || version.workflow_id !== req.params.id) {
      return res.status(404).json({ error: 'Version not found' });
    }

    res.json(version);
  } catch (error) {
    logger.error('Error fetching version:', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch version' });
  }
});

// Rollback to version
router.post('/:id/versions/:versionId/rollback', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const updatedWorkflow = await WorkflowVersion.rollback(
      req.params.id,
      req.params.versionId,
      req.user.id,
    );

    await auditService.log({
      eventType: 'workflow.update',
      userId: req.user.id,
      resource: 'workflow',
      resourceId: req.params.id,
      resourceName: workflow.name,
      metadata: { action: 'rollback', versionId: req.params.versionId },
    });

    logger.info('Workflow rolled back', { workflowId: req.params.id, versionId: req.params.versionId });
    res.json({ message: 'Workflow rolled back successfully', workflow: updatedWorkflow });
  } catch (error) {
    logger.error('Error rolling back:', { error: error.message });
    res.status(500).json({ error: error.message || 'Failed to rollback' });
  }
});

// ============================================
// WORKFLOW IMPORT/EXPORT ENDPOINTS
// ============================================

// Export workflow as JSON
router.get('/:id/export', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const format = req.query.format || 'json';
    const includeMetadata = req.query.metadata !== 'false';

    let exportData;
    let contentType;
    let filename;

    if (format === 'yaml') {
      exportData = WorkflowImportExportService.exportToYAML(workflow, { includeMetadata });
      contentType = 'application/x-yaml';
      filename = `${workflow.name.replace(/[^a-z0-9]/gi, '_')}.yaml`;
    } else {
      exportData = WorkflowImportExportService.exportToJSON(workflow, { includeMetadata });
      contentType = 'application/json';
      filename = `${workflow.name.replace(/[^a-z0-9]/gi, '_')}.json`;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(exportData);
  } catch (error) {
    logger.error('Error exporting workflow:', { error: error.message });
    res.status(500).json({ error: 'Failed to export workflow' });
  }
});

// Import workflow
router.post('/import', authenticateToken, async (req, res) => {
  try {
    const { data, format = 'json' } = req.body;

    if (!data) {
      return res.status(400).json({ error: 'No import data provided' });
    }

    let workflowData;
    if (format === 'yaml') {
      workflowData = WorkflowImportExportService.importFromYAML(data, req.user.id);
    } else {
      workflowData = WorkflowImportExportService.importFromJSON(data, req.user.id);
    }

    const newWorkflow = await Workflow.create(workflowData);

    // Create initial version
    await WorkflowVersion.createVersion(
      newWorkflow.id,
      newWorkflow.nodes,
      newWorkflow.connections,
      req.user.id,
      'Imported workflow',
    );

    await auditService.log({
      eventType: 'workflow.create',
      userId: req.user.id,
      resource: 'workflow',
      resourceId: newWorkflow.id,
      resourceName: newWorkflow.name,
      metadata: { action: 'import', importedFrom: workflowData.importedFrom },
    });

    logger.info('Workflow imported', { workflowId: newWorkflow.id, userId: req.user.id });
    res.status(201).json(newWorkflow);
  } catch (error) {
    logger.error('Error importing workflow:', { error: error.message });
    res.status(400).json({ error: error.message || 'Failed to import workflow' });
  }
});

// ============================================
// WORKFLOW CLONING ENDPOINT
// ============================================

// Clone workflow
router.post('/:id/clone', authenticateToken, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id, req.user.id);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const { name } = req.body;
    const clonedData = WorkflowImportExportService.cloneWorkflow(workflow, req.user.id, name);
    const newWorkflow = await Workflow.create(clonedData);

    // Create initial version
    await WorkflowVersion.createVersion(
      newWorkflow.id,
      newWorkflow.nodes,
      newWorkflow.connections,
      req.user.id,
      `Cloned from ${workflow.name}`,
    );

    await auditService.log({
      eventType: 'workflow.create',
      userId: req.user.id,
      resource: 'workflow',
      resourceId: newWorkflow.id,
      resourceName: newWorkflow.name,
      metadata: { action: 'clone', clonedFrom: workflow.id },
    });

    logger.info('Workflow cloned', {
      originalId: req.params.id,
      newId: newWorkflow.id,
      userId: req.user.id,
    });
    res.status(201).json(newWorkflow);
  } catch (error) {
    logger.error('Error cloning workflow:', { error: error.message });
    res.status(500).json({ error: 'Failed to clone workflow' });
  }
});

module.exports = router;