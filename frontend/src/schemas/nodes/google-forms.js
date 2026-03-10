/**
 * Google Forms Node Schema
 * Full Google Forms API integration for forms, questions, and responses
 */

import { COMMON_FIELDS } from '../common-fields.js';

const googleFormsSchema = {
  type: 'google-forms',
  category: 'integrations',
  name: 'Google Forms',
  description: 'Google Forms: create forms, manage questions, collect responses',
  icon: '📋',
  color: '#673AB7',
  hasErrorPort: true,
  credentialType: 'google',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'Google Credential',
      required: true,
      provider: 'google',
      scope: 'forms,forms.body,forms.responses.readonly',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'form', label: 'Form' },
        { value: 'question', label: 'Question/Item' },
        { value: 'response', label: 'Response' },
        { value: 'watch', label: 'Watch (Notifications)' }
      ],
      default: 'form',
      group: 'operation'
    },
    
    // Form Operations
    formOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Form' },
        { value: 'get', label: 'Get Form' },
        { value: 'update', label: 'Update Form Info' },
        { value: 'batchUpdate', label: 'Batch Update' }
      ],
      default: 'get',
      showIf: { resource: 'form' },
      group: 'operation'
    },
    
    // Question Operations
    questionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Question' },
        { value: 'update', label: 'Update Question' },
        { value: 'delete', label: 'Delete Question' },
        { value: 'move', label: 'Move Question' },
        { value: 'createSection', label: 'Create Section' },
        { value: 'createPageBreak', label: 'Create Page Break' },
        { value: 'createImage', label: 'Add Image' },
        { value: 'createVideo', label: 'Add Video' },
        { value: 'createText', label: 'Add Text Item' }
      ],
      default: 'create',
      showIf: { resource: 'question' },
      group: 'operation'
    },
    
    // Response Operations
    responseOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Responses' },
        { value: 'get', label: 'Get Response' }
      ],
      default: 'list',
      showIf: { resource: 'response' },
      group: 'operation'
    },
    
    // Watch Operations
    watchOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Watch' },
        { value: 'list', label: 'List Watches' },
        { value: 'delete', label: 'Delete Watch' },
        { value: 'renew', label: 'Renew Watch' }
      ],
      default: 'create',
      showIf: { resource: 'watch' },
      group: 'operation'
    },
    
    // Form Fields
    formId: {
      type: 'string',
      label: 'Form ID',
      placeholder: '1FAIpQLSc...',
      description: 'The ID from the form URL',
      showIf: { 
        resource: ['form', 'question', 'response', 'watch'],
        formOperation: ['get', 'update', 'batchUpdate']
      },
      group: 'form'
    },
    
    formTitle: {
      type: 'string',
      label: 'Form Title',
      placeholder: 'Customer Feedback Survey',
      showIf: { resource: 'form', formOperation: ['create', 'update'] },
      group: 'form'
    },
    
    formDescription: {
      type: 'textarea',
      label: 'Form Description',
      placeholder: 'Please take a moment to share your feedback...',
      showIf: { resource: 'form', formOperation: ['create', 'update'] },
      group: 'form'
    },
    
    documentTitle: {
      type: 'string',
      label: 'Document Title',
      placeholder: 'Survey Document',
      description: 'Title shown in Google Drive',
      showIf: { resource: 'form', formOperation: 'create' },
      group: 'form'
    },
    
    // Question Fields
    questionType: {
      type: 'select',
      label: 'Question Type',
      options: [
        { value: 'shortAnswer', label: 'Short Answer' },
        { value: 'paragraph', label: 'Paragraph' },
        { value: 'multipleChoice', label: 'Multiple Choice' },
        { value: 'checkboxes', label: 'Checkboxes' },
        { value: 'dropdown', label: 'Dropdown' },
        { value: 'linearScale', label: 'Linear Scale' },
        { value: 'multipleChoiceGrid', label: 'Multiple Choice Grid' },
        { value: 'checkboxGrid', label: 'Checkbox Grid' },
        { value: 'date', label: 'Date' },
        { value: 'time', label: 'Time' },
        { value: 'fileUpload', label: 'File Upload' }
      ],
      default: 'shortAnswer',
      showIf: { resource: 'question', questionOperation: ['create', 'update'] },
      group: 'question'
    },
    
    questionTitle: {
      type: 'string',
      label: 'Question Title',
      placeholder: 'What is your name?',
      showIf: { resource: 'question', questionOperation: ['create', 'update'] },
      group: 'question'
    },
    
    questionDescription: {
      type: 'textarea',
      label: 'Question Description',
      placeholder: 'Please enter your full name',
      showIf: { resource: 'question', questionOperation: ['create', 'update'] },
      group: 'question'
    },
    
    questionRequired: {
      type: 'toggle',
      label: 'Required',
      default: false,
      showIf: { resource: 'question', questionOperation: ['create', 'update'] },
      group: 'question'
    },
    
    questionIndex: {
      type: 'number',
      label: 'Position Index',
      default: 0,
      description: 'Position in the form (0 = first)',
      showIf: { resource: 'question', questionOperation: ['create', 'move'] },
      group: 'question'
    },
    
    itemId: {
      type: 'string',
      label: 'Item ID',
      placeholder: 'Question or item ID',
      showIf: { resource: 'question', questionOperation: ['update', 'delete', 'move'] },
      group: 'question'
    },
    
    // Choice Options
    choices: {
      type: 'code',
      label: 'Choices (JSON)',
      language: 'json',
      placeholder: '["Option 1", "Option 2", "Option 3"]',
      description: 'Array of choice options',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['multipleChoice', 'checkboxes', 'dropdown'] },
      group: 'choices'
    },
    
    hasOtherOption: {
      type: 'toggle',
      label: 'Include "Other" Option',
      default: false,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['multipleChoice', 'checkboxes'] },
      group: 'choices'
    },
    
    shuffleOptions: {
      type: 'toggle',
      label: 'Shuffle Options',
      default: false,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['multipleChoice', 'checkboxes', 'dropdown'] },
      group: 'choices'
    },
    
    // Scale Options
    scaleLow: {
      type: 'number',
      label: 'Scale Low',
      default: 1,
      min: 0,
      max: 1,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'linearScale' },
      group: 'scale'
    },
    
    scaleHigh: {
      type: 'number',
      label: 'Scale High',
      default: 5,
      min: 2,
      max: 10,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'linearScale' },
      group: 'scale'
    },
    
    scaleLowLabel: {
      type: 'string',
      label: 'Low Label',
      placeholder: 'Not satisfied',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'linearScale' },
      group: 'scale'
    },
    
    scaleHighLabel: {
      type: 'string',
      label: 'High Label',
      placeholder: 'Very satisfied',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'linearScale' },
      group: 'scale'
    },
    
    // Grid Options
    gridRows: {
      type: 'code',
      label: 'Grid Rows (JSON)',
      language: 'json',
      placeholder: '["Row 1", "Row 2", "Row 3"]',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['multipleChoiceGrid', 'checkboxGrid'] },
      group: 'grid'
    },
    
    gridColumns: {
      type: 'code',
      label: 'Grid Columns (JSON)',
      language: 'json',
      placeholder: '["Column 1", "Column 2", "Column 3"]',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['multipleChoiceGrid', 'checkboxGrid'] },
      group: 'grid'
    },
    
    shuffleRows: {
      type: 'toggle',
      label: 'Shuffle Rows',
      default: false,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['multipleChoiceGrid', 'checkboxGrid'] },
      group: 'grid'
    },
    
    // Date/Time Options
    includeYear: {
      type: 'toggle',
      label: 'Include Year',
      default: true,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'date' },
      group: 'datetime'
    },
    
    includeTime: {
      type: 'toggle',
      label: 'Include Time',
      default: false,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'date' },
      group: 'datetime'
    },
    
    // File Upload Options
    maxFiles: {
      type: 'number',
      label: 'Max Files',
      default: 1,
      min: 1,
      max: 10,
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'fileUpload' },
      group: 'fileUpload'
    },
    
    maxFileSize: {
      type: 'select',
      label: 'Max File Size',
      options: [
        { value: '1', label: '1 MB' },
        { value: '10', label: '10 MB' },
        { value: '100', label: '100 MB' },
        { value: '1024', label: '1 GB' },
        { value: '10240', label: '10 GB' }
      ],
      default: '10',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'fileUpload' },
      group: 'fileUpload'
    },
    
    allowedFileTypes: {
      type: 'multiselect',
      label: 'Allowed File Types',
      options: [
        { value: 'DOCUMENT', label: 'Documents' },
        { value: 'SPREADSHEET', label: 'Spreadsheets' },
        { value: 'PRESENTATION', label: 'Presentations' },
        { value: 'DRAWING', label: 'Drawings' },
        { value: 'PDF', label: 'PDF' },
        { value: 'IMAGE', label: 'Images' },
        { value: 'VIDEO', label: 'Videos' },
        { value: 'AUDIO', label: 'Audio' }
      ],
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: 'fileUpload' },
      group: 'fileUpload'
    },
    
    // Validation
    validationType: {
      type: 'select',
      label: 'Validation Type',
      options: [
        { value: 'none', label: 'None' },
        { value: 'number', label: 'Number' },
        { value: 'text', label: 'Text' },
        { value: 'length', label: 'Length' },
        { value: 'regex', label: 'Regular Expression' }
      ],
      default: 'none',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], questionType: ['shortAnswer', 'paragraph'] },
      group: 'validation'
    },
    
    validationRule: {
      type: 'select',
      label: 'Validation Rule',
      options: [
        { value: 'NUMBER_GREATER', label: 'Greater than' },
        { value: 'NUMBER_GREATER_EQUAL', label: 'Greater than or equal' },
        { value: 'NUMBER_LESS', label: 'Less than' },
        { value: 'NUMBER_LESS_EQUAL', label: 'Less than or equal' },
        { value: 'NUMBER_EQUAL', label: 'Equal to' },
        { value: 'NUMBER_NOT_EQUAL', label: 'Not equal to' },
        { value: 'NUMBER_BETWEEN', label: 'Between' },
        { value: 'TEXT_CONTAINS', label: 'Contains' },
        { value: 'TEXT_NOT_CONTAINS', label: 'Does not contain' },
        { value: 'TEXT_EMAIL', label: 'Is email' },
        { value: 'TEXT_URL', label: 'Is URL' },
        { value: 'LENGTH_MAX', label: 'Maximum length' },
        { value: 'LENGTH_MIN', label: 'Minimum length' },
        { value: 'REGEX_CONTAINS', label: 'Contains pattern' },
        { value: 'REGEX_MATCHES', label: 'Matches pattern' }
      ],
      showIf: { resource: 'question', questionOperation: ['create', 'update'], validationType: ['number', 'text', 'length', 'regex'] },
      group: 'validation'
    },
    
    validationValue: {
      type: 'string',
      label: 'Validation Value',
      placeholder: 'Value or pattern',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], validationType: ['number', 'text', 'length', 'regex'] },
      group: 'validation'
    },
    
    validationErrorMessage: {
      type: 'string',
      label: 'Error Message',
      placeholder: 'Please enter a valid value',
      showIf: { resource: 'question', questionOperation: ['create', 'update'], validationType: ['number', 'text', 'length', 'regex'] },
      group: 'validation'
    },
    
    // Section/Page Break
    sectionTitle: {
      type: 'string',
      label: 'Section Title',
      placeholder: 'Section 2: Contact Information',
      showIf: { resource: 'question', questionOperation: ['createSection', 'createPageBreak'] },
      group: 'section'
    },
    
    sectionDescription: {
      type: 'textarea',
      label: 'Section Description',
      showIf: { resource: 'question', questionOperation: ['createSection', 'createPageBreak'] },
      group: 'section'
    },
    
    // Image/Video
    imageUrl: {
      type: 'string',
      label: 'Image URL',
      placeholder: 'https://example.com/image.jpg',
      showIf: { resource: 'question', questionOperation: 'createImage' },
      group: 'media'
    },
    
    videoUrl: {
      type: 'string',
      label: 'YouTube URL',
      placeholder: 'https://www.youtube.com/watch?v=...',
      showIf: { resource: 'question', questionOperation: 'createVideo' },
      group: 'media'
    },
    
    mediaTitle: {
      type: 'string',
      label: 'Title',
      showIf: { resource: 'question', questionOperation: ['createImage', 'createVideo', 'createText'] },
      group: 'media'
    },
    
    // Text Item
    textContent: {
      type: 'textarea',
      label: 'Text Content',
      placeholder: 'Additional information or instructions...',
      showIf: { resource: 'question', questionOperation: 'createText' },
      group: 'media'
    },
    
    // Response Fields
    responseId: {
      type: 'string',
      label: 'Response ID',
      showIf: { resource: 'response', responseOperation: 'get' },
      group: 'response'
    },
    
    // Watch Fields
    watchId: {
      type: 'string',
      label: 'Watch ID',
      showIf: { resource: 'watch', watchOperation: ['delete', 'renew'] },
      group: 'watch'
    },
    
    eventType: {
      type: 'select',
      label: 'Event Type',
      options: [
        { value: 'RESPONSES', label: 'New Responses' },
        { value: 'SCHEMA', label: 'Form Schema Changes' }
      ],
      default: 'RESPONSES',
      showIf: { resource: 'watch', watchOperation: 'create' },
      group: 'watch'
    },
    
    targetUri: {
      type: 'string',
      label: 'Target URI',
      placeholder: 'https://your-webhook.com/forms',
      description: 'Webhook URL to receive notifications',
      showIf: { resource: 'watch', watchOperation: 'create' },
      group: 'watch'
    },
    
    // Batch Update
    batchRequests: {
      type: 'code',
      label: 'Batch Requests (JSON)',
      language: 'json',
      placeholder: '[{"createItem": {...}}, {"updateItem": {...}}]',
      description: 'Array of update requests',
      showIf: { resource: 'form', formOperation: 'batchUpdate' },
      group: 'batch'
    },
    
    // Pagination
    pageSize: {
      type: 'number',
      label: 'Page Size',
      default: 50,
      min: 1,
      max: 5000,
      showIf: { resource: 'response', responseOperation: 'list' },
      group: 'pagination'
    },
    
    pageToken: {
      type: 'string',
      label: 'Page Token',
      showIf: { resource: 'response', responseOperation: 'list' },
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'form', label: 'Form', defaultOpen: true },
    { id: 'question', label: 'Question', defaultOpen: true },
    { id: 'choices', label: 'Choices', defaultOpen: true },
    { id: 'scale', label: 'Scale', defaultOpen: true },
    { id: 'grid', label: 'Grid', defaultOpen: true },
    { id: 'datetime', label: 'Date/Time', defaultOpen: true },
    { id: 'fileUpload', label: 'File Upload', defaultOpen: true },
    { id: 'validation', label: 'Validation', defaultOpen: false },
    { id: 'section', label: 'Section', defaultOpen: true },
    { id: 'media', label: 'Media', defaultOpen: true },
    { id: 'response', label: 'Response', defaultOpen: true },
    { id: 'watch', label: 'Watch', defaultOpen: true },
    { id: 'batch', label: 'Batch Update', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Survey Form',
      config: {
        resource: 'form',
        formOperation: 'create',
        formTitle: 'Customer Satisfaction Survey',
        formDescription: 'Help us improve our service',
        documentTitle: 'Q1 2024 Survey'
      }
    },
    {
      name: 'Add Multiple Choice Question',
      config: {
        resource: 'question',
        questionOperation: 'create',
        questionType: 'multipleChoice',
        questionTitle: 'How satisfied are you with our service?',
        choices: '["Very satisfied", "Satisfied", "Neutral", "Dissatisfied", "Very dissatisfied"]',
        questionRequired: true
      }
    },
    {
      name: 'Add Rating Scale',
      config: {
        resource: 'question',
        questionOperation: 'create',
        questionType: 'linearScale',
        questionTitle: 'Rate your experience',
        scaleLow: 1,
        scaleHigh: 10,
        scaleLowLabel: 'Poor',
        scaleHighLabel: 'Excellent'
      }
    },
    {
      name: 'Get Form Responses',
      config: {
        resource: 'response',
        responseOperation: 'list',
        pageSize: 100
      }
    }
  ]
};

export default googleFormsSchema;
