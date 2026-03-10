/**
 * QuotaService
 * Manages user execution quotas and limits
 */

const supabase = require('../config/supabase');
const { SecureLogger } = require('../utils/securityUtils');

class QuotaService {
  constructor() {
    this.logger = new SecureLogger('QuotaService');
    this.supabase = supabase;
  }

  /**
   * Check if user can execute workflow
   */
  async canExecute(userId) {
    await this.resetQuotasIfNeeded(userId);

    const dailyCheck = await this.checkQuota(userId, 'daily_executions');
    const concurrentCheck = await this.checkQuota(userId, 'concurrent_executions');

    return {
      allowed: dailyCheck.allowed && concurrentCheck.allowed,
      reasons: [
        ...(!dailyCheck.allowed ? ['Daily execution limit reached'] : []),
        ...(!concurrentCheck.allowed ? ['Concurrent execution limit reached'] : []),
      ],
      quotas: {
        daily: dailyCheck,
        concurrent: concurrentCheck,
      },
    };
  }

  /**
   * Check a specific quota
   */
  async checkQuota(userId, quotaType) {
    const { data, error } = await this.supabase
      .rpc('check_user_quota', {
        p_user_id: userId,
        p_quota_type: quotaType,
      });

    if (error) {
      this.logger.error('Quota check failed', { error: error.message });
      return { allowed: true, current: 0, limit: Infinity, remaining: Infinity };
    }

    // Get actual quota details
    const { data: quota } = await this.supabase
      .from('user_quotas')
      .select('*')
      .eq('user_id', userId)
      .eq('quota_type', quotaType)
      .single();

    if (!quota) {
      return { allowed: true, current: 0, limit: Infinity, remaining: Infinity };
    }

    return {
      allowed: data,
      current: quota.current_usage,
      limit: quota.limit_value,
      remaining: Math.max(0, quota.limit_value - quota.current_usage),
      resetAt: quota.reset_at,
    };
  }

  /**
   * Increment quota usage
   */
  async incrementQuota(userId, quotaType) {
    const { error } = await this.supabase
      .rpc('increment_quota_usage', {
        p_user_id: userId,
        p_quota_type: quotaType,
      });

    if (error) {
      this.logger.error('Failed to increment quota', { error: error.message });
    }
  }

  /**
   * Decrement quota usage
   */
  async decrementQuota(userId, quotaType) {
    const { error } = await this.supabase
      .rpc('decrement_quota_usage', {
        p_user_id: userId,
        p_quota_type: quotaType,
      });

    if (error) {
      this.logger.error('Failed to decrement quota', { error: error.message });
    }
  }

  /**
   * Reset quotas if needed (daily/monthly)
   */
  async resetQuotasIfNeeded(userId) {
    const { error } = await this.supabase
      .rpc('reset_quota_if_needed', {
        p_user_id: userId,
        p_quota_type: 'daily_executions',
      });

    if (error) {
      this.logger.error('Failed to reset daily quota', { error: error.message });
    }

    const { error: monthlyError } = await this.supabase
      .rpc('reset_quota_if_needed', {
        p_user_id: userId,
        p_quota_type: 'monthly_executions',
      });

    if (monthlyError) {
      this.logger.error('Failed to reset monthly quota', { error: monthlyError.message });
    }
  }

  /**
   * Get all quotas for a user
   */
  async getUserQuotas(userId) {
    const { data, error } = await this.supabase
      .from('user_quotas')
      .select('*')
      .eq('user_id', userId);

    if (error) throw error;

    return data;
  }

  /**
   * Set quota for user
   */
  async setQuota(userId, quotaType, limitValue, resetInterval = null) {
    const resetAt = resetInterval ? this.calculateResetTime(resetInterval) : null;

    const { error } = await this.supabase
      .from('user_quotas')
      .upsert({
        user_id: userId,
        quota_type: quotaType,
        limit_value: limitValue,
        reset_at: resetAt,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,quota_type',
      });

    if (error) throw error;

    this.logger.log('Quota set', { userId, quotaType, limitValue });
  }

  /**
   * Calculate reset time based on interval
   */
  calculateResetTime(interval) {
    const now = new Date();

    switch (interval) {
      case 'hourly':
        return new Date(now.getTime() + 60 * 60 * 1000);
      case 'daily':
        return new Date(now.getTime() + 24 * 60 * 60 * 1000);
      case 'weekly':
        return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      case 'monthly':
        const nextMonth = new Date(now);
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        return nextMonth;
      default:
        return null;
    }
  }

  /**
   * Get default quota for type
   */
  getDefaultQuota(quotaType) {
    const defaults = {
      daily_executions: { limit_value: 1000, current_usage: 0 },
      monthly_executions: { limit_value: 10000, current_usage: 0 },
      concurrent_executions: { limit_value: 10, current_usage: 0 },
      workflow_count: { limit_value: 100, current_usage: 0 },
    };

    return defaults[quotaType] || { limit_value: Infinity, current_usage: 0 };
  }

  /**
   * Get default quotas for user
   */
  getDefaultQuotas(userId) {
    return [
      {
        id: `${userId}:daily`,
        user_id: userId,
        quota_type: 'daily_executions',
        limit_value: 1000,
        current_usage: 0,
        reset_at: this.calculateResetTime('daily'),
      },
      {
        id: `${userId}:concurrent`,
        user_id: userId,
        quota_type: 'concurrent_executions',
        limit_value: 10,
        current_usage: 0,
        reset_at: null,
      },
      {
        id: `${userId}:workflows`,
        user_id: userId,
        quota_type: 'workflow_count',
        limit_value: 100,
        current_usage: 0,
        reset_at: null,
      },
    ];
  }

  /**
   * Track execution start (increment concurrent)
   */
  async trackExecutionStart(userId) {
    await this.incrementQuota(userId, 'daily_executions');
    await this.incrementQuota(userId, 'concurrent_executions');
  }

  /**
   * Track execution end (decrement concurrent)
   */
  async trackExecutionEnd(userId) {
    await this.decrementQuota(userId, 'concurrent_executions');
  }
}

module.exports = new QuotaService();
