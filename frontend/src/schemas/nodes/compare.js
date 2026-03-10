/**
 * Compare Node Schema
 * Full comparison: datasets, text diff, JSON patch, arrays, objects
 */

import { COMMON_FIELDS } from '../common-fields.js';

const compareSchema = {
  type: 'compare',
  category: 'processors',
  name: 'Compare',
  description: 'Compare: datasets, text diff, JSON patch, arrays, objects',
  icon: '⚖️',
  color: '#6366F1',
  hasErrorPort: true,
  credentialType: null,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Operation Type
    operationType: {
      type: 'select',
      label: 'Comparison Type',
      options: [
        { value: 'dataset', label: 'Dataset Comparison' },
        { value: 'text', label: 'Text Diff' },
        { value: 'json', label: 'JSON Comparison' },
        { value: 'value', label: 'Value Comparison' },
        { value: 'schema', label: 'Schema Comparison' }
      ],
      default: 'dataset',
      group: 'operation'
    },
    
    // Dataset Operations
    datasetOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'findDifferences', label: 'Find Differences' },
        { value: 'findMatches', label: 'Find Matches' },
        { value: 'findUnique', label: 'Find Unique Items' },
        { value: 'findMissing', label: 'Find Missing Items' },
        { value: 'merge', label: 'Merge Datasets' },
        { value: 'intersect', label: 'Intersection' },
        { value: 'union', label: 'Union' },
        { value: 'subtract', label: 'Subtract (A - B)' },
        { value: 'symmetricDiff', label: 'Symmetric Difference' }
      ],
      default: 'findDifferences',
      showIf: { operationType: 'dataset' },
      group: 'operation'
    },
    
    // Text Operations
    textOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'lineDiff', label: 'Line-by-Line Diff' },
        { value: 'wordDiff', label: 'Word-by-Word Diff' },
        { value: 'charDiff', label: 'Character Diff' },
        { value: 'sentenceDiff', label: 'Sentence Diff' },
        { value: 'unifiedDiff', label: 'Unified Diff (patch format)' },
        { value: 'sideBySide', label: 'Side-by-Side Comparison' },
        { value: 'similarity', label: 'Calculate Similarity' }
      ],
      default: 'lineDiff',
      showIf: { operationType: 'text' },
      group: 'operation'
    },
    
    // JSON Operations
    jsonOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'diff', label: 'JSON Diff' },
        { value: 'patch', label: 'Apply JSON Patch' },
        { value: 'generatePatch', label: 'Generate JSON Patch' },
        { value: 'mergePatch', label: 'JSON Merge Patch' },
        { value: 'deepEqual', label: 'Deep Equality Check' },
        { value: 'structuralDiff', label: 'Structural Diff' }
      ],
      default: 'diff',
      showIf: { operationType: 'json' },
      group: 'operation'
    },
    
    // Value Operations
    valueOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'equal', label: 'Equal (==)' },
        { value: 'strictEqual', label: 'Strict Equal (===)' },
        { value: 'notEqual', label: 'Not Equal (!=)' },
        { value: 'greaterThan', label: 'Greater Than (>)' },
        { value: 'lessThan', label: 'Less Than (<)' },
        { value: 'greaterOrEqual', label: 'Greater or Equal (>=)' },
        { value: 'lessOrEqual', label: 'Less or Equal (<=)' },
        { value: 'between', label: 'Between (range)' },
        { value: 'contains', label: 'Contains' },
        { value: 'startsWith', label: 'Starts With' },
        { value: 'endsWith', label: 'Ends With' },
        { value: 'matches', label: 'Matches (regex)' },
        { value: 'typeOf', label: 'Type Check' }
      ],
      default: 'equal',
      showIf: { operationType: 'value' },
      group: 'operation'
    },
    
    // Schema Operations
    schemaOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'compareSchemas', label: 'Compare Schemas' },
        { value: 'validateAgainst', label: 'Validate Against Schema' },
        { value: 'findSchemaChanges', label: 'Find Schema Changes' },
        { value: 'generateSchema', label: 'Generate Schema from Data' }
      ],
      default: 'compareSchemas',
      showIf: { operationType: 'schema' },
      group: 'operation'
    },
    
    // Input Fields
    inputField1: {
      type: 'string',
      label: 'First Input Field',
      default: 'input1',
      description: 'Field name for first dataset/value',
      group: 'input'
    },
    
    inputField2: {
      type: 'string',
      label: 'Second Input Field',
      default: 'input2',
      description: 'Field name for second dataset/value',
      group: 'input'
    },
    
    // Value Comparison
    value1: {
      type: 'string',
      label: 'Value 1',
      placeholder: 'First value or expression',
      description: 'Use {{field}} for dynamic values',
      showIf: { operationType: 'value' },
      group: 'value'
    },
    
    value2: {
      type: 'string',
      label: 'Value 2',
      placeholder: 'Second value or expression',
      showIf: { operationType: 'value', valueOperation: ['equal', 'strictEqual', 'notEqual', 'greaterThan', 'lessThan', 'greaterOrEqual', 'lessOrEqual', 'contains', 'startsWith', 'endsWith', 'matches'] },
      group: 'value'
    },
    
    rangeMin: {
      type: 'string',
      label: 'Minimum',
      showIf: { operationType: 'value', valueOperation: 'between' },
      group: 'value'
    },
    
    rangeMax: {
      type: 'string',
      label: 'Maximum',
      showIf: { operationType: 'value', valueOperation: 'between' },
      group: 'value'
    },
    
    expectedType: {
      type: 'select',
      label: 'Expected Type',
      options: [
        { value: 'string', label: 'String' },
        { value: 'number', label: 'Number' },
        { value: 'boolean', label: 'Boolean' },
        { value: 'object', label: 'Object' },
        { value: 'array', label: 'Array' },
        { value: 'null', label: 'Null' },
        { value: 'undefined', label: 'Undefined' },
        { value: 'function', label: 'Function' },
        { value: 'date', label: 'Date' }
      ],
      showIf: { operationType: 'value', valueOperation: 'typeOf' },
      group: 'value'
    },
    
    // Dataset Options
    compareKey: {
      type: 'string',
      label: 'Compare Key',
      default: 'id',
      description: 'Property to use for matching items',
      showIf: { operationType: 'dataset' },
      group: 'dataset'
    },
    
    compareKeys: {
      type: 'string',
      label: 'Compare Keys (multiple)',
      placeholder: 'id,email,name',
      description: 'Comma-separated keys for composite matching',
      showIf: { operationType: 'dataset' },
      group: 'dataset'
    },
    
    compareFields: {
      type: 'string',
      label: 'Fields to Compare',
      placeholder: 'name,email,status',
      description: 'Comma-separated fields to compare (empty = all)',
      showIf: { operationType: 'dataset', datasetOperation: ['findDifferences', 'findMatches'] },
      group: 'dataset'
    },
    
    ignoreFields: {
      type: 'string',
      label: 'Ignore Fields',
      placeholder: 'updatedAt,createdAt',
      description: 'Comma-separated fields to ignore',
      showIf: { operationType: ['dataset', 'json'] },
      group: 'dataset'
    },
    
    // Merge Options
    mergeStrategy: {
      type: 'select',
      label: 'Merge Strategy',
      options: [
        { value: 'preferFirst', label: 'Prefer First (A)' },
        { value: 'preferSecond', label: 'Prefer Second (B)' },
        { value: 'combine', label: 'Combine (merge objects)' },
        { value: 'keepBoth', label: 'Keep Both (array)' }
      ],
      default: 'preferSecond',
      showIf: { operationType: 'dataset', datasetOperation: 'merge' },
      group: 'merge'
    },
    
    deepMerge: {
      type: 'toggle',
      label: 'Deep Merge',
      default: true,
      description: 'Recursively merge nested objects',
      showIf: { operationType: 'dataset', datasetOperation: 'merge' },
      group: 'merge'
    },
    
    // Text Diff Options
    ignoreWhitespace: {
      type: 'toggle',
      label: 'Ignore Whitespace',
      default: false,
      showIf: { operationType: 'text' },
      group: 'textOptions'
    },
    
    ignoreCase: {
      type: 'toggle',
      label: 'Ignore Case',
      default: false,
      showIf: { operationType: 'text' },
      group: 'textOptions'
    },
    
    trimLines: {
      type: 'toggle',
      label: 'Trim Lines',
      default: false,
      showIf: { operationType: 'text' },
      group: 'textOptions'
    },
    
    contextLines: {
      type: 'number',
      label: 'Context Lines',
      default: 3,
      min: 0,
      max: 20,
      description: 'Lines of context around changes',
      showIf: { operationType: 'text', textOperation: 'unifiedDiff' },
      group: 'textOptions'
    },
    
    // Similarity Options
    similarityAlgorithm: {
      type: 'select',
      label: 'Similarity Algorithm',
      options: [
        { value: 'levenshtein', label: 'Levenshtein Distance' },
        { value: 'jaroWinkler', label: 'Jaro-Winkler' },
        { value: 'cosine', label: 'Cosine Similarity' },
        { value: 'jaccard', label: 'Jaccard Index' },
        { value: 'dice', label: 'Dice Coefficient' },
        { value: 'hamming', label: 'Hamming Distance' }
      ],
      default: 'levenshtein',
      showIf: { operationType: 'text', textOperation: 'similarity' },
      group: 'textOptions'
    },
    
    similarityThreshold: {
      type: 'number',
      label: 'Similarity Threshold',
      default: 0.8,
      min: 0,
      max: 1,
      description: 'Minimum similarity (0-1) to consider a match',
      showIf: { operationType: 'text', textOperation: 'similarity' },
      group: 'textOptions'
    },
    
    // JSON Patch
    jsonPatch: {
      type: 'code',
      label: 'JSON Patch',
      language: 'json',
      placeholder: '[{"op": "replace", "path": "/name", "value": "New Name"}]',
      description: 'RFC 6902 JSON Patch operations',
      showIf: { operationType: 'json', jsonOperation: 'patch' },
      group: 'jsonPatch'
    },
    
    patchFormat: {
      type: 'select',
      label: 'Patch Format',
      options: [
        { value: 'rfc6902', label: 'RFC 6902 (JSON Patch)' },
        { value: 'rfc7396', label: 'RFC 7396 (Merge Patch)' }
      ],
      default: 'rfc6902',
      showIf: { operationType: 'json', jsonOperation: 'generatePatch' },
      group: 'jsonPatch'
    },
    
    // Comparison Options
    caseSensitive: {
      type: 'toggle',
      label: 'Case Sensitive',
      default: true,
      showIf: { operationType: ['dataset', 'value'] },
      group: 'options'
    },
    
    deepCompare: {
      type: 'toggle',
      label: 'Deep Compare',
      default: true,
      description: 'Compare all properties, not just the key',
      showIf: { operationType: 'dataset' },
      group: 'options'
    },
    
    strictTypes: {
      type: 'toggle',
      label: 'Strict Types',
      default: false,
      description: 'Require same types (1 !== "1")',
      showIf: { operationType: ['dataset', 'json', 'value'] },
      group: 'options'
    },
    
    ignoreArrayOrder: {
      type: 'toggle',
      label: 'Ignore Array Order',
      default: false,
      description: 'Treat arrays as sets',
      showIf: { operationType: ['dataset', 'json'] },
      group: 'options'
    },
    
    ignoreUndefined: {
      type: 'toggle',
      label: 'Ignore Undefined',
      default: true,
      description: 'Treat undefined as non-existent',
      showIf: { operationType: ['dataset', 'json'] },
      group: 'options'
    },
    
    ignoreNull: {
      type: 'toggle',
      label: 'Ignore Null',
      default: false,
      description: 'Treat null as non-existent',
      showIf: { operationType: ['dataset', 'json'] },
      group: 'options'
    },
    
    // Output Options
    outputFormat: {
      type: 'select',
      label: 'Output Format',
      options: [
        { value: 'detailed', label: 'Detailed (full info)' },
        { value: 'summary', label: 'Summary (counts only)' },
        { value: 'changes', label: 'Changes Only' },
        { value: 'boolean', label: 'Boolean (true/false)' }
      ],
      default: 'detailed',
      group: 'output'
    },
    
    includeUnchanged: {
      type: 'toggle',
      label: 'Include Unchanged',
      default: false,
      description: 'Include items that did not change',
      showIf: { operationType: ['dataset', 'json'] },
      group: 'output'
    },
    
    outputField: {
      type: 'string',
      label: 'Output Field',
      default: 'comparison',
      group: 'output'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'input', label: 'Input', defaultOpen: true },
    { id: 'value', label: 'Value', defaultOpen: true },
    { id: 'dataset', label: 'Dataset', defaultOpen: true },
    { id: 'merge', label: 'Merge', defaultOpen: true },
    { id: 'textOptions', label: 'Text Options', defaultOpen: true },
    { id: 'jsonPatch', label: 'JSON Patch', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false },
    { id: 'output', label: 'Output', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Find Dataset Differences',
      config: {
        operationType: 'dataset',
        datasetOperation: 'findDifferences',
        compareKey: 'id',
        deepCompare: true
      }
    },
    {
      name: 'Text Line Diff',
      config: {
        operationType: 'text',
        textOperation: 'lineDiff',
        ignoreWhitespace: true,
        ignoreCase: false
      }
    },
    {
      name: 'Generate JSON Patch',
      config: {
        operationType: 'json',
        jsonOperation: 'generatePatch',
        patchFormat: 'rfc6902'
      }
    },
    {
      name: 'Calculate Text Similarity',
      config: {
        operationType: 'text',
        textOperation: 'similarity',
        similarityAlgorithm: 'jaroWinkler',
        similarityThreshold: 0.8
      }
    },
    {
      name: 'Merge Datasets',
      config: {
        operationType: 'dataset',
        datasetOperation: 'merge',
        compareKey: 'id',
        mergeStrategy: 'combine',
        deepMerge: true
      }
    }
  ]
};

export default compareSchema;
