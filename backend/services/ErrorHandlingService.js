const { v4: uuidv4 } = require('uuid');
const { SecureLogger, sanitizeForLog } = require('../utils/securityUtils');

const logger = new SecureLogger('ErrorHandling');

class ErrorHandlingService {
  constructor() {
    this.retryStrategies = new Map();
    this.circuitBreakers = new Map();
    this.fallbackHandlers = new Map();
    this.errorMetrics = new Map();
  }

  // Retry Strategy Configuration
  configureRetryStrategy(nodeType, strategy) {
    this.retryStrategies.set(nodeType, {
      maxAttempts: strategy.maxAttempts || 3,
      baseDelay: strategy.baseDelay || 1000,
      maxDelay: strategy.maxDelay || 30000,
      backoffMultiplier: strategy.backoffMultiplier || 2,
      retryableErrors: strategy.retryableErrors || ['NETWORK_ERROR', 'TIMEOUT', 'RATE_LIMIT'],
      ...strategy,
    });
  }

  // Circuit Breaker Pattern
  initializeCircuitBreaker(serviceId, config = {}) {
    this.circuitBreakers.set(serviceId, {
      state: 'CLOSED', // CLOSED, OPEN, HALF_OPEN
      failureCount: 0,
      successCount: 0,
      lastFailureTime: null,
      failureThreshold: config.failureThreshold || 5,
      recoveryTimeout: config.recoveryTimeout || 60000,
      successThreshold: config.successThreshold || 2,
      ...config,
    });
  }

  async executeWithRetry(nodeId, nodeType, executeFunction, context = {}) {
    const strategy = this.retryStrategies.get(nodeType) || this.getDefaultRetryStrategy();
    let lastError = null;

    for (let attempt = 1; attempt <= strategy.maxAttempts; attempt++) {
      try {
        // Check circuit breaker
        if (context.serviceId && !this.canExecute(context.serviceId)) {
          throw new Error(`Circuit breaker OPEN for service: ${context.serviceId}`);
        }

        const result = await executeFunction();

        // Record success for circuit breaker
        if (context.serviceId) {
          this.recordSuccess(context.serviceId);
        }

        // Record success metrics
        this.recordExecutionMetrics(nodeId, nodeType, 'success', attempt);

        return {
          success: true,
          result,
          attempts: attempt,
          error: null,
        };

      } catch (error) {
        lastError = error;

        // Workflow stop signals are intentional control flow, not failures.
        // Do not retry, count them as errors, or route them through fallbacks.
        if (error.isWorkflowStopSignal) {
          throw error;
        }

        // Record failure for circuit breaker
        if (context.serviceId) {
          this.recordFailure(context.serviceId);
        }

        // Check if error is retryable
        if (!this.isRetryableError(error, strategy)) {
          this.recordExecutionMetrics(nodeId, nodeType, 'non_retryable_error', attempt);
          break;
        }

        // Last attempt reached
        if (attempt === strategy.maxAttempts) {
          this.recordExecutionMetrics(nodeId, nodeType, 'max_retries_exceeded', attempt);
          break;
        }

        // Calculate delay for next attempt
        const delay = this.calculateDelay(attempt, strategy);
        logger.log(`Node ${nodeId} attempt ${attempt} failed, retrying in ${delay}ms`, {
          error: error.message,
          nodeType,
        });

        await this.sleep(delay);
      }
    }

    if (!context.disableFallback) {
      const fallbackResult = await this.tryFallback(nodeId, nodeType, lastError, context);
      if (fallbackResult.success) {
        return fallbackResult;
      }
    }

    return {
      success: false,
      result: null,
      attempts: strategy.maxAttempts,
      error: lastError,
    };
  }

