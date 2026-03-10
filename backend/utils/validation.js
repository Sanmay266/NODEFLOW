/**
 * Input validation utilities
 * Provides common validation functions for API endpoints
 */

/**
 * Validates email format
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid email format
 */
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validates password strength
 * @param {string} password - Password to validate
 * @returns {object} - Validation result with isValid and errors
 */
const validatePassword = (password) => {
  const errors = [];
  
  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
    return { isValid: false, errors };
  }
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/(?=.*[a-z])/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/(?=.*[A-Z])/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/(?=.*\d)/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validates workflow data
 * @param {object} workflow - Workflow object to validate
 * @returns {object} - Validation result
 */
const validateWorkflow = (workflow) => {
  const errors = [];
  
  if (!workflow.name || typeof workflow.name !== 'string') {
    errors.push('Workflow name is required and must be a string');
  }
  
  if (workflow.name && workflow.name.length > 255) {
    errors.push('Workflow name must be less than 255 characters');
  }
  
  if (workflow.description && typeof workflow.description !== 'string') {
    errors.push('Workflow description must be a string');
  }
  
  if (workflow.nodes && !Array.isArray(workflow.nodes)) {
    errors.push('Workflow nodes must be an array');
  }
  
  if (workflow.connections && !Array.isArray(workflow.connections)) {
    errors.push('Workflow connections must be an array');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validates UUID format
 * @param {string} uuid - UUID to validate
 * @returns {boolean} - True if valid UUID format
 */
const isValidUUID = (uuid) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

/**
 * Sanitizes string input by trimming and removing dangerous characters
 * @param {string} input - Input string to sanitize
 * @returns {string} - Sanitized string
 */
const sanitizeString = (input) => {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/[<>]/g, '');
};

/**
 * Validates request body against required fields
 * @param {object} body - Request body
 * @param {array} requiredFields - Array of required field names
 * @returns {object} - Validation result
 */
const validateRequiredFields = (body, requiredFields) => {
  const errors = [];
  
  for (const field of requiredFields) {
    if (!body[field] || (typeof body[field] === 'string' && body[field].trim() === '')) {
      errors.push(`${field} is required`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
};

module.exports = {
  isValidEmail,
  validatePassword,
  validateWorkflow,
  isValidUUID,
  sanitizeString,
  validateRequiredFields,
};
