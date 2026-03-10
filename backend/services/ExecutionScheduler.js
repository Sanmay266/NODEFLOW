/**
 * ExecutionScheduler
 * Manages complex workflow scheduling with cron, conditions, and priorities
 */

const cron = require('node-cron');
const supabase = require('../config/supabase');
const { SecureLogger } = require('../utils/securityUtils');

class ExecutionScheduler {
  constructor() {
    this.logger = new SecureLogger('ExecutionScheduler');
    this.scheduledJobs = new Map();
    this.isRunning = false;

    this.supabase = supabase;
  }

  /**
   * Start the scheduler
   */
  async start() {
    if (this.isRunning) return;

    this.isRunning = true;
    this.logger.log('Execution scheduler started');

    // Load and schedule all active schedules
    await this.loadSchedules();

    // Check for schedules every minute
    this.checkInterval = setInterval(() => {
      this.checkSchedules();
    }, 60000);
    this.checkInterval.unref?.();
  }

  /**
   * Stop the scheduler
   */
  stop() {
    this.isRunning = false;

    // Stop all cron jobs
    for (const [id, job] of this.scheduledJobs.entries()) {
      job.stop();
      this.scheduledJobs.delete(id);
    }

    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }

    this.logger.log('Execution scheduler stopped');
  }

  /**
   * Load all active schedules from database
   */
  async loadSchedules() {
    const { data: schedules, error } = await this.supabase
      .from('workflow_schedules')
      .select('*')
      .eq('is_active', true);

    if (error) {
      this.logger.error('Failed to load schedules', { error: error.message });
      return;
    }

    for (const schedule of schedules) {
      this.scheduleWorkflow(schedule);
    }

    this.logger.log(`Loaded ${schedules.length} active schedules`);
  }

  /**
   * Schedule a workflow
   */
  scheduleWorkflow(schedule) {
    // Validate cron expression
    if (!cron.validate(schedule.cron_expression)) {
      this.logger.error('Invalid cron expression', {
        scheduleId: schedule.id,
        cron: schedule.cron_expression,
      });
      return;
    }

    // Check if already scheduled
    if (this.scheduledJobs.has(schedule.id)) {
      this.scheduledJobs.get(schedule.id).stop();
    }

    // Create cron job
    const job = cron.schedule(schedule.cron_expression, async () => {
      await this.executeScheduledWorkflow(schedule);
    }, {
      scheduled: true,
      timezone: schedule.timezone || 'UTC',
    });

    this.scheduledJobs.set(schedule.id, job);

    this.logger.log('Workflow scheduled', {
      scheduleId: schedule.id,
      workflowId: schedule.workflow_id,
      cron: schedule.cron_expression,
    });
  }

  /**
   * Execute a scheduled workflow
   */
  async executeScheduledWorkflow(schedule) {
    try {
      // Check if schedule is still valid
      if (!await this.isScheduleValid(schedule)) {
        this.logger.log('Schedule no longer valid', { scheduleId: schedule.id });
        this.unscheduleWorkflow(schedule.id);
        return;
      }

      // Check conditions
      if (schedule.conditions && !await this.checkConditions(schedule.conditions)) {
        this.logger.log('Schedule conditions not met', { scheduleId: schedule.id });
        return;
      }

      // Execute workflow
      const DataFlowEngine = require('./DataFlowEngine');
      const Workflow = require('../models/Workflow');

      const workflow = await Workflow.findById(schedule.workflow_id);
      if (!workflow) {
        this.logger.error('Workflow not found', { workflowId: schedule.workflow_id });
        return;
      }

      const engine = new DataFlowEngine();
      const result = await engine.executeWorkflow(workflow, {
        triggerData: {
          type: 'schedule',
          scheduleId: schedule.id,
          scheduleName: schedule.name,
          triggeredAt: new Date().toISOString(),
        },
        priority: 5, // Default priority for scheduled executions
        metadata: {
          source: 'scheduler',
          scheduleId: schedule.id,
        },
      });

      // Update schedule stats
      await this.updateScheduleStats(schedule.id, result.success);

      this.logger.log('Scheduled workflow executed', {
        scheduleId: schedule.id,
        workflowId: schedule.workflow_id,
        success: result.success,
      });

    } catch (error) {
      this.logger.error('Scheduled execution failed', {
        scheduleId: schedule.id,
        error: error.message,
      });
    }
  }

  /**
   * Check if schedule is still valid
   */
  async isScheduleValid(schedule) {
    const now = new Date();

    // Check start date
    if (schedule.start_date && new Date(schedule.start_date) > now) {
      return false;
    }

    // Check end date
    if (schedule.end_date && new Date(schedule.end_date) < now) {
      return false;
    }

    // Check max executions
    if (schedule.max_executions && schedule.execution_count >= schedule.max_executions) {
      return false;
    }

    return true;
  }

  /**
   * Check schedule conditions
   */
  async checkConditions(conditions) {
    if (!conditions || typeof conditions !== 'object') {
      return true;
    }

    // Example conditions:
    // { "dayOfWeek": [1,2,3,4,5], "hour": { "min": 9, "max": 17 } }

    const now = new Date();

    // Day of week check (0 = Sunday, 6 = Saturday)
    if (conditions.dayOfWeek && Array.isArray(conditions.dayOfWeek)) {
      if (!conditions.dayOfWeek.includes(now.getDay())) {
        return false;
      }
    }

    // Hour range check
    if (conditions.hour) {
      const hour = now.getHours();
      if (conditions.hour.min !== undefined && hour < conditions.hour.min) {
        return false;
      }
      if (conditions.hour.max !== undefined && hour > conditions.hour.max) {
        return false;
      }
    }

    // Date range check
    if (conditions.dateRange) {
      const date = now.getDate();
      if (conditions.dateRange.min && date < conditions.dateRange.min) {
        return false;
      }
      if (conditions.dateRange.max && date > conditions.dateRange.max) {
        return false;
      }
    }

    return true;
  }

  /**
   * Update schedule statistics
   */
  async updateScheduleStats(scheduleId, success) {
    try {
      // First fetch current execution_count since Supabase JS client doesn't support raw SQL increments
      const { data: current, error: fetchError } = await this.supabase
        .from('workflow_schedules')
        .select('execution_count')
        .eq('id', scheduleId)
        .single();

      if (fetchError) {
        this.logger.error('Failed to fetch schedule for stats update', { error: fetchError.message });
        return;
      }

      const { error } = await this.supabase
        .from('workflow_schedules')
        .update({
          execution_count: (current?.execution_count || 0) + 1,
          last_execution: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', scheduleId);

      if (error) {
        this.logger.error('Failed to update schedule stats', { error: error.message });
      }
    } catch (err) {
      this.logger.error('Failed to update schedule stats', { error: err.message });
    }
  }

  /**
   * Create a new schedule
   */
  async createSchedule(workflowId, userId, scheduleConfig) {
    const {
      name,
      cronExpression,
      timezone = 'UTC',
      isActive = true,
      maxExecutions = null,
    } = scheduleConfig;

    // Validate cron expression
    if (!cron.validate(cronExpression)) {
      throw new Error('Invalid cron expression');
    }

    const { data, error } = await this.supabase
      .from('workflow_schedules')
      .insert({
        workflow_id: workflowId,
        user_id: userId,
        name,
        cron_expression: cronExpression,
        timezone,
        is_active: isActive,
        max_executions: maxExecutions,
      })
      .select()
      .single();

    if (error) throw error;

    if (isActive) {
      this.scheduleWorkflow(data);
    }

    this.logger.log('Schedule created', { scheduleId: data.id, workflowId });
    return data;
  }

  /**
   * Update a schedule
   */
  async updateSchedule(scheduleId, updates) {
    const { data, error } = await this.supabase
      .from('workflow_schedules')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', scheduleId)
      .select()
      .single();

    if (error) throw error;

    // Reschedule
    if (data.is_active) {
      this.scheduleWorkflow(data);
    } else {
      this.unscheduleWorkflow(scheduleId);
    }

    this.logger.log('Schedule updated', { scheduleId });
    return data;
  }

  /**
   * Delete a schedule
   */
  async deleteSchedule(scheduleId) {
    this.unscheduleWorkflow(scheduleId);

    const { error } = await this.supabase
      .from('workflow_schedules')
      .delete()
      .eq('id', scheduleId);

    if (error) throw error;

    this.logger.log('Schedule deleted', { scheduleId });
    return { success: true };
  }

  /**
   * Unschedule a workflow
   */
  unscheduleWorkflow(scheduleId) {
    const job = this.scheduledJobs.get(scheduleId);
    if (job) {
      job.stop();
      this.scheduledJobs.delete(scheduleId);
      this.logger.log('Workflow unscheduled', { scheduleId });
    }
  }

  /**
   * Get schedules for a workflow
   */
  async getWorkflowSchedules(workflowId) {
    const { data, error } = await this.supabase
      .from('workflow_schedules')
      .select('*')
      .eq('workflow_id', workflowId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Check schedules manually (called by interval)
   */
  async checkSchedules() {
    // This is a backup check in case cron jobs miss
    // Normally cron handles execution
  }

  /**
   * Get scheduler status
   */
  getStatus() {
    return {
      running: this.isRunning,
      activeSchedules: this.scheduledJobs.size,
      schedules: Array.from(this.scheduledJobs.keys()),
    };
  }
}

module.exports = new ExecutionScheduler();
