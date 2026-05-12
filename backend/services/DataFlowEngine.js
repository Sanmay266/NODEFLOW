/**
 * DataFlowEngine - Orchestrates workflow execution with proper data flow
 * Handles node-to-node data passing, execution order, and error recovery
 * 
 * Features:
 * - Sequential and parallel execution modes
 * - DAG-based parallel execution (execute nodes as soon as dependencies complete)
 * - Node instance pooling for efficiency
 * - Result caching for expensive operations
 * - Per-node timeout handling
 * - Checkpointing for resumable executions
 * - Execution control (pause/resume/cancel with priority)
 */

const ExecutionContext = require('./ExecutionContext');
const ConnectionMapper = require('./ConnectionMapper');
const NodeFactory = require('./NodeFactory');
const { SecureLogger } = require('../utils/securityUtils');
const QueueService = require('./QueueService');
const WebSocketService = require('./WebSocketService');
const CredentialService = require('./CredentialService');
const nodePool = require('./NodePool');
const cacheService = require('./CacheService');
const metricsService = require('./MetricsService');
const auditService = require('./AuditService');
const tracingService = require('./TracingService');
const executionLogService = require('./ExecutionLogService');
const nodeValidationService = require('./NodeValidationService');
const nodeInputOutputValidator = require('./NodeInputOutputValidator');
const circuitBreakerService = require('./CircuitBreakerService');
const errorHandlingService = require('./ErrorHandlingService');
const notificationService = require('./NotificationService');
const executionCostService = require('./ExecutionCostService');
const executionControlService = require('./ExecutionControlService');
const debugService = require('./DebugService');
const { v4: uuidv4 } = require('uuid');

// Execution metrics collector with enhanced tracking
class ExecutionMetrics {
  constructor() {
    this.metrics = {
      totalExecutions: 0,
      successfulExecutions: 0,
      failedExecutions: 0,
      cancelledExecutions: 0,
      timedOutExecutions: 0,
      averageExecutionTime: 0,
      totalExecutionTime: 0,
      nodeMetrics: {
        totalNodeExecutions: 0,
        cachedNodeExecutions: 0,
        failedNodeExecutions: 0,
      },
    };
  }

  recordExecution(execution) {
    this.metrics.totalExecutions++;
    this.metrics.totalExecutionTime += execution.totalTime || 0;
    this.metrics.averageExecutionTime = this.metrics.totalExecutionTime / this.metrics.totalExecutions;

    if (execution.success) {
      this.metrics.successfulExecutions++;
    } else if (execution.cancelled) {
      this.metrics.cancelledExecutions++;
    } else if (execution.timedOut) {
      this.metrics.timedOutExecutions++;
    } else {
      this.metrics.failedExecutions++;
    }
  }

  recordNodeExecution(nodeExecution) {
    this.metrics.nodeMetrics.totalNodeExecutions++;
    if (nodeExecution.fromCache) {
      this.metrics.nodeMetrics.cachedNodeExecutions++;
    }
    if (!nodeExecution.success) {
      this.metrics.nodeMetrics.failedNodeExecutions++;
    }
  }

  getMetrics() {
    return {
      ...this.metrics,
      cacheStats: cacheService.getStats(),
      poolStats: nodePool.getStats(),
    };
  }
}

class DataFlowEngine {
  constructor() {
    this.logger = new SecureLogger('DataFlowEngine');
    this.connectionMapper = new ConnectionMapper();
    this.activeExecutions = new Map(); // executionId -> ExecutionContext
    this.executionMetrics = new ExecutionMetrics();
    this.cancellationTokens = new Map(); // executionId -> { cancelled: boolean }

    // Default per-node timeout (can be overridden per node)
    this.defaultNodeTimeout = 60000; // 1 minute
  }

