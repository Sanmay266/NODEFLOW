const setSchema = {
  type: 'set',
  category: 'processors',
  name: 'Set',
  description: 'Set or modify data fields',
  icon: '📝',
  color: '#F59E0B',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    mode: {
      type: 'select',
      label: 'Mode',
      options: [
        { value: 'set', label: 'Set Values (replace object)' },
        { value: 'add', label: 'Add/Overwrite Fields' },
        { value: 'remove', label: 'Remove Fields' },
        { value: 'statistics', label: 'Calculate Statistics (backend only)' }
      ],
      default: 'set'
    },
    fields: {
      type: 'json',
      label: 'Fields',
      placeholder: '{"newField": "value", "count": 42}',
      description: 'Key/value pairs to set/add, or field names to remove (for remove mode). Strings can use {{inputs.field}} templates.',
      showIf: { mode: ['set', 'add', 'remove'] }
    },
    keepOnlySet: {
      type: 'toggle',
      label: 'Keep Only Set Fields',
      default: false,
      description: 'When enabled, replace entire item with only the configured fields (set mode only).',
      showIf: { mode: 'set' }
    }
  },
  
  groups: [
    { id: 'mode', label: 'Mode', defaultOpen: true },
    { id: 'fields', label: 'Fields', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Set Fields',
      config: {
        mode: 'set',
        fields: '{"name": "John", "status": "active"}'
      }
    },
    {
      name: 'Add Fields',
      config: {
        mode: 'add',
        fields: '{"timestamp": "{{$now}}", "processed": true}'
      }
    }
  ]
};

export default setSchema;