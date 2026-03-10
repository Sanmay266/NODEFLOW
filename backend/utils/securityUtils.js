/**
 * Security utilities for NodeFlow
 * Provides sanitization, validation, and secure logging functions
 */

// Sanitize data for logging - redact sensitive information
const sanitizeForLog = (data, depth = 0, maxDepth = 5) => {
  if (depth > maxDepth) return '[Max Depth Reached]';

  if (data === null || data === undefined) return data;

  // Sensitive field patterns
  const sensitivePatterns = [
    /password/i,
    /token/i,
    /secret/i,
    /apikey/i,
    /api[_-]?key/i,
    /authorization/i,
    /auth/i,
    /credential/i,
    /private/i,
    /ssn/i,
    /credit[_-]?card/i,
    /cvv/i,
    /pin/i,
  ];

  const isSensitive = (key) => {
    return sensitivePatterns.some(pattern => pattern.test(key));
  };

  // Handle different data types
  if (typeof data === 'string') {
    // Check if string looks like a token or key
    if (data.length > 20 && /^[A-Za-z0-9_\-.]+$/.test(data)) {
      return '[REDACTED_TOKEN]';
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(item => sanitizeForLog(item, depth + 1, maxDepth));
  }

  if (typeof data === 'object') {
    const sanitized = {};
    for (const [key, value] of Object.entries(data)) {
      if (isSensitive(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeForLog(value, depth + 1, maxDepth);
      }
    }
    return sanitized;
  }

  return data;
};

// Sanitize error for client response
const sanitizeError = (error, includeDetails = false) => {
  const sanitized = {
    error: 'An error occurred',
    code: error.code || 'INTERNAL_ERROR',
    timestamp: new Date().toISOString(),
  };

  // Only include details in development
  if (includeDetails && process.env.NODE_ENV === 'development') {
    sanitized.message = error.message;
    // Never include stack trace even in development for security
  }

  return sanitized;
};

// Validate code for dangerous patterns
const validateUserCode = (code) => {
  if (!code || typeof code !== 'string') {
    throw new Error('Invalid code: must be a non-empty string');
  }

  if (code.length > 10000) {
    throw new Error('Code too long: maximum 10000 characters');
  }

  // Dangerous patterns that should not be allowed
  const dangerousPatterns = [
    { pattern: /require\s*\(/gi, message: 'require() is not allowed' },
    { pattern: /import\s+/gi, message: 'import statements are not allowed' },
    { pattern: /eval\s*\(/gi, message: 'eval() is not allowed' },
    { pattern: /\bFunction\s*\(/g, message: 'Function constructor is not allowed' },
    { pattern: /process\./gi, message: 'process access is not allowed' },
    { pattern: /__dirname/gi, message: '__dirname is not allowed' },
    { pattern: /__filename/gi, message: '__filename is not allowed' },
    { pattern: /child_process/gi, message: 'child_process is not allowed' },
    { pattern: /fs\./gi, message: 'File system access is not allowed' },
    { pattern: /require\.resolve/gi, message: 'require.resolve is not allowed' },
    { pattern: /global\./gi, message: 'global object access is not allowed' },
    { pattern: /globalThis\./gi, message: 'globalThis access is not allowed' },
  ];

  for (const { pattern, message } of dangerousPatterns) {
    if (pattern.test(code)) {
      throw new Error(`Unsafe code detected: ${message}`);
    }
  }

  return true;
};

// Create safe execution context with limited scope
const createSafeContext = (inputs, context) => {
  // Only expose safe built-in functions
  return {
    // Data
    inputs: JSON.parse(JSON.stringify(inputs)), // Deep clone to prevent mutation
    context: {
      executionId: context.executionId,
      workflow: context.workflow,
      timestamp: new Date().toISOString(),
    },

    // Safe utilities
    JSON: JSON,
    Math: Math,
    Date: Date,
    String: String,
    Number: Number,
    Boolean: Boolean,
    Array: Array,
    Object: Object,

    // Safe methods
    parseInt: parseInt,
    parseFloat: parseFloat,
    isNaN: isNaN,
    isFinite: isFinite,

    // Console for debugging (will be sanitized)
    console: {
      log: (...args) => console.log('[USER_CODE]', ...sanitizeForLog(args)),
      error: (...args) => console.error('[USER_CODE]', ...sanitizeForLog(args)),
      warn: (...args) => console.warn('[USER_CODE]', ...sanitizeForLog(args)),
    },
  };
};

// Secure logger wrapper
class SecureLogger {
  constructor(prefix = '') {
    this.prefix = prefix;
  }

  log(message, data = null) {
    const sanitized = data ? sanitizeForLog(data) : '';
    console.log(`[${this.prefix}] ${message}`, sanitized);
  }

  error(message, error = null) {
    const sanitized = error ? {
      message: error.message,
      code: error.code,
      type: error.constructor.name,
      // Never log stack trace
    } : '';
    console.error(`[${this.prefix}] ${message}`, sanitized);
  }

  warn(message, data = null) {
    const sanitized = data ? sanitizeForLog(data) : '';
    console.warn(`[${this.prefix}] ${message}`, sanitized);
  }

  info(message, data = null) {
    const sanitized = data ? sanitizeForLog(data) : '';
    console.info(`[${this.prefix}] ${message}`, sanitized);
  }

  debug(message, data = null) {
    const sanitized = data ? sanitizeForLog(data) : '';
    console.debug(`[${this.prefix}] ${message}`, sanitized);
  }
}

// Rate limiter for preventing abuse
class RateLimiter {
  constructor(maxAttempts = 10, windowMs = 60000) {
    this.attempts = new Map();
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  checkLimit(key) {
    const now = Date.now();
    const userAttempts = this.attempts.get(key) || [];

    // Remove old attempts outside the window
    const recentAttempts = userAttempts.filter(time => now - time < this.windowMs);

    if (recentAttempts.length >= this.maxAttempts) {
      return false; // Rate limit exceeded
    }

    recentAttempts.push(now);
    this.attempts.set(key, recentAttempts);
    return true;
  }

  reset(key) {
    this.attempts.delete(key);
  }

  cleanup() {
    const now = Date.now();
    for (const [key, attempts] of this.attempts.entries()) {
      const recentAttempts = attempts.filter(time => now - time < this.windowMs);
      if (recentAttempts.length === 0) {
        this.attempts.delete(key);
      } else {
        this.attempts.set(key, recentAttempts);
      }
    }
  }
}

module.exports = {
  sanitizeForLog,
  sanitizeError,
  validateUserCode,
  createSafeContext,
  SecureLogger,
  RateLimiter,
};
