/**
 * Error Handling Hook
 * 
 * Provides consistent error handling across the application
 * with retry logic, user feedback, and error reporting
 */

import { useState, useCallback, useRef } from 'react';
import { useNotification } from '../components/NotificationProvider';

/**
 * Error severity levels
 */
export const ERROR_SEVERITY = {
  INFO: 'info',
  WARNING: 'warning',
  ERROR: 'error',
  CRITICAL: 'critical'
};

/**
 * Determine if error is retryable
 */
function isRetryableError(error) {
  // Network errors
  if (error.message?.includes('fetch') || error.message?.includes('network')) {
    return true;
  }
  
  // Timeout errors
  if (error.message?.includes('timeout')) {
    return true;
  }
  
  // 5xx server errors
  if (error.status >= 500 && error.status < 600) {
    return true;
  }
  
  // Rate limit errors (429)
  if (error.status === 429) {
    return true;
  }
  
  return false;
}

/**
 * Get user-friendly error message
 */
function getUserFriendlyMessage(error) {
  // Network errors
  if (error.message?.includes('fetch') || error.message?.includes('Failed to fetch')) {
    return 'Unable to connect to server. Please check your internet connection.';
  }
  
  // Timeout errors
  if (error.message?.includes('timeout')) {
    return 'Request timed out. Please try again.';
  }
  
  // Authentication errors
  if (error.status === 401) {
    return 'Your session has expired. Please log in again.';
  }
  
  // Permission errors
  if (error.status === 403) {
    return 'You don\'t have permission to perform this action.';
  }
  
  // Not found errors
  if (error.status === 404) {
    return 'The requested resource was not found.';
  }
  
  // Validation errors
  if (error.status === 400) {
    return error.message || 'Invalid request. Please check your input.';
  }
  
  // Rate limit errors
  if (error.status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }
  
  // Server errors
  if (error.status >= 500) {
    return 'Server error occurred. Our team has been notified.';
  }
  
  // Default message
  return error.message || 'An unexpected error occurred. Please try again.';
}

/**
 * Error handler hook
 */
export function useErrorHandler(options = {}) {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    onError,
    showNotification = true
  } = options;
  
  const { showNotification: notify } = useNotification();
  const [error, setError] = useState(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const retryCountRef = useRef(0);
  
  /**
   * Handle error with retry logic
   */
  const handleError = useCallback(async (error, context = {}) => {
    console.error('[Error Handler]', error, context);
    
    // Set error state
    setError(error);
    
    // Get user-friendly message
    const message = getUserFriendlyMessage(error);
    
    // Show notification
    if (showNotification) {
      notify(message, 'error');
    }
    
    // Call custom error handler
    if (onError) {
      onError(error, context);
    }
    
    // Check if retryable
    if (isRetryableError(error) && retryCountRef.current < maxRetries) {
      return { shouldRetry: true, retryCount: retryCountRef.current };
    }
    
    return { shouldRetry: false, retryCount: retryCountRef.current };
  }, [maxRetries, onError, showNotification, notify]);
  
  /**
   * Execute function with error handling and retry logic
   */
  const executeWithRetry = useCallback(async (fn, context = {}) => {
    retryCountRef.current = 0;
    setError(null);
    
    while (retryCountRef.current <= maxRetries) {
      try {
        const result = await fn();
        retryCountRef.current = 0;
        setIsRetrying(false);
        return { success: true, data: result };
      } catch (err) {
        const { shouldRetry } = await handleError(err, context);
        
        if (shouldRetry && retryCountRef.current < maxRetries) {
          retryCountRef.current++;
          setIsRetrying(true);
          
          // Exponential backoff
          const delay = retryDelay * Math.pow(2, retryCountRef.current - 1);
          await new Promise(resolve => setTimeout(resolve, delay));
          
          console.log(`[Retry ${retryCountRef.current}/${maxRetries}]`, context);
          continue;
        }
        
        setIsRetrying(false);
        return { success: false, error: err };
      }
    }
    
    setIsRetrying(false);
    return { success: false, error: error };
  }, [maxRetries, retryDelay, handleError, error]);
  
  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setError(null);
    retryCountRef.current = 0;
    setIsRetrying(false);
  }, []);
  
  /**
   * Wrap async function with error handling
   */
  const wrapAsync = useCallback((fn) => {
    return async (...args) => {
      try {
        return await fn(...args);
      } catch (err) {
        await handleError(err, { function: fn.name, args });
        throw err;
      }
    };
  }, [handleError]);
  
  return {
    error,
    isRetrying,
    retryCount: retryCountRef.current,
    handleError,
    executeWithRetry,
    clearError,
    wrapAsync
  };
}

/**
 * Hook for handling API errors specifically
 */
export function useApiErrorHandler() {
  const { showNotification } = useNotification();
  
  const handleApiError = useCallback((error, context = {}) => {
    console.error('[API Error]', error, context);
    
    // Extract error details
    const status = error.response?.status || error.status;
    const message = error.response?.data?.message || error.message;
    const details = error.response?.data?.details;
    
    // Get user-friendly message
    const userMessage = getUserFriendlyMessage({ status, message });
    
    // Show notification
    showNotification(userMessage, 'error');
    
    // Handle specific status codes
    if (status === 401) {
      // Redirect to login
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    }
    
    return {
      status,
      message,
      details,
      userMessage,
      isRetryable: isRetryableError({ status, message })
    };
  }, [showNotification]);
  
  return { handleApiError };
}

export default useErrorHandler;
