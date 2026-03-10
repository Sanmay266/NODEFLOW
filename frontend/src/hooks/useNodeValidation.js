/**
 * useNodeValidation Hook
 * React hook for node configuration validation with real-time feedback
 */

import { useState, useCallback, useEffect, useMemo } from 'react';
import { 
  validateNodeConfig, 
  validateField, 
  isFieldRequired,
  getRequiredFields 
} from '../utils/nodeValidation';

/**
 * Hook for managing node validation state
 * @param {string} nodeType - The type of node being validated
 * @param {object} initialConfig - Initial configuration values
 * @returns {object} Validation state and methods
 */
export const useNodeValidation = (nodeType, initialConfig = {}) => {
  const [config, setConfig] = useState(initialConfig);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isValidating, setIsValidating] = useState(false);

  // Update config when initialConfig changes
  useEffect(() => {
    setConfig(initialConfig);
  }, [initialConfig]);

  // Get required fields based on current config
  const requiredFields = useMemo(() => {
    return getRequiredFields(nodeType, config);
  }, [nodeType, config]);

  // Validate entire form
  const validate = useCallback(() => {
    setIsValidating(true);
    const result = validateNodeConfig(nodeType, config);
    setErrors(result.fieldErrors);
    setIsValidating(false);
    return result.valid;
  }, [nodeType, config]);

  // Validate a single field
  const validateSingleField = useCallback((fieldName, value) => {
    const result = validateField(nodeType, fieldName, value, config);
    
    setErrors(prev => {
      if (result.valid) {
        const { [fieldName]: removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [fieldName]: result.message };
    });

    return result.valid;
  }, [nodeType, config]);

  // Handle field change with validation
  const handleChange = useCallback((fieldName, value) => {
    setConfig(prev => ({ ...prev, [fieldName]: value }));
    
    // Only validate if field has been touched
    if (touched[fieldName]) {
      validateSingleField(fieldName, value);
    }
  }, [touched, validateSingleField]);

  // Handle field blur (mark as touched and validate)
  const handleBlur = useCallback((fieldName) => {
    setTouched(prev => ({ ...prev, [fieldName]: true }));
    validateSingleField(fieldName, config[fieldName]);
  }, [config, validateSingleField]);

  // Check if a specific field is required
  const checkRequired = useCallback((fieldName) => {
    return isFieldRequired(nodeType, fieldName, config);
  }, [nodeType, config]);

  // Get error for a specific field (only if touched)
  const getFieldError = useCallback((fieldName) => {
    return touched[fieldName] ? errors[fieldName] : null;
  }, [errors, touched]);

  // Check if form is valid
  const isValid = useMemo(() => {
    return Object.keys(errors).length === 0;
  }, [errors]);

  // Check if form has been modified
  const isDirty = useMemo(() => {
    return JSON.stringify(config) !== JSON.stringify(initialConfig);
  }, [config, initialConfig]);

  // Reset form to initial state
  const reset = useCallback(() => {
    setConfig(initialConfig);
    setErrors({});
    setTouched({});
  }, [initialConfig]);

  // Mark all fields as touched (useful before submit)
  const touchAll = useCallback(() => {
    const allTouched = {};
    Object.keys(config).forEach(key => {
      allTouched[key] = true;
    });
    requiredFields.forEach(field => {
      allTouched[field] = true;
    });
    setTouched(allTouched);
  }, [config, requiredFields]);

  // Validate and return result (useful for submit)
  const validateAndSubmit = useCallback(() => {
    touchAll();
    return validate();
  }, [touchAll, validate]);

  return {
    // State
    config,
    errors,
    touched,
    isValid,
    isDirty,
    isValidating,
    requiredFields,
    
    // Methods
    setConfig,
    handleChange,
    handleBlur,
    validate,
    validateSingleField,
    checkRequired,
    getFieldError,
    reset,
    touchAll,
    validateAndSubmit
  };
};

export default useNodeValidation;
