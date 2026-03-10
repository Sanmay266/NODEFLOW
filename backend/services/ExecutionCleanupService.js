/**
 * ExecutionCleanupService
 * Handles automatic cleanup of old execution history based on retention policy
 */

const supabase = require('../config/supabase');
const { SecureLogger } = require('../utils/securityUtils');

class ExecutionCleanupService {
  constructor() {
    this.logger = new SecureLogger('ExecutionCleanupService');
    this.isRunning = false;
    this.cleanupInterval = null;

    this.supabase = supabase;
  }

  /**
   * Start the cleanup scheduler
   * Runs cleanup every hour
   */
  start() {
    if (this.isRunning) return;

    this.isRunning = true;
    this.logger.log('Execution cleanup service started');

    // Run cleanup every hour
    this.cleanupInterval = setInterval(() => {
      this.runCleanup();
    }, 60 * 60 * 1000); // 1 hour
    this.cleanupInterval.unref?.();

    // Run initial cleanup after 5 minutes
    const initialCleanupTimeout = setTimeout(() => this.runCleanup(), 5 * 60 * 1000);
    initialCleanupTimeout.unref?.();
  }

  /**
   * Stop the cleanup scheduler
   */
  stop() {
    this.isRunning = false;
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.logger.log('Execution cleanup service stopped');
  }

  /**
   * Run cleanup for all users based on their retention settings
   */
  async runCleanup() {
    this.logger.log('Starting execution cleanup run');

    try {      // Get all unique user settings for retention
      const { data: settings, error: settingsError } = await this.supabase
        .from('user_settings')
        .select('user_id, data_retention_days');

      if (settingsError) {
        this.logger.error('Failed to fetch user settings', { error: settingsError.message });
        return;
      }

      // Group users by retention days
      const retentionGroups = new Map();

      for (const setting of settings || []) {
        const retentionDays = setting.data_retention_days || 30;
        if (!retentionGroups.has(retentionDays)) {
          retentionGroups.set(retentionDays, []);
        }
        retentionGroups.get(retentionDays).push(setting.user_id);
      }

      // Run cleanup for each retention group
      let totalDeleted = 0;
      for (const [retentionDays, userIds] of retentionGroups) {
        const deleted = await this.cleanupForUsers(userIds, retentionDays);
        totalDeleted += deleted;
      }

      // Also cleanup for users without settings (use default 30 days)
      const defaultDeleted = await this.cleanupDefaultRetention();
      totalDeleted += defaultDeleted;

      this.logger.log('Execution cleanup completed', { totalDeleted });

    } catch (error) {
      this.logger.error('Execution cleanup failed', { error: error.message });
    }
  }

  /**
   * Cleanup executions for specific users with given retention
   */
  async cleanupForUsers(userIds, retentionDays) {
    if (!userIds || userIds.length === 0) return 0;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    try {
      // Get workflows for these users
      const { data: workflows, error: workflowError } = await this.supabase
        .from('workflows')
        .select('id')
        .in('user_id', userIds);

      if (workflowError || !workflows?.length) return 0;

      const workflowIds = workflows.map(w => w.id);

      // Delete old executions
      const { data: deleted, error: deleteError } = await this.supabase
        .from('executions')
        .delete()
        .in('workflow_id', workflowIds)
        .lt('started_at', cutoffDate.toISOString())
        .select('id');

      if (deleteError) {
        this.logger.error('Failed to delete executions', { error: deleteError.message });
        return 0;
      }

      const count = deleted?.length || 0;
      if (count > 0) {
        this.logger.log('Cleaned up executions', { count, retentionDays, userCount: userIds.length });
      }

      return count;

    } catch (error) {
      this.logger.error('Cleanup for users failed', { error: error.message });
      return 0;
    }
  }

  /**
   * Cleanup executions for users without custom settings (default 30 days)
   */
  async cleanupDefaultRetention() {
    const defaultRetentionDays = 30;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - defaultRetentionDays);

