/**
 * HubSpot Node Schema
 * CRM & Marketing integration for contacts, companies, deals, tickets
 */

import { COMMON_FIELDS } from '../common-fields.js';

const hubspotSchema = {
  type: 'hubspot',
  category: 'crm',
  name: 'HubSpot',
  description: 'HubSpot CRM: contacts, companies, deals, tickets, marketing',
  icon: '🧡',
  color: '#FF7A59',
  
  hasErrorPort: true,
  credentialType: 'hubspot',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'hubspot',
      label: 'Connect Credential',
      description: 'Select your saved hubspot credential',
      required: false
    },
    // Authentication
    authType: {
      type: 'select',
      label: 'Authentication Type',
      options: [
        { value: 'accessToken', label: 'OAuth Access Token' },
        { value: 'apiKey', label: 'API Key (Legacy)' }
      ],
      default: 'accessToken',
      group: 'authentication'
    },
    
    accessToken: {
      type: 'password',
      label: 'Access Token',
      placeholder: 'HubSpot OAuth access token',
      showIf: { authType: 'accessToken' },
      group: 'authentication'
    },
    
    apiKey: {
      type: 'password',
      label: 'API Key',
      placeholder: 'HubSpot API key',
      showIf: { authType: 'apiKey' },
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'contact', label: 'Contact' },
        { value: 'company', label: 'Company' },
        { value: 'deal', label: 'Deal' },
        { value: 'ticket', label: 'Ticket' },
        { value: 'engagement', label: 'Engagement' },
        { value: 'form', label: 'Form' },
        { value: 'email', label: 'Email' }
      ],
      default: 'contact',
      group: 'operation'
    },

    // Contact Operations
    contactOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Contact' },
        { value: 'update', label: 'Update Contact' },
        { value: 'get', label: 'Get Contact' },
        { value: 'getAll', label: 'Get All Contacts' },
        { value: 'delete', label: 'Delete Contact' },
        { value: 'search', label: 'Search Contacts' }
      ],
      default: 'getAll',
      showIf: { resource: 'contact' },
      group: 'operation'
    },
    
    // Company Operations
    companyOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Company' },
        { value: 'update', label: 'Update Company' },
        { value: 'get', label: 'Get Company' },
        { value: 'getAll', label: 'Get All Companies' },
        { value: 'delete', label: 'Delete Company' },
        { value: 'search', label: 'Search Companies' }
      ],
      default: 'getAll',
      showIf: { resource: 'company' },
      group: 'operation'
    },
    
    // Deal Operations
    dealOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Deal' },
        { value: 'update', label: 'Update Deal' },
        { value: 'get', label: 'Get Deal' },
        { value: 'getAll', label: 'Get All Deals' },
        { value: 'delete', label: 'Delete Deal' },
        { value: 'search', label: 'Search Deals' }
      ],
      default: 'getAll',
      showIf: { resource: 'deal' },
      group: 'operation'
    },
    
    // Ticket Operations
    ticketOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Ticket' },
        { value: 'update', label: 'Update Ticket' },
        { value: 'get', label: 'Get Ticket' },
        { value: 'getAll', label: 'Get All Tickets' },
        { value: 'delete', label: 'Delete Ticket' }
      ],
      default: 'getAll',
      showIf: { resource: 'ticket' },
      group: 'operation'
    },
    
    // Engagement Operations
    engagementOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Engagement' },
        { value: 'get', label: 'Get Engagement' },
        { value: 'getAll', label: 'Get All Engagements' }
      ],
      default: 'create',
      showIf: { resource: 'engagement' },
      group: 'operation'
    },
    
    // Form Operations
    formOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Forms' },
        { value: 'getSubmissions', label: 'Get Form Submissions' }
      ],
      default: 'getAll',
      showIf: { resource: 'form' },
      group: 'operation'
    },
    
    // Email Operations
    emailOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'send', label: 'Send Email' }
      ],
      default: 'send',
      showIf: { resource: 'email' },
      group: 'operation'
    },

    // Contact Fields
    contactId: {
      type: 'string',
      label: 'Contact ID',
      placeholder: '12345',
      showIf: { resource: 'contact', contactOperation: ['update', 'get', 'delete'] },
      group: 'contact'
    },
    
    email: {
      type: 'string',
      label: 'Email',
      placeholder: 'contact@example.com',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contact'
    },
    
    firstname: {
      type: 'string',
      label: 'First Name',
      placeholder: 'John',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contact'
    },
    
    lastname: {
      type: 'string',
      label: 'Last Name',
      placeholder: 'Doe',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contact'
    },
    
    phone: {
      type: 'string',
      label: 'Phone',
      placeholder: '+1234567890',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contact'
    },
    
    lifecyclestage: {
      type: 'select',
      label: 'Lifecycle Stage',
      options: [
        { value: 'subscriber', label: 'Subscriber' },
        { value: 'lead', label: 'Lead' },
        { value: 'marketingqualifiedlead', label: 'Marketing Qualified Lead' },
        { value: 'salesqualifiedlead', label: 'Sales Qualified Lead' },
        { value: 'opportunity', label: 'Opportunity' },
        { value: 'customer', label: 'Customer' },
        { value: 'evangelist', label: 'Evangelist' }
      ],
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contact'
    },
    
    // Company Fields
    companyId: {
      type: 'string',
      label: 'Company ID',
      placeholder: '12345',
      showIf: { resource: 'company', companyOperation: ['update', 'get', 'delete'] },
      group: 'company'
    },
    
    name: {
      type: 'string',
      label: 'Company Name',
      placeholder: 'Acme Inc.',
      showIf: { resource: 'company', companyOperation: ['create', 'update'] },
      group: 'company'
    },
    
    domain: {
      type: 'string',
      label: 'Domain',
      placeholder: 'acme.com',
      showIf: { resource: 'company', companyOperation: ['create', 'update'] },
      group: 'company'
    },
    
    industry: {
      type: 'string',
      label: 'Industry',
      placeholder: 'Technology',
      showIf: { resource: 'company', companyOperation: ['create', 'update'] },
      group: 'company'
    },

    // Deal Fields
    dealId: {
      type: 'string',
      label: 'Deal ID',
      placeholder: '12345',
      showIf: { resource: 'deal', dealOperation: ['update', 'get', 'delete'] },
      group: 'deal'
    },
    
    dealname: {
      type: 'string',
      label: 'Deal Name',
      placeholder: 'New Business Deal',
      showIf: { resource: 'deal', dealOperation: ['create', 'update'] },
      group: 'deal'
    },
    
    amount: {
      type: 'number',
      label: 'Amount',
      placeholder: '10000',
      showIf: { resource: 'deal', dealOperation: ['create', 'update'] },
      group: 'deal'
    },
    
    dealstage: {
      type: 'string',
      label: 'Deal Stage',
      placeholder: 'appointmentscheduled',
      description: 'Internal name of the deal stage',
      showIf: { resource: 'deal', dealOperation: ['create', 'update'] },
      group: 'deal'
    },
    
    pipeline: {
      type: 'string',
      label: 'Pipeline',
      placeholder: 'default',
      showIf: { resource: 'deal', dealOperation: ['create', 'update'] },
      group: 'deal'
    },
    
    closedate: {
      type: 'string',
      label: 'Close Date',
      placeholder: '2025-12-31',
      description: 'Expected close date (YYYY-MM-DD)',
      showIf: { resource: 'deal', dealOperation: ['create', 'update'] },
      group: 'deal'
    },
    
    // Ticket Fields
    ticketId: {
      type: 'string',
      label: 'Ticket ID',
      placeholder: '12345',
      showIf: { resource: 'ticket', ticketOperation: ['update', 'get', 'delete'] },
      group: 'ticket'
    },
    
    subject: {
      type: 'string',
      label: 'Subject',
      placeholder: 'Support request',
      showIf: { resource: 'ticket', ticketOperation: ['create', 'update'] },
      group: 'ticket'
    },
    
    content: {
      type: 'textarea',
      label: 'Content',
      placeholder: 'Ticket description...',
      showIf: { resource: 'ticket', ticketOperation: ['create', 'update'] },
      group: 'ticket'
    },
    
    hs_ticket_priority: {
      type: 'select',
      label: 'Priority',
      options: [
        { value: 'LOW', label: 'Low' },
        { value: 'MEDIUM', label: 'Medium' },
        { value: 'HIGH', label: 'High' }
      ],
      default: 'MEDIUM',
      showIf: { resource: 'ticket', ticketOperation: ['create', 'update'] },
      group: 'ticket'
    },

    // Engagement Fields
    engagementType: {
      type: 'select',
      label: 'Engagement Type',
      options: [
        { value: 'NOTE', label: 'Note' },
        { value: 'TASK', label: 'Task' },
        { value: 'CALL', label: 'Call' },
        { value: 'EMAIL', label: 'Email' },
        { value: 'MEETING', label: 'Meeting' }
      ],
      default: 'NOTE',
      showIf: { resource: 'engagement', engagementOperation: 'create' },
      group: 'engagement'
    },
    
    engagementId: {
      type: 'string',
      label: 'Engagement ID',
      showIf: { resource: 'engagement', engagementOperation: 'get' },
      group: 'engagement'
    },
    
    noteBody: {
      type: 'textarea',
      label: 'Note Body',
      placeholder: 'Note content...',
      showIf: { resource: 'engagement', engagementOperation: 'create', engagementType: 'NOTE' },
      group: 'engagement'
    },
    
    taskSubject: {
      type: 'string',
      label: 'Task Subject',
      showIf: { resource: 'engagement', engagementOperation: 'create', engagementType: 'TASK' },
      group: 'engagement'
    },
    
    // Form Fields
    formId: {
      type: 'string',
      label: 'Form ID',
      placeholder: 'form-guid',
      showIf: { resource: 'form', formOperation: 'getSubmissions' },
      group: 'form'
    },
    
    // Email Fields
    emailId: {
      type: 'string',
      label: 'Email Template ID',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    contactEmail: {
      type: 'string',
      label: 'Recipient Email',
      placeholder: 'recipient@example.com',
      showIf: { resource: 'email' },
      group: 'email'
    },
    
    // Search & Pagination
    searchQuery: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'Search term',
      showIf: { contactOperation: 'search', companyOperation: 'search', dealOperation: 'search' },
      group: 'search'
    },
    
    properties: {
      type: 'string',
      label: 'Properties',
      placeholder: 'email,firstname,lastname',
      description: 'Comma-separated list of properties to return',
      group: 'search'
    },
    
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      min: 1,
      max: 100,
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'contact', label: 'Contact', defaultOpen: true },
    { id: 'company', label: 'Company', defaultOpen: true },
    { id: 'deal', label: 'Deal', defaultOpen: true },
    { id: 'ticket', label: 'Ticket', defaultOpen: true },
    { id: 'engagement', label: 'Engagement', defaultOpen: true },
    { id: 'form', label: 'Form', defaultOpen: true },
    { id: 'email', label: 'Email', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Contact',
      config: {
        resource: 'contact',
        contactOperation: 'create',
        email: 'john@example.com',
        firstname: 'John',
        lastname: 'Doe'
      }
    },
    {
      name: 'Get All Deals',
      config: {
        resource: 'deal',
        dealOperation: 'getAll',
        limit: 50
      }
    }
  ]
};

export default hubspotSchema;
