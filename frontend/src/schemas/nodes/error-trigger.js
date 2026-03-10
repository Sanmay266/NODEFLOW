/**
 * Error Trigger Node Schema
 * Triggers workflows when errors occur in other workflows
 */

const errorTriggerSchema = {
  type: 'error-trigger',
  category: 'triggers',
  name: 'Error Trigger',
  description: 'Trigger workflow when errors occur in other workflows',
  icon: '⚠️',
  color: '#DC2626',
  isTrigger: true,
  hasErrorPort: false,
  
  outputs: [
    { id: 'success', name: 'Error Data', type: 'object' }
  ],
  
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
        { value: 'authentication', label: 'Authentication Errors' }
      ],
      default: ['all'],
      description: 'Which types of errors should trigger this workflow'
    },
    workflowIds: {
      type: 'text',
      label: 'Monitor Workflows',
      placeholder: 'Leave empty to monitor all workflows',
      description: 'Comma-separated workflow IDs to monitor (leave empty for all)'
    },
    nodeTypes: {
      type: 'multiselect',
      label: 'Node Types',
      options: [
        { value: 'http-request', label: 'HTTP Request' },
        { value: 'postgres', label: 'PostgreSQL' },
        { value: 'mysql', label: 'MySQL' },
        { value: 'mongodb', label: 'MongoDB' },
        { value: 'code', label: 'Code' },
        { value: 'google-sheets', label: 'Google Sheets' },
        { value: 'gmail', label: 'Gmail' },
        { value: 'slack', label: 'Slack' },
        { value: 'telegram', label: 'Telegram' }
      ],
      placeholder: 'Leave empty to monitor all node types',
      description: 'Specific node types to monitor for errors'
    },
    minSeverity: {
      type: 'select',
      label: 'Minimum Severity',
      options: [
        { value: 'error', label: 'Error' },
        { value: 'critical', label: 'Critical' }
      ],
      default: 'error',
      description: 'Minimum error severity level to trigger this workflow'
    }
  },
  
  groups: [
    { id: 'errors', label: 'Error Types', defaultOpen: true },
    { id: 'filters', label: 'Filters', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Monitor All Errors',
      config: { errorTypes: ['all'], minSeverity: 'error' }
    },
    {
      name: 'Monitor HTTP Errors',
      config: { errorTypes: ['http'], nodeTypes: ['http-request'] }
    }
  ]
};

export default errorTriggerSchema;
