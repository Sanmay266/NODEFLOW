const { body, param, query, validationResult } = require('express-validator');

/**
 * Validation middleware to check for validation errors
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    console.error('Validation failed:', JSON.stringify(errors.array(), null, 2));
    console.error('Request params:', req.params);
    console.error('Request body keys:', Object.keys(req.body));
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array(),
    });
  }
  next();
};

/**
 * Workflow validation rules
 */
const workflowValidation = {
  create: [
    body('name')
      .trim()
      .isLength({ min: 1, max: 255 })
      .withMessage('Workflow name must be between 1 and 255 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Description must not exceed 1000 characters'),
    body('nodes')
      .optional()
      .isArray()
      .withMessage('Nodes must be an array'),
    body('nodes.*.id')
      .optional()
      .isString()
      .withMessage('Node ID must be a string'),
    body('nodes.*.type')
      .optional()
      .isString()
      .withMessage('Node type must be a string'),
    body('connections')
      .optional()
      .isArray()
      .withMessage('Connections must be an array'),
    validate,
  ],

  update: [
    param('id')
      .isUUID()
      .withMessage('Invalid workflow ID format'),
    body('name')
      .optional()
      .trim()
      .isLength({ min: 1, max: 255 })
      .withMessage('Workflow name must be between 1 and 255 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Description must not exceed 1000 characters'),
    body('nodes')
      .optional()
      .isArray()
      .withMessage('Nodes must be an array'),
    body('connections')
      .optional()
      .isArray()
      .withMessage('Connections must be an array'),
    validate,
  ],

  get: [
    param('id')
      .isUUID()
      .withMessage('Invalid workflow ID format'),
    validate,
  ],

  delete: [
    param('id')
      .isUUID()
      .withMessage('Invalid workflow ID format'),
    validate,
  ],

  execute: [
    param('id')
      .custom(value => {
        // Allow UUIDs or template IDs
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(value)) return true;
        if (value.startsWith('template-')) return true;
        throw new Error('Invalid workflow ID format');
      }),
    body('triggerData')
      .optional()
      .isObject()
      .withMessage('Trigger data must be an object'),
    body('executionMode')
      .optional()
      .isIn(['sequential', 'parallel'])
      .withMessage('Execution mode must be either sequential or parallel'),
    validate,
  ],
};

/**
 * Authentication validation rules
 */
const authValidation = {
  register: [
    body('email')
      .trim()
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters long'),
    validate,
  ],

  login: [
    body('email')
      .trim()
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email is required'),
    body('password')
      .notEmpty()
      .withMessage('Password is required'),
    validate,
  ],
};

/**
 * Execution validation rules
 */
const executionValidation = {
  get: [
    param('id')
      .isUUID()
      .withMessage('Invalid execution ID format'),
    validate,
  ],
};

/**
 * Credential validation rules
 */
const credentialValidation = {
  create: [
    body('name')
      .trim()
      .isLength({ min: 1, max: 255 })
      .withMessage('Credential name must be between 1 and 255 characters'),
    body('type')
      .isIn(['api_key', 'oauth2', 'basic_auth', 'custom'])
      .withMessage('Invalid credential type'),
    body('data')
      .isObject()
      .withMessage('Credential data must be an object'),
    validate,
  ],

  update: [
    param('id')
      .isUUID()
      .withMessage('Invalid credential ID format'),
    body('name')
      .optional()
      .trim()
      .isLength({ min: 1, max: 255 })
      .withMessage('Credential name must be between 1 and 255 characters'),
    body('data')
      .optional()
      .isObject()
      .withMessage('Credential data must be an object'),
    validate,
  ],

  get: [
    param('id')
      .isUUID()
      .withMessage('Invalid credential ID format'),
    validate,
  ],

  delete: [
    param('id')
      .isUUID()
      .withMessage('Invalid credential ID format'),
    validate,
  ],
};

const validationRules = {
  workflowCreation: workflowValidation.create,
  idParam: param('id').isUUID().withMessage('Invalid ID format'),
  body,
  param,
  query,
};

module.exports = {
  validate,
  validationRules,
  workflowValidation,
  authValidation,
  executionValidation,
  credentialValidation,
};
