import { COMMON_FIELDS } from '../common-fields.js';

const codeSchema = {
  type: 'code',
  category: 'processors',
  name: 'Code',
  description: 'Execute custom JavaScript code on incoming items',
  icon: '💻',
  color: '#8B5CF6',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    code: {
      type: 'code',
      label: 'JavaScript Code',
      language: 'javascript',
      required: true,
      placeholder: 'return { result: $json.value * 2 };',
      description:
        'Return the output data. Available: inputs (array), $json (first item), $items (all items), $input (first item), $workflow, $execution, $now, $timestamp, and context.'
    },
    timeout: {
      type: 'number',
      label: 'Timeout (ms)',
      default: 5000,
      min: 100,
      max: 30000
    },
    // Execution semantics (for future extension; backend currently treats all items together)
    runMode: {
      type: 'select',
      label: 'Run Mode',
      options: [
        { value: 'allItems', label: 'Once for All Items' },
        { value: 'perItem', label: 'Once per Item (coming soon)' }
      ],
      default: 'allItems',
      description: 'How to execute code relative to incoming items'
    },
    inputValidation: COMMON_FIELDS.inputValidation,
    onError: {
      type: 'select',
      label: 'On Error',
      options: [
        { value: 'fail', label: 'Fail Execution' },
        { value: 'continue', label: 'Continue with Fallback' }
      ],
      default: 'fail'
    },
    fallbackValue: {
      type: 'json',
      label: 'Fallback Value',
      description: 'Value to return if code execution fails',
      showIf: { onError: 'continue' }
    }
  },
  
  groups: [
    { id: 'code', label: 'Code', defaultOpen: true },
    { id: 'execution', label: 'Execution', defaultOpen: false },
    { id: 'error', label: 'Error Handling', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Transform Data',
      config: {
        code: 'return { result: $json.value * 2 };',
        runMode: 'allItems'
      }
    },
    {
      name: 'Filter and Map',
      config: {
        code: 'return $items.filter(i => i.active).map(i => ({ name: i.name }));',
        runMode: 'allItems'
      }
    }
  ]
};

export default codeSchema;