    try {
      // Get users with custom settings
      const { data: customSettings } = await this.supabase
        .from('user_settings')
        .select('user_id');

      const usersWithSettings = new Set((customSettings || []).map(s => s.user_id));

      // Get workflows for users without settings
      const { data: workflows } = await this.supabase
        .from('workflows')
        .select('id, user_id');

      const workflowsWithoutSettings = (workflows || [])
        .filter(w => !usersWithSettings.has(w.user_id))
        .map(w => w.id);

      if (workflowsWithoutSettings.length === 0) return 0;

      // Delete old executions
      const { data: deleted, error: deleteError } = await this.supabase
        .from('executions')
        .delete()
        .in('workflow_id', workflowsWithoutSettings)
        .lt('started_at', cutoffDate.toISOString())
        .select('id');

      if (deleteError) return 0;

      return deleted?.length || 0;

    } catch (error) {
      this.logger.error('Default cleanup failed', { error: error.message });
      return 0;
    }
  }

  /**
   * Manual cleanup for a specific user
   * @param {string} userId - User ID
   * @param {number} retentionDays - Days to retain (optional, uses user settings if not provided)
   */
  async cleanupForUser(userId, retentionDays = null) {
    try {
      // Get user's retention setting if not provided
      if (retentionDays === null) {
        const { data: settings } = await this.supabase
          .from('user_settings')
          .select('data_retention_days')
          .eq('user_id', userId)
          .single();

        retentionDays = settings?.data_retention_days || 30;
      }

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      // Get user's workflows
      const { data: workflows } = await this.supabase
        .from('workflows')
        .select('id')
        .eq('user_id', userId);

      if (!workflows?.length) {
        return { deleted: 0, message: 'No workflows found' };
      }

      const workflowIds = workflows.map(w => w.id);

      // Count executions to be deleted
      const { count: toDelete } = await this.supabase
        .from('executions')
        .select('id', { count: 'exact', head: true })
        .in('workflow_id', workflowIds)
        .lt('started_at', cutoffDate.toISOString());

      // Delete old executions
      const { error: deleteError } = await this.supabase
        .from('executions')
        .delete()
        .in('workflow_id', workflowIds)
        .lt('started_at', cutoffDate.toISOString());

      if (deleteError) {
        throw deleteError;
      }

      this.logger.log('Manual cleanup completed', { userId, deleted: toDelete, retentionDays });

      return {
        deleted: toDelete || 0,
        retentionDays,
        cutoffDate: cutoffDate.toISOString(),
        message: `Deleted ${toDelete || 0} executions older than ${retentionDays} days`,
      };

    } catch (error) {
      this.logger.error('Manual cleanup failed', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Get cleanup statistics for a user
   */
  async getCleanupStats(userId) {
    try {
      // Get user's retention setting
      const { data: settings } = await this.supabase
        .from('user_settings')
        .select('data_retention_days')
        .eq('user_id', userId)
        .single();

      const retentionDays = settings?.data_retention_days || 30;
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      // Get user's workflows
      const { data: workflows } = await this.supabase
        .from('workflows')
        .select('id')
        .eq('user_id', userId);

      if (!workflows?.length) {
        return {
          totalExecutions: 0,
          executionsToClean: 0,
          oldestExecution: null,
          storageUsed: '0 MB',
          retentionDays,
        };
      }

      const workflowIds = workflows.map(w => w.id);

      // Count total executions
      const { count: totalExecutions } = await this.supabase
        .from('executions')
        .select('id', { count: 'exact', head: true })
        .in('workflow_id', workflowIds);

      // Count executions to be cleaned
      const { count: executionsToClean } = await this.supabase
        .from('executions')
        .select('id', { count: 'exact', head: true })
        .in('workflow_id', workflowIds)
        .lt('started_at', cutoffDate.toISOString());

      // Get oldest execution
      const { data: oldest } = await this.supabase
        .from('executions')
        .select('started_at')
        .in('workflow_id', workflowIds)
        .order('started_at', { ascending: true })
        .limit(1)
        .single();

      return {
        totalExecutions: totalExecutions || 0,
        executionsToClean: executionsToClean || 0,
        oldestExecution: oldest?.started_at || null,
        retentionDays,
        cutoffDate: cutoffDate.toISOString(),
      };

    } catch (error) {
      this.logger.error('Failed to get cleanup stats', { userId, error: error.message });
      return {
        totalExecutions: 0,
        executionsToClean: 0,
        oldestExecution: null,
        error: error.message,
      };
    }
  }
}

module.exports = new ExecutionCleanupService();
