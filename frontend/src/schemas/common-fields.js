/**
 * Common Field Definitions
 * Reusable field configurations shared across multiple node schemas
 */

/**
 * Retry configuration for handling failed requests
 * @type {Object}
 */
const retryConfig = {
  type: 'object',
  label: 'Retry Configuration',
  collapsible: true,
  properties: {
    enabled: {
      type: 'toggle',
      label: 'Enable Retries',
      default: true,
      description: 'Automatically retry failed requests'
    },
    maxRetries: {
      type: 'number',
      label: 'Max Retries',
      default: 3,
      min: 0,
      max: 10,
      showIf: { enabled: true },
      description: 'Maximum number of retry attempts'
    },
    backoffMs: {
      type: 'number',
      label: 'Backoff (ms)',
      default: 1000,
      min: 100,
      max: 60000,
      showIf: { enabled: true },
      description: 'Initial delay between retries (exponential backoff)'
    },
    retryOn: {
      type: 'multiselect',
      label: 'Retry On',
      options: [
        { value: 'TIMEOUT', label: 'Timeout' },
        { value: 'RATE_LIMIT', label: 'Rate Limit (429)' },
        { value: 'SERVER_ERROR', label: 'Server Error (5xx)' },
        { value: 'NETWORK_ERROR', label: 'Network Error' },
        { value: 'CONNECTION_ERROR', label: 'Connection Error' }
      ],
      default: ['TIMEOUT', 'RATE_LIMIT', 'SERVER_ERROR'],
      showIf: { enabled: true },
      description: 'Which errors should trigger a retry'
    }
  }
};

/**
 * Rate limiting configuration to prevent API throttling
 * @type {Object}
 */
const rateLimitConfig = {
  type: 'object',
  label: 'Rate Limiting',
  collapsible: true,
  properties: {
    enabled: {
      type: 'toggle',
      label: 'Enable Rate Limiting',
      default: false,
      description: 'Limit request rate to prevent API throttling'
    },
    requestsPerMinute: {
      type: 'number',
      label: 'Requests Per Minute',
      default: 60,
      min: 1,
      max: 10000,
      showIf: { enabled: true },
      description: 'Maximum requests per minute'
    },
    burstLimit: {
      type: 'number',
      label: 'Burst Limit',
      default: 10,
      min: 1,
      max: 100,
      showIf: { enabled: true },
      description: 'Maximum concurrent requests'
    }
  }
};

/**
 * Input validation configuration for data validation before processing
 * @type {Object}
 */
const inputValidation = {
  type: 'object',
  label: 'Input Validation',
  collapsible: true,
  properties: {
    enabled: {
      type: 'toggle',
      label: 'Validate Input',
      default: false,
      description: 'Validate incoming data before processing'
    },
    expression: {
      type: 'code',
      label: 'Validation Expression',
      language: 'javascript',
      placeholder: 'return input.data && input.data.length > 0;',
      showIf: { enabled: true },
      description: 'Return true if input is valid, false otherwise'
    },
    errorMessage: {
      type: 'string',
      label: 'Error Message',
      placeholder: 'Invalid input data',
      showIf: { enabled: true },
      description: 'Message to show when validation fails'
    }
  }
};

/**
 * Timeout configuration for request timeouts
 * @type {Object}
 */
const timeout = {
  type: 'number',
  label: 'Timeout (ms)',
  default: 30000,
  min: 1000,
  max: 300000,
  description: 'Request timeout in milliseconds'
};

/**
 * Common fields object containing all reusable field definitions
 * Can be spread into node configSchema objects
 */
const COMMON_FIELDS = {
  retryConfig,
  rateLimitConfig,
  inputValidation,
  timeout
};

// Export for both CommonJS and ES modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { COMMON_FIELDS };
}

// ES module export (for use in browser/Vite)
export { COMMON_FIELDS };
