/**
 * SecretRotationService - Automatic credential rotation support
 * Handles rotation scheduling, execution, and rollback
 */

const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { SecureLogger } = require('../utils/securityUtils');

// Rotation strategies
const RotationStrategies = {
  MANUAL: 'manual',           // User-triggered only
  SCHEDULED: 'scheduled',     // Time-based rotation
  ON_DEMAND: 'on_demand',     // API-triggered
  AUTOMATIC: 'automatic',      // Fully automatic with provider integration
};

// Rotation status
const RotationStatus = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  FAILED: 'failed',
  ROLLED_BACK: 'rolled_back',
};

class SecretRotationService {
  constructor(options = {}) {
    this.logger = new SecureLogger('SecretRotation');
    this.rotationHistory = new Map();
    this.scheduledRotations = new Map();
    this.rotationHandlers = new Map();
    
    // Default rotation intervals (in days)
    this.defaultIntervals = {
      api_key: 90,
      oauth_token: 30,
      database: 180,
      encryption_key: 365,
      webhook_secret: 90,
    };
    
    // Check for scheduled rotations every hour
    this.checkInterval = setInterval(() => this.checkScheduledRotations(), 3600000);
    this.checkInterval.unref?.();
    
    this.logger.log('SecretRotationService initialized');
  }

  /**
   * Register a rotation handler for a credential type
   */
  registerHandler(credentialType, handler) {
    this.rotationHandlers.set(credentialType, handler);
    this.logger.log('Registered rotation handler', { credentialType });
  }

