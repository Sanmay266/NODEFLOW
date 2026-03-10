const splitSchema = {
  type: 'split',
  category: 'processors',
  name: 'Split',
  description: 'Split array into individual items or batches',
  icon: '✂️',
  color: '#F59E0B',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Items', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    arrayField: {
      type: 'string',
      label: 'Array Field Path',
      placeholder: 'items',
      description: 'Dot-notation path to the array in input data. Examples: "items", "data.results", "response.users". Leave empty to split the root array if input is already an array.'
    },
    batchSize: {
      type: 'number',
      label: 'Batch Size',
      default: 1,
      min: 1,
      description: 'Number of items per batch. When 1, outputs individual items.'
    },
    includeIndex: {
      type: 'toggle',
      label: 'Include Index (UI only)',
      default: false,
      description: 'Add index to each item (requires backend support to actually include index).'
    }
  },
  
  groups: [
    { id: 'split', label: 'Split', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Split Array',
      config: { arrayField: 'items', batchSize: 1 }
    },
    {
      name: 'Batch Processing (10 items)',
      config: { arrayField: 'items', batchSize: 10 }
    },
    {
      name: 'Split Nested Array',
      config: { arrayField: 'data.results', batchSize: 1 }
    },
    {
      name: 'Process in Batches of 50',
      config: { arrayField: 'users', batchSize: 50 }
    }
  ]
};

export default splitSchema;