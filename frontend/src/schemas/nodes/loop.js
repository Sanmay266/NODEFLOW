const loopSchema = {
  type: 'loop',
  category: 'flow-control',
  name: 'Loop',
  description: 'Iterate over arrays, objects, or numeric ranges',
  icon: '🔄',
  color: '#7C3AED',
  hasErrorPort: true,
  
  outputs: [
    { id: 'loop', name: 'Loop Item', type: 'object' },
    { id: 'done', name: 'Done', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    loopType: {
      type: 'select',
      label: 'Loop Type',
      options: [
        { value: 'array', label: 'Array Items' },
        { value: 'range', label: 'Number Range' },
        { value: 'object', label: 'Object Properties' }
      ],
      default: 'array'
    },
    arrayField: {
      type: 'string',
      label: 'Array/Object Field Path',
      placeholder: 'items or data.list',
      description: 'Path to array/object in input data',
      showIf: { loopType: ['array', 'object'] }
    },
    rangeStart: {
      type: 'number',
      label: 'Range Start',
      default: 0,
      showIf: { loopType: 'range' }
    },
    rangeEnd: {
      type: 'number',
      label: 'Range End',
      default: 10,
      showIf: { loopType: 'range' }
    },
    rangeStep: {
      type: 'number',
      label: 'Range Step',
      default: 1,
      showIf: { loopType: 'range' }
    },
    batchSize: {
      type: 'number',
      label: 'Batch Size',
      default: 1,
      min: 1,
      description: 'Process items in batches'
    },
    maxIterations: {
      type: 'number',
      label: 'Max Iterations',
      default: 1000,
      min: 1,
      max: 10000,
      description: 'Safety limit to prevent infinite loops'
    },
    collectResults: {
      type: 'toggle',
      label: 'Collect Results',
      default: true,
      description: 'Store results from all iterations in the node output'
    },
    breakOnError: {
      type: 'toggle',
      label: 'Break on Error',
      default: true,
      description: 'Stop loop if an iteration fails'
    }
  },
  
  groups: [
    { id: 'loop', label: 'Loop', defaultOpen: true },
    { id: 'range', label: 'Range', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Loop Array',
      config: {
        loopType: 'array',
        arrayField: 'items',
        collectResults: true
      }
    },
    {
      name: 'Loop Range',
      config: {
        loopType: 'range',
        rangeStart: 1,
        rangeEnd: 10,
        rangeStep: 1
      }
    }
  ]
};

export default loopSchema;