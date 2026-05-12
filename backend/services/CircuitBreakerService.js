/**
 * Circuit Breaker Service
 * Implements circuit breaker pattern for external service calls
 * Prevents cascading failures and provides graceful degradation
 */

const { SecureLogger } = require('../utils/securityUtils');

class CircuitBreaker {
  constructor(name, options = {}) {
    this.name = name;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = null;
    this.lastStateChange = Date.now();
    this.nextAttemptTime = null;

    // Configuration
    this.failureThreshold = options.failureThreshold || 5;
    this.successThreshold = options.successThreshold || 2;
    this.timeout = options.timeout || 60000; // 1 minute
    this.resetTimeout = options.resetTimeout || 30000; // 30 seconds
    this.volumeThreshold = options.volumeThreshold || 10; // Minimum requests before opening

    // Metrics
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      rejectedRequests: 0,
      timeouts: 0,
      stateChanges: [],
    };

    this.logger = new SecureLogger(`CircuitBreaker:${name}`);
  }

  /**
   * Execute a function with circuit breaker protection
   * @param {Function} fn - Function to execute
   * @param {object} options - Execution options
   * @returns {Promise} Result of function execution
   */
  async execute(fn, options = {}) {
    const { fallback = null, timeout = this.timeout } = options;

    this.metrics.totalRequests++;

    // Check if circuit is open
    if (this.state === 'OPEN') {
      const now = Date.now();

      // Check if we should try half-open
      if (now >= this.nextAttemptTime) {
        this.transitionTo('HALF_OPEN');
      } else {
        this.metrics.rejectedRequests++;
        const error = new Error(`Circuit breaker is OPEN for ${this.name}`);
        error.code = 'CIRCUIT_OPEN';

        // Try fallback if provided
        if (fallback) {
          this.logger.log(`Circuit OPEN, using fallback for ${this.name}`);
          return await fallback(error);
        }

        throw error;
      }
    }

    // Execute the function with timeout
    try {
      const result = await this.executeWithTimeout(fn, timeout);
      this.onSuccess();
      return result;
    } catch (error) {
      // Stop signals are not failures and should not affect breaker state.
      if (error.isWorkflowStopSignal) {
        throw error;
      }

      this.onFailure(error);

      // Try fallback if provided
      if (fallback) {
        this.logger.log(`Execution failed, using fallback for ${this.name}`);
        return await fallback(error);
      }

      throw error;
    }
  }

  /**
   * Execute function with timeout
   */
  async executeWithTimeout(fn, timeout) {
    let timeoutId;
    const operationPromise = Promise.resolve().then(fn);

    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        this.metrics.timeouts++;
        reject(new Error(`Circuit breaker timeout after ${timeout}ms`));
      }, timeout);
    });

    try {
      return await Promise.race([operationPromise, timeoutPromise]);
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      operationPromise.catch(() => { });
    }
  }

  /**
   * Handle successful execution
   */
  onSuccess() {
    this.metrics.successfulRequests++;
    this.failureCount = 0;

    if (this.state === 'HALF_OPEN') {
      this.successCount++;

      if (this.successCount >= this.successThreshold) {
        this.transitionTo('CLOSED');
      }
    }
  }

  /**
   * Handle failed execution
   */
  onFailure(error) {
    this.metrics.failedRequests++;
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.state === 'HALF_OPEN') {
      // Immediately open on failure in half-open state
      this.transitionTo('OPEN');
    } else if (this.state === 'CLOSED') {
      // Check if we should open
      if (this.shouldOpen()) {
        this.transitionTo('OPEN');
      }
    }

    this.logger.warn(`Circuit breaker failure for ${this.name}`, {
      error: error.message,
      failureCount: this.failureCount,
      state: this.state,
    });
  }

  /**
   * Check if circuit should open
   */
  shouldOpen() {
    // Need minimum volume before opening
    if (this.metrics.totalRequests < this.volumeThreshold) {
      return false;
    }

    return this.failureCount >= this.failureThreshold;
  }

  /**
   * Transition to a new state
   */
  transitionTo(newState) {
    const oldState = this.state;
    this.state = newState;
    this.lastStateChange = Date.now();

    // Record state change
    this.metrics.stateChanges.push({
      from: oldState,
      to: newState,
      timestamp: new Date().toISOString(),
      failureCount: this.failureCount,
    });

    // Keep only last 100 state changes
    if (this.metrics.stateChanges.length > 100) {
      this.metrics.stateChanges.shift();
    }

    // Reset counters based on new state
    if (newState === 'CLOSED') {
      this.failureCount = 0;
      this.successCount = 0;
      this.nextAttemptTime = null;
    } else if (newState === 'OPEN') {
      this.successCount = 0;
      this.nextAttemptTime = Date.now() + this.resetTimeout;
    } else if (newState === 'HALF_OPEN') {
      this.successCount = 0;
      this.failureCount = 0;
    }

    this.logger.log(`Circuit breaker state changed: ${oldState} -> ${newState}`, {
      name: this.name,
      failureCount: this.failureCount,
      nextAttemptTime: this.nextAttemptTime,
    });
  }

  /**
   * Manually reset the circuit breaker
   */
  reset() {
    this.transitionTo('CLOSED');
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = null;
    this.logger.log(`Circuit breaker manually reset: ${this.name}`);
  }

  /**
   * Get current status
   */
  getStatus() {
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      nextAttemptTime: this.nextAttemptTime,
      metrics: {
        ...this.metrics,
        successRate: this.metrics.totalRequests > 0
          ? ((this.metrics.successfulRequests / this.metrics.totalRequests) * 100).toFixed(2) + '%'
          : '0%',
        failureRate: this.metrics.totalRequests > 0
          ? ((this.metrics.failedRequests / this.metrics.totalRequests) * 100).toFixed(2) + '%'
          : '0%',
      },
      config: {
        failureThreshold: this.failureThreshold,
        successThreshold: this.successThreshold,
        timeout: this.timeout,
        resetTimeout: this.resetTimeout,
      },
    };
  }
}

