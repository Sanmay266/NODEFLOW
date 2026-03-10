/**
 * Aggregate Node Schema
 * Combine multiple items with grouping and aggregation
 */

const aggregateSchema = {
  type: 'aggregate',
  category: 'processors',
  name: 'Aggregate',
  description: 'Combine items: array, sum, group, distinct, first/last',
  icon: '📦',
  color: '#10B981',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Result', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    aggregateMode: {
      type: 'select',
      label: 'Mode',
      options: [
        { value: 'array', label: 'Collect as Array' },
        { value: 'sum', label: 'Sum Values' },
        { value: 'average', label: 'Average Values' },
        { value: 'min', label: 'Minimum Value' },
        { value: 'max', label: 'Maximum Value' },
        { value: 'count', label: 'Count Items' },
        { value: 'groupBy', label: 'Group By Field' },
        { value: 'first', label: 'First Item' },
        { value: 'last', label: 'Last Item' },
        { value: 'distinct', label: 'Distinct/Unique' },
        { value: 'concat', label: 'Concatenate Strings' },
        { value: 'flatten', label: 'Flatten Arrays' },
        { value: 'merge', label: 'Merge Objects' }
      ],
      default: 'array'
    },
    field: {
      type: 'string',
      label: 'Field',
      placeholder: 'price',
      description: 'Dot path to field to aggregate (e.g. data.amount)',
      showIf: { aggregateMode: ['sum', 'average', 'min', 'max', 'distinct', 'concat'] }
    },
    groupByField: {
      type: 'string',
      label: 'Group By Field',
      placeholder: 'category',
      description: 'Field to group items by',
      showIf: { aggregateMode: ['groupBy'] }
    },
    groupAggregation: {
      type: 'select',
      label: 'Group Aggregation',
      options: [
        { value: '', label: 'None (keep items)' },
        { value: 'sum', label: 'Sum' },
        { value: 'average', label: 'Average' },
        { value: 'min', label: 'Min' },
        { value: 'max', label: 'Max' },
        { value: 'count', label: 'Count' }
      ],
      default: '',
      description: 'Aggregate values within each group',
      showIf: { aggregateMode: ['groupBy'] }
    },
    separator: {
      type: 'string',
      label: 'Separator',
      default: ', ',
      description: 'String to join values with',
      showIf: { aggregateMode: ['concat'] }
    },
    flattenDepth: {
      type: 'number',
      label: 'Flatten Depth',
      default: 1,
      description: 'How deep to flatten nested arrays',
      showIf: { aggregateMode: ['flatten'] }
    },
    outputField: {
      type: 'string',
      label: 'Output Field Name',
      default: 'result',
      description: 'Name of the field containing the result'
    }
  },
  
  groups: [
    { id: 'aggregate', label: 'Aggregate', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Sum Values',
      config: { aggregateMode: 'sum', field: 'amount' }
    },
    {
      name: 'Group By Category',
      config: { aggregateMode: 'groupBy', groupByField: 'category' }
    }
  ]
};

export default aggregateSchema;
