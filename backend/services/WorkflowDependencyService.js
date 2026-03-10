/**
 * WorkflowDependencyService
 * Manages workflow execution dependencies (trigger workflow B after A completes)
 */

const supabase = require('../config/supabase');
const { SecureLogger } = require('../utils/securityUtils');
const EventEmitter = require('events');

class WorkflowDependencyService extends EventEmitter {
  constructor() {
    super();
    this.logger = new SecureLogger('WorkflowDependencyService');
    this.pendingDependencies = new Map(); // executionId -> [dependent executions]

    this.supabase = supabase;
  }

  /**
   * Add a workflow dependency
   */
  async addDependency(workflowId, dependsOnWorkflowId, options = {}) {
    const {
      dependencyType = 'success', // success, completion, failure
      waitForCompletion = true,
      timeoutSeconds = null,
      enabled = true,
    } = options;

    // Validate no circular dependencies
    if (await this.hasCircularDependency(workflowId, dependsOnWorkflowId)) {
      throw new Error('Circular dependency detected');
    }

    const { data, error } = await this.supabase
      .from('workflow_dependencies')
      .insert({
        workflow_id: workflowId,
        depends_on_workflow_id: dependsOnWorkflowId,
        dependency_type: dependencyType,
        wait_for_completion: waitForCompletion,
        timeout_seconds: timeoutSeconds,
        enabled,
      })
      .select()
      .single();

    if (error) throw error;

    this.logger.log('Dependency added', { workflowId, dependsOnWorkflowId, dependencyType });
    return data;
  }

  /**
   * Remove a workflow dependency
   */
  async removeDependency(dependencyId) {
    const { error } = await this.supabase
      .from('workflow_dependencies')
      .delete()
      .eq('id', dependencyId);

    if (error) throw error;

    this.logger.log('Dependency removed', { dependencyId });
    return { success: true };
  }

  /**
   * Get dependencies for a workflow
   */
  async getWorkflowDependencies(workflowId) {
    const { data, error } = await this.supabase
      .from('workflow_dependencies')
      .select('*')
      .eq('workflow_id', workflowId)
      .eq('enabled', true);

    if (error) throw error;
    return data;
  }

  /**
   * Get workflows that depend on this workflow
   */
  async getDependentWorkflows(workflowId) {
    const { data, error } = await this.supabase
      .from('workflow_dependencies')
      .select('*')
      .eq('depends_on_workflow_id', workflowId)
      .eq('enabled', true);

    if (error) throw error;
    return data;
  }

  /**
   * Check if workflow can execute (all dependencies satisfied)
   */
  async canExecute(workflowId, userId) {
    const dependencies = await this.getWorkflowDependencies(workflowId);

    if (dependencies.length === 0) {
      return { allowed: true, waitingFor: [] };
    }

    const waitingFor = [];

    for (const dep of dependencies) {
      const satisfied = await this.isDependencySatisfied(dep, userId);
      if (!satisfied) {
        waitingFor.push({
          workflowId: dep.depends_on_workflow_id,
          type: dep.dependency_type,
        });
      }
    }

    return {
      allowed: waitingFor.length === 0,
      waitingFor,
    };
  }

  /**
   * Check if a dependency is satisfied
   */
  async isDependencySatisfied(dependency, userId) {
    // Get the most recent execution of the dependency workflow
    const recentExecution = await this.getRecentExecution(
      dependency.depends_on_workflow_id,
      userId,
    );

    if (!recentExecution) {
      return false; // No execution yet
    }

    // Check based on dependency type
    switch (dependency.dependency_type) {
      case 'success':
        return recentExecution.status === 'completed';
      case 'completion':
        return ['completed', 'failed'].includes(recentExecution.status);
      case 'failure':
        return recentExecution.status === 'failed';
      default:
        return false;
    }
  }

