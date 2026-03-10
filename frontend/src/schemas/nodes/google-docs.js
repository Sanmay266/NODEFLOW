/**
 * Google Docs Node Schema
 * Create, read, and manipulate Google Docs documents
 */

import { COMMON_FIELDS } from '../common-fields.js';

const googleDocsSchema = {
  type: 'google-docs',
  category: 'integrations',
  name: 'Google Docs',
  description: 'Create, read, and manipulate Google Docs documents',
  icon: '📄',
  color: '#4285F4',
  hasErrorPort: true,
  credentialType: 'google',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    operation: {
      type: 'select',
      label: 'Operation',
      required: true,
      default: 'get',
      options: [
        { value: 'get', label: 'Get Document' },
        { value: 'create', label: 'Create Document' },
        { value: 'append', label: 'Append Text' },
        { value: 'insert', label: 'Insert Text' },
        { value: 'replace', label: 'Replace Text' },
        { value: 'delete', label: 'Delete Content' },
        { value: 'clear', label: 'Clear Document' },
        { value: 'format', label: 'Format Text' },
        { value: 'createFromTemplate', label: 'Create from Template' },
        { value: 'export', label: 'Export Document' }
      ],
      description: 'The operation to perform on the document',
      group: 'operation'
    },
    
    documentId: {
      type: 'string',
      label: 'Document ID',
      placeholder: 'Enter document ID from URL',
      description: 'The ID of the Google Doc (from the URL)',
      showIf: {
        operation: ['get', 'append', 'insert', 'replace', 'delete', 'clear', 'format', 'export']
      },
      group: 'document'
    },
    
    title: {
      type: 'string',
      label: 'Document Title',
      default: 'Untitled Document',
      placeholder: 'My Document',
      description: 'Title for the new document',
      showIf: {
        operation: ['create', 'createFromTemplate']
      },
      group: 'document'
    },
    
    text: {
      type: 'textarea',
      label: 'Text',
      placeholder: 'Enter text content...',
      description: 'Text content to add to the document',
      showIf: {
        operation: ['create', 'insert', 'append']
      },
      group: 'content'
    },
    
    index: {
      type: 'number',
      label: 'Insert Position',
      default: 1,
      placeholder: '1',
      description: 'Position to insert text (1 = start of document)',
      showIf: {
        operation: ['insert', 'delete', 'format']
      },
      group: 'content'
    },
    
    endIndex: {
      type: 'number',
      label: 'End Position',
      placeholder: '100',
      description: 'End position for the operation',
      showIf: {
        operation: ['delete', 'format']
      },
      group: 'content'
    },
    
    replaceText: {
      type: 'string',
      label: 'Text to Replace',
      placeholder: 'old text',
      description: 'Text to search for and replace',
      showIf: {
        operation: 'replace'
      },
      group: 'replace'
    },
    
    replaceWith: {
      type: 'string',
      label: 'Replace With',
      placeholder: 'new text',
      description: 'Replacement text',
      showIf: {
        operation: 'replace'
      },
      group: 'replace'
    },
    
    matchCase: {
      type: 'boolean',
      label: 'Match Case',
      default: true,
      description: 'Whether to match case when replacing',
      showIf: {
        operation: 'replace'
      },
      group: 'replace'
    },
    
    bold: {
      type: 'boolean',
      label: 'Bold',
      default: false,
      description: 'Apply bold formatting',
      showIf: {
        operation: 'format'
      },
      group: 'formatting'
    },
    
    italic: {
      type: 'boolean',
      label: 'Italic',
      default: false,
      description: 'Apply italic formatting',
      showIf: {
        operation: 'format'
      },
      group: 'formatting'
    },
    
    fontSize: {
      type: 'number',
      label: 'Font Size',
      default: 11,
      placeholder: '11',
      description: 'Font size in points',
      showIf: {
        operation: 'format'
      },
      group: 'formatting'
    },
    
    fontFamily: {
      type: 'select',
      label: 'Font Family',
      default: 'Arial',
      options: [
        { value: 'Arial', label: 'Arial' },
        { value: 'Calibri', label: 'Calibri' },
        { value: 'Comic Sans MS', label: 'Comic Sans MS' },
        { value: 'Courier New', label: 'Courier New' },
        { value: 'Georgia', label: 'Georgia' },
        { value: 'Helvetica', label: 'Helvetica' },
        { value: 'Times New Roman', label: 'Times New Roman' },
        { value: 'Verdana', label: 'Verdana' }
      ],
      description: 'Font family to apply',
      showIf: {
        operation: 'format'
      },
      group: 'formatting'
    },
    
    templateId: {
      type: 'string',
      label: 'Template Document ID',
      placeholder: 'Enter template document ID',
      description: 'ID of the template document to copy',
      showIf: {
        operation: 'createFromTemplate'
      },
      group: 'template'
    },
    
    variables: {
      type: 'json',
      label: 'Template Variables',
      placeholder: '{"name": "John", "date": "2024-01-15"}',
      description: 'Variables to replace in template (use {{variable}} in template)',
      showIf: {
        operation: 'createFromTemplate'
      },
      group: 'template'
    },
    
    format: {
      type: 'select',
      label: 'Export Format',
      default: 'pdf',
      options: [
        { value: 'pdf', label: 'PDF' },
        { value: 'docx', label: 'Word (DOCX)' },
        { value: 'txt', label: 'Plain Text' },
        { value: 'html', label: 'HTML' },
        { value: 'rtf', label: 'Rich Text Format' },
        { value: 'odt', label: 'OpenDocument Text' },
        { value: 'epub', label: 'EPUB' }
      ],
      description: 'Format to export the document',
      showIf: {
        operation: 'export'
      },
      group: 'export'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'document', label: 'Document', defaultOpen: true },
    { id: 'content', label: 'Content', defaultOpen: true },
    { id: 'replace', label: 'Replace', defaultOpen: true },
    { id: 'formatting', label: 'Formatting', defaultOpen: true },
    { id: 'template', label: 'Template', defaultOpen: true },
    { id: 'export', label: 'Export', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Create New Document',
      config: {
        operation: 'create',
        title: 'Meeting Notes',
        text: 'Meeting notes from {{date}}\n\nAttendees:\n- John\n- Jane'
      }
    },
    {
      name: 'Append to Document',
      config: {
        operation: 'append',
        documentId: '1abc...xyz',
        text: '\n\nNew section added on {{date}}'
      }
    },
    {
      name: 'Replace Text',
      config: {
        operation: 'replace',
        documentId: '1abc...xyz',
        replaceText: '{{placeholder}}',
        replaceWith: 'Actual Value',
        matchCase: true
      }
    },
    {
      name: 'Create from Template',
      config: {
        operation: 'createFromTemplate',
        templateId: '1template...xyz',
        title: 'Report - January 2024',
        variables: '{"month": "January", "year": "2024", "author": "John Doe"}'
      }
    },
    {
      name: 'Export to PDF',
      config: {
        operation: 'export',
        documentId: '1abc...xyz',
        format: 'pdf'
      }
    }
  ]
};

export default googleDocsSchema;
