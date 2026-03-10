const stopSchema = {
  type: 'stop',
  category: 'flow-control',
  name: 'Stop',
  description: 'Stop workflow execution with success or error',
  icon: '🛑',
  color: '#EE4B2B',
  hasErrorPort: false,
  
  outputs: [],
  
  configSchema: {
        stopType: {
            type: 'select',
            label: 'Stop Type',
            options: [
                { value: 'success', label: 'Success (Stop Branch)' },
                { value: 'error', label: 'Error (Fail Workflow)' }
            ],
            default: 'success',
            description: 'Success stops this branch. Error fails the entire workflow.'
        },
        message: {
            type: 'textarea',
            label: 'Message',
            placeholder: 'Workflow stopped: No items to process',
            description: 'Optional message explaining why the workflow stopped. Useful for debugging and logging. Example: "No new orders found", "User not authorized", "Data validation failed"'
        }
  },
  
  groups: [
    { id: 'stop', label: 'Stop', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Stop Success',
      config: { stopType: 'success', message: 'Workflow completed successfully' }
    },
    {
      name: 'Stop on Error',
      config: { stopType: 'error', message: 'Critical validation failed: Missing required fields' }
    },
    {
      name: 'Stop Branch - No Data',
      config: { stopType: 'success', message: 'No new items to process' }
    }
  ]
};

export default stopSchema;
