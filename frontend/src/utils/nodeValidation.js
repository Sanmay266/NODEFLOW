/**
 * Node Validation System
 * Provides input validation, error handling, and validation schemas for workflow nodes
 */

// Validation rule types
const VALIDATION_RULES = {
  REQUIRED: 'required',
  EMAIL: 'email',
  URL: 'url',
  MIN_LENGTH: 'minLength',
  MAX_LENGTH: 'maxLength',
  PATTERN: 'pattern',
  MIN: 'min',
  MAX: 'max',
  JSON: 'json',
  CRON: 'cron',
  PHONE: 'phone',
  CUSTOM: 'custom'
};

// Common validation patterns
const PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  url: /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/,
  phone: /^\+?[\d\s-()]{10,}$/,
  cron: /^(\*|([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])|\*\/([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])) (\*|([0-9]|1[0-9]|2[0-3])|\*\/([0-9]|1[0-9]|2[0-3])) (\*|([1-9]|1[0-9]|2[0-9]|3[0-1])|\*\/([1-9]|1[0-9]|2[0-9]|3[0-1])) (\*|([1-9]|1[0-2])|\*\/([1-9]|1[0-2])) (\*|([0-6])|\*\/([0-6]))$/,
  spreadsheetId: /^[a-zA-Z0-9-_]{20,}$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
};

/**
 * Validation schemas for each node type
 */
