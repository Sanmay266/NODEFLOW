/**
 * SendGrid Node Schema
 * Email sending and management via SendGrid API
 */

import { COMMON_FIELDS } from '../common-fields.js';

const sendgridSchema = {
  type: 'sendgrid',
  category: 'messaging',
  name: 'SendGrid',
  description: 'Send emails, manage contacts, and handle email marketing via SendGrid',
  icon: '📧',
  color: '#1A82E2',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    apiKey: {
      type: 'password',
      label: 'API Key',
      placeholder: 'SG.xxxxxxxx...',
      description: 'SendGrid API Key',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'email', label: 'Email' },
        { value: 'contact', label: 'Contact' },
        { value: 'list', label: 'List' },
        { value: 'template', label: 'Template' }
      ],
      default: 'email',
      group: 'operation'
    },
    
    // Email Operations
    emailOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'send', label: 'Send Email' },
        { value: 'sendTemplate', label: 'Send Template Email' }
      ],
      default: 'send',
      showIf: { resource: 'email' },
      group: 'operation'
    },
    
    // Contact Operations
    contactOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create/Update Contact' },
        { value: 'get', label: 'Get Contact' },
        { value: 'getAll', label: 'Get All Contacts' },
        { value: 'delete', label: 'Delete Contact' }
      ],
      default: 'create',
      showIf: { resource: 'contact' },
      group: 'operation'
    },
    
    // List Operations
    listOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create List' },
        { value: 'get', label: 'Get List' },
        { value: 'getAll', label: 'Get All Lists' },
        { value: 'delete', label: 'Delete List' },
        { value: 'addContacts', label: 'Add Contacts to List' },
        { value: 'removeContacts', label: 'Remove Contacts from List' }
      ],
      default: 'getAll',
      showIf: { resource: 'list' },
      group: 'operation'
    },
    
    // Template Operations
    templateOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Template' },
        { value: 'getAll', label: 'Get All Templates' }
      ],
      default: 'getAll',
      showIf: { resource: 'template' },
      group: 'operation'
    },
    
    // Email Fields
    toEmail: {
      type: 'string',
      label: 'To Email',
      placeholder: 'recipient@example.com',
      description: 'Recipient email address (comma-separated for multiple)',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    fromEmail: {
      type: 'string',
      label: 'From Email',
      placeholder: 'sender@example.com',
      description: 'Sender email address',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    fromName: {
      type: 'string',
      label: 'From Name',
      placeholder: 'Your Name',
      description: 'Sender display name',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    subject: {
      type: 'string',
      label: 'Subject',
      placeholder: 'Email subject line',
      showIf: { resource: 'email', emailOperation: 'send' },
      group: 'email'
    },
    
    contentType: {
      type: 'select',
      label: 'Content Type',
      options: [
        { value: 'text/plain', label: 'Plain Text' },
        { value: 'text/html', label: 'HTML' }
      ],
      default: 'text/html',
      showIf: { resource: 'email', emailOperation: 'send' },
      group: 'email'
    },
    
    content: {
      type: 'textarea',
      label: 'Content',
      placeholder: 'Email body content...',
      showIf: { resource: 'email', emailOperation: 'send' },
      group: 'email'
    },
    
    templateId: {
      type: 'string',
      label: 'Template ID',
      placeholder: 'd-xxxxxxxxxxxxxxxx',
      showIf: { resource: 'email', emailOperation: 'sendTemplate' },
      group: 'email'
    },
    
    dynamicTemplateData: {
      type: 'code',
      label: 'Template Data (JSON)',
      language: 'json',
      placeholder: '{"name": "John", "order_id": "12345"}',
      description: 'Dynamic data for template variables',
      showIf: { resource: 'email', emailOperation: 'sendTemplate' },
      group: 'email'
    },
    
    // CC/BCC
    ccEmail: {
      type: 'string',
      label: 'CC',
      placeholder: 'cc@example.com',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    bccEmail: {
      type: 'string',
      label: 'BCC',
      placeholder: 'bcc@example.com',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    replyTo: {
      type: 'string',
      label: 'Reply To',
      placeholder: 'reply@example.com',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    // Contact Fields
    contactEmail: {
      type: 'string',
      label: 'Email',
      placeholder: 'contact@example.com',
      showIf: { resource: 'contact' },
      group: 'contact'
    },
    
    contactId: {
      type: 'string',
      label: 'Contact ID',
      showIf: { resource: 'contact', contactOperation: ['get', 'delete'] },
      group: 'contact'
    },
    
    firstName: {
      type: 'string',
      label: 'First Name',
      showIf: { resource: 'contact', contactOperation: 'create' },
      group: 'contact'
    },
    
    lastName: {
      type: 'string',
      label: 'Last Name',
      showIf: { resource: 'contact', contactOperation: 'create' },
      group: 'contact'
    },
    
    customFields: {
      type: 'code',
      label: 'Custom Fields (JSON)',
      language: 'json',
      placeholder: '{"field1": "value1"}',
      showIf: { resource: 'contact', contactOperation: 'create' },
      group: 'contact'
    },
    
    // List Fields
    listId: {
      type: 'string',
      label: 'List ID',
      showIf: { resource: 'list', listOperation: ['get', 'delete', 'addContacts', 'removeContacts'] },
      group: 'list'
    },
    
    listName: {
      type: 'string',
      label: 'List Name',
      showIf: { resource: 'list', listOperation: 'create' },
      group: 'list'
    },
    
    contactIds: {
      type: 'string',
      label: 'Contact IDs',
      placeholder: 'id1,id2,id3',
      description: 'Comma-separated contact IDs',
      showIf: { resource: 'list', listOperation: ['addContacts', 'removeContacts'] },
      group: 'list'
    },
    
    // Pagination
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      min: 1,
      max: 1000,
      showIf: { resource: ['contact', 'list', 'template'] },
      group: 'pagination'
    },
    
    // Common
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'email', label: 'Email', defaultOpen: true },
    { id: 'contact', label: 'Contact', defaultOpen: true },
    { id: 'list', label: 'List', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Send Simple Email',
      config: {
        resource: 'email',
        emailOperation: 'send',
        toEmail: 'recipient@example.com',
        fromEmail: 'sender@example.com',
        subject: 'Hello from NodeFlow',
        contentType: 'text/html',
        content: '<h1>Hello!</h1><p>This is a test email.</p>'
      }
    },
    {
      name: 'Send Template Email',
      config: {
        resource: 'email',
        emailOperation: 'sendTemplate',
        toEmail: 'recipient@example.com',
        fromEmail: 'sender@example.com',
        templateId: 'd-xxxxxxxxxxxxx',
        dynamicTemplateData: '{"name": "John"}'
      }
    }
  ]
};

export default sendgridSchema;
