import { COMMON_FIELDS } from '../common-fields.js';

const googleDriveSchema = {
  type: 'google-drive',
  category: 'integrations',
  name: 'Google Drive',
  description: 'Upload, download, and manage Google Drive files and folders',
  icon: '📁',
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
        { value: 'file', label: 'File' },
        { value: 'folder', label: 'Folder' }
      ],
      default: 'file'
    },
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List' },
        { value: 'download', label: 'Download' },
        { value: 'upload', label: 'Upload' },
        { value: 'delete', label: 'Delete' },
        { value: 'copy', label: 'Copy' },
        { value: 'move', label: 'Move' }
      ],
      default: 'list'
    },
    fileId: {
      type: 'string',
      label: 'File ID',
      showIf: { operation: ['download', 'delete', 'copy', 'move'] }
    },
    folderId: {
      type: 'string',
      label: 'Folder ID',
      placeholder: 'root'
    },
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'file', label: 'File', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],

  examples: [
    {
      name: 'List Files',
      config: {
        resource: 'file',
        operation: 'list',
        folderId: 'root'
      }
    },
    {
      name: 'Download File',
      config: {
        resource: 'file',
        operation: 'download',
        fileId: 'file-id-here'
      }
    }
  ]
};

export default googleDriveSchema;