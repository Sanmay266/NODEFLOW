/**
 * Node Input/Output Validator
 * Validates data flowing between nodes to ensure type safety and data integrity
 */

const { SecureLogger } = require('../utils/securityUtils');

class NodeInputOutputValidator {
  constructor() {
    this.logger = new SecureLogger('NodeInputOutputValidator');

    // Define expected input/output schemas for each node type
    this.schemas = {
      'http-request': {
        inputs: {
          optional: ['url', 'method', 'headers', 'body', 'params'],
          types: {
            url: 'string',
            method: 'string',
            headers: 'object',
            body: ['string', 'object'],
            params: 'object',
          },
        },
        outputs: {
          required: ['status', 'data'],
          types: {
            status: 'number',
            statusText: 'string',
            data: 'any',
            headers: 'object',
            responseTime: 'number',
          },
        },
      },

      'if-else': {
        inputs: {
          optional: ['data', 'value', 'condition'],
          types: {
            data: 'any',
            value: 'any',
            condition: 'any',
          },
        },
        outputs: {
          required: ['result', 'branch'],
          types: {
            result: 'boolean',
            branch: 'string',
            data: 'any',
          },
        },
      },

      'switch': {
        inputs: {
          optional: ['data', 'value'],
          types: {
            data: 'any',
            value: 'any',
          },
        },
        outputs: {
          required: ['matchedCase', 'data'],
          types: {
            matchedCase: ['string', 'number'],
            data: 'any',
          },
        },
      },

      'merge': {
        inputs: {
          optional: ['data', 'items'],
          types: {
            data: ['array', 'object', 'any'],
            items: ['array', 'object', 'any'],
          },
        },
        outputs: {
          required: ['data'],
          types: {
            data: ['array', 'object'],
          },
        },
      },

      'loop': {
        inputs: {
          optional: ['items', 'data'],
          types: {
            items: ['array', 'any'],
            data: 'any',
          },
        },
        outputs: {
          required: ['results'],
          types: {
            results: 'array',
            iterations: 'number',
          },
        },
      },

      'google-sheets': {
        inputs: {
          optional: ['spreadsheetId', 'range', 'values'],
          types: {
            spreadsheetId: 'string',
            range: 'string',
            values: 'array',
          },
        },
        outputs: {
          required: ['data'],
          types: {
            data: ['array', 'object'],
            spreadsheetId: 'string',
          },
        },
      },

      'gmail': {
        inputs: {
          optional: ['to', 'subject', 'body', 'messageId'],
          types: {
            to: 'string',
            subject: 'string',
            body: 'string',
            messageId: 'string',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            messageId: 'string',
            data: 'any',
          },
        },
      },

      'telegram': {
        inputs: {
          optional: ['chatId', 'text', 'data'],
          types: {
            chatId: ['string', 'number'],
            text: 'string',
            data: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            messageId: ['string', 'number'],
          },
        },
      },

      'webhook-trigger': {
        inputs: {},
        outputs: {
          required: ['body'],
          types: {
            body: 'any',
            headers: 'object',
            query: 'object',
            method: 'string',
          },
        },
      },

      'manual-trigger': {
        inputs: {},
        outputs: {
          required: ['data'],
          types: {
            data: 'any',
          },
        },
      },

      // Additional node schemas
      'set': {
        inputs: {
          optional: ['data', 'main'],
          types: {
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['data'],
          types: {
            data: 'any',
          },
        },
      },

      'filter': {
        inputs: {
          optional: ['data', 'items', 'main'],
          types: {
            data: ['array', 'any'],
            items: 'array',
            main: 'any',
          },
        },
        outputs: {
          required: ['matched'],
          types: {
            matched: 'array',
            unmatched: 'array',
          },
        },
      },

      'split': {
        inputs: {
          optional: ['data', 'items', 'main'],
          types: {
            data: ['array', 'any'],
            items: 'array',
            main: 'any',
          },
        },
        outputs: {
          required: ['items'],
          types: {
            items: 'array',
            batches: 'array',
          },
        },
      },

      'aggregate': {
        inputs: {
          optional: ['data', 'items', 'main'],
          types: {
            data: ['array', 'any'],
            items: 'array',
            main: 'any',
          },
        },
        outputs: {
          required: ['result'],
          types: {
            result: 'any',
            count: 'number',
            sum: 'number',
            average: 'number',
          },
        },
      },

      'code': {
        inputs: {
          optional: ['data', 'items', 'main'],
          types: {
            data: 'any',
            items: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['result'],
          types: {
            result: 'any',
          },
        },
      },

      'json-transform': {
        inputs: {
          optional: ['data', 'main'],
          types: {
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['result'],
          types: {
            result: 'any',
          },
        },
      },

      'text-transform': {
        inputs: {
          optional: ['data', 'text', 'main'],
          types: {
            data: 'any',
            text: 'string',
            main: 'any',
          },
        },
        outputs: {
          required: ['result'],
          types: {
            result: ['string', 'array'],
          },
        },
      },

      'csv-parser': {
        inputs: {
          optional: ['data', 'csv', 'main'],
          types: {
            data: 'any',
            csv: 'string',
            main: 'any',
          },
        },
        outputs: {
          required: ['data'],
          types: {
            data: ['array', 'string'],
            rows: 'array',
            headers: 'array',
          },
        },
      },

      'date-time': {
        inputs: {
          optional: ['data', 'date', 'main'],
          types: {
            data: 'any',
            date: ['string', 'number', 'object'],
            main: 'any',
          },
        },
        outputs: {
          required: ['result'],
          types: {
            result: ['string', 'number', 'object'],
            formatted: 'string',
            timestamp: 'number',
          },
        },
      },

      'wait': {
        inputs: {
          optional: ['data', 'main'],
          types: {
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['data'],
          types: {
            data: 'any',
            waitedMs: 'number',
          },
        },
      },

      'retry': {
        inputs: {
          optional: ['data', 'main'],
          types: {
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['result'],
          types: {
            result: 'any',
            attempts: 'number',
            success: 'boolean',
          },
        },
      },

      'stop': {
        inputs: {
          optional: ['data', 'main'],
          types: {
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['stopped'],
          types: {
            stopped: 'boolean',
            status: 'string',
            message: 'string',
          },
        },
      },

      'schedule-trigger': {
        inputs: {},
        outputs: {
          required: ['data'],
          types: {
            data: 'any',
            scheduledTime: 'string',
            executionTime: 'string',
          },
        },
      },

      'email-trigger': {
        inputs: {},
        outputs: {
          required: ['email'],
          types: {
            email: 'object',
            from: 'string',
            to: 'string',
            subject: 'string',
            body: 'string',
          },
        },
      },

      'google-calendar': {
        inputs: {
          optional: ['eventId', 'calendarId', 'data', 'main'],
          types: {
            eventId: 'string',
            calendarId: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            event: 'object',
            events: 'array',
            data: 'any',
          },
        },
      },

      'google-drive': {
        inputs: {
          optional: ['fileId', 'folderId', 'data', 'main'],
          types: {
            fileId: 'string',
            folderId: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            file: 'object',
            files: 'array',
            data: 'any',
          },
        },
      },

      'google-docs': {
        inputs: {
          optional: ['documentId', 'text', 'data', 'main'],
          types: {
            documentId: 'string',
            text: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            documentId: 'string',
            text: 'string',
            data: 'any',
          },
        },
      },

      'slack': {
        inputs: {
          optional: ['channel', 'text', 'data', 'main'],
          types: {
            channel: 'string',
            text: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            messageId: 'string',
            ts: 'string',
          },
        },
      },

      'discord': {
        inputs: {
          optional: ['channelId', 'content', 'data', 'main'],
          types: {
            channelId: 'string',
            content: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            messageId: 'string',
          },
        },
      },

      'whatsapp': {
        inputs: {
          optional: ['to', 'message', 'data', 'main'],
          types: {
            to: 'string',
            message: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            messageId: 'string',
          },
        },
      },

      'instagram': {
        inputs: {
          optional: ['accountId', 'imageUrl', 'caption', 'data', 'main'],
          types: {
            accountId: 'string',
            imageUrl: 'string',
            caption: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            data: 'any',
          },
        },
      },

      'notion': {
        inputs: {
          optional: ['databaseId', 'pageId', 'data', 'main'],
          types: {
            databaseId: 'string',
            pageId: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            page: 'object',
            results: 'array',
          },
        },
      },

      'jira': {
        inputs: {
          optional: ['issueId', 'projectKey', 'summary', 'data', 'main'],
          types: {
            issueId: 'string',
            projectKey: 'string',
            summary: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            data: 'object',
          },
        },
      },

      'github': {
        inputs: {
          optional: ['owner', 'repo', 'data', 'main'],
          types: {
            owner: 'string',
            repo: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            data: 'any',
          },
        },
      },

      'airtable': {
        inputs: {
          optional: ['baseId', 'tableId', 'data', 'main'],
          types: {
            baseId: 'string',
            tableId: 'string',
            data: 'any',
            main: 'any',
          },
        },
        outputs: {
          required: ['success'],
          types: {
            success: 'boolean',
            records: 'array',
            data: 'any',
          },
        },
      },
    };
  }

  /**
   * Validate node inputs before execution
   * @param {string} nodeType - Type of node
   * @param {object} inputs - Input data
   * @param {object} nodeConfig - Node configuration
   * @returns {object} Validation result
   */
  validateInputs(nodeType, inputs, nodeConfig = {}) {
    const schema = this.schemas[nodeType];

    if (!schema || !schema.inputs) {
      // No schema defined - allow execution but log warning
      return {
        valid: true,
        warnings: [`No input schema defined for node type: ${nodeType}`],
      };
    }

    const errors = [];
    const warnings = [];

    // Check required inputs
    if (schema.inputs.required) {
      for (const field of schema.inputs.required) {
        if (inputs[field] === undefined || inputs[field] === null) {
          errors.push({
            field,
            message: `Required input '${field}' is missing`,
            code: 'MISSING_REQUIRED_INPUT',
          });
        }
      }
    }

    // Validate input types
    if (schema.inputs.types) {
      for (const [field, expectedType] of Object.entries(schema.inputs.types)) {
        const value = inputs[field];

        // Skip if value is undefined and not required
        if (value === undefined || value === null) {
          continue;
        }

        const typeError = this.validateType(field, value, expectedType);
        if (typeError) {
          errors.push(typeError);
        }
      }
    }

    // Check for unexpected inputs (warnings only)
    const allowedFields = [
      ...(schema.inputs.required || []),
      ...(schema.inputs.optional || []),
      ...Object.keys(schema.inputs.types || []),
      // Internal execution fields
      'main',
      'handles',
    ];

    for (const field of Object.keys(inputs)) {
      if (!allowedFields.includes(field) && field !== 'data') {
        warnings.push({
          field,
          message: `Unexpected input field '${field}' for node type ${nodeType}`,
          code: 'UNEXPECTED_INPUT',
        });
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate node outputs after execution
   * @param {string} nodeType - Type of node
   * @param {object} outputs - Output data
   * @returns {object} Validation result
   */
  validateOutputs(nodeType, outputs) {
    const schema = this.schemas[nodeType];

    if (!schema || !schema.outputs) {
      // No schema defined - allow but log warning
      return {
        valid: true,
        warnings: [`No output schema defined for node type: ${nodeType}`],
      };
    }

    const errors = [];
    const warnings = [];

    // Check required outputs
    if (schema.outputs.required) {
      for (const field of schema.outputs.required) {
        if (outputs[field] === undefined || outputs[field] === null) {
          errors.push({
            field,
            message: `Required output '${field}' is missing`,
            code: 'MISSING_REQUIRED_OUTPUT',
          });
        }
      }
    }

    // Validate output types
    if (schema.outputs.types) {
      for (const [field, expectedType] of Object.entries(schema.outputs.types)) {
        const value = outputs[field];

        // Skip if value is undefined and not required
        if (value === undefined || value === null) {
          continue;
        }

        const typeError = this.validateType(field, value, expectedType);
        if (typeError) {
          errors.push(typeError);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate type of a value
   * @param {string} field - Field name
   * @param {any} value - Value to validate
   * @param {string|array} expectedType - Expected type(s)
   * @returns {object|null} Error object or null if valid
   */
  validateType(field, value, expectedType) {
    const actualType = this.getType(value);
    const expectedTypes = Array.isArray(expectedType) ? expectedType : [expectedType];

    // 'any' type accepts anything
    if (expectedTypes.includes('any')) {
      return null;
    }

    // Check if actual type matches any expected type
    const isValid = expectedTypes.some(type => {
      if (type === actualType) return true;

      // Special case: number can be string if it's parseable
      if (type === 'number' && actualType === 'string') {
        return !isNaN(Number(value));
      }

      return false;
    });

    if (!isValid) {
      return {
        field,
        message: `Invalid type for '${field}': expected ${expectedTypes.join(' or ')}, got ${actualType}`,
        code: 'INVALID_TYPE',
        expected: expectedTypes,
        actual: actualType,
      };
    }

    return null;
  }

  /**
   * Get the type of a value
   * @param {any} value - Value to check
   * @returns {string} Type name
   */
  getType(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'array';
    if (value instanceof Date) return 'date';
    if (value instanceof Buffer) return 'buffer';
    return typeof value;
  }

  /**
   * Validate data flow between two nodes
   * @param {string} sourceType - Source node type
   * @param {object} sourceOutput - Source node output
   * @param {string} targetType - Target node type
   * @param {object} targetConfig - Target node configuration
   * @returns {object} Validation result
   */
  validateDataFlow(sourceType, sourceOutput, targetType, targetConfig = {}) {
    const errors = [];
    const warnings = [];

    // Validate source outputs
    const outputValidation = this.validateOutputs(sourceType, sourceOutput);
    if (!outputValidation.valid) {
      errors.push(...outputValidation.errors.map(e => ({
        ...e,
        source: 'output',
        nodeType: sourceType,
      })));
    }
    warnings.push(...(outputValidation.warnings || []));

    // Validate target can accept this data
    const inputValidation = this.validateInputs(targetType, sourceOutput, targetConfig);
    if (!inputValidation.valid) {
      errors.push(...inputValidation.errors.map(e => ({
        ...e,
        source: 'input',
        nodeType: targetType,
      })));
    }
    warnings.push(...(inputValidation.warnings || []));

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Register a custom schema for a node type
   * @param {string} nodeType - Node type
   * @param {object} schema - Schema definition
   */
  registerSchema(nodeType, schema) {
    this.schemas[nodeType] = schema;
    this.logger.log(`Registered schema for node type: ${nodeType}`);
  }

  /**
   * Get schema for a node type
   * @param {string} nodeType - Node type
   * @returns {object|null} Schema or null if not found
   */
  getSchema(nodeType) {
    return this.schemas[nodeType] || null;
  }

  /**
   * Sanitize inputs to remove potentially dangerous data
   * @param {object} inputs - Input data
   * @returns {object} Sanitized inputs
   */
  sanitizeInputs(inputs) {
    if (!inputs || typeof inputs !== 'object') {
      return inputs;
    }

    const sanitized = {};

    for (const [key, value] of Object.entries(inputs)) {
      // Remove functions
      if (typeof value === 'function') {
        continue;
      }

      // Recursively sanitize objects
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        sanitized[key] = this.sanitizeInputs(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Transform inputs to match expected schema
   * @param {string} nodeType - Node type
   * @param {object} inputs - Input data
   * @returns {object} Transformed inputs
   */
  transformInputs(nodeType, inputs) {
    const schema = this.schemas[nodeType];

    if (!schema || !schema.inputs || !schema.inputs.types) {
      return inputs;
    }

    const transformed = { ...inputs };

    for (const [field, expectedType] of Object.entries(schema.inputs.types)) {
      const value = transformed[field];

      if (value === undefined || value === null) {
        continue;
      }

      // Try to coerce types
      const expectedTypes = Array.isArray(expectedType) ? expectedType : [expectedType];

      if (expectedTypes.includes('number') && typeof value === 'string') {
        const num = Number(value);
        if (!isNaN(num)) {
          transformed[field] = num;
        }
      } else if (expectedTypes.includes('string') && typeof value !== 'string') {
        transformed[field] = String(value);
      } else if (expectedTypes.includes('boolean') && typeof value !== 'boolean') {
        transformed[field] = Boolean(value);
      } else if (expectedTypes.includes('array') && !Array.isArray(value)) {
        transformed[field] = [value];
      }
    }

    return transformed;
  }
}

// Singleton instance
const nodeInputOutputValidator = new NodeInputOutputValidator();

module.exports = nodeInputOutputValidator;
