import { COMMON_FIELDS } from '../common-fields.js';

const filterSchema = {
  type: 'filter',
  category: 'processors',
  name: 'Filter',
  description: 'Filter items based on conditions',
  icon: '🔍',
  color: '#10B981',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Matched', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    filterType: {
      type: 'select',
      label: 'Filter Type',
      options: [
        { value: 'condition', label: 'By Condition (JS)' },
        { value: 'field', label: 'By Field Value' }
      ],
      default: 'condition'
    },
    condition: {
      type: 'code',
      label: 'Condition',
      language: 'javascript',
      placeholder: 'return item.value > 10;',
      description: 'JavaScript predicate receiving each item. Must return true/false.',
      showIf: { filterType: 'condition' }
    },
    field: {
      type: 'string',
      label: 'Field Path',
      placeholder: 'status',
      description: 'Dot path to field (e.g. status, data.count)',
      showIf: { filterType: 'field' }
    },
    value: {
      type: 'string',
      label: 'Expected Value',
      description: 'Items are kept where field strictly equals this value (string comparison)',
      showIf: { filterType: 'field' }
    },
    inputValidation: COMMON_FIELDS.inputValidation
  },
  
  groups: [
    { id: 'filter', label: 'Filter', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Filter by Condition',
      config: {
        filterType: 'condition',
        condition: 'return item.value > 10;'
      }
    },
    {
      name: 'Filter by Field Value',
      config: {
        filterType: 'field',
        field: 'status',
        value: 'active'
      }
    }
  ]
};

export default filterSchema;