  /**
   * Execute a complete workflow with proper data flow
   * @param {Object} workflow - Workflow definition with nodes and connections
   * @param {Object} options - Execution options
   * @returns {Promise<Object>} Execution result
   */
  async executeWorkflow(workflow, options = {}) {
    const {
      userId = null,
      triggerData = null,
      executionMode = 'parallel', // 'sequential', 'parallel', or 'dag' (default: parallel for better performance)
      timeout = 300000, // 5 minutes default
      onNodeStart = null,
      onNodeComplete = null,
      onNodeError = null,
      resumeExecutionId = null, // resume from this execution ID
      enableCaching = true, // enable result caching
      checkpointInterval = 1, // checkpoint every N nodes (0 = disabled, 1 = every node)
      skipValidation = false, // skip validation (useful for partial execution/testing)
      priority = 5, // execution priority (0=critical, 1=high, 5=normal, 10=low)
      webhookResponse = null, // Express res object — used by HttpResponseNode
    } = options;

    this.logger.log('executeWorkflow called', { workflowId: workflow.id, executionMode, priority });

    let context;
    let traceSpan = null;
    const cancellationToken = { cancelled: false };

    try {
      if (resumeExecutionId) {
        // Resume existing execution
        context = await this.loadExecutionState(resumeExecutionId);
        if (!context) {
          throw new Error(`Execution ${resumeExecutionId} not found for resumption`);
        }
        this.logger.log(`Resuming execution: ${context.executionId}`);
        this.activeExecutions.set(context.executionId, context);
      } else {
        // Start new execution
        context = new ExecutionContext(workflow.id, userId, resumeExecutionId || options.executionId);
        this.activeExecutions.set(context.executionId, context);
      }

      // Expose webhookResponse so HttpResponseNode can send a custom HTTP response
      if (webhookResponse) {
        context.setWebhookResponse(webhookResponse);
      }

      // Store cancellation token
      this.cancellationTokens.set(context.executionId, cancellationToken);

      // Register with ExecutionControlService for pause/resume/cancel support
      executionControlService.registerExecution(context.executionId, {
        timeout: timeout / 1000, // Convert to seconds
        canCancel: true,
        canPause: true,
        priority,
        userId,
        workflowId: workflow.id,
        workflowName: workflow.name,
      });

      // Start tracing
      traceSpan = tracingService.startWorkflowTrace(workflow.id, context.executionId, {
        'user.id': userId,
        'execution.mode': executionMode,
        'workflow.node_count': workflow.nodes?.length || 0,
        'execution.priority': priority,
      });

      // Record metrics
      metricsService.recordWorkflowStart(workflow.id);

      // Audit log
      await auditService.log({
        eventType: 'execution.start',
        userId,
        resource: 'workflow',
        resourceId: workflow.id,
        resourceName: workflow.name,
        metadata: { executionId: context.executionId, executionMode, priority },
      });

      this.logger.log('Starting workflow execution', {
        workflowId: workflow.id,
        executionId: context.executionId,
        nodeCount: workflow.nodes?.length || 0,
        connectionCount: workflow.connections?.length || 0,
        executionMode,
        enableCaching,
        isResume: !!resumeExecutionId,
        priority,
      });

      context.setStatus('running');
      await this.ensureExecutionRecord(context, workflow);

      // Initialize execution log service for this execution
      executionLogService.initializeExecution(context.executionId, {
        workflowId: workflow.id,
        workflowName: workflow.name,
        userId,
        nodes: workflow.nodes || [],
      });

      // Add initial log entry
      executionLogService.addLog(context.executionId, {
        level: 'info',
        message: `Workflow execution started (mode: ${executionMode})`,
        data: { workflowId: workflow.id, executionMode },
      });

      // Notify via WebSocket
      if (userId) {
        WebSocketService.notifyWorkflowStarted(userId, context.executionId, workflow.id);
        WebSocketService.notifyWorkflowProgress(userId, context.executionId, null, 'running');
      }

      // Broadcast to executions channel for Dashboard real-time updates
      WebSocketService.broadcastExecutionStarted(
        context.executionId,
        workflow.id,
        workflow.name,
        userId,
      );

      // Validate workflow before execution (unless skipped)
      if (!skipValidation) {
        const workflowValidation = nodeValidationService.validateWorkflow(workflow);
        if (!workflowValidation.valid) {
          const errorMessages = workflowValidation.errors.map(e =>
            e.nodeName ? `${e.nodeName}: ${e.message}` : e.message,
          ).join('; ');

          executionLogService.addLog(context.executionId, {
            level: 'error',
            message: 'Workflow validation failed',
            data: { errors: workflowValidation.errors },
          });

          throw new Error(`Workflow validation failed: ${errorMessages}`);
        }

        // Log warnings if any
        if (workflowValidation.warnings?.length > 0) {
          executionLogService.addLog(context.executionId, {
            level: 'warn',
            message: 'Workflow has warnings',
            data: { warnings: workflowValidation.warnings },
          });
        }
      }

      // Build execution graph
      const executionGraph = this.connectionMapper.buildExecutionGraph(
        workflow.nodes || [],
        workflow.connections || [],
      );

      // Validate graph
      if (!executionGraph.validation.isValid) {
        throw new Error(`Invalid workflow graph: ${executionGraph.validation.errors.map(e => e.message).join(', ')}`);
      }

      // Set trigger data if provided (only for new executions)
      // Note: For manual triggers without triggerData, the trigger node will execute normally
      if (!resumeExecutionId && triggerData && executionGraph.triggerNodes.length > 0) {
        executionGraph.triggerNodes.forEach(nodeId => {
          const triggerResult = {
            success: true,
            data: triggerData,
            nodeId,
            executionTime: 0,
          };
          context.setNodeResult(nodeId, triggerResult);

          // Broadcast trigger node status so the frontend ExecutionPanel shows its output
          const triggerNodeConfig = executionGraph.nodes[nodeId];
          const triggerNodeName = triggerNodeConfig?.data?.name || triggerNodeConfig?.data?.label || triggerNodeConfig?.type || nodeId;

          // Log to executionLogService so historical lookups include trigger data
          executionLogService.updateNodeStatus(context.executionId, nodeId, {
            status: 'success',
            inputs: triggerData,
            outputs: triggerData,
            executionTime: 0,
            startedAt: new Date().toISOString(),
            completedAt: new Date().toISOString(),
          });

          executionLogService.addLog(context.executionId, {
            level: 'info',
            message: `Trigger node "${triggerNodeName}" received webhook data`,
            nodeId,
            data: { source: triggerData.source || 'webhook' },
          });

          // Notify via WebSocket so the live ExecutionPanel receives trigger output
          if (userId) {
            WebSocketService.notifyWorkflowProgress(userId, context.executionId, nodeId, 'completed', {
              ...triggerResult,
              inputs: triggerData,
            });
          }
        });
      }

      // Execution options for all modes
      const execOptions = {
        timeout,
        onNodeStart,
        onNodeComplete,
        onNodeError,
        enableCaching,
        checkpointInterval,
        cancellationToken,
      };

      // Execute workflow based on mode
      let executionResult;
      switch (executionMode) {
        case 'dag':
          // DAG-based: execute nodes as soon as dependencies complete
          executionResult = await this.executeDAG(executionGraph, context, execOptions);
          break;
        case 'parallel':
          // Level-based parallel: execute nodes in parallel levels
          executionResult = await this.executeParallel(executionGraph, context, execOptions);
          break;
        case 'sequential':
        default:
          // Sequential: one node at a time
          executionResult = await this.executeSequential(executionGraph, context, execOptions);
          break;
      }

      context.setStatus('completed');
      await this.saveCheckpoint(context); // Final save

      const summary = context.getSummary();
      this.logger.log('Workflow execution completed', {
        executionId: context.executionId,
        totalTime: summary.totalTime,
        nodesExecuted: summary.nodesExecuted,
        errors: summary.errors,
        warnings: summary.warnings,
      });

      // Log workflow completion
      executionLogService.addLog(context.executionId, {
        level: 'info',
        message: `Workflow execution completed successfully in ${summary.totalTime}ms`,
        data: {
          totalTime: summary.totalTime,
          nodesExecuted: summary.nodesExecuted,
          errors: summary.errors,
          warnings: summary.warnings,
        },
      });

      // Complete execution in log service
      executionLogService.completeExecution(context.executionId, 'completed', executionResult);
      await this.persistExecutionResult(context, workflow, 'completed');

      // End tracing
      tracingService.endWorkflowTrace(traceSpan, true);

      // Record Prometheus metrics
      metricsService.recordWorkflowComplete(workflow.id, summary.totalTime, 'completed');

      // Audit log
      await auditService.log({
        eventType: 'execution.complete',
        userId,
        resource: 'workflow',
        resourceId: workflow.id,
        metadata: {
          executionId: context.executionId,
          duration: summary.totalTime,
          nodesExecuted: summary.nodesExecuted,
        },
        duration: summary.totalTime,
      });

      // Notify via WebSocket
      if (userId) {
        WebSocketService.notifyWorkflowCompleted(userId, context.executionId, true, executionResult);
      }

      // Broadcast to executions channel for Dashboard real-time updates
      WebSocketService.broadcastExecutionCompleted(
        context.executionId,
        workflow.id,
        workflow.name,
        userId,
        { nodesExecuted: summary.nodesExecuted, totalNodes: workflow.nodes?.length || 0 },
      );

      // Send execution notifications (email/webhook)
      this.sendExecutionNotifications(userId, {
        status: 'completed',
        workflowName: workflow.name,
        executionId: context.executionId,
        duration: summary.totalTime,
      });

      // Calculate and store execution cost
      const cost = executionCostService.calculateExecutionCost(executionResult?.nodeResults || {});
      if (context.setCost) {
        context.setCost(cost);
      }

      // Record internal metrics
      this.executionMetrics.recordExecution({
        success: true,
        totalTime: summary.totalTime,
      });

      return {
        success: true,
        executionId: context.executionId,
        summary,
        result: executionResult,
        traceId: traceSpan?.traceId,
      };

    } catch (error) {
      // A stop signal from StopNode (success type) is a clean workflow end, not a failure
      if (error.isWorkflowStopSignal && context) {
        context.setStatus('completed');
        await this.saveCheckpoint(context);

        const summary = context.getSummary();
        executionLogService.addLog(context.executionId, {
          level: 'info',
          message: `Workflow stopped early: ${error.message}`,
          data: error.stopData,
        });
        executionLogService.completeExecution(context.executionId, 'completed');
        await this.persistExecutionResult(context, workflow, 'completed');
        tracingService.endWorkflowTrace(traceSpan, true);
        metricsService.recordWorkflowComplete(workflow.id, summary.totalTime, 'completed');
        if (userId) {
          WebSocketService.notifyWorkflowCompleted(userId, context.executionId, true, error.stopData);
        }
        this.executionMetrics.recordExecution({ success: true, totalTime: summary.totalTime });
        return {
          success: true,
          stopped: true,
          executionId: context.executionId,
          summary,
          result: error.stopData,
          traceId: traceSpan?.traceId,
        };
      }

      if (context) {
        const isCancelled = cancellationToken.cancelled;
        const isTimeout = error.message?.includes('timeout');
        const duration = Date.now() - context.startTime;

        context.setStatus(isCancelled ? 'cancelled' : 'failed');
        context.addError('workflow', error);
        await this.saveCheckpoint(context); // Save failed state

        this.logger.error('Workflow execution failed', {
          executionId: context.executionId,
          error: error.message,
          cancelled: isCancelled,
          timedOut: isTimeout,
        });

        // Log workflow failure
        executionLogService.addLog(context.executionId, {
          level: 'error',
          message: isCancelled
            ? 'Workflow execution cancelled'
            : `Workflow execution failed: ${error.message}`,
          data: {
            error: error.message,
            cancelled: isCancelled,
            timedOut: isTimeout,
            duration,
          },
        });

        // Complete execution in log service with failed status
        executionLogService.completeExecution(
          context.executionId,
          isCancelled ? 'cancelled' : 'failed',
        );
        await this.persistExecutionResult(
          context,
          workflow,
          isCancelled ? 'cancelled' : 'failed',
        );

        // End tracing with error
        tracingService.endWorkflowTrace(traceSpan, false, error);

        // Record Prometheus metrics
        const status = isCancelled ? 'cancelled' : (isTimeout ? 'timeout' : 'failed');
        metricsService.recordWorkflowError(workflow.id, duration, status);

        // Audit log
        await auditService.log({
          eventType: isCancelled ? 'execution.cancel' : 'execution.fail',
          userId,
          resource: 'workflow',
          resourceId: workflow.id,
          metadata: {
            executionId: context.executionId,
            error: error.message,
            cancelled: isCancelled,
            timedOut: isTimeout,
          },
          success: false,
          errorMessage: error.message,
          duration,
        });

        // Notify via WebSocket
        if (userId) {
          WebSocketService.notifyWorkflowCompleted(userId, context.executionId, false, null, error.message);
        }

        // Broadcast to executions channel for Dashboard real-time updates
        WebSocketService.broadcastExecutionFailed(
          context.executionId,
          workflow.id,
          workflow.name,
          userId,
          error,
        );

        // Send failure notifications (email/webhook)
        this.sendExecutionNotifications(userId, {
          status: 'failed',
          workflowName: workflow.name,
          executionId: context.executionId,
          error: error.message,
          duration,
        });

        // Record internal metrics
        this.executionMetrics.recordExecution({
          success: false,
          cancelled: isCancelled,
          timedOut: isTimeout,
          totalTime: duration,
        });

        return {
          success: false,
          executionId: context.executionId,
          error: error.message,
          cancelled: isCancelled,
          timedOut: isTimeout,
          summary: context.getSummary(),
          traceId: traceSpan?.traceId,
        };
      } else {
        throw error;
      }

    } finally {
      // Cleanup
      if (context) {
        executionControlService.unregisterExecution(context.executionId);
        this.cancellationTokens.delete(context.executionId);
        const cleanupTimer = setTimeout(() => {
          context.cleanup();
          this.activeExecutions.delete(context.executionId);
        }, 60000); // Keep context for 1 minute for debugging
        cleanupTimer.unref?.();
      }
    }
  }

