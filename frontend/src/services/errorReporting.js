/**
 * Error Reporting Service
 * 
 * Centralized error reporting and telemetry
 * Integrates with error tracking services (Sentry, LogRocket, etc.)
 */

/**
 * Error context information
 */
class ErrorContext {
  constructor() {
    this.user = null;
    this.workflow = null;
    this.node = null;
    this.execution = null;
    this.tags = {};
    this.extra = {};
  }
  
  setUser(user) {
    this.user = user ? {
      id: user.id,
      email: user.email
    } : null;
    return this;
  }
  
  setWorkflow(workflow) {
    this.workflow = workflow ? {
      id: workflow.id,
      name: workflow.name
    } : null;
    return this;
  }
  
  setNode(node) {
    this.node = node ? {
      id: node.id,
      type: node.type
    } : null;
    return this;
  }
  
  setExecution(execution) {
    this.execution = execution ? {
      id: execution.id,
      status: execution.status
    } : null;
    return this;
  }
  
  setTag(key, value) {
    this.tags[key] = value;
    return this;
  }
  
  setExtra(key, value) {
    this.extra[key] = value;
    return this;
  }
  
  toObject() {
    return {
      user: this.user,
      workflow: this.workflow,
      node: this.node,
      execution: this.execution,
      tags: this.tags,
      extra: this.extra
    };
  }
}

/**
 * Error reporting service
 */
class ErrorReportingService {
  constructor() {
    this.enabled = process.env.NODE_ENV === 'production';
    this.context = new ErrorContext();
    this.errorQueue = [];
    this.maxQueueSize = 50;
  }
  
  /**
   * Initialize error reporting service
   */
  init(config = {}) {
    if (!this.enabled) {
      console.log('[Error Reporting] Disabled in development mode');
      return;
    }
    
    // Initialize Sentry or other error tracking service
    // Example: Sentry.init({ dsn: config.dsn, environment: config.environment });
    
    console.log('[Error Reporting] Initialized');
  }
  
  /**
   * Set global context
   */
  setContext(context) {
    if (context.user) this.context.setUser(context.user);
    if (context.workflow) this.context.setWorkflow(context.workflow);
    if (context.node) this.context.setNode(context.node);
    if (context.execution) this.context.setExecution(context.execution);
    if (context.tags) {
      Object.entries(context.tags).forEach(([key, value]) => {
        this.context.setTag(key, value);
      });
    }
    if (context.extra) {
      Object.entries(context.extra).forEach(([key, value]) => {
        this.context.setExtra(key, value);
      });
    }
  }
  
  /**
   * Clear context
   */
  clearContext() {
    this.context = new ErrorContext();
  }
  
  /**
   * Report error
   */
  captureError(error, additionalContext = {}) {
    const errorData = {
      message: error.message,
      stack: error.stack,
      name: error.name,
      timestamp: new Date().toISOString(),
      context: {
        ...this.context.toObject(),
        ...additionalContext
      },
      userAgent: navigator.userAgent,
      url: window.location.href
    };
    
    // Add to queue
    this.errorQueue.push(errorData);
    if (this.errorQueue.length > this.maxQueueSize) {
      this.errorQueue.shift();
    }
    
    // Log to console in development
    if (!this.enabled) {
      console.error('[Error Report]', errorData);
      return;
    }
    
    // Send to error tracking service
    try {
      // Example: Sentry.captureException(error, { contexts: errorData.context });
      this.sendToBackend(errorData);
    } catch (reportingError) {
      console.error('[Error Reporting Failed]', reportingError);
    }
  }
  
  /**
   * Report message
   */
  captureMessage(message, level = 'info', additionalContext = {}) {
    const messageData = {
      message,
      level,
      timestamp: new Date().toISOString(),
      context: {
        ...this.context.toObject(),
        ...additionalContext
      }
    };
    
    if (!this.enabled) {
      console.log('[Message Report]', messageData);
      return;
    }
    
    try {
      // Example: Sentry.captureMessage(message, level);
      this.sendToBackend(messageData);
    } catch (reportingError) {
      console.error('[Message Reporting Failed]', reportingError);
    }
  }
  
  /**
   * Send error to backend
   */
  async sendToBackend(data) {
    try {
      await fetch('/api/errors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
    } catch (error) {
      console.error('[Backend Error Reporting Failed]', error);
    }
  }
  
  /**
   * Get error queue
   */
  getErrorQueue() {
    return [...this.errorQueue];
  }
  
  /**
   * Clear error queue
   */
  clearErrorQueue() {
    this.errorQueue = [];
  }
}

// Singleton instance
const errorReporting = new ErrorReportingService();

export default errorReporting;
export { ErrorContext };
