const cron = require('node-cron');
const { v4: uuidv4 } = require('uuid');
const DataFlowEngine = require('./DataFlowEngine');
const { SecureLogger } = require('../utils/securityUtils');


class SchedulerService {
  constructor() {
    this.logger = new SecureLogger('SchedulerService');
    this.engine = new DataFlowEngine();
    this.scheduledTasks = new Map(); // scheduleId -> cronTask
    this.scheduleCache = new Map(); // userId -> schedules (in-memory cache for dev mode)
  }

  normalizeScheduleRecord(schedule) {
    return {
      ...schedule,
      enabled: schedule.is_active,
      execution_count: Number(schedule.execution_count || 0),
      next_execution: this.calculateNextExecution(schedule.cron_expression, schedule.timezone),
    };
  }

  buildCronExpressionFromNodeConfig(config = {}) {
    if (config.cronExpression && cron.validate(config.cronExpression)) {
      return config.cronExpression;
    }

    const interval = Math.max(parseInt(config.interval, 10) || 1, 1);
    const rule = config.rule || 'hours';

    switch (rule) {
      case 'minutes':
        return interval === 1 ? '* * * * *' : `*/${Math.min(interval, 59)} * * * *`;
      case 'days':
        return interval === 1 ? '0 0 * * *' : `0 0 */${Math.min(interval, 31)} * *`;
      case 'seconds':
        return '* * * * *';
      case 'hours':
      default:
        return interval === 1 ? '0 * * * *' : `0 */${Math.min(interval, 23)} * * *`;
    }
  }

  /**
   * Initialize scheduler
   */
  async initialize() {
    try {
      this.logger.log('Initializing SchedulerService...');

      // Load active schedules from DB
      const schedules = await this.loadActiveSchedules();

      // Schedule each task
      for (const schedule of schedules) {
        this.startScheduleTask(schedule);
      }

      // Start cleanup task (every hour)
      cron.schedule('0 * * * *', () => {
        this.cleanupOldExecutions();
      });

      this.logger.log(`SchedulerService initialized with ${this.scheduledTasks.size} active schedules`);
    } catch (error) {
      this.logger.error('Failed to initialize SchedulerService', error);
    }
  }

  /**
   * Load active schedules from database
   */
  async loadActiveSchedules() {
    const supabase = require('../config/supabase');

    // Join with workflows to check if workflow is active
    const { data, error } = await supabase
      .from('workflow_schedules')
      .select(`
        *,
        workflows!inner (
          is_active
        )
      `)
      .eq('is_active', true)
      .eq('workflows.is_active', true);

    if (error) {
      this.logger.error('Failed to load active schedules', error);
      return [];
    }

    return data.map(schedule => ({
      ...schedule,
      workflow_active: schedule.workflows.is_active,
    }));
  }

  /**
   * Schedule a workflow execution
   */
  scheduleWorkflow(schedule) {
    // Stop existing task if any
    if (this.scheduledTasks.has(schedule.id)) {
      this.scheduledTasks.get(schedule.id).stop();
    }

    if (!schedule.cron_expression) {
      this.logger.warn(`Invalid schedule: missing cron expression for schedule ${schedule.id}`);
      return;
    }

    try {
      const task = cron.schedule(schedule.cron_expression, async () => {
        this.logger.log(`Triggering scheduled workflow: ${schedule.workflow_id}`);

        try {
          // Fetch workflow definition
          const workflow = await this.getWorkflowDefinition(schedule.workflow_id);

          if (!workflow) {
            this.logger.warn(`Workflow not found for schedule: ${schedule.workflow_id}`);
            return;
          }

          // Execute workflow using background execution (creates DB record)
          const result = await this.engine.executeBackground(workflow, {
            userId: schedule.user_id || workflow.user_id || null,
            triggerData: {
              source: 'scheduler',
              scheduleId: schedule.id,
              timestamp: Date.now(),
            },
          });

          // Log execution result
          this.logger.log(`Scheduled execution queued: ${result.executionId}`, {
            jobId: result.jobId,
          });

        } catch (error) {
          this.logger.error(`Scheduled workflow execution failed: ${schedule.workflow_id}`, error);
        }
      });

      this.scheduledTasks.set(schedule.id, task);
      this.logger.log(`Scheduled workflow ${schedule.workflow_id} with expression: ${schedule.cron_expression}`);

    } catch (error) {
      this.logger.error(`Failed to schedule workflow ${schedule.workflow_id}`, error);
    }
  }

