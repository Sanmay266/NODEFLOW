/**
 * Settings Service
 * Handles user settings, API keys, sessions, and security features
 */

const supabase = require('../config/supabase');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const logger = require('../utils/logger');

class SettingsService {
  // ============================================================================
  // USER SETTINGS
  // ============================================================================

  /**
   * Get all settings for a user
   */
  async getSettings(userId) {
    try {
      // Get user profile data
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('id, email, display_name, timezone, language, avatar_url, created_at')
        .eq('id', userId)
        .single();

      if (userError) throw userError;

      // Get user settings
      let { data: settings, error: settingsError } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', userId)
        .single();

      // If no settings exist, create default settings
      if (settingsError?.code === 'PGRST116' || !settings) {
        settings = await this.createDefaultSettings(userId);
      } else if (settingsError) {
        throw settingsError;
      }

      // Combine user and settings data
      return {
        account: {
          displayName: user.display_name || user.email?.split('@')[0] || '',
          email: user.email,
          timezone: user.timezone || settings?.timezone || 'UTC',
          language: user.language || settings?.language || 'en',
          avatarUrl: user.avatar_url || '',
          createdAt: user.created_at,
        },
        workspace: {
          name: settings?.workspace_name || 'My Workspace',
          description: settings?.workspace_description || '',
          defaultTimeout: settings?.default_timeout || 30000,
          defaultRetryCount: settings?.default_retry_count || 3,
          defaultRetryDelay: settings?.default_retry_delay || 1000,
          maxConcurrentExecutions: settings?.max_concurrent_executions || 5,
          dataRetentionDays: settings?.data_retention_days || 30,
        },
        editor: settings?.editor_preferences || this.getDefaultEditorPreferences(),
        notifications: settings?.notification_preferences || this.getDefaultNotificationPreferences(),
        integrations: {
          connectedAccounts: [],
          webhookUrl: '',
          apiKeys: [],
        },
        security: {
          twoFactorEnabled: settings?.two_factor_enabled || false,
          sessionTimeout: settings?.session_timeout || 60,
          ipAllowlist: [],
          shareAnalytics: settings?.share_analytics ?? true,
        },
      };
    } catch (error) {
      logger.error('Failed to get settings', { userId, error: error.message });
      throw error;
    }
  }