class CircuitBreakerService {
  constructor() {
    this.breakers = new Map();
    this.logger = new SecureLogger('CircuitBreakerService');

    // Initialize default circuit breakers
    this.initializeDefaults();
  }

  /**
   * Get or create a circuit breaker
   * @param {string} name - Circuit breaker name
   * @param {object} options - Configuration options
   * @returns {CircuitBreaker} Circuit breaker instance
   */
  getBreaker(name, options = {}) {
    if (!this.breakers.has(name)) {
      this.breakers.set(name, new CircuitBreaker(name, options));
      this.logger.log(`Created circuit breaker: ${name}`);
    }
    return this.breakers.get(name);
  }

  /**
   * Execute a function with circuit breaker protection
   * @param {string} name - Circuit breaker name
   * @param {Function} fn - Function to execute
   * @param {object} options - Execution options
   * @returns {Promise} Result of function execution
   */
  async execute(name, fn, options = {}) {
    const breaker = this.getBreaker(name, options.breakerConfig);
    return breaker.execute(fn, options);
  }

  /**
   * Get status of a circuit breaker
   * @param {string} name - Circuit breaker name
   * @returns {object|null} Status or null if not found
   */
  getStatus(name) {
    const breaker = this.breakers.get(name);
    return breaker ? breaker.getStatus() : null;
  }

  /**
   * Get status of all circuit breakers
   * @returns {object} Status of all breakers
   */
  getAllStatus() {
    const status = {};
    for (const [name, breaker] of this.breakers.entries()) {
      status[name] = breaker.getStatus();
    }
    return status;
  }

  /**
   * Reset a circuit breaker
   * @param {string} name - Circuit breaker name
   */
  reset(name) {
    const breaker = this.breakers.get(name);
    if (breaker) {
      breaker.reset();
    }
  }

  /**
   * Reset all circuit breakers
   */
  resetAll() {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
    this.logger.log('All circuit breakers reset');
  }

  /**
   * Remove a circuit breaker
   * @param {string} name - Circuit breaker name
   */
  remove(name) {
    this.breakers.delete(name);
    this.logger.log(`Removed circuit breaker: ${name}`);
  }

  /**
   * Initialize default circuit breakers for common services
   */
  initializeDefaults() {
    // HTTP Request nodes
    this.getBreaker('http-request', {
      failureThreshold: 5,
      successThreshold: 2,
      timeout: 30000,
      resetTimeout: 60000,
      volumeThreshold: 10,
    });

    // Google API services
    this.getBreaker('google-api', {
      failureThreshold: 3,
      successThreshold: 2,
      timeout: 20000,
      resetTimeout: 30000,
      volumeThreshold: 5,
    });

    // Database operations
    this.getBreaker('database', {
      failureThreshold: 3,
      successThreshold: 2,
      timeout: 10000,
      resetTimeout: 20000,
      volumeThreshold: 5,
    });

    // Email services
    this.getBreaker('email', {
      failureThreshold: 5,
      successThreshold: 2,
      timeout: 30000,
      resetTimeout: 60000,
      volumeThreshold: 10,
    });

    // Telegram
    this.getBreaker('telegram', {
      failureThreshold: 5,
      successThreshold: 2,
      timeout: 15000,
      resetTimeout: 30000,
      volumeThreshold: 10,
    });

    // WhatsApp
    this.getBreaker('whatsapp', {
      failureThreshold: 5,
      successThreshold: 2,
      timeout: 15000,
      resetTimeout: 30000,
      volumeThreshold: 10,
    });

    // System Database (Supabase) - Aggressive settings for offline mode
    this.getBreaker('system-db', {
      failureThreshold: 2,      // Open quickly (after 2 failures)
      successThreshold: 1,      // Close quickly (after 1 success)
      timeout: 2000,            // 2s timeout (vs 5s default)
      resetTimeout: 10000,      // Try again in 10s
      volumeThreshold: 1,        // Enable immediately
    });

    this.logger.log('Default circuit breakers initialized');
  }

  /**
   * Get metrics summary
   */
  getMetrics() {
    const metrics = {
      totalBreakers: this.breakers.size,
      byState: {
        CLOSED: 0,
        OPEN: 0,
        HALF_OPEN: 0,
      },
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      rejectedRequests: 0,
    };

    for (const breaker of this.breakers.values()) {
      const status = breaker.getStatus();
      metrics.byState[status.state]++;
      metrics.totalRequests += status.metrics.totalRequests;
      metrics.successfulRequests += status.metrics.successfulRequests;
      metrics.failedRequests += status.metrics.failedRequests;
      metrics.rejectedRequests += status.metrics.rejectedRequests;
    }

    return metrics;
  }
}

// Singleton instance
const circuitBreakerService = new CircuitBreakerService();

module.exports = circuitBreakerService;