export const NODE_VALIDATION_SCHEMAS = {
  // === TRIGGERS ===
  'webhook-trigger': {
    path: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Webhook path is required' },
        { type: VALIDATION_RULES.PATTERN, pattern: /^\//, message: 'Path must start with /' }
      ]
    },
    method: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'HTTP method is required' }
      ]
    }
  },

  'schedule-trigger': {
    rule: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Schedule rule is required' }
      ]
    },
    interval: {
      rules: [
        { type: VALIDATION_RULES.MIN, value: 1, message: 'Interval must be at least 1' },
        { type: VALIDATION_RULES.MAX, value: 1000, message: 'Interval cannot exceed 1000' }
      ],
      dependsOn: { rule: ['seconds', 'minutes', 'hours', 'days'] }
    },
    cronExpression: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Cron expression is required' },
        { type: VALIDATION_RULES.CRON, message: 'Invalid cron expression format' }
      ],
      dependsOn: { rule: 'cron' }
    }
  },

  'email-trigger': {
    mailbox: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Mailbox is required' }
      ]
    }
  },

  'manual-trigger': {
    // No validation needed - manual triggers have no required config
  },

  // === GOOGLE INTEGRATIONS ===
  'google-sheets': {
    credentialId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Google credential is required' }
      ]
    },
    operation: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Operation is required' }
      ]
    },
    spreadsheetId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Spreadsheet ID is required' },
        { type: VALIDATION_RULES.PATTERN, pattern: PATTERNS.spreadsheetId, message: 'Invalid spreadsheet ID format' }
      ]
    },
    sheetName: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Sheet name is required' }
      ],
      dependsOn: { resource: 'sheet' }
    },
    range: {
      rules: [
        { type: VALIDATION_RULES.PATTERN, pattern: /^[A-Z]+\d*(:[A-Z]+\d*)?$/, message: 'Invalid range format (e.g., A1:Z100)' }
      ],
      dependsOn: { operation: ['read', 'update', 'clear'] }
    }
  },

  'gmail': {
    credentialId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Google credential is required' }
      ]
    },
    operation: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Operation is required' }
      ]
    },
    to: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Recipient email is required' },
        { type: VALIDATION_RULES.EMAIL, message: 'Invalid email address' }
      ],
      dependsOn: { operation: 'send' }
    },
    subject: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Subject is required' },
        { type: VALIDATION_RULES.MAX_LENGTH, value: 998, message: 'Subject too long (max 998 characters)' }
      ],
      dependsOn: { operation: 'send' }
    },
    message: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Message body is required' }
      ],
      dependsOn: { operation: 'send' }
    }
  },

  'google-drive': {
    credentialId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Google credential is required' }
      ]
    },
    operation: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Operation is required' }
      ]
    },
    fileId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'File ID is required' }
      ],
      dependsOn: { operation: ['download', 'delete'] }
    }
  },

  'google-calendar': {
    credentialId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Google credential is required' }
      ]
    },
    operation: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Operation is required' }
      ]
    },
    calendarId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Calendar ID is required' }
      ]
    },
    summary: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Event title is required' },
        { type: VALIDATION_RULES.MAX_LENGTH, value: 255, message: 'Title too long (max 255 characters)' }
      ],
      dependsOn: { operation: 'create' }
    },
    start: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Start time is required' }
      ],
      dependsOn: { operation: 'create' }
    },
    end: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'End time is required' }
      ],
      dependsOn: { operation: 'create' }
    }
  },

  // === HTTP/API ===
  'http-request': {
    url: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'URL is required' },
        { type: VALIDATION_RULES.URL, message: 'Invalid URL format' }
      ]
    },
    method: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'HTTP method is required' }
      ]
    },
    body: {
      rules: [
        { type: VALIDATION_RULES.JSON, message: 'Body must be valid JSON' }
      ],
      dependsOn: { sendBody: true, method: ['POST', 'PUT', 'PATCH'] }
    },
    headers: {
      rules: [
        { type: VALIDATION_RULES.JSON, message: 'Headers must be valid JSON' }
      ],
      dependsOn: { sendHeaders: true }
    }
  },

  // === MESSAGING ===
  'telegram': {
    chatId: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Chat ID is required' }
      ]
    },
    text: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Message text is required' },
        { type: VALIDATION_RULES.MAX_LENGTH, value: 4096, message: 'Message too long (max 4096 characters)' }
      ],
      dependsOn: { operation: 'sendMessage' }
    }
  },

  'whatsapp': {
    recipientPhoneNumber: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Recipient phone number is required' },
        { type: VALIDATION_RULES.PHONE, message: 'Invalid phone number format' }
      ]
    },
    textBody: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Message is required' }
      ],
      dependsOn: { operation: 'send' }
    }
  },

  // === FLOW CONTROL ===
  'if-else': {
    conditions: {
      rules: [
        { 
          type: VALIDATION_RULES.CUSTOM, 
          validate: (value, config) => {
            if (!config.conditions || config.conditions.length === 0) {
              return { valid: false, message: 'At least one condition is required' };
            }
            return { valid: true };
          }
        }
      ]
    }
  },

  'switch': {
    value1: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Switch value is required' }
      ],
      dependsOn: { mode: 'rules' }
    }
  },

  'loop': {
    items: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Items expression is required' }
      ]
    }
  },

  'wait': {
    amount: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Wait amount is required' },
        { type: VALIDATION_RULES.MIN, value: 1, message: 'Wait amount must be at least 1' }
      ],
      dependsOn: { resume: 'timeInterval' }
    },
    unit: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Time unit is required' }
      ],
      dependsOn: { resume: 'timeInterval' }
    }
  },

  'merge': {
    mode: {
      rules: [
        { type: VALIDATION_RULES.REQUIRED, message: 'Merge mode is required' }
      ]
    }
  }
};

/**
 * Validate a single value against a rule
 */
