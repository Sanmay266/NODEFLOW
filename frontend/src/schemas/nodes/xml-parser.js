/**
 * XML Parser Node Schema
 * Parse XML to JSON and convert JSON to XML
 */

import { COMMON_FIELDS } from '../common-fields.js';

const xmlParserSchema = {
  type: 'xml-parser',
  category: 'transform',
  name: 'XML Parser',
  description: 'Parse XML to JSON or convert JSON to XML',
  icon: '📄',
  color: '#E34F26',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Operation
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'xmlToJson', label: 'XML to JSON' },
        { value: 'jsonToXml', label: 'JSON to XML' }
      ],
      default: 'xmlToJson',
      group: 'operation'
    },
    
    // Input
    xmlInput: {
      type: 'textarea',
      label: 'XML Input',
      placeholder: '<?xml version="1.0"?>\n<root>\n  <item>value</item>\n</root>',
      description: 'XML string to parse (or use input data)',
      showIf: { operation: 'xmlToJson' },
      group: 'input'
    },
    
    jsonInput: {
      type: 'code',
      label: 'JSON Input',
      language: 'json',
      placeholder: '{"root": {"item": "value"}}',
      description: 'JSON object to convert (or use input data)',
      showIf: { operation: 'jsonToXml' },
      group: 'input'
    },
    
    inputField: {
      type: 'string',
      label: 'Input Field',
      placeholder: 'data',
      description: 'Field name from input data to use (optional)',
      group: 'input'
    },
    
    // XML to JSON Options
    explicitArray: {
      type: 'toggle',
      label: 'Always Use Arrays',
      default: false,
      description: 'Always put child nodes in an array',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    ignoreAttributes: {
      type: 'toggle',
      label: 'Ignore Attributes',
      default: false,
      description: 'Ignore XML attributes',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    attributeNamePrefix: {
      type: 'string',
      label: 'Attribute Prefix',
      default: '@_',
      description: 'Prefix for attribute names in JSON',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    textNodeName: {
      type: 'string',
      label: 'Text Node Name',
      default: '#text',
      description: 'Name for text content nodes',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    ignoreDeclaration: {
      type: 'toggle',
      label: 'Ignore Declaration',
      default: true,
      description: 'Ignore XML declaration (<?xml ...?>)',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    parseNumbers: {
      type: 'toggle',
      label: 'Parse Numbers',
      default: true,
      description: 'Convert numeric strings to numbers',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    parseBooleans: {
      type: 'toggle',
      label: 'Parse Booleans',
      default: true,
      description: 'Convert "true"/"false" to booleans',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    trimValues: {
      type: 'toggle',
      label: 'Trim Values',
      default: true,
      description: 'Trim whitespace from values',
      showIf: { operation: 'xmlToJson' },
      group: 'xmlToJson'
    },
    
    // JSON to XML Options
    rootName: {
      type: 'string',
      label: 'Root Element Name',
      default: 'root',
      description: 'Name of the root XML element',
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    includeDeclaration: {
      type: 'toggle',
      label: 'Include Declaration',
      default: true,
      description: 'Include <?xml version="1.0"?> declaration',
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    xmlVersion: {
      type: 'string',
      label: 'XML Version',
      default: '1.0',
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    encoding: {
      type: 'select',
      label: 'Encoding',
      options: [
        { value: 'UTF-8', label: 'UTF-8' },
        { value: 'UTF-16', label: 'UTF-16' },
        { value: 'ISO-8859-1', label: 'ISO-8859-1' }
      ],
      default: 'UTF-8',
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    prettyPrint: {
      type: 'toggle',
      label: 'Pretty Print',
      default: true,
      description: 'Format XML with indentation',
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    indentSize: {
      type: 'number',
      label: 'Indent Size',
      default: 2,
      min: 0,
      max: 8,
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    cdataFields: {
      type: 'string',
      label: 'CDATA Fields',
      placeholder: 'content,description',
      description: 'Comma-separated field names to wrap in CDATA',
      showIf: { operation: 'jsonToXml' },
      group: 'jsonToXml'
    },
    
    // Output
    outputField: {
      type: 'string',
      label: 'Output Field',
      default: 'result',
      description: 'Field name for the output',
      group: 'output'
    },
    
    // Common
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'input', label: 'Input', defaultOpen: true },
    { id: 'xmlToJson', label: 'XML to JSON Options', defaultOpen: false },
    { id: 'jsonToXml', label: 'JSON to XML Options', defaultOpen: false },
    { id: 'output', label: 'Output', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Parse XML to JSON',
      config: {
        operation: 'xmlToJson',
        xmlInput: '<users><user id="1"><name>John</name></user></users>',
        parseNumbers: true,
        trimValues: true
      }
    },
    {
      name: 'Convert JSON to XML',
      config: {
        operation: 'jsonToXml',
        jsonInput: '{"users": {"user": [{"name": "John"}, {"name": "Jane"}]}}',
        rootName: 'data',
        prettyPrint: true
      }
    }
  ]
};

export default xmlParserSchema;
