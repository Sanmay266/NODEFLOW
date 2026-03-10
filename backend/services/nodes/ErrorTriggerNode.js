/**
 * Error Trigger Node
 * Triggers workflows when errors occur in other workflows
 */

const BaseNode = require('../BaseNode');

class ErrorTriggerNode extends BaseNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.errorTypes = config.errorTypes || ['all']; // all, timeout, validation, execution, http
    this.workflowIds = config.workflowIds || []; // Empty = all workflows
    this.nodeTypes = config.nodeTypes || []; // Empty = all node types
    this.minSeverity = config.minSeverity || 'error'; // error, critical
  }

  reset() {
    super.reset && super.reset();
  }

  // Error triggers are activated by the error handling system
  async execute(inputs, context) {
    try {
      const errorData = context.errorData || {};
      
      this.logger.log('Error Trigger activated', {
        errorType: errorData.type,
        workflowId: errorData.workflowId,
        nodeId: errorData.nodeId,
        severity: errorData.severity,
      });

      // Check if this error matches our filters
      if (!this.shouldTrigger(errorData)) {
        return {
          triggered: false,
          reason: 'Error does not match trigger filters',
        };
      }

      // Return error information for the workflow
      return {
        triggered: true,
        error: {
          type: errorData.type || 'unknown',
          message: errorData.message || 'Unknown error',
          severity: errorData.severity || 'error',
          timestamp: errorData.timestamp || new Date().toISOString(),
          workflow: {
            id: errorData.workflowId,
            name: errorData.workflowName,
            executionId: errorData.executionId,
          },
          node: {
            id: errorData.nodeId,
            type: errorData.nodeType,
            name: errorData.nodeName,
          },
          stack: errorData.stack,
          context: errorData.context || {},
        },
      };

    } catch (error) {
      this.logger.error('Error Trigger execution failed', error);
      throw new Error(`Error Trigger execution failed: ${error.message}`);
    }
  }

  shouldTrigger(errorData) {
    // Check error type filter
    if (this.errorTypes.length > 0 && !this.errorTypes.includes('all')) {
      if (!this.errorTypes.includes(errorData.type)) {
        return false;
      }
    }

    // Check workflow filter
    if (this.workflowIds.length > 0) {
      if (!this.workflowIds.includes(errorData.workflowId)) {
        return false;
      }
    }

    // Check node type filter
    if (this.nodeTypes.length > 0) {
      if (!this.nodeTypes.includes(errorData.nodeType)) {
        return false;
      }
    }

    // Check severity filter
    const severityLevels = { error: 1, critical: 2 };
    const minLevel = severityLevels[this.minSeverity] || 1;
    const errorLevel = severityLevels[errorData.severity] || 1;
    
    if (errorLevel < minLevel) {
      return false;
    }

    return true;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Error Trigger',
      description: 'Trigger workflow when errors occur',
      icon: '⚠️',
      color: '#DC2626',
      category: 'triggers',
      isTrigger: true,
      outputs: [{ id: 'output', name: 'Error Data', type: 'any' }],
      configSchema: {
        errorTypes: {
          type: 'multiselect',
          label: 'Error Types',
          options: [
            { value: 'all', label: 'All Errors' },
            { value: 'timeout', label: 'Timeout Errors' },
            { value: 'validation', label: 'Validation Errors' },
            { value: 'execution', label: 'Execution Errors' },
            { value: 'http', label: 'HTTP Errors' },
            { value: 'database', label: 'Database Errors' },
            { value: 'authentication', label: 'Authentication Errors' },
          ],
          default: ['all'],
          description: 'Which types of errors should trigger this workflow',
        },
        workflowIds: {
          type: 'workflow-multiselect',
          label: 'Monitor Workflows',
          placeholder: 'Leave empty to monitor all workflows',
          description: 'Specific workflows to monitor for errors',
        },
        nodeTypes: {
          type: 'multiselect',
          label: 'Node Types',
          options: [
            { value: 'http-request', label: 'HTTP Request' },
            { value: 'database', label: 'Database Nodes' },
            { value: 'code', label: 'Code Nodes' },
            { value: 'integration', label: 'Integration Nodes' },
          ],
          placeholder: 'Leave empty to monitor all node types',
          description: 'Specific node types to monitor',
        },
        minSeverity: {
          type: 'select',
          label: 'Minimum Severity',
          options: [
            { value: 'error', label: 'Error' },
            { value: 'critical', label: 'Critical' },
          ],
          default: 'error',
          description: 'Minimum error severity to trigger',
        },
      },
    };
  }

  validateConfig(config) {
    if (config.errorTypes && !Array.isArray(config.errorTypes)) {
      throw new Error('errorTypes must be an array');
    }

    if (config.workflowIds && !Array.isArray(config.workflowIds)) {
      throw new Error('workflowIds must be an array');
    }

    if (config.nodeTypes && !Array.isArray(config.nodeTypes)) {
      throw new Error('nodeTypes must be an array');
    }

    const validSeverities = ['error', 'critical'];
    if (config.minSeverity && !validSeverities.includes(config.minSeverity)) {
      throw new Error(`Invalid severity: ${config.minSeverity}`);
    }

    return super.validateConfig(config);
  }
}

module.exports = ErrorTriggerNode;