  /**
   * Execute workflow sequentially (one node at a time)
   */
  async executeSequential(executionGraph, context, options) {
    const { timeout, onNodeStart, onNodeComplete, onNodeError, enableCaching, checkpointInterval, cancellationToken } = options;
    const startTime = Date.now();
    let nodesExecuted = 0;

    for (const nodeId of executionGraph.executionOrder) {
      // Check cancellation
      if (cancellationToken?.cancelled) {
        throw new Error('Workflow execution cancelled');
      }

      // Check timeout
      if (Date.now() - startTime > timeout) {
        throw new Error(`Workflow execution timeout after ${timeout}ms`);
      }

      // Skip if already executed (trigger nodes or resumed nodes)
      if (context.hasNodeExecuted(nodeId)) {
        continue;
      }

      // Check if node should be skipped (branching logic)
      if (this.shouldSkipNode(nodeId, executionGraph, context)) {
        context.markNodeSkipped(nodeId);
        continue;
      }

      await this.executeNode(nodeId, executionGraph, context, {
        onNodeStart,
        onNodeComplete,
        onNodeError,
        enableCaching,
      });

      nodesExecuted++;

      // Checkpoint based on interval
      if (checkpointInterval > 0 && nodesExecuted % checkpointInterval === 0) {
        await this.saveCheckpoint(context);
      }
    }

    return this.collectWorkflowResults(context);
  }

