import { COMMON_FIELDS } from '../common-fields.js';

const jsonTransformSchema = {
  type: 'json-transform',
  category: 'processors',
  name: 'JSON Transform',
  description: 'Transform JSON data using JSONata or JMESPath expressions',
  icon: '🔄',
  color: '#F59E0B',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    transformType: {
      type: 'select',
      label: 'Transform Type',
      options: [
        { value: 'jsonata', label: 'JSONata Expression' },
        { value: 'jmespath', label: 'JMESPath Query' }
      ],
      default: 'jsonata'
    },
    expression: {
      type: 'code',
      label: 'Expression',
      language: 'javascript',
      required: true,
      placeholder: '$.items[*].{name: name, value: price}'
    },
    inputValidation: COMMON_FIELDS.inputValidation
  },
  
  groups: [
    { id: 'transform', label: 'Transform', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'JSONata Transform',
      config: {
        transformType: 'jsonata',
        expression: '$.items[*].{name: name, value: price}'
      }
    },
    {
      name: 'JMESPath Query',
      config: {
        transformType: 'jmespath',
        expression: 'items[?status==`active`].name'
      }
    }
  ]
};

export default jsonTransformSchema;