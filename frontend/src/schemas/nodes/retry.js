const retrySchema = {
  type: 'retry',
  category: 'flow-control',
  name: 'Retry',
  description: 'Manage retries for failing flows with backoff strategies',
  icon: '🔄',
  color: '#F59E0B',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
        maxRetries: {
            type: 'number',
            label: 'Max Retries',
            default: 3,
            min: 1,
            max: 20
        },
        strategy: {
            type: 'select',
            label: 'Backoff Strategy',
            options: [
                { value: 'constant', label: 'Constant' },
                { value: 'linear', label: 'Linear' },
                { value: 'exponential', label: 'Exponential' }
            ],
            default: 'linear'
        },
        delay: {
            type: 'number',
            label: 'Base Delay (ms)',
            default: 1000,
            min: 0
        }
  },
  
  groups: [
    { id: 'retry', label: 'Retry', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Exponential Backoff',
      config: { maxRetries: 3, strategy: 'exponential', delay: 1000 }
    }
  ]
};

export default retrySchema;