  /**
   * Execute workflow in parallel levels
   */
  async executeParallel(executionGraph, context, options) {
    const { timeout, onNodeStart, onNodeComplete, onNodeError, enableCaching, checkpointInterval, cancellationToken } = options;
    const startTime = Date.now();
    let levelsExecuted = 0;

    const parallelLevels = this.connectionMapper.getParallelExecutionLevels(executionGraph);

    for (const level of parallelLevels) {
      // Check cancellation
      if (cancellationToken?.cancelled) {
        throw new Error('Workflow execution cancelled');
      }

      // Check timeout
      if (Date.now() - startTime > timeout) {
        throw new Error(`Workflow execution timeout after ${timeout}ms`);
      }

      // Execute all nodes in this level in parallel
      const levelPromises = level
        .filter(nodeId => !context.hasNodeExecuted(nodeId))
        .map(async (nodeId) => {
          if (this.shouldSkipNode(nodeId, executionGraph, context)) {
            context.markNodeSkipped(nodeId);
            return;
          }

          return this.executeNode(nodeId, executionGraph, context, {
            onNodeStart,
            onNodeComplete,
            onNodeError,
            enableCaching,
          });
        });

      // Wait for all nodes in this level to complete
      await Promise.all(levelPromises);

      levelsExecuted++;

      // Checkpoint after each level
      if (checkpointInterval > 0) {
        await this.saveCheckpoint(context);
      }
    }

    return this.collectWorkflowResults(context);
  }

  /**
   * Execute workflow using DAG-based parallel execution
   * Nodes execute as soon as their dependencies complete (maximum parallelism)
   */
  async executeDAG(executionGraph, context, options) {
    const { timeout, onNodeStart, onNodeComplete, onNodeError, enableCaching, checkpointInterval, cancellationToken } = options;
    const startTime = Date.now();

    const pending = new Set(Object.keys(executionGraph.nodes));
    const running = new Map(); // nodeId -> Promise
    const completed = new Set();
    let nodesCompleted = 0;

    // Remove already executed nodes from pending
    for (const nodeId of pending) {
      if (context.hasNodeExecuted(nodeId)) {
        pending.delete(nodeId);
        completed.add(nodeId);
      }
    }

    // Helper to check if node dependencies are met
    const dependenciesMet = (nodeId) => {
      const node = executionGraph.nodes[nodeId];
      if (!node.dependencies || node.dependencies.length === 0) {
        return true;
      }
      return node.dependencies.every(depId =>
        completed.has(depId) || context.hasNodeExecuted(depId),
      );
    };

    // Helper to start a node execution
    const startNode = async (nodeId) => {
      if (this.shouldSkipNode(nodeId, executionGraph, context)) {
        context.markNodeSkipped(nodeId);
        return { nodeId, skipped: true };
      }

      const result = await this.executeNode(nodeId, executionGraph, context, {
        onNodeStart,
        onNodeComplete,
        onNodeError,
        enableCaching,
      });

      return { nodeId, result };
    };

    while (pending.size > 0 || running.size > 0) {
      // Check cancellation
      if (cancellationToken?.cancelled) {
        throw new Error('Workflow execution cancelled');
      }

      // Check timeout
      if (Date.now() - startTime > timeout) {
        throw new Error(`Workflow execution timeout after ${timeout}ms`);
      }

      // Start all nodes whose dependencies are met
      for (const nodeId of pending) {
        if (dependenciesMet(nodeId)) {
          pending.delete(nodeId);
          const promise = startNode(nodeId).then(result => {
            running.delete(nodeId);
            completed.add(nodeId);
            nodesCompleted++;

            // Checkpoint periodically
            if (checkpointInterval > 0 && nodesCompleted % checkpointInterval === 0) {
              this.saveCheckpoint(context).catch(err =>
                this.logger.warn('Checkpoint failed', err),
              );
            }

            return result;
          });
          running.set(nodeId, promise);
        }
      }

      // If nothing is running and nothing can start, we might have a deadlock
      if (running.size === 0 && pending.size > 0) {
        const pendingNodes = Array.from(pending).join(', ');
        throw new Error(`Workflow deadlock: nodes ${pendingNodes} cannot execute (unmet dependencies)`);
      }

      // Wait for at least one node to complete
      if (running.size > 0) {
        await Promise.race(Array.from(running.values()));
      }
    }

    return this.collectWorkflowResults(context);
  }

