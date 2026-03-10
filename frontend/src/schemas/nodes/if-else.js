/**
 * IF Else Node Schema
 * Conditional branching with true/false paths
 * Matches backend IfElseNode.js implementation
 */

import { COMMON_FIELDS } from '../common-fields.js';

const ifElseSchema = {
  type: 'if-else',
  category: 'flow-control',
  name: 'IF Else',
  description: 'Conditional branching with true/false paths',
  icon: '🔀',
  color: '#7C3AED',
  hasErrorPort: false,
  
  // Dual outputs for branching
  outputs: [
    { id: 'true', name: 'True', type: 'any', condition: 'true' },
    { id: 'false', name: 'False', type: 'any', condition: 'false' }
  ],
  
  configSchema: {
    // Condition Type Selection
    conditionType: {
      type: 'select',
      label: 'Condition Type',
      options: [
        { value: 'simple', label: 'Simple Comparison' },
        { value: 'expression', label: 'Expression' },
        { value: 'code', label: 'Custom Code' }
      ],
      default: 'simple',
      group: 'condition'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // SIMPLE CONDITION FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    simpleField: {
      type: 'string',
      label: 'Field Path',
      placeholder: 'value or data.status',
      description: 'Path to the field to evaluate (e.g., status, data.count, items[0].name)',
      showIf: { conditionType: 'simple' },
      required: (config) => config.conditionType === 'simple',
      group: 'condition'
    },
    
    simpleOperator: {
      type: 'select',
      label: 'Operator',
      options: [
        { value: 'equals', label: 'Equals (==)' },
        { value: 'not_equals', label: 'Not Equals (!=)' },
        { value: 'greater_than', label: 'Greater Than (>)' },
        { value: 'less_than', label: 'Less Than (<)' },
        { value: 'greater_equal', label: 'Greater or Equal (>=)' },
        { value: 'less_equal', label: 'Less or Equal (<=)' },
        { value: 'contains', label: 'Contains' },
        { value: 'not_contains', label: 'Does Not Contain' },
        { value: 'starts_with', label: 'Starts With' },
        { value: 'ends_with', label: 'Ends With' },
        { value: 'is_empty', label: 'Is Empty' },
        { value: 'is_not_empty', label: 'Is Not Empty' },
        { value: 'is_null', label: 'Is Null/Undefined' },
        { value: 'is_not_null', label: 'Is Not Null/Undefined' }
      ],
      default: 'equals',
      showIf: { conditionType: 'simple' },
      group: 'condition'
    },
    
    simpleValue: {
      type: 'string',
      label: 'Compare Value',
      placeholder: 'Value to compare against',
      description: 'The value to compare the field against. Supports: strings, numbers, true, false, null',
      showIf: { 
        conditionType: 'simple',
        simpleOperator: ['equals', 'not_equals', 'greater_than', 'less_than', 'greater_equal', 'less_equal', 'contains', 'not_contains', 'starts_with', 'ends_with']
      },
      group: 'condition'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // EXPRESSION/CODE CONDITION FIELDS
    // ═══════════════════════════════════════════════════════════════
    
    condition: {
      type: 'code',
      label: 'Condition Expression',
      language: 'javascript',
      placeholder: 'data.value > 10 && data.status === "active"',
      description: 'JavaScript expression that evaluates to true or false. Use "data" or "$json" to access input data.',
      showIf: { conditionType: ['expression', 'code'] },
      required: (config) => config.conditionType === 'expression' || config.conditionType === 'code',
      group: 'condition'
    },
    
    // ═══════════════════════════════════════════════════════════════
    // OUTPUT CONFIGURATION
    // ═══════════════════════════════════════════════════════════════
    
    passThrough: {
      type: 'toggle',
      label: 'Pass Through Input Data',
      default: true,
      description: 'When enabled, passes the original input data to the output branch. When disabled, only passes condition result.',
      group: 'output'
    },
    
    trueOutput: {
      type: 'json',
      label: 'True Branch Custom Output',
      placeholder: '{"status": "success", "message": "Condition met"}',
      description: 'Optional: Custom data to output when condition is true (overrides pass-through)',
      group: 'output'
    },
    
    falseOutput: {
      type: 'json',
      label: 'False Branch Custom Output',
      placeholder: '{"status": "failed", "message": "Condition not met"}',
      description: 'Optional: Custom data to output when condition is false (overrides pass-through)',
      group: 'output'
    }
  },
  
  // Field groups for UI organization
  groups: [
    { id: 'condition', label: 'Condition', defaultOpen: true },
    { id: 'output', label: 'Output Options', defaultOpen: false }
  ],
  
  // Validation rules
  validation: {
    simpleField: {
      required: (config) => config.conditionType === 'simple',
      message: 'Field path is required for simple conditions'
    },
    condition: {
      required: (config) => config.conditionType === 'expression' || config.conditionType === 'code',
      message: 'Condition expression is required'
    }
  },
  
  // Examples for documentation
  examples: [
    {
      name: 'Check Status Equals',
      config: {
        conditionType: 'simple',
        simpleField: 'status',
        simpleOperator: 'equals',
        simpleValue: 'active'
      }
    },
    {
      name: 'Check Number Greater Than',
      config: {
        conditionType: 'simple',
        simpleField: 'count',
        simpleOperator: 'greater_than',
        simpleValue: '10'
      }
    },
    {
      name: 'Check If Not Empty',
      config: {
        conditionType: 'simple',
        simpleField: 'data.items',
        simpleOperator: 'is_not_empty'
      }
    },
    {
      name: 'Complex Expression',
      config: {
        conditionType: 'expression',
        condition: 'data.price > 100 && data.inStock === true'
      }
    }
  ]
};

export default ifElseSchema;
