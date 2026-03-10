/**
 * DeadLetterQueue - Handles failed jobs for retry and manual intervention
 * Stores failed jobs with error context and provides reprocessing capabilities
 */

const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../../utils/securityUtils');

// Error categories for retry decisions
const ErrorCategories = {
  RETRYABLE: ['NETWORK_ERROR', 'TIMEOUT', 'RATE_LIMIT', 'SERVICE_UNAVAILABLE'],
  NON_RETRYABLE: ['VALIDATION_ERROR', 'AUTH_ERROR', 'NOT_FOUND', 'INVALID_CONFIG'],
  UNKNOWN: ['UNKNOWN_ERROR'],
};

class DeadLetterQueue {
  constructor(options = {}) {
    this.logger = new SecureLogger('DeadLetterQueue');
    this.maxRetries = options.maxRetries || 3;
    this.retentionDays = options.retentionDays || 30;
    this.maxSize = options.maxSize || 10000;
    
    // In-memory storage (can be replaced with database)
    this.deadLetters = new Map();
    this.stats = {
      totalReceived: 0,
      totalReprocessed: 0,
      totalDiscarded: 0,
      totalSuccessfulRetries: 0,
    };
    
    // Cleanup interval
    this.cleanupInterval = setInterval(() => this.cleanup(), 3600000); // Every hour
    this.cleanupInterval.unref?.();
    
    this.logger.log('DeadLetterQueue initialized');
  }

