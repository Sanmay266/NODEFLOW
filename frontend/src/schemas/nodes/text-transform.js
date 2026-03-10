/**
 * Text Transform Node Schema
 * Transform, extract, encode, and validate text
 */

export default {
  type: 'text-transform',
  category: 'processors',
  name: 'Text Operations',
  description: 'Transform, extract, encode, and validate text',
  icon: 'type',
  color: '#6366F1',
  hasErrorPort: true,
  
  inputs: [
    {
      id: 'input',
      name: 'Input',
      type: 'string',
      required: true
    }
  ],
  
  outputs: [
    {
      id: 'output',
      name: 'Result',
      type: 'any'
    }
  ],
  
  configSchema: {
    operation: {
      type: 'select',
      label: 'Operation',
      default: 'upper',
      required: true,
      options: [
        { value: 'upper', label: 'Uppercase' },
        { value: 'lower', label: 'Lowercase' },
        { value: 'title', label: 'Title Case' },
        { value: 'sentence', label: 'Sentence Case' },
        { value: 'camel', label: 'camelCase' },
        { value: 'snake', label: 'snake_case' },
        { value: 'kebab', label: 'kebab-case' },
        { value: 'pascal', label: 'PascalCase' },
        { value: 'trim', label: 'Trim Whitespace' },
        { value: 'trimStart', label: 'Trim Start' },
        { value: 'trimEnd', label: 'Trim End' },
        { value: 'split', label: 'Split String' },
        { value: 'join', label: 'Join Array' },
        { value: 'replace', label: 'Replace First' },
        { value: 'replaceAll', label: 'Replace All' },
        { value: 'slice', label: 'Slice/Substring' },
        { value: 'reverse', label: 'Reverse' },
        { value: 'repeat', label: 'Repeat' },
        { value: 'truncate', label: 'Truncate' },
        { value: 'extractEmail', label: 'Extract Email' },
        { value: 'extractUrl', label: 'Extract URL' },
        { value: 'extractDomain', label: 'Extract Domain' },
        { value: 'extractNumbers', label: 'Extract Numbers' },
        { value: 'extractWords', label: 'Extract Words' },
        { value: 'base64Encode', label: 'Base64 Encode' },
        { value: 'base64Decode', label: 'Base64 Decode' },
        { value: 'urlEncode', label: 'URL Encode' },
        { value: 'urlDecode', label: 'URL Decode' },
        { value: 'hash', label: 'Hash (MD5/SHA)' },
        { value: 'slug', label: 'Generate Slug' },
        { value: 'removeMarkdown', label: 'Remove Markdown' },
        { value: 'removeTags', label: 'Remove HTML Tags' },
        { value: 'isEmpty', label: 'Is Empty?' },
        { value: 'isNotEmpty', label: 'Is Not Empty?' },
        { value: 'isEmail', label: 'Is Email?' },
        { value: 'isUrl', label: 'Is URL?' },
        { value: 'isNumeric', label: 'Is Numeric?' },
        { value: 'wordCount', label: 'Word Count' },
        { value: 'charCount', label: 'Character Count' }
      ]
    },
    
    text: {
      type: 'string',
      label: 'Text Input',
      placeholder: 'Text to transform',
      description: 'Leave empty to use input data'
    },
    
    separator: {
      type: 'string',
      label: 'Separator',
      default: ',',
      placeholder: ', or | or space',
      description: 'Character(s) to split/join on',
      showIf: { operation: ['split', 'join'] }
    },
    
    searchValue: {
      type: 'string',
      label: 'Search For',
      placeholder: 'Text to find',
      description: 'Text to search for',
      showIf: { operation: ['replace', 'replaceAll'] }
    },
    
    replaceValue: {
      type: 'string',
      label: 'Replace With',
      placeholder: 'Replacement text',
      description: 'Text to replace with',
      showIf: { operation: ['replace', 'replaceAll'] }
    },
    
    start: {
      type: 'number',
      label: 'Start Position',
      default: 0,
      description: 'Starting index (0-based)',
      showIf: { operation: 'slice' }
    },
    
    end: {
      type: 'number',
      label: 'End Position',
      placeholder: 'Leave empty for end of string',
      description: 'Ending index (optional)',
      showIf: { operation: 'slice' }
    },
    
    count: {
      type: 'number',
      label: 'Repeat Count',
      default: 2,
      min: 1,
      max: 100,
      showIf: { operation: 'repeat' }
    },
    
    maxLength: {
      type: 'number',
      label: 'Max Length',
      default: 100,
      min: 1,
      description: 'Maximum length before truncating',
      showIf: { operation: 'truncate' }
    },
    
    suffix: {
      type: 'string',
      label: 'Truncate Suffix',
      default: '...',
      placeholder: '...',
      description: 'Text to append when truncated',
      showIf: { operation: 'truncate' }
    },
    
    algorithm: {
      type: 'select',
      label: 'Hash Algorithm',
      default: 'md5',
      options: [
        { value: 'md5', label: 'MD5' },
        { value: 'sha1', label: 'SHA-1' },
        { value: 'sha256', label: 'SHA-256' },
        { value: 'sha512', label: 'SHA-512' }
      ],
      showIf: { operation: 'hash' }
    }
  }
};
