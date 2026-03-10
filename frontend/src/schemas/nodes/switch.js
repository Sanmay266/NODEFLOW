/**
 * Switch Node Schema - Aligned with backend SwitchNode and n8n-style cases
 */
const switchSchema = {
  type: 'switch',
  category: 'flow-control',
  name: 'Switch',
  description: 'Route items to different branches based on field value or expression',
  icon: '🔀',
  color: '#7C3AED',
  hasErrorPort: true,
  
  outputs: [
    { id: 'default', name: 'Default', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    switchType: {
      type: 'select',
      label: 'Switch Type',
      options: [
        { value: 'value', label: 'Field Value' },
        { value: 'expression', label: 'Expression' },
        { value: 'code', label: 'Custom Code' }
      ],
      default: 'value'
    },
    switchField: {
      type: 'string',
      label: 'Switch Field / Expression',
      placeholder: 'status',
      required: true,
      description: 'Field path to evaluate (e.g., "status", "user.role", "data.priority"). For value mode, use dot notation. For expression mode, use {{$json.field}} syntax. For code mode, write JavaScript that returns a value.'
    },
    cases: {
      type: 'array',
      label: 'Cases',
      description: 'Define cases to compare against the switch value',
      items: {
        type: 'object',
        properties: {
          value: {
            type: 'string',
            label: 'Case Value',
            required: true
          },
          label: {
            type: 'string',
            label: 'Case Label',
            placeholder: 'Optional label (used as output handle)'
          },
          matchType: {
            type: 'select',
            label: 'Match Type',
            options: [
              { value: 'equals', label: 'Equals' },
              { value: 'not_equals', label: 'Not Equals' },
              { value: 'greater_than', label: 'Greater Than' },
              { value: 'less_than', label: 'Less Than' },
              { value: 'greater_equal', label: 'Greater or Equal' },
              { value: 'less_equal', label: 'Less or Equal' },
              { value: 'contains', label: 'Contains' },
              { value: 'regex', label: 'Regex Match' },
              { value: 'in_array', label: 'In Array' },
              { value: 'range', label: 'Numeric Range' },
              { value: 'custom', label: 'Custom Expression' }
            ],
            default: 'equals'
          },
          output: {
            type: 'json',
            label: 'Output Template',
            placeholder: '{"result": "matched"}',
            description: 'Optional: override output when this case matches'
          }
        }
      }
    },
    defaultCase: {
      type: 'json',
      label: 'Default Output',
      placeholder: '{"result": "default"}',
      description: 'Output when no case matches. If empty and pass-through is enabled, input is forwarded.'
    },
    passThrough: {
      type: 'toggle',
      label: 'Pass Through Input Data',
      default: true,
      description: 'Include original input data in the output'
    }
  },
  
  groups: [
    { id: 'switch', label: 'Switch', defaultOpen: true },
    { id: 'cases', label: 'Cases', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Switch by Status',
      config: {
        switchType: 'value',
        switchField: 'status',
        cases: [
          { value: 'active', label: 'Active', matchType: 'equals' },
          { value: 'pending', label: 'Pending', matchType: 'equals' },
          { value: 'inactive', label: 'Inactive', matchType: 'equals' }
        ]
      }
    },
    {
      name: 'Switch by Priority (Numeric)',
      config: {
        switchType: 'value',
        switchField: 'priority',
        cases: [
          { value: '8', label: 'High Priority', matchType: 'greater_equal' },
          { value: '5', label: 'Medium Priority', matchType: 'greater_equal' },
          { value: '0', label: 'Low Priority', matchType: 'greater_equal' }
        ]
      }
    },
    {
      name: 'Switch by User Role',
      config: {
        switchType: 'value',
        switchField: 'user.role',
        cases: [
          { value: 'admin', label: 'Admin' },
          { value: 'moderator', label: 'Moderator' },
          { value: 'user', label: 'Regular User' }
        ]
      }
    }
  ]
};

export default switchSchema;
