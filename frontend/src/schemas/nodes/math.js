/**
 * Math Node Schema
 * Comprehensive mathematical operations including statistics
 */

import { COMMON_FIELDS } from '../common-fields.js';

const mathSchema = {
  type: 'math',
  category: 'processors',
  name: 'Math',
  description: 'Mathematical operations, statistics, random numbers, and trigonometry',
  icon: '🔢',
  color: '#8B5CF6',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        // Aggregate operations
        { value: 'sum', label: 'Sum (add all values)' },
        { value: 'average', label: 'Average (mean)' },
        { value: 'min', label: 'Minimum' },
        { value: 'max', label: 'Maximum' },
        { value: 'count', label: 'Count items' },
        // Arithmetic operations
        { value: 'add', label: 'Add value' },
        { value: 'subtract', label: 'Subtract value' },
        { value: 'multiply', label: 'Multiply by value' },
        { value: 'divide', label: 'Divide by value' },
        { value: 'modulo', label: 'Modulo (remainder)' },
        { value: 'power', label: 'Power (exponent)' },
        // Rounding operations
        { value: 'round', label: 'Round' },
        { value: 'floor', label: 'Floor (round down)' },
        { value: 'ceil', label: 'Ceiling (round up)' },
        { value: 'trunc', label: 'Truncate (remove decimals)' },
        // Advanced operations
        { value: 'sqrt', label: 'Square Root' },
        { value: 'cbrt', label: 'Cube Root' },
        { value: 'log', label: 'Natural Logarithm' },
        { value: 'log10', label: 'Log Base 10' },
        { value: 'exp', label: 'Exponential (e^x)' },
        { value: 'abs', label: 'Absolute value' },
        { value: 'sign', label: 'Sign (-1, 0, 1)' },
        { value: 'negate', label: 'Negate (flip sign)' },
        // Statistics
        { value: 'median', label: 'Median' },
        { value: 'mode', label: 'Mode (most frequent)' },
        { value: 'variance', label: 'Variance' },
        { value: 'stddev', label: 'Standard Deviation' },
        { value: 'range', label: 'Range (max - min)' },
        // Random
        { value: 'random', label: 'Random (0-1)' },
        { value: 'randomInt', label: 'Random Integer' },
        { value: 'randomFloat', label: 'Random Float' },
        // Trigonometry
        { value: 'sin', label: 'Sine' },
        { value: 'cos', label: 'Cosine' },
        { value: 'tan', label: 'Tangent' },
        { value: 'asin', label: 'Arc Sine' },
        { value: 'acos', label: 'Arc Cosine' },
        { value: 'atan', label: 'Arc Tangent' },
        // Percentage
        { value: 'percentage', label: 'Percentage of Total' },
        { value: 'percentageOf', label: 'Percentage Of' }
      ],
      default: 'sum',
      group: 'operation'
    },
    
    field: {
      type: 'string',
      label: 'Field Path',
      placeholder: 'price',
      description: 'Dot path to numeric field in objects (e.g. data.amount). Leave empty for direct numeric input.',
      group: 'input'
    },
    
    value: {
      type: 'number',
      label: 'Value',
      placeholder: '10',
      description: 'Value for arithmetic operations / Min for random',
      showIf: { operation: ['add', 'subtract', 'multiply', 'divide', 'modulo', 'power', 'percentage', 'percentageOf', 'randomInt', 'randomFloat'] },
      group: 'parameters'
    },
    
    value2: {
      type: 'number',
      label: 'Value 2 (Max)',
      placeholder: '100',
      description: 'Max value for random operations',
      showIf: { operation: ['randomInt', 'randomFloat'] },
      group: 'parameters'
    },
    
    precision: {
      type: 'number',
      label: 'Decimal Precision',
      default: 2,
      description: 'Number of decimal places in result',
      group: 'output'
    },
    
    useDegrees: {
      type: 'boolean',
      label: 'Use Degrees',
      default: false,
      description: 'Use degrees instead of radians for trigonometry',
      showIf: { operation: ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'] },
      group: 'parameters'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'input', label: 'Input', defaultOpen: true },
    { id: 'parameters', label: 'Parameters', defaultOpen: true },
    { id: 'output', label: 'Output', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Sum Array Values',
      config: {
        operation: 'sum',
        field: 'amount',
        precision: 2
      }
    },
    {
      name: 'Calculate Average',
      config: {
        operation: 'average',
        field: 'score',
        precision: 2
      }
    },
    {
      name: 'Apply Discount',
      config: {
        operation: 'multiply',
        field: 'price',
        value: 0.9,
        precision: 2
      }
    },
    {
      name: 'Calculate Tax',
      config: {
        operation: 'percentageOf',
        field: 'subtotal',
        value: 8.5,
        precision: 2
      }
    },
    {
      name: 'Random ID',
      config: {
        operation: 'randomInt',
        value: 1000,
        value2: 9999,
        precision: 0
      }
    },
    {
      name: 'Standard Deviation',
      config: {
        operation: 'stddev',
        field: 'values',
        precision: 4
      }
    },
    {
      name: 'Calculate Distance (Sine)',
      config: {
        operation: 'sin',
        field: 'angle',
        useDegrees: true,
        precision: 6
      }
    },
    {
      name: 'Round to Nearest',
      config: {
        operation: 'round',
        field: 'value',
        precision: 0
      }
    }
  ]
};

export default mathSchema;