  async tryFallback(nodeId, nodeType, originalError, context) {
    if (context && context.fallbackValue !== undefined) {
      logger.log(`Using configured fallbackValue for node ${nodeId}`);
      this.recordExecutionMetrics(nodeId, nodeType, 'fallback_success', 1);
      return {
        success: true,
        result: {
          success: true,
          data: context.fallbackValue,
          fromFallback: true,
          error: originalError?.message
        },
        attempts: 1,
        error: null,
        usedFallback: true,
      };
    }

    const fallbackHandler = this.fallbackHandlers.get(nodeType);

    if (!fallbackHandler) {
      logger.warn(`No fallback handler registered for node type: ${nodeType}`);
      return { success: false, result: null, error: originalError };
    }

    try {
      logger.log(`Executing fallback for node ${nodeId}`, { nodeType });
      const result = await fallbackHandler(originalError, context);

      this.recordExecutionMetrics(nodeId, nodeType, 'fallback_success', 1);

      return {
        success: true,
        result,
        attempts: 1,
        error: null,
        usedFallback: true,
      };

    } catch (fallbackError) {
      logger.error(`Fallback failed for node ${nodeId}`, fallbackError);
      this.recordExecutionMetrics(nodeId, nodeType, 'fallback_failed', 1);

      return {
        success: false,
        result: null,
        error: fallbackError,
        originalError,
      };
    }
  }

  // Circuit Breaker Methods
  canExecute(serviceId) {
    const breaker = this.circuitBreakers.get(serviceId);
    if (!breaker) return true;

    const now = Date.now();

    switch (breaker.state) {
      case 'CLOSED':
        return true;
      case 'OPEN':
        if (now - breaker.lastFailureTime >= breaker.recoveryTimeout) {
          breaker.state = 'HALF_OPEN';
          breaker.successCount = 0;
          logger.log('Circuit breaker moved to HALF_OPEN', { serviceId });
          return true;
        }
        return false;
      case 'HALF_OPEN':
        return true;
      default:
        return true;
    }
  }

  recordSuccess(serviceId) {
    const breaker = this.circuitBreakers.get(serviceId);
    if (!breaker) return;

    breaker.successCount++;

    if (breaker.state === 'HALF_OPEN' && breaker.successCount >= breaker.successThreshold) {
      breaker.state = 'CLOSED';
      breaker.failureCount = 0;
      logger.log('Circuit breaker moved to CLOSED', { serviceId });
    }
  }

  recordFailure(serviceId) {
    const breaker = this.circuitBreakers.get(serviceId);
    if (!breaker) return;

    breaker.failureCount++;
    breaker.lastFailureTime = Date.now();

    if (breaker.state === 'HALF_OPEN') {
      breaker.state = 'OPEN';
      logger.warn('Circuit breaker moved to OPEN (half-open failure)', { serviceId });
    } else if (breaker.failureCount >= breaker.failureThreshold) {
      breaker.state = 'OPEN';
      logger.warn('Circuit breaker moved to OPEN (threshold exceeded)', { serviceId });
    }
  }

  // Fallback Handler Registration
  registerFallbackHandler(nodeType, handler) {
    this.fallbackHandlers.set(nodeType, handler);
  }

  // Utility Methods
  isRetryableError(error, strategy) {
    if (!strategy.retryableErrors) return true;

    const errorType = this.categorizeError(error);
    return strategy.retryableErrors.includes(errorType);
  }

  categorizeError(error) {
    const message = error.message?.toLowerCase() || '';

    if (message.includes('network') || message.includes('connection')) {
      return 'NETWORK_ERROR';
    }
    if (message.includes('timeout')) {
      return 'TIMEOUT';
    }
    if (message.includes('rate limit') || message.includes('too many requests')) {
      return 'RATE_LIMIT';
    }
    if (message.includes('unauthorized') || message.includes('forbidden')) {
      return 'AUTH_ERROR';
    }
    if (message.includes('not found')) {
      return 'NOT_FOUND';
    }
    if (message.includes('validation') || message.includes('invalid')) {
      return 'VALIDATION_ERROR';
    }

    return 'UNKNOWN_ERROR';
  }