  /**
   * Execute a single node with proper input data
   * Supports caching, per-node timeouts, and node pooling
   */
  async executeNode(nodeId, executionGraph, context, callbacks = {}) {
    const { onNodeStart, onNodeComplete, onNodeError, enableCaching = true } = callbacks;
    let nodeInstance = null;
    let nodeConfig = null;
    let nodeType = 'unknown';
    let config = {};
    let nodeName = nodeId;
    let nodeInputs = null;
    let nodeStartTime = Date.now();

    try {
      context.setCurrentNode(nodeId);

      nodeConfig = executionGraph.nodes[nodeId];
      if (!nodeConfig) {
        throw new Error(`Node configuration not found: ${nodeId}`);
      }

      nodeType = nodeConfig.type;
      config = nodeConfig.data?.config || {};

      nodeName = nodeConfig.data?.label || nodeType || nodeId;

      this.logger.log(`Executing node: ${nodeId}`, {
        nodeType,
        executionId: context.executionId,
      });

      // Log node start
      executionLogService.addLog(context.executionId, {
        level: 'info',
        nodeId,
        nodeName,
        message: `Node "${nodeName}" started execution`,
      });

      // Update node status in execution log
      executionLogService.updateNodeStatus(context.executionId, nodeId, {
        status: 'running',
        startedAt: new Date().toISOString(),
      });

      // Callback: node start
      if (onNodeStart) {
        await onNodeStart(nodeId, nodeConfig);
      }

      // Notify via WebSocket
      if (context.userId) {
        WebSocketService.notifyWorkflowProgress(context.userId, context.executionId, nodeId, 'running');
      }

      const credentialId = nodeConfig.data?.credentialId || nodeConfig.data?.config?.credentialId;
      if (credentialId) {
        try {
          const credentials = await CredentialService.getDecryptedCredential(credentialId);

          // Add credential ID and user ID to credentials for token refresh persistence
          if (credentials && credentials.data) {
            credentials.data._credentialId = credentialId;
            credentials.data._userId = context.userId;
          } else {
            this.logger.warn(`Credentials object empty or invalid for node ${nodeId}`);
          }

          context.setNodeCredentials(nodeId, credentials);
        } catch (error) {
          this.logger.warn(`Failed to inject credentials for node ${nodeId}`, error);
        }
      }

      // Get inputs from connected nodes
      nodeInputs = context.getNodeInputs(nodeId, executionGraph.nodes[nodeId].inputs || []);

      // Validate inputs before execution (schema-based validation)
      const inputValidation = nodeInputOutputValidator.validateInputs(nodeType, nodeInputs, config);
      if (!inputValidation.valid) {
        const errorMessages = inputValidation.errors.map(e => e.message).join('; ');
        throw new Error(`Input validation failed: ${errorMessages}`);
      }

      // Log input validation warnings
      if (inputValidation.warnings && inputValidation.warnings.length > 0) {
        executionLogService.addLog(context.executionId, {
          level: 'warn',
          nodeId,
          nodeName,
          message: `Input validation warnings: ${inputValidation.warnings.map(w => w.message).join('; ')}`,
        });
      }

      const NodeClass = NodeFactory.nodeClasses[nodeType];
      if (!NodeClass) {
        throw new Error(`Unknown node type: ${nodeType}`);
      }
      nodeInstance = nodePool.acquire(nodeType, config, NodeClass);

      if (!nodeInstance) {
        throw new Error(`Failed to create node instance: ${nodeType}`);
      }

      // CRITICAL FIX: Ensure the node instance uses the execution graph node ID
      // NodePool generates random IDs, which breaks context.getNodeCredentials(this.id)
      nodeInstance.id = nodeId;

      // RESUME STATE: Check if there is saved state for this node and resume it
      const savedState = context.getNodeState(nodeId);
      if (savedState) {
        try {
          if (typeof nodeInstance.resume === 'function') {
            nodeInstance.resume(savedState);
            this.logger.log(`Resumed state for node ${nodeId}`, { stateKeys: Object.keys(savedState) });
          }
        } catch (resumeError) {
          this.logger.warn(`Failed to resume state for node ${nodeId}`, resumeError);
          // Continue execution even if resume fails, to avoid blocking
        }
      }

      // Custom expression-based input validation
      const customValidation = await nodeInstance.validateInput(nodeInputs, config);
      if (!customValidation.valid) {
        executionLogService.addLog(context.executionId, {
          level: 'error',
          nodeId,
          nodeName,
          message: `Custom input validation failed: ${customValidation.error}`,
        });
        throw new Error(customValidation.error);
      }

      // Sanitize and transform inputs
      const sanitizedInputs = nodeInputOutputValidator.sanitizeInputs(nodeInputs);
      const transformedInputs = nodeInputOutputValidator.transformInputs(nodeType, sanitizedInputs);

      // Get per-node timeout (default to engine default)
      const nodeTimeout = config.timeout || this.defaultNodeTimeout;

      // Determine circuit breaker name based on node type
      const breakerName = this.getCircuitBreakerName(nodeType);

      // Execute node with optional caching
      let result;

      if (enableCaching && cacheService.isCacheable(nodeType)) {
        // Try to get from cache or execute with circuit breaker
        result = await cacheService.getOrExecute(
          nodeId,
          nodeType,
          transformedInputs,
          config,
          () => this.executeNodeWithCircuitBreaker(
            breakerName,
            nodeInstance,
            transformedInputs,
            context,
            nodeTimeout,
            nodeType,
            nodeId,
          ),
        );
      } else {
        // Execute without caching but with circuit breaker
        result = await this.executeNodeWithCircuitBreaker(
          breakerName,
          nodeInstance,
          transformedInputs,
          context,
          nodeTimeout,
          nodeType,
          nodeId,
        );
      }

      // Validate outputs after execution
      if (result.success && result.data) {
        const outputValidation = nodeInputOutputValidator.validateOutputs(nodeType, result.data);
        if (!outputValidation.valid) {
          executionLogService.addLog(context.executionId, {
            level: 'warn',
            nodeId,
            nodeName,
            message: `Output validation warnings: ${outputValidation.errors.map(e => e.message).join('; ')}`,
          });
        }
      }

      const executionTime = Date.now() - nodeStartTime;

      // Store result in context
      context.setNodeResult(nodeId, {
        ...result,
        executionTime,
        fromCache: result.fromCache || false,
      });

      context.setNodeExecutionTime(nodeId, executionTime);

      // Record internal metrics
      this.executionMetrics.recordNodeExecution({
        success: result.success,
        fromCache: result.fromCache || false,
      });

      // Record Prometheus metrics
      metricsService.recordNodeExecution(nodeType, executionTime, 'success', result.fromCache || false);
      if (result.fromCache) {
        metricsService.recordCacheHit('node');
      } else {
        metricsService.recordCacheMiss('node');
      }

      this.logger.log(`Node execution completed: ${nodeId}`, {
        success: result.success,
        executionTime,
        fromCache: result.fromCache || false,
        hasData: !!result.data,
      });

      // Log node completion
      executionLogService.addLog(context.executionId, {
        level: 'info',
        nodeId,
        nodeName,
        message: `Node "${nodeName}" completed successfully in ${executionTime}ms`,
        data: { executionTime, fromCache: result.fromCache || false },
      });

      // Update node status in execution log
      executionLogService.updateNodeStatus(context.executionId, nodeId, {
        status: 'success',
        inputs: nodeInputs,
        outputs: result.data,
        executionTime,
        completedAt: new Date().toISOString(),
      });

      // Callback: node complete
      if (onNodeComplete) {
        await onNodeComplete(nodeId, result);
      }

      // Notify via WebSocket (include inputs so the frontend can display them)
      if (context.userId) {
        WebSocketService.notifyWorkflowProgress(context.userId, context.executionId, nodeId, 'completed', {
          ...result,
          inputs: nodeInputs,
        });
      }

      return result;

    } catch (error) {
      // Propagate stop signals without treating them as node errors
      if (error.isWorkflowStopSignal) {
        const stopData = error.stopData || {
          stopped: true,
          status: 'success',
          message: error.message,
          timestamp: new Date().toISOString(),
        };

        const executionTime = Date.now() - nodeStartTime;
        const completedResult = {
          success: true,
          data: stopData,
          nodeId,
          nodeType,
          executionTime,
          timestamp: new Date().toISOString(),
          stopped: true,
        };

        context.setNodeResult(nodeId, completedResult);
        context.setNodeExecutionTime(nodeId, executionTime);

        executionLogService.updateNodeStatus(context.executionId, nodeId, {
          status: 'success',
          inputs: nodeInputs,
          outputs: stopData,
          executionTime,
          completedAt: new Date().toISOString(),
        });

        if (onNodeComplete) {
          await onNodeComplete(nodeId, completedResult);
        }

        if (context.userId) {
          WebSocketService.notifyWorkflowProgress(context.userId, context.executionId, nodeId, 'completed', {
            ...completedResult,
            inputs: nodeInputs,
          });
        }

        throw error;
      }

      const isTimeout = error.message?.includes('timeout');
      const errorNodeConfig = executionGraph.nodes[nodeId];
      const errorNodeType = errorNodeConfig?.type || nodeType || 'unknown';
      const errorNodeName = errorNodeConfig?.data?.label || errorNodeType || nodeId;

      const errorResult = {
        success: false,
        error: error.message,
        nodeId,
        executionTime: 0,
        timedOut: isTimeout,
      };

      context.setNodeResult(nodeId, errorResult);
      context.addError(nodeId, error);

      // Log node error
      const errorInputData = context.getNodeInputs ? context.getNodeInputs(nodeId, errorNodeConfig?.inputs || []) : null;
      executionLogService.addLog(context.executionId, {
        level: 'error',
        nodeId,
        nodeName: errorNodeName,
        message: `Node "${errorNodeName}" failed: ${error.message}`,
        stack: error.stack,
        inputData: errorInputData,
      });

      // Update node status in execution log (include inputs so they show for failed nodes)
      executionLogService.updateNodeStatus(context.executionId, nodeId, {
        status: 'error',
        inputs: errorInputData,
        error: error.message,
        stack: error.stack,
        completedAt: new Date().toISOString(),
      });

      // Record internal metrics
      this.executionMetrics.recordNodeExecution({ success: false });

      // Record Prometheus metrics
      metricsService.recordNodeError(errorNodeType, isTimeout ? 'timeout' : 'error');

      this.logger.error(`Node execution failed: ${nodeId}`, {
        error: error.message,
        timedOut: isTimeout,
      });

      // Callback: node error
      if (onNodeError) {
        await onNodeError(nodeId, error);
      }

      // Notify via WebSocket (include inputs so the frontend can display them)
      if (context.userId) {
        WebSocketService.notifyWorkflowProgress(context.userId, context.executionId, nodeId, 'failed', {
          error: error.message,
          inputs: errorInputData,
        });
      }

      // Dispatch error to any ErrorTriggerNode in the workflow
      const errorTriggerNodeIds = Object.entries(executionGraph.nodes)
        .filter(([, cfg]) => cfg.type === 'error-trigger')
        .map(([id]) => id);

      for (const errorTriggerNodeId of errorTriggerNodeIds) {
        if (context.hasNodeExecuted(errorTriggerNodeId)) continue;
        context.setErrorData({
          type: 'execution',
          message: error.message,
          nodeId,
          nodeType: errorNodeType,
          nodeName: errorNodeName,
          severity: 'error',
          timestamp: new Date().toISOString(),
          stack: error.stack,
          workflowId: context.workflowId,
          executionId: context.executionId,
        });
        await this.executeNode(errorTriggerNodeId, executionGraph, context, {}).catch(triggerErr => {
          this.logger.warn(`ErrorTriggerNode ${errorTriggerNodeId} failed`, triggerErr);
        });
      }

      // Decide whether to continue or stop execution
      if (this.shouldStopOnError(nodeId, executionGraph)) {
        throw error;
      }

      return errorResult;

    } finally {
      // Release node instance back to pool
      if (nodeInstance) {
        nodePool.release(nodeInstance);
      }
    }
  }

