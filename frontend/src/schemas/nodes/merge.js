/**
 * Merge Node Schema - Aligned with backend MergeNode and n8n-style merge modes
 */
const mergeSchema = {
  type: 'merge',
  category: 'flow-control',
  name: 'Merge',
  description: 'Combine multiple inputs into one output using various strategies',
  icon: '🔗',
  color: '#7C3AED',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Merged', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    mergeMode: {
      type: 'select',
      label: 'Merge Mode',
      options: [
        { value: 'append', label: 'Append Arrays' },
        { value: 'merge', label: 'Merge Objects (deep merge)' },
        { value: 'combine', label: 'Combine as Object (by input id)' },
        { value: 'zip', label: 'Zip Arrays (by index)' },
        { value: 'first', label: 'Use First Input' },
        { value: 'last', label: 'Use Last Input' }
      ],
      default: 'append'
    },
    outputKey: {
      type: 'string',
      label: 'Output Key',
      default: 'merged',
      description: 'Key under which merged data is returned'
    },
    waitForAll: {
      type: 'toggle',
      label: 'Wait for All Inputs',
      default: true,
      description: 'Wait for all expected input branches before merging'
    },
    expectedInputs: {
      type: 'array',
      label: 'Expected Input IDs',
      default: ['input1', 'input2'],
      description: 'List of input handles to wait for (must match edge handles)'
    },
    inputTimeout: {
      type: 'number',
      label: 'Input Timeout (ms)',
      default: 30000,
      min: 1000,
      max: 300000,
      description: 'How long to wait for missing inputs before proceeding'
    }
  },
  
  groups: [
    { id: 'merge', label: 'Merge', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Append Arrays',
      config: { mergeMode: 'append', waitForAll: true }
    },
    {
      name: 'Merge Objects',
      config: { mergeMode: 'merge', waitForAll: true }
    }
  ]
};

export default mergeSchema;
