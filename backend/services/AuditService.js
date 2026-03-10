/**
 * AuditService - Comprehensive audit logging for security and compliance
 * Tracks user actions, workflow changes, and system events
 */

const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../utils/securityUtils');

// Audit event types
const AuditEventTypes = {
  // Authentication
  AUTH_LOGIN: 'auth.login',
  AUTH_LOGOUT: 'auth.logout',
  AUTH_FAILED: 'auth.failed',
  AUTH_TOKEN_REFRESH: 'auth.token_refresh',

  // Workflow operations
  WORKFLOW_CREATE: 'workflow.create',
  WORKFLOW_UPDATE: 'workflow.update',
  WORKFLOW_DELETE: 'workflow.delete',
  WORKFLOW_EXECUTE: 'workflow.execute',
  WORKFLOW_CANCEL: 'workflow.cancel',

  // Credential operations
  CREDENTIAL_CREATE: 'credential.create',
  CREDENTIAL_UPDATE: 'credential.update',
  CREDENTIAL_DELETE: 'credential.delete',
  CREDENTIAL_ACCESS: 'credential.access',

  // Execution events
  EXECUTION_START: 'execution.start',
  EXECUTION_COMPLETE: 'execution.complete',
  EXECUTION_FAIL: 'execution.fail',
  EXECUTION_CANCEL: 'execution.cancel',

  // Admin operations
  ADMIN_USER_CREATE: 'admin.user_create',
  ADMIN_USER_UPDATE: 'admin.user_update',
  ADMIN_USER_DELETE: 'admin.user_delete',
  ADMIN_SETTINGS_CHANGE: 'admin.settings_change',

  // System events
  SYSTEM_STARTUP: 'system.startup',
  SYSTEM_SHUTDOWN: 'system.shutdown',
  SYSTEM_ERROR: 'system.error',
  SYSTEM_CONFIG_CHANGE: 'system.config_change',
};

class AuditService {
  constructor(options = {}) {
    this.logger = new SecureLogger('AuditService');
    this.storage = options.storage || 'memory'; // 'memory', 'database', 'file'
    this.maxMemoryLogs = options.maxMemoryLogs || 10000;
    this.retentionDays = options.retentionDays || 90;

    // In-memory storage (for dev mode or as buffer)
    this.logs = [];
    this.logIndex = new Map(); // For quick lookups

    // Cleanup interval
    this.cleanupInterval = setInterval(() => this.cleanup(), 3600000); // Every hour
    this.cleanupInterval.unref?.();

    this.logger.log('AuditService initialized', { storage: this.storage });
  }

  /**
   * Log an audit event
   */
  async log(event) {
    const auditEntry = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      eventType: event.eventType || 'unknown',
      userId: event.userId || null,
      userEmail: event.userEmail || null,
      action: event.action || event.eventType,
      resource: event.resource || null,
      resourceId: event.resourceId || null,
      resourceName: event.resourceName || null,
      changes: event.changes || null,
      metadata: event.metadata || {},
      ip: event.ip || null,
      userAgent: event.userAgent || null,
      sessionId: event.sessionId || null,
      success: event.success !== false,
      errorMessage: event.errorMessage || null,
      duration: event.duration || null,
    };

    // Store the log
    await this.store(auditEntry);

    // Also log to standard logger for immediate visibility
    this.logger.log(`AUDIT: ${auditEntry.eventType}`, {
      userId: auditEntry.userId,
      resource: auditEntry.resource,
      resourceId: auditEntry.resourceId,
      success: auditEntry.success,
    });