  /**
   * Schedule a credential for rotation
   */
  scheduleRotation(credentialId, options = {}) {
    const {
      credentialType = 'api_key',
      intervalDays = this.defaultIntervals[credentialType] || 90,
      strategy = RotationStrategies.SCHEDULED,
      nextRotation = null,
    } = options;
    
    const schedule = {
      id: uuidv4(),
      credentialId,
      credentialType,
      strategy,
      intervalDays,
      nextRotation: nextRotation || this.calculateNextRotation(intervalDays),
      lastRotation: null,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    
    this.scheduledRotations.set(credentialId, schedule);
    
    this.logger.log('Scheduled rotation', {
      credentialId,
      nextRotation: schedule.nextRotation,
    });
    
    return schedule;
  }

  /**
   * Calculate next rotation date
   */
  calculateNextRotation(intervalDays) {
    const next = new Date();
    next.setDate(next.getDate() + intervalDays);
    return next.toISOString();
  }

  /**
   * Check for scheduled rotations that are due
   */
  async checkScheduledRotations() {
    const now = new Date();
    const dueRotations = [];
    
    for (const [credentialId, schedule] of this.scheduledRotations.entries()) {
      if (!schedule.enabled) continue;
      
      if (new Date(schedule.nextRotation) <= now) {
        dueRotations.push(schedule);
      }
    }
    
    if (dueRotations.length > 0) {
      this.logger.log('Found due rotations', { count: dueRotations.length });
      
      for (const schedule of dueRotations) {
        if (schedule.strategy === RotationStrategies.AUTOMATIC) {
          await this.rotateCredential(schedule.credentialId, { automatic: true });
        } else {
          // Emit notification for manual/on-demand rotations
          this.logger.warn('Credential rotation due', {
            credentialId: schedule.credentialId,
            dueDate: schedule.nextRotation,
          });
        }
      }
    }
  }

  /**
   * Rotate a credential
   */
  async rotateCredential(credentialId, options = {}) {
    const { automatic = false, newValue = null, userId = null } = options;
    
    const rotationId = uuidv4();
    const rotation = {
      id: rotationId,
      credentialId,
      status: RotationStatus.IN_PROGRESS,
      automatic,
      initiatedBy: userId,
      startedAt: new Date().toISOString(),
      completedAt: null,
      error: null,
      previousValueHash: null,
      newValueHash: null,
    };
    
    this.rotationHistory.set(rotationId, rotation);
    
    try {
      this.logger.log('Starting credential rotation', { credentialId, rotationId });
      
      // Get current credential
      const Credential = require('../models/Credential');
      const credential = await Credential.findById(credentialId);
      
      if (!credential) {
        throw new Error(`Credential not found: ${credentialId}`);
      }
      
      // Get decrypted data for hashing
      const currentData = credential.getDecryptedData();
      
      // Store hash of previous value for audit
      rotation.previousValueHash = this.hashValue(currentData);
      
      // Generate or use provided new value
      let newCredentialValue;
      
      if (newValue) {
        newCredentialValue = newValue;
      } else {
        // Check for registered handler
        const handler = this.rotationHandlers.get(credential.type);
        if (handler) {
          newCredentialValue = await handler.generateNewValue(credential);
        } else {
          // Default: generate random value
          newCredentialValue = this.generateRandomSecret(credential.type);
        }
      }
      
      // Update credential with new encrypted data
      await credential.save(newCredentialValue);
      
      // Store hash of new value
      rotation.newValueHash = this.hashValue(newCredentialValue);
      
      // Update in-memory reference
      credential.data = newCredentialValue;
      
      // Update schedule
      const schedule = this.scheduledRotations.get(credentialId);
      if (schedule) {
        schedule.lastRotation = new Date().toISOString();
        schedule.nextRotation = this.calculateNextRotation(schedule.intervalDays);
      }
      
      // Invalidate caches
      const cacheService = require('./CacheService');
      cacheService.invalidateByPattern(credentialId);
      
      // Complete rotation
      rotation.status = RotationStatus.COMPLETED;
      rotation.completedAt = new Date().toISOString();
      
      this.logger.log('Credential rotation completed', { credentialId, rotationId });
      
      // Audit log
      const auditService = require('./AuditService');
      await auditService.log({
        eventType: 'credential.rotate',
        userId,
        resource: 'credential',
        resourceId: credentialId,
        metadata: { rotationId, automatic },
      });
      
      return {
        success: true,
        rotationId,
        credentialId,
        completedAt: rotation.completedAt,
      };
      
    } catch (error) {
      rotation.status = RotationStatus.FAILED;
      rotation.error = error.message;
      rotation.completedAt = new Date().toISOString();
      
      this.logger.error('Credential rotation failed', {
        credentialId,
        rotationId,
        error: error.message,
      });
      
      return {
        success: false,
        rotationId,
        credentialId,
        error: error.message,
      };
    }
  }

  /**
   * Rollback a rotation (restore previous value)
   */
  async rollbackRotation(rotationId, previousValue) {
    const rotation = this.rotationHistory.get(rotationId);
    
    if (!rotation) {
      throw new Error(`Rotation not found: ${rotationId}`);
    }
    
    if (rotation.status !== RotationStatus.COMPLETED) {
      throw new Error(`Cannot rollback rotation with status: ${rotation.status}`);
    }
    
    try {
      const Credential = require('../models/Credential');
      const credential = await Credential.findById(rotation.credentialId);
      
      if (!credential) {
        throw new Error(`Credential not found: ${rotation.credentialId}`);
      }
      
      // Verify previous value hash matches
      if (this.hashValue(previousValue) !== rotation.previousValueHash) {
        throw new Error('Previous value hash mismatch');
      }
      
      // Restore previous value
      await credential.save(previousValue);
      
      rotation.status = RotationStatus.ROLLED_BACK;
      rotation.rolledBackAt = new Date().toISOString();
      
      this.logger.log('Rotation rolled back', { rotationId });
      
      return { success: true, rotationId };
      
    } catch (error) {
      this.logger.error('Rollback failed', { rotationId, error: error.message });
      throw error;
    }
  }

  /**
   * Generate random secret based on type
   */
  generateRandomSecret(type) {
    switch (type) {
      case 'api_key':
        return 'sk_' + crypto.randomBytes(32).toString('hex');
      case 'webhook_secret':
        return 'whsec_' + crypto.randomBytes(24).toString('base64url');
      case 'oauth_token':
        return crypto.randomBytes(48).toString('base64url');
      case 'encryption_key':
        return crypto.randomBytes(32).toString('hex');
      default:
        return crypto.randomBytes(32).toString('hex');
    }
  }

  /**
   * Hash a value for audit purposes
   */
  hashValue(value) {
    const valueStr = typeof value === 'string' ? value : JSON.stringify(value);
    return crypto.createHash('sha256').update(valueStr).digest('hex').substring(0, 16);
  }

  /**
   * Get rotation history for a credential
   */
  getRotationHistory(credentialId) {
    const history = [];
    
    for (const rotation of this.rotationHistory.values()) {
      if (rotation.credentialId === credentialId) {
        history.push(rotation);
      }
    }
    
    return history.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  }

  /**
   * Get scheduled rotation for a credential
   */
  getSchedule(credentialId) {
    return this.scheduledRotations.get(credentialId);
  }

  /**
   * Update rotation schedule
   */
  updateSchedule(credentialId, updates) {
    const schedule = this.scheduledRotations.get(credentialId);
    
    if (!schedule) {
      throw new Error(`No schedule found for credential: ${credentialId}`);
    }
    
    Object.assign(schedule, updates);
    this.logger.log('Updated rotation schedule', { credentialId });
    
    return schedule;
  }

  /**
   * Disable rotation for a credential
   */
  disableRotation(credentialId) {
    const schedule = this.scheduledRotations.get(credentialId);
    
    if (schedule) {
      schedule.enabled = false;
      this.logger.log('Disabled rotation', { credentialId });
    }
    
    return schedule;
  }

  /**
   * Get all scheduled rotations
   */
  getAllSchedules() {
    return Array.from(this.scheduledRotations.values());
  }

  /**
   * Get credentials due for rotation soon
   */
  getUpcomingRotations(daysAhead = 7) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + daysAhead);
    
    const upcoming = [];
    
    for (const schedule of this.scheduledRotations.values()) {
      if (schedule.enabled && new Date(schedule.nextRotation) <= cutoff) {
        upcoming.push(schedule);
      }
    }
    
    return upcoming.sort((a, b) => new Date(a.nextRotation) - new Date(b.nextRotation));
  }

  /**
   * Get statistics
   */
  getStats() {
    const schedules = Array.from(this.scheduledRotations.values());
    const history = Array.from(this.rotationHistory.values());
    
    return {
      totalScheduled: schedules.length,
      enabledSchedules: schedules.filter(s => s.enabled).length,
      totalRotations: history.length,
      completedRotations: history.filter(r => r.status === RotationStatus.COMPLETED).length,
      failedRotations: history.filter(r => r.status === RotationStatus.FAILED).length,
      upcomingRotations: this.getUpcomingRotations(7).length,
    };
  }

  /**
   * Shutdown
   */
  shutdown() {
    clearInterval(this.checkInterval);
    this.logger.log('SecretRotationService shutdown');
  }
}

// Singleton instance
const secretRotationService = new SecretRotationService();

module.exports = secretRotationService;
module.exports.RotationStrategies = RotationStrategies;
module.exports.RotationStatus = RotationStatus;