  /**
   * Execute node with timeout wrapper
   */
  async executeNodeWithTimeout(nodeInstance, inputs, context, timeout) {
    let timeoutHandle;
    try {
      return await Promise.race([
        nodeInstance.execute(inputs, context),
        new Promise((_, reject) => {
          timeoutHandle = setTimeout(() => {
            reject(new Error(`Node execution timeout after ${timeout}ms`));
          }, timeout);
          timeoutHandle.unref?.();
        }),
      ]);
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  /**
   * Execute node with circuit breaker and retry logic
   */
  async executeNodeWithCircuitBreaker(breakerName, nodeInstance, inputs, context, timeout, nodeType, nodeId) {
    // Use error handling service for retry logic with circuit breaker
    const executionResult = await errorHandlingService.executeWithRetry(
      nodeId,
      nodeType,
      async () => {
        // Execute with circuit breaker
        return await circuitBreakerService.execute(
          breakerName,
          async () => {
            return await this.executeNodeWithTimeout(nodeInstance, inputs, context, timeout);
          },
          {
            timeout,
            fallback: async (originalError) => {
              // Try to get cached data as fallback
              const cachedData = await cacheService.get(nodeId, nodeType, inputs);
              if (cachedData) {
                this.logger.log(`Using cached data as fallback for node ${nodeId}`);
                return {
                  success: true,
                  data: cachedData,
                  fromCache: true,
                  fromFallback: true,
                };
              }
              throw originalError || new Error('No fallback available');
            },
          },
        );
      },
      {
        serviceId: breakerName,
        disableFallback: nodeInstance?.config?.onError !== 'continue',
        fallbackValue: nodeInstance?.config?.fallbackValue,
      },
    );

    if (!executionResult.success) {
      throw executionResult.error;
    }

    return executionResult.result;
  }

  /**
   * Get circuit breaker name for a node type
   */
  getCircuitBreakerName(nodeType) {
    // Map node types to circuit breaker names
    const mapping = {
      'http-request': 'http-request',
      'google-sheets': 'google-api',
      'gmail': 'google-api',
      'google-drive': 'google-api',
      'google-calendar': 'google-api',
      'telegram': 'telegram',
      'whatsapp': 'whatsapp',
    };

    return mapping[nodeType] || 'default';
  }

  /**
   * Determine if a node should be skipped based on branching logic
   */
  shouldSkipNode(nodeId, executionGraph, context) {
    const node = executionGraph.nodes[nodeId];

    // If no dependencies, don't skip (unless it's a trigger that wasn't fired, but that's handled elsewhere)
    if (node.dependencies.length === 0) {
      return false;
    }

    // Check if ANY required dependency path is active
    // A path is active if the source node executed successfully AND output to the connected handle
    const hasActiveDependency = node.inputs.some(input => {
      // Support both 'source' and 'sourceNodeId' formats for compatibility
      const sourceId = input.sourceNodeId || input.source;
      const sourceResult = context.getNodeResult(sourceId);

      // If source didn't execute, this path is dead
      if (!sourceResult) {
        return false;
      }

      // If source failed, check if it was allowed to continue
      if (!sourceResult.success) {
        const sourceNode = executionGraph.nodes[sourceId];
        if (!sourceNode?.data?.config?.continueOnError) {
          return false;
        }
      }

      // If source executed, check if it output to the specific handle connected to this node
      // Some nodes (like IfElse) only output to specific handles ('true' or 'false')
      if (sourceResult.outputHandle && sourceResult.outputHandle !== input.sourceHandle) {
        return false;
      }

      // Check the outputs map for branching nodes (IfElse, Switch)
      // If the source result has an outputs map, the connected handle must have non-null data
      if (input.sourceHandle && sourceResult.data && typeof sourceResult.data === 'object' && sourceResult.data.outputs) {
        const branchData = sourceResult.data.outputs[input.sourceHandle];
        if (branchData === null || branchData === undefined) {
          return false; // This branch was not taken
        }
      }

      return true;
    });

    // If no active dependencies, skip this node
    return !hasActiveDependency;
  }

  /**
   * Get or create node instance (legacy method - now uses NodePool service)
   * @deprecated Use nodePool.acquire() directly
   */
  getNodeInstance(id, type, config) {
    const NodeClass = NodeFactory.nodeClasses[type];
    if (!NodeClass) {
      return null;
    }
    return nodePool.acquire(type, config, NodeClass);
  }

  /**
   * Collect final workflow results
   */
  collectWorkflowResults(context) {
    const results = {
      nodeResults: {},
      finalOutputs: {},
      executionOrder: context.executionOrder,
      totalExecutionTime: 0,
    };

    // Collect all node results
    for (const [nodeId, result] of context.nodeResults) {
      results.nodeResults[nodeId] = result;
      results.totalExecutionTime += context.getNodeExecutionTime(nodeId);
    }

    // Identify final output nodes (nodes with no dependents)
    const finalNodes = context.executionOrder.filter(nodeId => {
      const result = context.getNodeResult(nodeId);
      return result && result.success;
    });

    // Get outputs from final nodes
    finalNodes.forEach(nodeId => {
      const result = context.getNodeResult(nodeId);
      if (result && result.success) {
        results.finalOutputs[nodeId] = result.data;
      }
    });

    return results;
  }

  /**
   * Determine if execution should stop on node error
   */
  shouldStopOnError(nodeId, executionGraph) {
    const nodeConfig = executionGraph.nodes[nodeId];

    // Check if node has error handling configuration
    if (nodeConfig.data?.config?.continueOnError) {
      return false;
    }

    // Check if this is a critical path node
    if (nodeConfig.data?.config?.critical !== false) {
      return true;
    }

    return true; // Default: stop on error
  }

  /**
   * Save execution state to database (Checkpointing)
   */
  async saveCheckpoint(context) {
    const supabase = require('../config/supabase');
    try {
      const state = context.toJSON();
      const circuitBreaker = require('./CircuitBreakerService');

      await circuitBreaker.execute('system-db', async () => {
        const { error } = await supabase
          .from('executions')
          .update({
            state: state,
            status: context.status,
            updated_at: new Date().toISOString(),
          })
          .eq('id', context.executionId);

        if (error) throw error;
      }, {
        fallback: async () => {
          this.logger.debug(`Skipped checkpoint for ${context.executionId} (offline/circuit open)`);
          return null;
        },
      });

      this.logger.log(`Checkpoint saved for execution: ${context.executionId}`);
    } catch (error) {
      this.logger.error(`Failed to save checkpoint for execution: ${context.executionId}`, error);
      // Don't throw, just log. Failure to save checkpoint shouldn't crash the workflow.
    }
  }

  /**
   * Load execution state from database
   */
  async loadExecutionState(executionId) {
    const supabase = require('../config/supabase');
    const { data: row, error } = await supabase
      .from('executions')
      .select('state')
      .eq('id', executionId)
      .single();

    if (error) throw error;
    if (!row || !row.state) {
      return null;
    }

    const state = typeof row.state === 'string' ? JSON.parse(row.state) : row.state;
    const context = ExecutionContext.fromJSON(state);
    // Do not add to activeExecutions here, it's handled by executeWorkflow
    return context;
  }

  async ensureExecutionRecord(context, workflow) {
    const supabase = require('../config/supabase');

    try {
      const startedAt = new Date(context.startTime).toISOString();
      const { error } = await supabase
        .from('executions')
        .upsert([{
          id: context.executionId,
          workflow_id: workflow.id,
          status: context.status,
          started_at: startedAt,
          updated_at: new Date().toISOString(),
        }], {
          onConflict: 'id',
        });

      if (error) {
        throw error;
      }
    } catch (error) {
      this.logger.warn('Failed to ensure execution record', {
        executionId: context.executionId,
        workflowId: workflow.id,
        error: error.message,
      });
    }
  }

  async persistExecutionResult(context, workflow, status) {
    const supabase = require('../config/supabase');

    try {
      const completedAt = new Date().toISOString();
      const { error } = await supabase
        .from('executions')
        .upsert([{
          id: context.executionId,
          workflow_id: workflow.id,
          status,
          logs: executionLogService.getLogs(context.executionId),
          state: context.toJSON(),
          started_at: new Date(context.startTime).toISOString(),
          completed_at: completedAt,
          updated_at: completedAt,
        }], {
          onConflict: 'id',
        });

      if (error) {
        throw error;
      }
    } catch (error) {
      this.logger.warn('Failed to persist execution result', {
        executionId: context.executionId,
        workflowId: workflow.id,
        status,
        error: error.message,
      });
    }
  }

  /**
   * Execute workflow in background using queue system
   * @param {Object} workflow - Workflow definition
   * @param {Object} options - Execution options
   * @returns {Promise<Object>} Job information
   */
  async executeBackground(workflow, options = {}) {
    const { userId = null, triggerData = null, priority = 'normal', executionId = null } = options;
    const queuedExecutionId = executionId || uuidv4();

    // Initialize queue service if not already done
    await QueueService.initialize();

    try {
      const supabase = require('../config/supabase');
      const queuedAt = new Date().toISOString();
      const { error } = await supabase
        .from('executions')
        .upsert([{
          id: queuedExecutionId,
          workflow_id: workflow.id,
          status: 'queued',
          started_at: queuedAt,
          updated_at: queuedAt,
        }], {
          onConflict: 'id',
        });

      if (error) {
        throw error;
      }
    } catch (error) {
      this.logger.warn('Failed to create queued execution record', {
        workflowId: workflow.id,
        executionId: queuedExecutionId,
        error: error.message,
      });
    }

    this.logger.log('Queueing workflow for background execution', {
      workflowId: workflow.id,
      priority,
      executionId: queuedExecutionId,
    });

    // Add job to queue
    const job = await QueueService.addJob('workflow-execution', {
      workflow,
      userId,
      executionId: queuedExecutionId,
      triggerData,
    }, {
      priority,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });

    return {
      success: true,
      jobId: job.id,
      executionId: queuedExecutionId,
      message: 'Workflow queued for execution',
    };
  }

  /**
   * Resume a paused or failed execution
   */
  async resumeExecution(executionId, workflow) {
    return this.executeWorkflow(workflow, {
      resumeExecutionId: executionId,
    });
  }

  /**
   * Get execution status for a running workflow
   */
  getExecutionStatus(executionId) {
    const context = this.activeExecutions.get(executionId);
    if (!context) {
      return null;
    }

    return {
      executionId,
      status: context.status,
      currentNode: context.currentNodeId,
      nodesExecuted: context.executionOrder.length,
      errors: context.errors.length,
      warnings: context.warnings.length,
      startTime: context.startTime,
      nodeResults: Object.fromEntries(
        Array.from(context.nodeResults.entries()).map(([nodeId, result]) => [
          nodeId,
          {
            success: result.success,
            executionTime: result.executionTime,
            hasData: !!result.data,
            error: result.error,
          },
        ]),
      ),
    };
  }

  /**
   * Cancel a running execution
   */
  async cancelExecution(executionId) {
    const context = this.activeExecutions.get(executionId);
    const cancellationToken = this.cancellationTokens.get(executionId);

    if (!context) {
      return false;
    }

    // Set cancellation token to stop execution loop
    if (cancellationToken) {
      cancellationToken.cancelled = true;
    }

    context.setStatus('cancelled');
    await this.saveCheckpoint(context);

    this.logger.log(`Execution cancelled: ${executionId}`);

    return true;
  }

  /**
   * Get all active executions
   */
  getActiveExecutions() {
    return Array.from(this.activeExecutions.keys()).map(executionId =>
      this.getExecutionStatus(executionId),
    );
  }

  // Get execution metrics (includes cache and pool stats)
  getExecutionMetrics() {
    return this.executionMetrics.getMetrics();
  }

  // Clear node pool (for memory management)
  clearNodePool() {
    nodePool.clear();
  }

  // Clear cache
  clearCache() {
    cacheService.clear();
  }

  // Invalidate cache for a specific workflow
  invalidateWorkflowCache(workflowId) {
    cacheService.invalidateWorkflow(workflowId);
  }

  // Warmup node pools for common node types
  async warmupPools() {
    const commonTypes = ['http-request', 'if-else', 'merge', 'switch'];
    await nodePool.warmup(commonTypes, NodeFactory);
  }

  // Get detailed engine status
  getEngineStatus() {
    return {
      activeExecutions: this.activeExecutions.size,
      executionIds: Array.from(this.activeExecutions.keys()),
      metrics: this.getExecutionMetrics(),
      cacheStats: cacheService.getStats(),
      poolStats: nodePool.getStats(),
      circuitBreakers: circuitBreakerService.getAllStatus(),
      errorMetrics: errorHandlingService.getErrorMetrics(),
    };
  }

  /**
   * Send execution notifications based on user settings
   * @param {string} userId - User ID
   * @param {Object} execution - Execution details
   */
  async sendExecutionNotifications(userId, execution) {
    if (!userId) return;

    try {
      // Get user notification settings
      const supabase = require('../config/supabase');
      const { data: settings } = await supabase
        .from('user_settings')
        .select('notification_preferences')
        .eq('user_id', userId)
        .single();

      const notificationSettings = settings?.notification_preferences;
      if (!notificationSettings) return;

      // Send notifications
      await notificationService.notifyExecutionComplete(execution, notificationSettings);
    } catch (error) {
      // Don't fail execution if notifications fail
      this.logger.warn('Failed to send execution notifications', { error: error.message });
    }
  }

  // Shutdown engine gracefully
  async shutdown() {
    this.logger.log('Shutting down DataFlowEngine...');

    // Cancel all active executions
    for (const executionId of this.activeExecutions.keys()) {
      await this.cancelExecution(executionId);
    }

    // Cleanup services
    nodePool.shutdown();
    cacheService.shutdown();

    this.logger.log('DataFlowEngine shutdown complete');
  }
}

module.exports = DataFlowEngine;