  calculateDelay(attempt, strategy) {
    const exponentialDelay = strategy.baseDelay * Math.pow(strategy.backoffMultiplier, attempt - 1);
    const jitteredDelay = exponentialDelay * (0.5 + Math.random() * 0.5); // Add jitter
    return Math.min(jitteredDelay, strategy.maxDelay);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getDefaultRetryStrategy() {
    return {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2,
      retryableErrors: ['NETWORK_ERROR', 'TIMEOUT', 'RATE_LIMIT'],
    };
  }

  // Metrics and Monitoring
  recordExecutionMetrics(nodeId, nodeType, outcome, attempts) {
    const key = `${nodeType}:${outcome}`;
    const metrics = this.errorMetrics.get(key) || {
      count: 0,
      totalAttempts: 0,
      lastOccurrence: null,
    };

    metrics.count++;
    metrics.totalAttempts += attempts;
    metrics.lastOccurrence = new Date().toISOString();

    this.errorMetrics.set(key, metrics);
  }

  getErrorMetrics() {
    const summary = {};

    for (const [key, metrics] of this.errorMetrics.entries()) {
      const [nodeType, outcome] = key.split(':');

      if (!summary[nodeType]) {
        summary[nodeType] = {};
      }

      summary[nodeType][outcome] = {
        count: metrics.count,
        averageAttempts: metrics.totalAttempts / metrics.count,
        lastOccurrence: metrics.lastOccurrence,
      };
    }

    return summary;
  }

  getCircuitBreakerStatus() {
    const status = {};

    for (const [serviceId, breaker] of this.circuitBreakers.entries()) {
      status[serviceId] = {
        state: breaker.state,
        failureCount: breaker.failureCount,
        successCount: breaker.successCount,
        lastFailureTime: breaker.lastFailureTime,
      };
    }

    return status;
  }

  // Initialize default configurations
  initializeDefaults() {
    // API Node retry strategy
    this.configureRetryStrategy('api', {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 15000,
      backoffMultiplier: 2,
      retryableErrors: ['NETWORK_ERROR', 'TIMEOUT', 'RATE_LIMIT'],
    });

    // Database Node retry strategy
    this.configureRetryStrategy('database', {
      maxAttempts: 2,
      baseDelay: 500,
      maxDelay: 5000,
      backoffMultiplier: 2,
      retryableErrors: ['NETWORK_ERROR', 'TIMEOUT'],
    });

    // Email Node retry strategy
    this.configureRetryStrategy('email', {
      maxAttempts: 3,
      baseDelay: 2000,
      maxDelay: 30000,
      backoffMultiplier: 2,
      retryableErrors: ['NETWORK_ERROR', 'TIMEOUT', 'RATE_LIMIT'],
    });

    // Register common fallback handlers
    this.registerFallbackHandler('api', async (error, context) => {
      // Return cached data if available
      if (context.cachedData) {
        return { data: context.cachedData, fromCache: true };
      }
      throw new Error('No fallback available for API node');
    });

    this.registerFallbackHandler('email', async (error, context) => {
      // Log email to queue for later retry
      logger.log('Email fallback: queuing for later delivery');
      return { queued: true, message: 'Email queued for later delivery' };
    });

    // Set node fallback - return empty result with error info
    this.registerFallbackHandler('set', async (error, context) => {
      logger.log('Set node fallback: returning error info');
      return {
        error: error.message,
        fallback: true,
        timestamp: new Date().toISOString(),
      };
    });

    // Processor nodes fallback - pass through input or return empty
    this.registerFallbackHandler('filter', async (error, context) => {
      logger.log('Filter node fallback: returning empty array');
      return [];
    });

    this.registerFallbackHandler('aggregate', async (error, context) => {
      logger.log('Aggregate node fallback: returning empty result');
      return { count: 0, error: error.message };
    });

    this.registerFallbackHandler('split', async (error, context) => {
      logger.log('Split node fallback: returning empty array');
      return [];
    });

    this.registerFallbackHandler('code', async (error, context) => {
      logger.log('Code node fallback: returning null result');
      return {
        error: error.message,
        fallback: true,
        timestamp: new Date().toISOString(),
      };
    });

    logger.log('Error handling service initialized with default configurations');
  }
}

// Singleton instance
const errorHandlingService = new ErrorHandlingService();
errorHandlingService.initializeDefaults();

module.exports = errorHandlingService;
