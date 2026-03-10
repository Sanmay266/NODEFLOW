const waitSchema = {
  type: 'wait',
  category: 'flow-control',
  name: 'Wait',
  description: 'Pause workflow execution for a specified time',
  icon: '⏸️',
  color: '#7C3AED',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Continue', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    resume: {
      type: 'select',
      label: 'Resume',
      options: [
        { value: 'timeInterval', label: 'After Time Interval' },
        { value: 'webhook', label: 'On Webhook Call' },
        { value: 'specificTime', label: 'At Specific Time' }
      ],
      default: 'timeInterval',
      description: 'How to resume workflow execution after waiting'
    },
    amount: {
      type: 'number',
      label: 'Wait Amount',
      default: 1,
      description: 'How long to wait before continuing. Example: 5 minutes, 2 hours, 1 day',
      showIf: { resume: 'timeInterval' }
    },
    unit: {
      type: 'select',
      label: 'Wait Unit',
      options: ['seconds', 'minutes', 'hours', 'days'],
      default: 'hours',
      description: 'Time unit for the wait duration',
      showIf: { resume: 'timeInterval' }
    },
    condition: {
      type: 'code',
      label: 'Resume Condition',
      language: 'javascript',
      placeholder: 'return $json.status === "ready"',
      description: 'Optional: JavaScript condition to check before resuming. Return true to continue. Example: return $json.approved === true',
      showIf: { resume: 'webhook' }
    },
    specificTime: {
      type: 'string',
      label: 'Specific Time',
      placeholder: '2024-12-25T09:00:00Z',
      description: 'ISO 8601 timestamp when to resume. Example: 2024-12-25T09:00:00Z',
      showIf: { resume: 'specificTime' }
    }
  },
  
  groups: [
    { id: 'wait', label: 'Wait', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Wait 5 Minutes',
      config: { resume: 'timeInterval', amount: 5, unit: 'minutes' }
    },
    {
      name: 'Wait 1 Hour',
      config: { resume: 'timeInterval', amount: 1, unit: 'hours' }
    },
    {
      name: 'Wait Until Specific Time',
      config: { resume: 'specificTime', specificTime: '2024-12-25T09:00:00Z' }
    },
    {
      name: 'Wait for Webhook with Condition',
      config: { 
        resume: 'webhook', 
        condition: 'return $json.approved === true' 
      }
    }
  ]
};

export default waitSchema;