  /**
   * Get recent execution for a workflow
   */
  async getRecentExecution(workflowId, userId) {
    const { data, error } = await this.supabase
      .from('executions')
      .select('*')
      .eq('workflow_id', workflowId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data;
  }

  /**
   * Track execution dependency
   */
  async trackExecutionDependency(executionId, dependsOnExecutionId) {
    const { data, error } = await this.supabase
      .from('execution_dependencies')
      .insert({
        execution_id: executionId,
        depends_on_execution_id: dependsOnExecutionId,
        dependency_status: 'waiting',
      })
      .select()
      .single();

    if (error) throw error;

    // Track in memory
    if (!this.pendingDependencies.has(dependsOnExecutionId)) {
      this.pendingDependencies.set(dependsOnExecutionId, []);
    }
    this.pendingDependencies.get(dependsOnExecutionId).push(executionId);

    return data;
  }

  /**
   * Handle execution completion (trigger dependent workflows)
   */
  async handleExecutionComplete(executionId, status, workflowId, userId) {
    // Get dependent workflows
    const dependentWorkflows = await this.getDependentWorkflows(workflowId);

    if (dependentWorkflows.length === 0) {
      return;
    }

    this.logger.log('Checking dependent workflows', {
      executionId,
      status,
      dependentCount: dependentWorkflows.length,
    });

    // Trigger dependent workflows based on dependency type
    for (const dep of dependentWorkflows) {
      const shouldTrigger = this.shouldTriggerDependent(dep.dependency_type, status);

      if (shouldTrigger) {
        await this.triggerDependentWorkflow(dep.workflow_id, userId, {
          triggeredBy: executionId,
          dependencyType: dep.dependency_type,
          parentWorkflowId: workflowId,
        });
      }
    }

    // Resolve pending dependencies
    const pending = this.pendingDependencies.get(executionId) || [];
    for (const dependentExecutionId of pending) {
      await this.resolveDependency(dependentExecutionId, executionId, status);
    }

    this.pendingDependencies.delete(executionId);
  }

  /**
   * Check if dependent should be triggered
   */
  shouldTriggerDependent(dependencyType, status) {
    switch (dependencyType) {
      case 'success':
        return status === 'completed';
      case 'completion':
        return ['completed', 'failed'].includes(status);
      case 'failure':
        return status === 'failed';
      default:
        return false;
    }
  }

  /**
   * Trigger a dependent workflow
   */
  async triggerDependentWorkflow(workflowId, userId, metadata = {}) {
    try {
      const DataFlowEngine = require('./DataFlowEngine');
      const Workflow = require('../models/Workflow');

      const workflow = await Workflow.findById(workflowId);
      if (!workflow) {
        this.logger.error('Dependent workflow not found', { workflowId });
        return;
      }

      const engine = new DataFlowEngine();
      const result = await engine.executeWorkflow(workflow, {
        triggerData: {
          type: 'dependency',
          ...metadata,
          triggeredAt: new Date().toISOString(),
        },
        userId,
        metadata: {
          source: 'dependency',
          ...metadata,
        },
      });

      this.logger.log('Dependent workflow triggered', {
        workflowId,
        success: result.success,
      });

      // Emit event
      this.emit('workflow:triggered', { workflowId, userId, metadata });

    } catch (error) {
      this.logger.error('Failed to trigger dependent workflow', {
        workflowId,
        error: error.message,
      });
    }
  }

  /**
   * Resolve a dependency
   */
  async resolveDependency(executionId, dependsOnExecutionId, status) {
    const dependencyStatus = status === 'completed' ? 'satisfied' : 'failed';

    const { error } = await this.supabase
      .from('execution_dependencies')
      .update({
        dependency_status: dependencyStatus,
        resolved_at: new Date().toISOString(),
      })
      .eq('execution_id', executionId)
      .eq('depends_on_execution_id', dependsOnExecutionId);

    if (error) {
      this.logger.error('Failed to resolve dependency', { error: error.message });
    }
  }

  /**
   * Check for circular dependencies
   */
  async hasCircularDependency(workflowId, dependsOnWorkflowId, visited = new Set()) {
    if (workflowId === dependsOnWorkflowId) {
      return true;
    }

    if (visited.has(dependsOnWorkflowId)) {
      return true;
    }

    visited.add(dependsOnWorkflowId);

    const dependencies = await this.getWorkflowDependencies(dependsOnWorkflowId);

    for (const dep of dependencies) {
      if (await this.hasCircularDependency(workflowId, dep.depends_on_workflow_id, visited)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get dependency graph for a workflow
   */
  async getDependencyGraph(workflowId) {
    const graph = {
      workflow: workflowId,
      dependencies: [],
      dependents: [],
    };

    // Get what this workflow depends on
    const dependencies = await this.getWorkflowDependencies(workflowId);
    for (const dep of dependencies) {
      graph.dependencies.push({
        workflowId: dep.depends_on_workflow_id,
        type: dep.dependency_type,
        enabled: dep.enabled,
      });
    }

    // Get what depends on this workflow
    const dependents = await this.getDependentWorkflows(workflowId);
    for (const dep of dependents) {
      graph.dependents.push({
        workflowId: dep.workflow_id,
        type: dep.dependency_type,
        enabled: dep.enabled,
      });
    }

    return graph;
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      pendingDependencies: this.pendingDependencies.size,
      dependencies: Array.from(this.pendingDependencies.entries()).map(([id, deps]) => ({
        executionId: id,
        dependentCount: deps.length,
      })),
    };
  }
}

module.exports = new WorkflowDependencyService();