  /**
   * Move a failed job to the dead letter queue
   */
  async moveToDeadLetter(job, error, context = {}) {
    const dlqEntry = {
      id: uuidv4(),
      originalJob: {
        id: job.id,
        data: job.data,
        opts: job.opts,
        queueName: context.queueName || 'unknown',
      },
      error: {
        message: error.message,
        stack: error.stack,
        category: this.categorizeError(error),
      },
      metadata: {
        failedAt: new Date().toISOString(),
        attemptsMade: job.attemptsMade || 1,
        maxAttempts: job.opts?.attempts || 3,
        workflowId: job.data?.workflow?.id,
        executionId: job.data?.executionId,
        userId: job.data?.userId,
      },
      status: 'pending', // pending, reprocessing, resolved, discarded
      canRetry: this.isRetryable(error),
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Check size limit
    if (this.deadLetters.size >= this.maxSize) {
      this.evictOldest();
    }

    this.deadLetters.set(dlqEntry.id, dlqEntry);
    this.stats.totalReceived++;

    this.logger.log('Job moved to DLQ', {
      dlqId: dlqEntry.id,
      jobId: job.id,
      error: error.message,
      canRetry: dlqEntry.canRetry,
    });

    return dlqEntry;
  }

  /**
   * Categorize error for retry decisions
   */
  categorizeError(error) {
    const message = error.message?.toLowerCase() || '';
    
    if (message.includes('network') || message.includes('econnrefused') || message.includes('enotfound')) {
      return 'NETWORK_ERROR';
    }
    if (message.includes('timeout') || message.includes('etimedout')) {
      return 'TIMEOUT';
    }
    if (message.includes('rate limit') || message.includes('too many requests') || message.includes('429')) {
      return 'RATE_LIMIT';
    }
    if (message.includes('503') || message.includes('service unavailable')) {
      return 'SERVICE_UNAVAILABLE';
    }
    if (message.includes('validation') || message.includes('invalid')) {
      return 'VALIDATION_ERROR';
    }
    if (message.includes('unauthorized') || message.includes('forbidden') || message.includes('401') || message.includes('403')) {
      return 'AUTH_ERROR';
    }
    if (message.includes('not found') || message.includes('404')) {
      return 'NOT_FOUND';
    }
    
    return 'UNKNOWN_ERROR';
  }

  /**
   * Check if error is retryable
   */
  isRetryable(error) {
    const category = this.categorizeError(error);
    return ErrorCategories.RETRYABLE.includes(category);
  }

  /**
   * Get a dead letter entry by ID
   */
  get(id) {
    return this.deadLetters.get(id);
  }

  /**
   * Query dead letter entries
   */
  query(filters = {}) {
    const { status, canRetry, queueName, workflowId, userId, limit = 100, offset = 0 } = filters;
    
    let results = Array.from(this.deadLetters.values());
    
    if (status) {
      results = results.filter(e => e.status === status);
    }
    if (canRetry !== undefined) {
      results = results.filter(e => e.canRetry === canRetry);
    }
    if (queueName) {
      results = results.filter(e => e.originalJob.queueName === queueName);
    }
    if (workflowId) {
      results = results.filter(e => e.metadata.workflowId === workflowId);
    }
    if (userId) {
      results = results.filter(e => e.metadata.userId === userId);
    }
    
    // Sort by creation date descending
    results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    const total = results.length;
    results = results.slice(offset, offset + limit);
    
    return { entries: results, total, limit, offset };
  }

  /**
   * Reprocess a single dead letter entry
   */
  async reprocess(id, queueService) {
    const entry = this.deadLetters.get(id);
    if (!entry) {
      throw new Error(`Dead letter entry not found: ${id}`);
    }
    
    if (!entry.canRetry) {
      throw new Error(`Entry ${id} is not retryable`);
    }
    
    if (entry.retryCount >= this.maxRetries) {
      throw new Error(`Entry ${id} has exceeded max retries`);
    }
    
    entry.status = 'reprocessing';
    entry.retryCount++;
    entry.updatedAt = new Date().toISOString();
    
    try {
      // Re-add to original queue
      const job = await queueService.addJob(
        entry.originalJob.queueName,
        entry.originalJob.data,
        {
          ...entry.originalJob.opts,
          attempts: 1, // Single attempt for retry
          dlqRetry: true,
          dlqId: id,
        },
      );
      
      entry.status = 'resolved';
      entry.resolvedAt = new Date().toISOString();
      this.stats.totalReprocessed++;
      this.stats.totalSuccessfulRetries++;
      
      this.logger.log('Dead letter reprocessed', { dlqId: id, newJobId: job.id });
      
      return { success: true, jobId: job.id };
    } catch (error) {
      entry.status = 'pending';
      entry.lastRetryError = error.message;
      entry.updatedAt = new Date().toISOString();
      
      this.logger.error('Failed to reprocess dead letter', { dlqId: id, error: error.message });
      
      return { success: false, error: error.message };
    }
  }

  /**
   * Reprocess multiple dead letters matching filter
   */
  async reprocessBatch(filters, queueService) {
    const { entries } = this.query({ ...filters, canRetry: true, status: 'pending' });
    
    const results = {
      total: entries.length,
      successful: 0,
      failed: 0,
      errors: [],
    };
    
    for (const entry of entries) {
      try {
        await this.reprocess(entry.id, queueService);
        results.successful++;
      } catch (error) {
        results.failed++;
        results.errors.push({ id: entry.id, error: error.message });
      }
    }
    
    return results;
  }

  /**
   * Discard a dead letter entry (mark as not retryable)
   */
  discard(id, reason = 'Manual discard') {
    const entry = this.deadLetters.get(id);
    if (!entry) {
      throw new Error(`Dead letter entry not found: ${id}`);
    }
    
    entry.status = 'discarded';
    entry.discardReason = reason;
    entry.discardedAt = new Date().toISOString();
    entry.updatedAt = new Date().toISOString();
    this.stats.totalDiscarded++;
    
    this.logger.log('Dead letter discarded', { dlqId: id, reason });
    
    return entry;
  }

  /**
   * Delete a dead letter entry permanently
   */
  delete(id) {
    const deleted = this.deadLetters.delete(id);
    if (deleted) {
      this.logger.log('Dead letter deleted', { dlqId: id });
    }
    return deleted;
  }

  /**
   * Evict oldest entries when at capacity
   */
  evictOldest() {
    const entries = Array.from(this.deadLetters.entries())
      .sort((a, b) => new Date(a[1].createdAt) - new Date(b[1].createdAt));
    
    // Remove oldest 10%
    const toRemove = Math.ceil(entries.length * 0.1);
    for (let i = 0; i < toRemove; i++) {
      this.deadLetters.delete(entries[i][0]);
    }
    
    this.logger.log('Evicted old DLQ entries', { count: toRemove });
  }

  /**
   * Cleanup old entries based on retention policy
   */
  cleanup() {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);
    
    let removed = 0;
    for (const [id, entry] of this.deadLetters.entries()) {
      if (new Date(entry.createdAt) < cutoffDate) {
        this.deadLetters.delete(id);
        removed++;
      }
    }
    
    if (removed > 0) {
      this.logger.log('Cleaned up old DLQ entries', { count: removed });
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    const byStatus = { pending: 0, reprocessing: 0, resolved: 0, discarded: 0 };
    const byErrorCategory = {};
    
    for (const entry of this.deadLetters.values()) {
      byStatus[entry.status] = (byStatus[entry.status] || 0) + 1;
      const cat = entry.error.category;
      byErrorCategory[cat] = (byErrorCategory[cat] || 0) + 1;
    }
    
    return {
      ...this.stats,
      currentSize: this.deadLetters.size,
      maxSize: this.maxSize,
      byStatus,
      byErrorCategory,
    };
  }

  /**
   * Shutdown
   */
  shutdown() {
    clearInterval(this.cleanupInterval);
    this.logger.log('DeadLetterQueue shutdown');
  }
}

// Singleton instance
const deadLetterQueue = new DeadLetterQueue();

module.exports = deadLetterQueue;
module.exports.ErrorCategories = ErrorCategories;
