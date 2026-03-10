/**
 * CSV Parser Node Schema
 * Parse and convert CSV/TSV data with advanced options
 */

export default {
  type: 'csv-parser',
  category: 'processors',
  name: 'CSV Parser',
  description: 'Parse and convert CSV/TSV data with advanced options',
  icon: 'file-spreadsheet',
  color: '#F59E0B',
  hasErrorPort: true,
  
  inputs: [
    {
      id: 'input',
      name: 'Input',
      type: 'any',
      required: true
    }
  ],
  
  outputs: [
    {
      id: 'output',
      name: 'Output',
      type: 'json'
    }
  ],
  
  configSchema: {
    operation: {
      type: 'select',
      label: 'Operation',
      default: 'parse',
      required: true,
      options: [
        { value: 'parse', label: 'CSV to JSON' },
        { value: 'stringify', label: 'JSON to CSV' },
        { value: 'getHeaders', label: 'Get Headers Only' },
        { value: 'getRowCount', label: 'Get Row Count' }
      ]
    },
    
    delimiter: {
      type: 'string',
      label: 'Delimiter',
      default: ',',
      placeholder: ', or \\t for tab',
      description: 'Column separator character'
    },
    
    hasHeader: {
      type: 'boolean',
      label: 'Has Header Row',
      default: true,
      description: 'First row contains column names'
    },
    
    skipRows: {
      type: 'number',
      label: 'Skip Rows',
      default: 0,
      min: 0,
      description: 'Number of rows to skip before header'
    },
    
    maxRows: {
      type: 'number',
      label: 'Max Rows',
      default: 0,
      min: 0,
      description: 'Maximum rows to process (0 = unlimited)'
    },
    
    trimValues: {
      type: 'boolean',
      label: 'Trim Values',
      default: true,
      description: 'Remove whitespace from values'
    },
    
    numberValues: {
      type: 'boolean',
      label: 'Convert Numbers',
      default: true,
      description: 'Automatically convert numeric strings to numbers'
    },
    
    booleanValues: {
      type: 'boolean',
      label: 'Convert Booleans',
      default: true,
      description: 'Convert "true"/"false" strings to booleans'
    },
    
    includeColumns: {
      type: 'string',
      label: 'Include Columns',
      placeholder: 'name, email, age',
      description: 'Comma-separated list of columns to include (leave empty for all)'
    },
    
    excludeColumns: {
      type: 'string',
      label: 'Exclude Columns',
      placeholder: 'password, internal_id',
      description: 'Comma-separated list of columns to exclude'
    },
    
    columnMapping: {
      type: 'json',
      label: 'Column Mapping',
      placeholder: '{"old_name": "new_name"}',
      description: 'JSON object to rename columns'
    },
    
    quoteChar: {
      type: 'string',
      label: 'Quote Character',
      default: '"',
      maxLength: 1,
      description: 'Character used to quote values'
    },
    
    nullValue: {
      type: 'string',
      label: 'Null Value',
      default: '',
      placeholder: 'NULL or empty',
      description: 'Value to use for empty/null cells'
    },
    
    data: {
      type: 'string',
      label: 'Data Field Path',
      placeholder: 'csv or data.content',
      description: 'Optional: path to data in input object'
    }
  }
};
