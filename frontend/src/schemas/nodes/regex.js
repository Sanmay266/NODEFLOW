/**
 * Regex Node Schema
 * Pattern matching and text extraction using regular expressions
 */

import { COMMON_FIELDS } from '../common-fields.js';

const regexSchema = {
  type: 'regex',
  category: 'processors',
  name: 'Regex',
  description: 'Pattern matching, text extraction, and replacement using regular expressions',
  icon: '🔤',
  color: '#EC4899',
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
        { value: 'match', label: 'Match (find all matches)' },
        { value: 'test', label: 'Test (returns true/false)' },
        { value: 'replace', label: 'Replace matches' },
        { value: 'split', label: 'Split by pattern' },
        { value: 'extract', label: 'Extract (first capture group)' },
        { value: 'extractAll', label: 'Extract All (all groups)' },
        { value: 'count', label: 'Count matches' }
      ],
      default: 'match',
      group: 'operation'
    },

    pattern: {
      type: 'string',
      label: 'Pattern',
      placeholder: '\\d+',
      description: 'Regular expression pattern. Use capture groups () for extraction.',
      group: 'pattern'
    },

    flags: {
      type: 'string',
      label: 'Flags',
      default: 'g',
      placeholder: 'gi',
      description: 'Regex flags: g (global), i (case-insensitive), m (multiline), s (dotall)',
      group: 'pattern'
    },

    field: {
      type: 'string',
      label: 'Field Path',
      placeholder: 'text',
      description: 'Dot path to field containing text. Leave empty to use entire input as text.',
      group: 'input'
    },

    replacement: {
      type: 'string',
      label: 'Replacement',
      placeholder: 'new text',
      description: 'Replacement string. Use $1, $2, etc. for captured groups.',
      showIf: { operation: 'replace' },
      group: 'replacement'
    },

    outputField: {
      type: 'string',
      label: 'Output Field',
      placeholder: 'regex_result',
      description: 'Dot path to store the processed extraction/match. If empty, the result will only be stored in _regex under the input object.',
      group: 'output'
    },

    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },

  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'pattern', label: 'Pattern', defaultOpen: true },
    { id: 'input', label: 'Input', defaultOpen: true },
    { id: 'replacement', label: 'Replacement', defaultOpen: true },
    { id: 'output', label: 'Output', defaultOpen: true }
  ],

  examples: [
    {
      name: 'Extract Email',
      config: {
        operation: 'extract',
        pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}',
        flags: 'gi',
        field: 'text'
      }
    },
    {
      name: 'Extract Phone Numbers',
      config: {
        operation: 'match',
        pattern: '\\+?\\d{1,3}[-.\\s]?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}',
        flags: 'g',
        field: 'content'
      }
    },
    {
      name: 'Test for URL',
      config: {
        operation: 'test',
        pattern: 'https?:\\/\\/[^\\s]+',
        flags: 'i',
        field: 'input'
      }
    },
    {
      name: 'Replace Sensitive Data',
      config: {
        operation: 'replace',
        pattern: '\\d{4}[- ]?\\d{4}[- ]?\\d{4}[- ]?\\d{4}',
        flags: 'g',
        field: 'text',
        replacement: '****-****-****-****'
      }
    },
    {
      name: 'Split by Delimiter',
      config: {
        operation: 'split',
        pattern: '[,;\\s]+',
        flags: '',
        field: 'tags'
      }
    },
    {
      name: 'Extract Named Groups',
      config: {
        operation: 'extractAll',
        pattern: '(?<name>[A-Z][a-z]+)\\s+(?<age>\\d+)',
        flags: 'g',
        field: 'data'
      }
    },
    {
      name: 'Count Occurrences',
      config: {
        operation: 'count',
        pattern: '\\berror\\b',
        flags: 'gi',
        field: 'logs'
      }
    }
  ]
};

export default regexSchema;
