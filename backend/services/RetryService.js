/**
 * Retry Service
 * Handles automatic retries with exponential backoff for failed operations
 */

const { SecureLogger } = require('../utils/securityUtils');

class RetryService {
  constructor() {
    this.logger = new SecureLogger('RetryService');
  }

  /**
   * Execute a function with retry logic
   * @param {Function} fn - Async function to execute
   * @param {object} config - Retry configuration
   * @param {object} context - Execution context for logging
   * @returns {Promise} Result of the function
   */
  async executeWithRetry(fn, config = {}, context = {}) {
    const {
      enabled = true,
      maxRetries = 3,
      backoffMs = 1000,
      retryOn = ['TIMEOUT', 'RATE_LIMIT', 'SERVER_ERROR', 'NETWORK_ERROR'],
      onRetry = null,
    } = config;

    if (!enabled || maxRetries === 0) {
      return await fn();
    }

    let lastError;
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        if (attempt > 0) {
          const delay = this.calculateBackoff(attempt, backoffMs);
          this.logger.log(`Retry attempt ${attempt}/${maxRetries} after ${delay}ms`, context);
          
          if (onRetry) {
            onRetry(attempt, delay);
          }
          
          await this.sleep(delay);
        }

        const result = await fn();
        
        if (attempt > 0) {
          this.logger.log(`Retry successful on attempt ${attempt}`, context);
        }
        
        return result;

      } catch (error) {
        lastError = error;
        attempt++;

        const errorType = this.classifyError(error);
        const shouldRetry = retryOn.includes(errorType);

        this.logger.warn(`Attempt ${attempt} failed: ${error.message}`, {
          ...context,
          errorType,
          shouldRetry,
          retriesLeft: maxRetries - attempt,
        });

        // Don't retry if error type is not in retryOn list
        if (!shouldRetry) {
          this.logger.log(`Error type ${errorType} not in retry list, failing immediately`, context);
          throw error;
        }

        // Don't retry if we've exhausted all attempts
        if (attempt > maxRetries) {
          break;
        }
      }
    }

    // All retries exhausted
    this.logger.error(`All ${maxRetries} retry attempts exhausted`, {
      ...context,
      finalError: lastError.message,
    });

    throw new Error(`Operation failed after ${maxRetries} retries: ${lastError.message}`);
  }

  /**
   * Calculate exponential backoff delay
   * @param {number} attempt - Current attempt number (1-based)
   * @param {number} baseDelay - Base delay in milliseconds
   * @returns {number} Delay in milliseconds
   */
  calculateBackoff(attempt, baseDelay) {
    // Exponential backoff with jitter
    const exponentialDelay = baseDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * baseDelay * 0.1; // 10% jitter
    return Math.min(exponentialDelay + jitter, 60000); // Cap at 60 seconds
  }

  /**
   * Classify error type for retry decision
   * @param {Error} error - The error object
   * @returns {string} Error classification
   */
  classifyError(error) {
    const message = error.message?.toLowerCase() || '';
    const code = error.code?.toUpperCase() || '';
    const status = error.status || error.statusCode || 0;

    // Timeout errors
    if (message.includes('timeout') || 
        message.includes('timed out') ||
        code === 'ETIMEDOUT' ||
        code === 'ESOCKETTIMEDOUT') {
      return 'TIMEOUT';
    }

    // Rate limit errors
    if (status === 429 || 
        message.includes('rate limit') ||
        message.includes('too many requests')) {
      return 'RATE_LIMIT';
    }

    // Server errors (5xx)
    if (status >= 500 && status < 600) {
      return 'SERVER_ERROR';
    }

    // Network errors
    if (code === 'ECONNREFUSED' ||
        code === 'ECONNRESET' ||
        code === 'ENOTFOUND' ||
        code === 'ENETUNREACH' ||
        message.includes('network') ||
        message.includes('connection')) {
      return 'NETWORK_ERROR';
    }

    // Connection errors
    if (message.includes('connect') ||
        message.includes('socket')) {
      return 'CONNECTION_ERROR';
    }

    // Client errors (4xx) - don't retry
    if (status >= 400 && status < 500 && status !== 429) {
      return 'CLIENT_ERROR';
    }

    // Unknown error - don't retry by default
    return 'UNKNOWN';
  }

  /**
   * Sleep for specified milliseconds
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise}
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Create a retry-enabled version of a function
   * @param {Function} fn - Function to wrap
   * @param {object} defaultConfig - Default retry configuration
   * @returns {Function} Wrapped function
   */
  createRetryableFunction(fn, defaultConfig = {}) {
    return async (...args) => {
      const config = args[args.length - 1]?.retryConfig || defaultConfig;
      return this.executeWithRetry(() => fn(...args), config);
    };
  }
}

// Singleton instance
const retryService = new RetryService();

module.exports = retryService;
