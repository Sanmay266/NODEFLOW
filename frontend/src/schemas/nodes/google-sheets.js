import { COMMON_FIELDS } from '../common-fields.js';

const googleSheetsSchema = {
  type: 'google-sheets',
  category: 'integrations',
  name: 'Google Sheets',
  description: 'Read and write data to Google Sheets spreadsheets',
  icon: '📊',
  color: '#34A853',
  hasErrorPort: true,
  credentialType: 'google',

  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],

  configSchema: {
    credentialId: {
      type: 'credential',
      label: 'Credential',
      required: true,
      provider: 'google',
      scope: 'full'
    },
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'sheet', label: 'Sheet Within Document' },
        { value: 'spreadsheet', label: 'Spreadsheet' }
      ],
      default: 'sheet'
    },
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'read', label: 'Read Rows' },
        { value: 'append', label: 'Append Rows' },
        { value: 'update', label: 'Update Rows' },
        { value: 'clear', label: 'Clear' },
        { value: 'create', label: 'Create' }
      ],
      default: 'read'
    },
    spreadsheetId: {
      type: 'string',
      label: 'Spreadsheet ID',
      required: true,
      placeholder: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
    },
    sheetName: {
      type: 'string',
      label: 'Sheet Name',
      default: 'Sheet1'
    },
    range: {
      type: 'string',
      label: 'Range',
      placeholder: 'A1:Z1000',
      showIf: { operation: ['read', 'update', 'clear'] }
    },
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig,
    rateLimitConfig: COMMON_FIELDS.rateLimitConfig,
    inputValidation: COMMON_FIELDS.inputValidation
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'sheet', label: 'Sheet', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],

  examples: [
    {
      name: 'Read Sheet Data',
      config: {
        resource: 'sheet',
        operation: 'read',
        spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
        sheetName: 'Sheet1',
        range: 'A1:Z100'
      }
    },
    {
      name: 'Append Rows',
      config: {
        resource: 'sheet',
        operation: 'append',
        spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
        sheetName: 'Sheet1'
      }
    }
  ]
};

export default googleSheetsSchema;