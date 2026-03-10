const manualTriggerSchema = {
  type: 'manual-trigger',
  category: 'triggers',
  name: 'Manual Trigger',
  description: 'Start workflow manually with a button',
  icon: '▶️',
  color: '#059669',
  isTrigger: true,
  hasErrorPort: false,
  
  outputs: [
    { id: 'success', name: 'Start', type: 'object' }
  ],
  
  configSchema: {
    buttonText: {
      type: 'string',
      label: 'Button Text',
      default: 'Execute Workflow',
      noExpression: true
    },
    description: {
      type: 'textarea',
      label: 'Description',
      placeholder: 'Describe what this workflow does',
      noExpression: true
    },
    confirmBeforeRun: {
      type: 'toggle',
      label: 'Confirm Before Run',
      default: false
    }
  },
  
  groups: [
    { id: 'trigger', label: 'Trigger', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Simple Manual Trigger',
      config: { buttonText: 'Run Workflow', confirmBeforeRun: false }
    }
  ]
};

export default manualTriggerSchema;