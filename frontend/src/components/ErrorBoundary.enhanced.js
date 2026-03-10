/**
 * Enhanced Error Boundary with Granular Error Handling
 * 
 * Features:
 * - Granular error boundaries per feature
 * - Automatic retry logic for transient failures
 * - Error reporting/telemetry
 * - User-friendly error messages
 * - Error recovery strategies
 */

import React from 'react';
import { AlertTriangle, RefreshCw, Home, Bug } from 'lucide-react';

/**
 * Error types and their recovery strategies
 */
const ERROR_TYPES = {
  NETWORK: 'network',
  VALIDATION: 'validation',
  EXECUTION: 'execution',
  RENDER: 'render',
  UNKNOWN: 'unknown'
};

const ERROR_RECOVERY = {
  [ERROR_TYPES.NETWORK]: {
    canRetry: true,
    maxRetries: 3,
    message: 'Network connection issue. Please check your internet connection.',
    action: 'Retry'
  },
  [ERROR_TYPES.VALIDATION]: {
    canRetry: false,
    maxRetries: 0,
    message: 'Invalid data detected. Please check your workflow configuration.',
    action: 'Go Back'
  },
  [ERROR_TYPES.EXECUTION]: {
    canRetry: true,
    maxRetries: 2,
    message: 'Workflow execution failed. This might be temporary.',
    action: 'Retry Execution'
  },
  [ERROR_TYPES.RENDER]: {
    canRetry: true,
    maxRetries: 1,
    message: 'Display error occurred. Refreshing might help.',
    action: 'Refresh'
  },
  [ERROR_TYPES.UNKNOWN]: {
    canRetry: true,
    maxRetries: 1,
    message: 'An unexpected error occurred.',
    action: 'Try Again'
  }
};

/**
 * Classify error type based on error message and stack
 */
function classifyError(error) {
  const message = error?.message?.toLowerCase() || '';
  const stack = error?.stack?.toLowerCase() || '';
  
  if (message.includes('network') || message.includes('fetch') || message.includes('timeout')) {
    return ERROR_TYPES.NETWORK;
  }
  
  if (message.includes('validation') || message.includes('invalid')) {
    return ERROR_TYPES.VALIDATION;
  }
  
  if (message.includes('execution') || message.includes('workflow')) {
    return ERROR_TYPES.EXECUTION;
  }
  
  if (stack.includes('render') || message.includes('render')) {
    return ERROR_TYPES.RENDER;
  }
  
  return ERROR_TYPES.UNKNOWN;
}

/**
 * Send error to telemetry service
 */
async function reportError(error, errorInfo, context = {}) {
  try {
    // In production, send to error tracking service (Sentry, LogRocket, etc.)
    if (process.env.NODE_ENV === 'production') {
      // Example: Sentry.captureException(error, { contexts: { react: errorInfo, ...context } });
      console.error('[Error Telemetry]', {
        error: error.toString(),
        stack: error.stack,
        componentStack: errorInfo?.componentStack,
        context,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent
      });
    } else {
      console.error('[Error Boundary]', error, errorInfo, context);
    }
  } catch (reportingError) {
    console.error('[Error Reporting Failed]', reportingError);
  }
}

/**
 * Enhanced Error Boundary Component
 */
class EnhancedErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorType: ERROR_TYPES.UNKNOWN,
      retryCount: 0,
      isRetrying: false
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Filter out benign errors
    if (this.isBenignError(error)) {
      console.warn('[Benign Error Suppressed]', error.message);
      this.setState({ hasError: false, error: null, errorInfo: null });
      return;
    }
    
    // Classify error
    const errorType = classifyError(error);
    
    // Report error
    reportError(error, errorInfo, {
      feature: this.props.feature || 'unknown',
      errorType,
      retryCount: this.state.retryCount
    });
    
    // Update state
    this.setState({
      error,
      errorInfo,
      errorType
    });
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo, errorType);
    }
  }

  isBenignError(error) {
    const benignPatterns = [
      /ResizeObserver/i,
      /ResizeObserver loop/i,
      /ResizeObserver loop completed/i
    ];
    
    return benignPatterns.some(pattern => 
      pattern.test(error?.message || '')
    );
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorType: ERROR_TYPES.UNKNOWN,
      retryCount: 0,
      isRetrying: false
    });
    
    // Call custom reset handler if provided
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleRetry = async () => {
    const { errorType, retryCount } = this.state;
    const recovery = ERROR_RECOVERY[errorType];
    
    if (!recovery.canRetry || retryCount >= recovery.maxRetries) {
      return;
    }
    
    this.setState({ isRetrying: true });
    
    // Wait before retry (exponential backoff)
    const delay = Math.min(1000 * Math.pow(2, retryCount), 5000);
    await new Promise(resolve => setTimeout(resolve, delay));
    
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: retryCount + 1,
      isRetrying: false
    });
    
    // Call custom retry handler if provided
    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  handleGoHome = () => {
    window.location.href = '/dashboard';
  };

  handleReportBug = () => {
    const { error, errorInfo } = this.state;
    const bugReport = {
      error: error?.toString(),
      stack: error?.stack,
      componentStack: errorInfo?.componentStack,
      feature: this.props.feature,
      timestamp: new Date().toISOString()
    };
    
    // Open bug report form or copy to clipboard
    const reportText = JSON.stringify(bugReport, null, 2);
    navigator.clipboard.writeText(reportText);
    alert('Error details copied to clipboard. Please share with support.');
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo, errorType, retryCount, isRetrying } = this.state;
      const recovery = ERROR_RECOVERY[errorType];
      const canRetry = recovery.canRetry && retryCount < recovery.maxRetries;
      
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback({
          error,
          errorInfo,
          errorType,
          reset: this.handleReset,
          retry: this.handleRetry,
          canRetry
        });
      }
      
      // Default fallback UI
      return (
        <div className="flex items-center justify-center min-h-screen bg-gray-50 p-4">
          <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
            <div className="text-center">
              <AlertTriangle className="mx-auto mb-4 text-red-500" size={48} />
              
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {this.props.title || 'Something went wrong'}
              </h2>
              
              <p className="text-gray-600 mb-6">
                {recovery.message}
              </p>
              
              {retryCount > 0 && (
                <p className="text-sm text-gray-500 mb-4">
                  Retry attempt {retryCount} of {recovery.maxRetries}
                </p>
              )}
              
              {/* Error details (dev mode only) */}
              {process.env.NODE_ENV === 'development' && error && (
                <details className="text-left bg-gray-100 p-4 rounded-md mb-6 text-sm">
                  <summary className="cursor-pointer font-medium text-gray-700 mb-2">
                    Error Details
                  </summary>
                  <div className="space-y-2">
                    <div>
                      <strong>Type:</strong> {errorType}
                    </div>
                    <div>
                      <strong>Message:</strong>
                      <pre className="mt-1 text-xs overflow-auto bg-white p-2 rounded">
                        {error.toString()}
                      </pre>
                    </div>
                    {errorInfo?.componentStack && (
                      <div>
                        <strong>Component Stack:</strong>
                        <pre className="mt-1 text-xs overflow-auto bg-white p-2 rounded max-h-40">
                          {errorInfo.componentStack}
                        </pre>
                      </div>
                    )}
                  </div>
                </details>
              )}
              
              {/* Action buttons */}
              <div className="flex flex-col gap-3">
                {canRetry && (
                  <button
                    onClick={this.handleRetry}
                    disabled={isRetrying}
                    className="w-full px-4 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium transition-colors"
                  >
                    <RefreshCw size={18} className={isRetrying ? 'animate-spin' : ''} />
                    {isRetrying ? 'Retrying...' : recovery.action}
                  </button>
                )}
                
                <button
                  onClick={this.handleReset}
                  className="w-full px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 flex items-center justify-center gap-2 font-medium transition-colors"
                >
                  <RefreshCw size={18} />
                  Reset
                </button>
                
                <button
                  onClick={this.handleGoHome}
                  className="w-full px-4 py-3 border border-gray-300 text-gray-600 rounded-md hover:bg-gray-50 flex items-center justify-center gap-2 transition-colors"
                >
                  <Home size={18} />
                  Go to Dashboard
                </button>
                
                <button
                  onClick={this.handleReportBug}
                  className="w-full px-4 py-2 text-sm text-gray-500 hover:text-gray-700 flex items-center justify-center gap-2 transition-colors"
                >
                  <Bug size={16} />
                  Report Bug
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Feature-specific error boundaries
 */
export const WorkflowErrorBoundary = (props) => (
  <EnhancedErrorBoundary
    feature="workflow"
    title="Workflow Error"
    {...props}
  />
);

export const ExecutionErrorBoundary = (props) => (
  <EnhancedErrorBoundary
    feature="execution"
    title="Execution Error"
    {...props}
  />
);

export const CanvasErrorBoundary = (props) => (
  <EnhancedErrorBoundary
    feature="canvas"
    title="Canvas Error"
    {...props}
  />
);

export const NodeErrorBoundary = (props) => (
  <EnhancedErrorBoundary
    feature="node"
    title="Node Error"
    {...props}
  />
);

export default EnhancedErrorBoundary;