  /**
   * Remove a schedule
   */
  removeSchedule(scheduleId) {
    if (this.scheduledTasks.has(scheduleId)) {
      this.scheduledTasks.get(scheduleId).stop();
      this.scheduledTasks.delete(scheduleId);
      this.logger.log(`Removed schedule: ${scheduleId}`);
    }
  }

  /**
   * Get workflow definition from DB
   */
  async getWorkflowDefinition(workflowId) {
    const supabase = require('../config/supabase');

    const { data, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('id', workflowId)
      .single();

    if (error) {
      if (error.code !== 'PGRST116') {
        this.logger.error(`Failed to get workflow definition: ${workflowId}`, error);
      }
      return null;
    }

    try {
      return {
        id: data.id,
        user_id: data.user_id,
        name: data.name,
        nodes: typeof data.nodes === 'string' ? JSON.parse(data.nodes) : data.nodes || [],
        connections: typeof data.connections === 'string' ? JSON.parse(data.connections) : data.connections || [],
      };
    } catch (parseError) {
      throw parseError;
    }
  }

  /**
   * Cleanup old execution records
   */
  async cleanupOldExecutions() {
    const retentionDays = 30;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
    const cutoffISO = cutoffDate.toISOString();

    this.logger.log(`Running cleanup for executions older than ${retentionDays} days`);

    try {
      const supabase = require('../config/supabase');
      const { error, count } = await supabase
        .from('executions')
        .delete({ count: 'exact' })
        .lt('started_at', cutoffISO)
        .in('status', ['completed', 'failed', 'cancelled']);

      if (error) {
        this.logger.error('Failed to cleanup old executions', error);
      } else {
        this.logger.log(`Cleaned up ${count || 0} old executions older than ${retentionDays} days`);
      }
    } catch (error) {
      this.logger.error('Error during execution cleanup', error);
    }
  }

  /**
   * Get schedules for a user
   */
  getSchedules(userId) {
    // Return cached schedules for the user, or empty array
    const userSchedules = this.scheduleCache.get(userId) || [];
    return userSchedules;
  }

  /**
   * Load schedules for a specific user from database
   */
  async loadUserSchedules(userId) {
    try {
      const supabase = require('../config/supabase');

      const { data, error } = await supabase
        .from('workflow_schedules')
        .select(`
          *,
          workflows (
            id,
            name,
            is_active
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        this.logger.error('Failed to load user schedules', error);
        return [];
      }

      const schedules = (data || []).map(schedule => ({
        ...schedule,
        workflow: schedule.workflows,
        enabled: schedule.is_active,
        execution_count: Number(schedule.execution_count || 0),
        next_execution: this.calculateNextExecution(schedule.cron_expression, schedule.timezone),
      }));

      // Cache the schedules
      this.scheduleCache.set(userId, schedules);

      return schedules;
    } catch (error) {
      this.logger.error('Error loading user schedules', error);
      return [];
    }
  }

  /**
   * Calculate next execution time from cron expression
   */
  calculateNextExecution(cronExpression, timezone = 'UTC') {
    try {
      if (!cronExpression || !cron.validate(cronExpression)) {
        return null;
      }

      // Simple calculation - get next occurrence
      const cronParser = require('cron-parser');
      const interval = cronParser.parseExpression(cronExpression, {
        tz: timezone,
      });
      return interval.next().toISOString();
    } catch (error) {
      // If cron-parser not available, return approximate next execution
      return new Date(Date.now() + 60000).toISOString();
    }
  }

  /**
   * Create or update a schedule
   */
  async createSchedule(scheduleData) {
    const {
      workflow_id,
      user_id,
      name,
      cron_expression,
      timezone = 'UTC',
      max_executions = null,
      is_active = true,
    } = scheduleData;

    // Validate cron expression
    if (!cron.validate(cron_expression)) {
      throw new Error('Invalid cron expression');
    }

    try {
      const supabase = require('../config/supabase');

      const newSchedule = {
        id: uuidv4(),
        workflow_id,
        user_id,
        name: name || 'Schedule for workflow',
        cron_expression,
        timezone,
        is_active,
        max_executions,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('workflow_schedules')
        .insert(newSchedule)
        .select()
        .single();

      if (error) {
        this.logger.error('Failed to create schedule', error);
        throw error;
      }

      // Start the cron task when enabled
      if (data.is_active) {
        this.startScheduleTask(data);
      }

      // Update cache
      await this.loadUserSchedules(user_id);

      return this.normalizeScheduleRecord(data);
    } catch (error) {
      this.logger.error('Error creating schedule', error);
      throw error;
    }
  }

  /**
   * Start a cron task for a schedule
   */
  startScheduleTask(schedule) {
    // Stop existing task if any
    if (this.scheduledTasks.has(schedule.id)) {
      this.scheduledTasks.get(schedule.id).stop();
    }

    if (!schedule.is_active || !schedule.cron_expression) {
      return;
    }

    try {
      const task = cron.schedule(schedule.cron_expression, async () => {
        this.logger.log(`Triggering scheduled workflow: ${schedule.workflow_id}`);

        try {
          // Check max executions before running (fetch fresh count from DB to avoid stale closure value)
          if (schedule.max_executions) {
            const supabaseClient = require('../config/supabase');
            const { data: freshSchedule } = await supabaseClient
              .from('workflow_schedules')
              .select('execution_count')
              .eq('id', schedule.id)
              .single();
            const executionCount = Number(freshSchedule?.execution_count || 0);
            if (executionCount >= schedule.max_executions) {
              this.logger.log(`Schedule ${schedule.id} reached max executions (${schedule.max_executions}), disabling`);
              await this.updateSchedule(schedule.id, { is_active: false });
              this.removeSchedule(schedule.id);
              return;
            }
          }

          const workflow = await this.getWorkflowDefinition(schedule.workflow_id);

          if (!workflow) {
            this.logger.warn(`Workflow not found for schedule: ${schedule.workflow_id}`);
            return;
          }

          await this.engine.executeBackground(workflow, {
            userId: schedule.user_id || workflow.user_id || null,
            triggerData: {
              source: 'scheduler',
              scheduleId: schedule.id,
              timestamp: Date.now(),
            },
          });

          // Update execution count
          await this.incrementExecutionCount(schedule.id);

        } catch (error) {
          this.logger.error(`Scheduled workflow execution failed: ${schedule.workflow_id}`, error);
        }
      }, {
        timezone: schedule.timezone || 'UTC',
      });

      this.scheduledTasks.set(schedule.id, task);
      this.logger.log(`Started schedule task: ${schedule.id}`);
    } catch (error) {
      this.logger.error(`Failed to start schedule task: ${schedule.id}`, error);
    }
  }

  /**
   * Increment execution count for a schedule
   */
  async incrementExecutionCount(scheduleId) {
    try {
      const supabase = require('../config/supabase');

      const { error } = await supabase.rpc('increment_schedule_execution_count', {
        p_schedule_id: scheduleId,
      });

      if (error) {
        this.logger.warn('Skipping execution count increment; schema or RPC is unavailable', {
          scheduleId,
          error: error.message,
        });
      }
    } catch (error) {
      this.logger.error('Failed to increment execution count', error);
    }
  }

  /**
   * Update a schedule
   */
  async updateSchedule(scheduleId, updates) {
    try {
      const supabase = require('../config/supabase');

      // Map frontend field names to database field names
      const dbUpdates = {
        updated_at: new Date().toISOString(),
      };

      if (updates.name !== undefined) dbUpdates.name = updates.name;
      if (updates.cron_expression !== undefined) dbUpdates.cron_expression = updates.cron_expression;
      if (updates.timezone !== undefined) dbUpdates.timezone = updates.timezone;
      if (updates.enabled !== undefined) dbUpdates.is_active = updates.enabled;
      if (updates.is_active !== undefined) dbUpdates.is_active = updates.is_active;
      if (updates.max_executions !== undefined) dbUpdates.max_executions = updates.max_executions;

      // Validate cron expression if provided
      if (dbUpdates.cron_expression && !cron.validate(dbUpdates.cron_expression)) {
        throw new Error('Invalid cron expression');
      }

      const { data, error } = await supabase
        .from('workflow_schedules')
        .update(dbUpdates)
        .eq('id', scheduleId)
        .select()
        .single();

      if (error) {
        this.logger.error('Failed to update schedule', error);
        throw error;
      }

      // Restart or stop the cron task based on enabled status
      if (data.is_active) {
        this.startScheduleTask(data);
      } else {
        this.removeSchedule(scheduleId);
      }

      return this.normalizeScheduleRecord(data);
    } catch (error) {
      this.logger.error('Error updating schedule', error);
      throw error;
    }
  }

  /**
   * Delete a schedule
   */
  async deleteSchedule(scheduleId) {
    try {
      const supabase = require('../config/supabase');

      // Stop the cron task
      this.removeSchedule(scheduleId);

      const { error } = await supabase
        .from('workflow_schedules')
        .delete()
        .eq('id', scheduleId);

      if (error) {
        this.logger.error('Failed to delete schedule', error);
        throw error;
      }

      return { success: true };
    } catch (error) {
      this.logger.error('Error deleting schedule', error);
      throw error;
    }
  }

  /**
   * Sync workflow schedules based on nodes.
   * Finds ScheduleTrigger nodes and ensures a corresponding schedule exists in the DB.
   */
  async syncWorkflowSchedules(workflowId, userId, nodes, workflowName) {
    try {
      if (!nodes || !Array.isArray(nodes)) return;

      const scheduleNodes = nodes.filter(n => [
        'schedule-trigger',
        'scheduleTrigger',
        'ScheduleTrigger',
      ].includes(n.type));
      const existingSchedules = await this.loadUserSchedules(userId);
      const workflowSchedules = existingSchedules.filter(s => s.workflow_id === workflowId);

      if (scheduleNodes.length === 0) {
        for (const schedule of workflowSchedules) {
          await this.deleteSchedule(schedule.id);
        }
        return;
      }

      for (let i = 0; i < scheduleNodes.length; i++) {
        const node = scheduleNodes[i];
        const config = node.data?.config || {};
        const cronExpression = this.buildCronExpressionFromNodeConfig(config);
        const timezone = config.timezone || 'UTC';
        const isEnabled = config.enabled !== false && config.is_active !== false;

        let scheduleData = {
          workflow_id: workflowId,
          user_id: userId,
          name: `${workflowName} - Schedule ${i + 1}`,
          cron_expression: cronExpression,
          timezone: timezone,
          is_active: isEnabled,
          max_executions: config.maxExecutions || null
        };

        if (i < workflowSchedules.length) {
          await this.updateSchedule(workflowSchedules[i].id, scheduleData);
        } else {
          await this.createSchedule(scheduleData);
        }
      }

      for (let i = scheduleNodes.length; i < workflowSchedules.length; i++) {
        await this.deleteSchedule(workflowSchedules[i].id);
      }

    } catch (error) {
      this.logger.error(`Failed to sync schedules for workflow ${workflowId}`, error);
    }
  }

  /**
   * Stop scheduler service (graceful shutdown)
   */
  async stop() {
    this.logger.log('Stopping SchedulerService...');

    // Stop all scheduled tasks
    for (const [scheduleId, task] of this.scheduledTasks.entries()) {
      try {
        task.stop();
        this.logger.log(`Stopped schedule: ${scheduleId}`);
      } catch (error) {
        this.logger.error(`Error stopping schedule ${scheduleId}`, error);
      }
    }

    this.scheduledTasks.clear();
    this.scheduleCache.clear();

    this.logger.log('SchedulerService stopped successfully');
  }
}

module.exports = new SchedulerService();