    return auditEntry;
  }

  /**
   * Store audit entry
   */
  async store(entry) {
    if (this.storage === 'memory' || this.storage === 'database') {
      // Always store in memory as buffer
      this.logs.push(entry);

      // Index by various keys for quick lookup
      this.indexEntry(entry);

      // Trim if over limit
      if (this.logs.length > this.maxMemoryLogs) {
        const removed = this.logs.shift();
        this.removeFromIndex(removed);
      }
    }

    if (this.storage === 'database') {
      await this.persistToDatabase(entry);
    }

    if (this.storage === 'file') {
      await this.persistToFile(entry);
    }
  }

  /**
   * Index entry for quick lookups
   */
  indexEntry(entry) {
    // Index by user
    if (entry.userId) {
      const userKey = `user:${entry.userId}`;
      if (!this.logIndex.has(userKey)) {
        this.logIndex.set(userKey, []);
      }
      this.logIndex.get(userKey).push(entry.id);
    }

    // Index by resource
    if (entry.resource && entry.resourceId) {
      const resourceKey = `resource:${entry.resource}:${entry.resourceId}`;
      if (!this.logIndex.has(resourceKey)) {
        this.logIndex.set(resourceKey, []);
      }
      this.logIndex.get(resourceKey).push(entry.id);
    }

    // Index by event type
    const typeKey = `type:${entry.eventType}`;
    if (!this.logIndex.has(typeKey)) {
      this.logIndex.set(typeKey, []);
    }
    this.logIndex.get(typeKey).push(entry.id);
  }

  /**
   * Remove entry from index
   */
  removeFromIndex(entry) {
    if (!entry) return;

    for (const [key, ids] of this.logIndex.entries()) {
      const idx = ids.indexOf(entry.id);
      if (idx > -1) {
        ids.splice(idx, 1);
      }
    }
  }

  /**
   * Persist to database (Supabase)
   */
  async persistToDatabase(entry) {
    try {

      const supabase = require('../config/supabase');
      const circuitBreaker = require('./CircuitBreakerService');

      // Map to snake_case for Supabase
      const dbEntry = {
        id: entry.id,
        timestamp: entry.timestamp,
        event_type: entry.eventType,
        user_id: entry.userId,
        user_email: entry.userEmail,
        action: entry.action,
        resource: entry.resource,
        resource_id: entry.resourceId,
        resource_name: entry.resourceName,
        changes: entry.changes,
        metadata: entry.metadata,
        ip: entry.ip,
        user_agent: entry.userAgent,
        session_id: entry.sessionId,
        success: entry.success,
        error_message: entry.errorMessage,
        duration: entry.duration
      };

      // Use circuit breaker to prevent blocking on DB issues
      await circuitBreaker.execute('system-db', async () => {
        await supabase.from('audit_logs').insert([dbEntry]);
      }, {
        fallback: async () => {
          // Silent fallback - just log that we skipped DB
          this.logger.debug(`Skipped DB audit log for ${entry.id} (offline/circuit open)`);
          return null;
        },
      });
    } catch (error) {
      // Catch-all to ensure audit failure never crashes the app
      this.logger.warn('Failed to persist audit log to database', error.message);
    }
  }

  /**
   * Persist to file
   */
  async persistToFile(entry) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      const logDir = path.join(__dirname, '../logs');
      const logFile = path.join(logDir, `audit-${new Date().toISOString().split('T')[0]}.log`);

      await fs.mkdir(logDir, { recursive: true });
      await fs.appendFile(logFile, JSON.stringify(entry) + '\n');
    } catch (error) {
      this.logger.error('Failed to persist audit log to file', error);
    }
  }

  /**
   * Query audit logs
   */
  async query(filters = {}) {
    const { userId, resource, resourceId, eventType, startDate, endDate, limit = 100, offset = 0 } = filters;

    let results = [...this.logs];

    // Apply filters
    if (userId) {
      results = results.filter(e => e.userId === userId);
    }
    if (resource) {
      results = results.filter(e => e.resource === resource);
    }
    if (resourceId) {
      results = results.filter(e => e.resourceId === resourceId);
    }
    if (eventType) {
      results = results.filter(e => e.eventType === eventType || e.eventType.startsWith(eventType + '.'));
    }
    if (startDate) {
      results = results.filter(e => new Date(e.timestamp) >= new Date(startDate));
    }
    if (endDate) {
      results = results.filter(e => new Date(e.timestamp) <= new Date(endDate));
    }

    // Sort by timestamp descending
    results.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Paginate
    const total = results.length;
    results = results.slice(offset, offset + limit);

    return { logs: results, total, limit, offset };
  }

  /**
   * Get audit logs for a specific user
   */
  async getByUser(userId, limit = 100) {
    return this.query({ userId, limit });
  }

  /**
   * Get audit logs for a specific resource
   */
  async getByResource(resource, resourceId, limit = 100) {
    return this.query({ resource, resourceId, limit });
  }

  /**
   * Get recent activity
   */
  async getRecentActivity(limit = 50) {
    return this.query({ limit });
  }

  /**
   * Get security events (auth failures, etc.)
   */
  async getSecurityEvents(limit = 100) {
    const securityTypes = ['auth.failed', 'auth.login', 'credential.access'];
    const results = this.logs.filter(e =>
      securityTypes.some(t => e.eventType.startsWith(t)),
    );
    return results.slice(0, limit);
  }

  /**
   * Cleanup old logs
   */
  async cleanup() {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

    const before = this.logs.length;
    this.logs = this.logs.filter(e => new Date(e.timestamp) > cutoffDate);
    const removed = before - this.logs.length;

    if (removed > 0) {
      this.logger.log(`Cleaned up ${removed} old audit logs`);
      // Rebuild index
      this.rebuildIndex();
    }
  }

  /**
   * Rebuild index from logs
   */
  rebuildIndex() {
    this.logIndex.clear();
    for (const entry of this.logs) {
      this.indexEntry(entry);
    }
  }

  /**
   * Get audit statistics
   */
  getStats() {
    const now = new Date();
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const oneWeekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const last24h = this.logs.filter(e => new Date(e.timestamp) > oneDayAgo);
    const lastWeek = this.logs.filter(e => new Date(e.timestamp) > oneWeekAgo);

    // Count by event type
    const byType = {};
    for (const log of this.logs) {
      const baseType = log.eventType.split('.')[0];
      byType[baseType] = (byType[baseType] || 0) + 1;
    }

    // Count failures
    const failures = this.logs.filter(e => !e.success).length;

    return {
      totalLogs: this.logs.length,
      last24Hours: last24h.length,
      lastWeek: lastWeek.length,
      byEventType: byType,
      failures,
      oldestLog: this.logs[0]?.timestamp || null,
      newestLog: this.logs[this.logs.length - 1]?.timestamp || null,
    };
  }

  /**
   * Shutdown service
   */
  shutdown() {
    clearInterval(this.cleanupInterval);
    this.logger.log('AuditService shutdown');
  }
}

// Singleton instance
const auditService = new AuditService();

// Export both the service and event types
module.exports = auditService;
module.exports.AuditEventTypes = AuditEventTypes;