  /**
   * Update user settings
   */
  async updateSettings(userId, settingsData) {
    try {
      const updates = {};
      const userUpdates = {};

      // Handle account settings (stored in users table)
      if (settingsData.account) {
        if (settingsData.account.displayName !== undefined) {
          userUpdates.display_name = settingsData.account.displayName;
        }
        if (settingsData.account.timezone !== undefined) {
          userUpdates.timezone = settingsData.account.timezone;
        }
        if (settingsData.account.language !== undefined) {
          userUpdates.language = settingsData.account.language;
        }
        if (settingsData.account.avatarUrl !== undefined) {
          userUpdates.avatar_url = settingsData.account.avatarUrl;
        }
      }

      // Update users table if needed
      if (Object.keys(userUpdates).length > 0) {
        const { error: userError } = await supabase
          .from('users')
          .update(userUpdates)
          .eq('id', userId);
        if (userError) throw userError;
      }

      // Handle workspace settings
      if (settingsData.workspace) {
        updates.workspace_name = settingsData.workspace.name;
        updates.workspace_description = settingsData.workspace.description;
        updates.default_timeout = settingsData.workspace.defaultTimeout;
        updates.default_retry_count = settingsData.workspace.defaultRetryCount;
        updates.default_retry_delay = settingsData.workspace.defaultRetryDelay;
        updates.max_concurrent_executions = settingsData.workspace.maxConcurrentExecutions;
        updates.data_retention_days = settingsData.workspace.dataRetentionDays;
      }

      // Handle editor preferences
      if (settingsData.editor) {
        updates.editor_preferences = settingsData.editor;
      }

      // Handle notification preferences
      if (settingsData.notifications) {
        updates.notification_preferences = settingsData.notifications;
      }

      // Handle security settings
      if (settingsData.security) {
        if (settingsData.security.sessionTimeout !== undefined) {
          updates.session_timeout = settingsData.security.sessionTimeout;
        }
        if (settingsData.security.shareAnalytics !== undefined) {
          updates.share_analytics = settingsData.security.shareAnalytics;
        }
      }

      // Update or insert settings
      if (Object.keys(updates).length > 0) {
        updates.updated_at = new Date().toISOString();

        const { error } = await supabase
          .from('user_settings')
          .upsert({ user_id: userId, ...updates }, { onConflict: 'user_id' });

        if (error) throw error;
      }

      // Return updated settings
      return await this.getSettings(userId);
    } catch (error) {
      logger.error('Failed to update settings', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Create default settings for a new user
   */
  async createDefaultSettings(userId) {
    const defaultSettings = {
      user_id: userId,
      workspace_name: 'My Workspace',
      workspace_description: '',
      default_timeout: 30000,
      default_retry_count: 3,
      default_retry_delay: 1000,
      max_concurrent_executions: 5,
      data_retention_days: 30,
      editor_preferences: this.getDefaultEditorPreferences(),
      notification_preferences: this.getDefaultNotificationPreferences(),
      two_factor_enabled: false,
      session_timeout: 60,
      share_analytics: true,
    };

    const { data, error } = await supabase
      .from('user_settings')
      .insert(defaultSettings)
      .select()
      .single();

    if (error && error.code !== '23505') { // Ignore duplicate key error
      logger.error('Failed to create default settings', { userId, error: error.message });
      throw error;
    }

    return data || defaultSettings;
  }

  getDefaultEditorPreferences() {
    return {
      gridSnap: true,
      gridSize: 20,
      autoLayout: false,
      defaultZoom: 1.0,
      minimap: true,
      autoSave: true,
      autoSaveInterval: 30,
      codeEditorTheme: 'vs-dark',
      showNodeIds: false,
      animateConnections: true,
      darkMode: false,
    };
  }

  getDefaultNotificationPreferences() {
    return {
      emailEnabled: true,
      inAppEnabled: true,
      executionFailures: true,
      executionSuccess: false,
      weeklyDigest: false,
      slackWebhook: '',
      discordWebhook: '',
    };
  }

  // ============================================================================
  // PASSWORD MANAGEMENT
  // ============================================================================

  /**
   * Change user password
   */
  async changePassword(userId, currentPassword, newPassword) {
    try {
      // Get current password hash
      const { data: user, error: fetchError } = await supabase
        .from('users')
        .select('password')
        .eq('id', userId)
        .single();

      if (fetchError) throw fetchError;

      // Verify current password
      const isValid = await bcrypt.compare(currentPassword, user.password);
      if (!isValid) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      const { error: updateError } = await supabase
        .from('users')
        .update({ password: hashedPassword })
        .eq('id', userId);

      if (updateError) throw updateError;

      // Log the password change
      await this.logAuditEvent(userId, 'password_changed', 'user', userId);

      return { success: true, message: 'Password changed successfully' };
    } catch (error) {
      logger.error('Failed to change password', { userId, error: error.message });
      throw error;
    }
  }


  // ============================================================================
  // API KEYS
  // ============================================================================

  /**
   * Generate a new API key
   */
  async generateApiKey(userId, name) {
    try {
      // Generate a secure random key
      const rawKey = `nf_${crypto.randomBytes(32).toString('hex')}`;
      const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
      const keyPrefix = rawKey.substring(0, 10) + '...';

      const { data, error } = await supabase
        .from('api_keys')
        .insert({
          user_id: userId,
          name,
          key_hash: keyHash,
          key_prefix: keyPrefix,
          is_active: true,
        })
        .select('id, name, key_prefix, created_at')
        .single();

      if (error) throw error;

      await this.logAuditEvent(userId, 'api_key_created', 'api_key', data.id);

      // Return the raw key only once - it won't be retrievable again
      return {
        ...data,
        key: rawKey, // Only returned on creation
      };
    } catch (error) {
      logger.error('Failed to generate API key', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * List all API keys for a user
   */
  async listApiKeys(userId) {
    try {
      const { data, error } = await supabase
        .from('api_keys')
        .select('id, name, key_prefix, created_at, last_used_at, is_active')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Failed to list API keys', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Revoke an API key
   */
  async revokeApiKey(userId, keyId) {
    try {
      const { error } = await supabase
        .from('api_keys')
        .update({ is_active: false })
        .eq('id', keyId)
        .eq('user_id', userId);

      if (error) throw error;

      await this.logAuditEvent(userId, 'api_key_revoked', 'api_key', keyId);
      return { success: true };
    } catch (error) {
      logger.error('Failed to revoke API key', { userId, keyId, error: error.message });
      throw error;
    }
  }

  /**
   * Validate an API key and return the user
   */
  async validateApiKey(apiKey) {
    try {
      const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

      const { data, error } = await supabase
        .from('api_keys')
        .select('id, user_id, is_active')
        .eq('key_hash', keyHash)
        .eq('is_active', true)
        .single();

      if (error || !data) return null;

      // Update last used timestamp
      await supabase
        .from('api_keys')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', data.id);

      return data;
    } catch (error) {
      logger.error('Failed to validate API key', { error: error.message });
      return null;
    }
  }

  // ============================================================================
  // SESSIONS
  // ============================================================================

  /**
   * Get active sessions for a user
   */
  async getSessions(userId) {
    try {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('id, device_info, ip_address, location, last_activity, created_at')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('last_activity', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Failed to get sessions', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Revoke a specific session
   */
  async revokeSession(userId, sessionId) {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .update({ is_active: false })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (error) throw error;

      await this.logAuditEvent(userId, 'session_revoked', 'session', sessionId);
      return { success: true };
    } catch (error) {
      logger.error('Failed to revoke session', { userId, sessionId, error: error.message });
      throw error;
    }
  }

  /**
   * Revoke all sessions except current
   */
  async revokeAllSessions(userId, currentSessionId) {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .update({ is_active: false })
        .eq('user_id', userId)
        .neq('id', currentSessionId);

      if (error) throw error;

      await this.logAuditEvent(userId, 'all_sessions_revoked', 'user', userId);
      return { success: true };
    } catch (error) {
      logger.error('Failed to revoke all sessions', { userId, error: error.message });
      throw error;
    }
  }


  // ============================================================================
  // IP ALLOWLIST
  // ============================================================================

  /**
   * Get IP allowlist for a user
   */
  async getIpAllowlist(userId) {
    try {
      const { data, error } = await supabase
        .from('ip_allowlist')
        .select('id, ip_address, description, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Failed to get IP allowlist', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Add IP to allowlist
   */
  async addIpToAllowlist(userId, ipAddress, description = '') {
    try {
      const { data, error } = await supabase
        .from('ip_allowlist')
        .insert({ user_id: userId, ip_address: ipAddress, description })
        .select()
        .single();

      if (error) throw error;

      await this.logAuditEvent(userId, 'ip_added_to_allowlist', 'ip_allowlist', data.id);
      return data;
    } catch (error) {
      logger.error('Failed to add IP to allowlist', { userId, ipAddress, error: error.message });
      throw error;
    }
  }

  /**
   * Remove IP from allowlist
   */
  async removeIpFromAllowlist(userId, ipId) {
    try {
      const { error } = await supabase
        .from('ip_allowlist')
        .delete()
        .eq('id', ipId)
        .eq('user_id', userId);

      if (error) throw error;

      await this.logAuditEvent(userId, 'ip_removed_from_allowlist', 'ip_allowlist', ipId);
      return { success: true };
    } catch (error) {
      logger.error('Failed to remove IP from allowlist', { userId, ipId, error: error.message });
      throw error;
    }
  }

  // ============================================================================
  // AUDIT LOGS
  // ============================================================================

  /**
   * Get audit logs for a user
   */
  async getAuditLogs(userId, options = {}) {
    try {
      const { limit = 50, offset = 0 } = options;

      let result = await supabase
        .from('audit_logs')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (result.error && result.error.message?.includes('created_at')) {
        result = await supabase
          .from('audit_logs')
          .select('*', { count: 'exact' })
          .eq('user_id', userId)
          .order('timestamp', { ascending: false })
          .range(offset, offset + limit - 1);
      }

      if (result.error) throw result.error;
      return { logs: result.data || [], total: result.count };
    } catch (error) {
      logger.error('Failed to get audit logs', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Log an audit event
   */
  async logAuditEvent(userId, action, resourceType, resourceId, metadata = {}, status = 'success') {
    try {
      await supabase
        .from('audit_logs')
        .insert({
          user_id: userId,
          action,
          event_type: `settings.${action}`,
          resource: resourceType,
          resource_id: resourceId,
          metadata,
          success: status === 'success',
        });
    } catch (error) {
      logger.error('Failed to log audit event', { userId, action, error: error.message });
    }
  }

  // ============================================================================
  // CONNECTED ACCOUNTS
  // ============================================================================

  /**
   * Get connected accounts for a user
   */
  async getConnectedAccounts(userId) {
    try {
      const { data, error } = await supabase
        .from('connected_accounts')
        .select('id, provider, provider_email, provider_username, created_at')
        .eq('user_id', userId);

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Failed to get connected accounts', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Disconnect an account
   */
  async disconnectAccount(userId, provider) {
    try {
      const { error } = await supabase
        .from('connected_accounts')
        .delete()
        .eq('user_id', userId)
        .eq('provider', provider);

      if (error) throw error;

      await this.logAuditEvent(userId, 'account_disconnected', 'connected_account', provider);
      return { success: true };
    } catch (error) {
      logger.error('Failed to disconnect account', { userId, provider, error: error.message });
      throw error;
    }
  }

  // ============================================================================
  // DATA EXPORT & ACCOUNT DELETION
  // ============================================================================

  /**
   * Export all user data
   */
  async exportUserData(userId) {
    try {
      // Get user data
      const { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      // Get workflows
      const { data: workflows } = await supabase
        .from('workflows')
        .select('*')
        .eq('user_id', userId);

      // Get credentials (without sensitive data)
      const { data: credentials } = await supabase
        .from('credentials')
        .select('id, name, type, created_at')
        .eq('user_id', userId);

      // Get settings
      const settings = await this.getSettings(userId);

      // Get executions summary
      const { data: executions } = await supabase
        .from('executions')
        .select('id, workflow_id, status, started_at, completed_at')
        .in('workflow_id', (workflows || []).map(w => w.id));

      await this.logAuditEvent(userId, 'data_exported', 'user', userId);

      return {
        exportedAt: new Date().toISOString(),
        user: {
          id: user.id,
          email: user.email,
          createdAt: user.created_at,
        },
        settings,
        workflows: workflows || [],
        credentials: credentials || [],
        executionsSummary: {
          total: executions?.length || 0,
          executions: executions || [],
        },
      };
    } catch (error) {
      logger.error('Failed to export user data', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Delete user account and all associated data
   */
  async deleteAccount(userId, password) {
    try {
      // Verify password
      const { data: user, error: fetchError } = await supabase
        .from('users')
        .select('password')
        .eq('id', userId)
        .single();

      if (fetchError) throw fetchError;

      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        throw new Error('Invalid password');
      }

      // Delete user (cascades to all related data)
      const { error: deleteError } = await supabase
        .from('users')
        .delete()
        .eq('id', userId);

      if (deleteError) throw deleteError;

      logger.info('User account deleted', { userId });
      return { success: true, message: 'Account deleted successfully' };
    } catch (error) {
      logger.error('Failed to delete account', { userId, error: error.message });
      throw error;
    }
  }

  // ============================================================================
  // TWO-FACTOR AUTHENTICATION
  // ============================================================================

  /**
   * Enable 2FA for a user
   */
  async enable2FA(userId) {
    try {
      // Generate a secret (in production, use speakeasy or similar)
      const secret = crypto.randomBytes(20).toString('hex');

      const { error } = await supabase
        .from('user_settings')
        .upsert({
          user_id: userId,
          two_factor_enabled: true,
          two_factor_secret: secret,
        }, { onConflict: 'user_id' });

      if (error) throw error;

      await this.logAuditEvent(userId, '2fa_enabled', 'user', userId);

      return {
        success: true,
        secret, // In production, return QR code URL instead
        message: '2FA enabled successfully',
      };
    } catch (error) {
      logger.error('Failed to enable 2FA', { userId, error: error.message });
      throw error;
    }
  }

  /**
   * Disable 2FA for a user
   */
  async disable2FA(userId, password) {
    try {
      // Verify password
      const { data: user, error: fetchError } = await supabase
        .from('users')
        .select('password')
        .eq('id', userId)
        .single();

      if (fetchError) throw fetchError;

      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        throw new Error('Invalid password');
      }

      const { error } = await supabase
        .from('user_settings')
        .update({
          two_factor_enabled: false,
          two_factor_secret: null,
        })
        .eq('user_id', userId);

      if (error) throw error;

      await this.logAuditEvent(userId, '2fa_disabled', 'user', userId);

      return { success: true, message: '2FA disabled successfully' };
    } catch (error) {
      logger.error('Failed to disable 2FA', { userId, error: error.message });
      throw error;
    }
  }

  // ============================================================================
  // AVATAR MANAGEMENT
  // ============================================================================

  /**
   * Get avatar path for a user
   */
  async getAvatarPath(userId) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('avatar_url')
        .eq('id', userId)
        .single();

      if (error) throw error;
      return data?.avatar_url || null;
    } catch (error) {
      logger.error('Failed to get avatar path', { userId, error: error.message });
      return null;
    }
  }

  /**
   * Update avatar URL for a user
   */
  async updateAvatar(userId, avatarUrl) {
    try {
      const { error } = await supabase
        .from('users')
        .update({ avatar_url: avatarUrl })
        .eq('id', userId);

      if (error) throw error;

      await this.logAuditEvent(userId, avatarUrl ? 'avatar_updated' : 'avatar_deleted', 'user', userId);
      return { success: true };
    } catch (error) {
      logger.error('Failed to update avatar', { userId, error: error.message });
      throw error;
    }
  }
}

module.exports = new SettingsService();