const validateRule = (value, rule, config) => {
  switch (rule.type) {
    case VALIDATION_RULES.REQUIRED:
      if (value === undefined || value === null || value === '') {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.EMAIL:
      if (value && !PATTERNS.email.test(value)) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.URL:
      // Allow template expressions
      if (value && !value.includes('{{') && !PATTERNS.url.test(value)) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.PHONE:
      if (value && !PATTERNS.phone.test(value)) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.MIN_LENGTH:
      if (value && value.length < rule.value) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.MAX_LENGTH:
      if (value && value.length > rule.value) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.PATTERN:
      if (value && !rule.pattern.test(value)) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.MIN:
      if (value !== undefined && value < rule.value) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.MAX:
      if (value !== undefined && value > rule.value) {
        return { valid: false, message: rule.message };
      }
      break;

    case VALIDATION_RULES.JSON:
      if (value && typeof value === 'string') {
        try {
          JSON.parse(value);
        } catch {
          return { valid: false, message: rule.message };
        }
      }
      break;

    case VALIDATION_RULES.CRON:
      if (value && !PATTERNS.cron.test(value)) {
        // Allow common shortcuts
        const shortcuts = ['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly'];
        if (!shortcuts.includes(value)) {
          return { valid: false, message: rule.message };
        }
      }
      break;

    case VALIDATION_RULES.CUSTOM:
      if (rule.validate) {
        return rule.validate(value, config);
      }
      break;

    default:
      break;
  }

  return { valid: true };
};

/**
 * Check if a field's dependency conditions are met
 */
const checkDependency = (dependsOn, config) => {
  if (!dependsOn) return true;

  for (const [field, expectedValue] of Object.entries(dependsOn)) {
    const actualValue = config[field];
    
    if (Array.isArray(expectedValue)) {
      if (!expectedValue.includes(actualValue)) return false;
    } else if (typeof expectedValue === 'boolean') {
      if (Boolean(actualValue) !== expectedValue) return false;
    } else {
      if (actualValue !== expectedValue) return false;
    }
  }

  return true;
};

/**
 * Validate a node's configuration
 * @param {string} nodeType - The type of node
 * @param {object} config - The node's configuration
 * @returns {object} Validation result with errors array
 */
export const validateNodeConfig = (nodeType, config = {}) => {
  const schema = NODE_VALIDATION_SCHEMAS[nodeType];
  const errors = [];
  const fieldErrors = {};

  if (!schema) {
    // No validation schema for this node type
    return { valid: true, errors: [], fieldErrors: {} };
  }

  for (const [fieldName, fieldSchema] of Object.entries(schema)) {
    // Check if field's dependencies are met
    if (!checkDependency(fieldSchema.dependsOn, config)) {
      continue;
    }

    const value = config[fieldName];

    for (const rule of fieldSchema.rules || []) {
      const result = validateRule(value, rule, config);
      
      if (!result.valid) {
        errors.push({
          field: fieldName,
          message: result.message
        });
        fieldErrors[fieldName] = result.message;
        break; // Stop at first error for this field
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors
  };
};

/**
 * Get validation schema for a specific node type
 */
export const getValidationSchema = (nodeType) => {
  return NODE_VALIDATION_SCHEMAS[nodeType] || {};
};

/**
 * Check if a field is required based on current config
 */
export const isFieldRequired = (nodeType, fieldName, config = {}) => {
  const schema = NODE_VALIDATION_SCHEMAS[nodeType];
  if (!schema || !schema[fieldName]) return false;

  const fieldSchema = schema[fieldName];
  
  // Check dependencies
  if (!checkDependency(fieldSchema.dependsOn, config)) {
    return false;
  }

  // Check if has required rule
  return fieldSchema.rules?.some(rule => rule.type === VALIDATION_RULES.REQUIRED) || false;
};

/**
 * Get all required fields for a node type given current config
 */
export const getRequiredFields = (nodeType, config = {}) => {
  const schema = NODE_VALIDATION_SCHEMAS[nodeType];
  if (!schema) return [];

  const requiredFields = [];

  for (const [fieldName, fieldSchema] of Object.entries(schema)) {
    if (!checkDependency(fieldSchema.dependsOn, config)) {
      continue;
    }

    const hasRequiredRule = fieldSchema.rules?.some(
      rule => rule.type === VALIDATION_RULES.REQUIRED
    );

    if (hasRequiredRule) {
      requiredFields.push(fieldName);
    }
  }

  return requiredFields;
};

/**
 * Validate a single field
 */
export const validateField = (nodeType, fieldName, value, config = {}) => {
  const schema = NODE_VALIDATION_SCHEMAS[nodeType];
  if (!schema || !schema[fieldName]) {
    return { valid: true };
  }

  const fieldSchema = schema[fieldName];

  // Check dependencies
  if (!checkDependency(fieldSchema.dependsOn, config)) {
    return { valid: true };
  }

  for (const rule of fieldSchema.rules || []) {
    const result = validateRule(value, rule, config);
    if (!result.valid) {
      return result;
    }
  }

  return { valid: true };
};

const nodeValidationExports = {
  validateNodeConfig,
  getValidationSchema,
  isFieldRequired,
  getRequiredFields,
  validateField,
  NODE_VALIDATION_SCHEMAS,
  VALIDATION_RULES,
  PATTERNS
};

export default nodeValidationExports;
