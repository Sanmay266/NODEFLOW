/**
 * Google Contacts Node Schema
 * Full Google People API integration for contacts, groups, and organization management
 */

import { COMMON_FIELDS } from '../common-fields.js';

const googleContactsSchema = {
  type: 'google-contacts',
  category: 'integrations',
  name: 'Google Contacts',
  description: 'Create, read, and manage Google Contacts with full People API support',
  icon: '👤',
  color: '#4285F4',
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
      label: 'Credential',
      required: true,
      provider: 'google',
      scope: 'contacts',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'contact', label: 'Contact' },
        { value: 'group', label: 'Contact Group' },
        { value: 'otherContact', label: 'Other Contact' }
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
        { value: 'get', label: 'Get Contact' },
        { value: 'update', label: 'Update Contact' },
        { value: 'delete', label: 'Delete Contact' },
        { value: 'list', label: 'List Contacts' },
        { value: 'search', label: 'Search Contacts' },
        { value: 'batchCreate', label: 'Batch Create' },
        { value: 'batchUpdate', label: 'Batch Update' },
        { value: 'batchDelete', label: 'Batch Delete' },
        { value: 'getPhoto', label: 'Get Photo' },
        { value: 'updatePhoto', label: 'Update Photo' },
        { value: 'deletePhoto', label: 'Delete Photo' }
      ],
      default: 'list',
      showIf: { resource: 'contact' },
      group: 'operation'
    },
    
    // Group Operations
    groupOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Group' },
        { value: 'get', label: 'Get Group' },
        { value: 'update', label: 'Update Group' },
        { value: 'delete', label: 'Delete Group' },
        { value: 'list', label: 'List Groups' },
        { value: 'batchGet', label: 'Batch Get Groups' },
        { value: 'addMembers', label: 'Add Members' },
        { value: 'removeMembers', label: 'Remove Members' }
      ],
      default: 'list',
      showIf: { resource: 'group' },
      group: 'operation'
    },
    
    // Other Contact Operations
    otherContactOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Other Contacts' },
        { value: 'search', label: 'Search Other Contacts' },
        { value: 'copyToMyContacts', label: 'Copy to My Contacts' }
      ],
      default: 'list',
      showIf: { resource: 'otherContact' },
      group: 'operation'
    },
    
    // Contact Identifiers
    resourceName: {
      type: 'string',
      label: 'Resource Name',
      placeholder: 'people/c1234567890',
      description: 'Contact resource name from Google',
      showIf: { 
        resource: 'contact',
        contactOperation: ['get', 'update', 'delete', 'getPhoto', 'updatePhoto', 'deletePhoto']
      },
      group: 'contact'
    },
    
    resourceNames: {
      type: 'textarea',
      label: 'Resource Names',
      placeholder: 'people/c123,people/c456',
      description: 'Comma-separated resource names for batch operations',
      showIf: { 
        resource: 'contact',
        contactOperation: ['batchUpdate', 'batchDelete']
      },
      group: 'contact'
    },
    
    // Name Fields
    givenName: {
      type: 'string',
      label: 'First Name',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'name'
    },
    
    middleName: {
      type: 'string',
      label: 'Middle Name',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'name'
    },
    
    familyName: {
      type: 'string',
      label: 'Last Name',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'name'
    },
    
    honorificPrefix: {
      type: 'string',
      label: 'Prefix',
      placeholder: 'Mr., Mrs., Dr.',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'name'
    },
    
    honorificSuffix: {
      type: 'string',
      label: 'Suffix',
      placeholder: 'Jr., Sr., III',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'name'
    },
    
    nickname: {
      type: 'string',
      label: 'Nickname',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'name'
    },
    
    // Contact Details
    emailAddresses: {
      type: 'code',
      label: 'Email Addresses',
      language: 'json',
      placeholder: '[{"value": "john@example.com", "type": "work"}]',
      description: 'Array of email objects with value and type (home, work, other)',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contactDetails'
    },
    
    phoneNumbers: {
      type: 'code',
      label: 'Phone Numbers',
      language: 'json',
      placeholder: '[{"value": "+1234567890", "type": "mobile"}]',
      description: 'Array of phone objects with value and type (mobile, home, work)',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contactDetails'
    },
    
    addresses: {
      type: 'code',
      label: 'Addresses',
      language: 'json',
      placeholder: '[{"streetAddress": "123 Main St", "city": "NYC", "type": "home"}]',
      description: 'Array of address objects',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'contactDetails'
    },
    
    // Organization
    organizationName: {
      type: 'string',
      label: 'Company',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'organization'
    },
    
    organizationTitle: {
      type: 'string',
      label: 'Job Title',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'organization'
    },
    
    organizationDepartment: {
      type: 'string',
      label: 'Department',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'organization'
    },
    
    organizationLocation: {
      type: 'string',
      label: 'Office Location',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'organization'
    },
    
    // Additional Info
    birthday: {
      type: 'string',
      label: 'Birthday',
      placeholder: '1990-01-15',
      description: 'YYYY-MM-DD format',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'additional'
    },
    
    notes: {
      type: 'textarea',
      label: 'Notes',
      placeholder: 'Additional notes about this contact',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'additional'
    },
    
    websites: {
      type: 'code',
      label: 'Websites',
      language: 'json',
      placeholder: '[{"value": "https://example.com", "type": "work"}]',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'additional'
    },
    
    imClients: {
      type: 'code',
      label: 'IM Clients',
      language: 'json',
      placeholder: '[{"username": "john_doe", "protocol": "skype"}]',
      description: 'Instant messaging accounts',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'additional'
    },
    
    relations: {
      type: 'code',
      label: 'Relations',
      language: 'json',
      placeholder: '[{"person": "Jane Doe", "type": "spouse"}]',
      description: 'Related people (spouse, child, parent, etc.)',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'additional'
    },
    
    events: {
      type: 'code',
      label: 'Events',
      language: 'json',
      placeholder: '[{"date": {"year": 2020, "month": 6, "day": 15}, "type": "anniversary"}]',
      description: 'Important dates (anniversary, etc.)',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'additional'
    },
    
    // Custom Fields
    userDefined: {
      type: 'code',
      label: 'Custom Fields',
      language: 'json',
      placeholder: '[{"key": "Customer ID", "value": "12345"}]',
      description: 'Custom key-value pairs',
      showIf: { resource: 'contact', contactOperation: ['create', 'update'] },
      group: 'custom'
    },
    
    // Photo
    photoUrl: {
      type: 'string',
      label: 'Photo URL',
      placeholder: 'https://example.com/photo.jpg',
      showIf: { resource: 'contact', contactOperation: 'updatePhoto' },
      group: 'photo'
    },
    
    photoBase64: {
      type: 'textarea',
      label: 'Photo (Base64)',
      placeholder: 'Base64 encoded image data',
      showIf: { resource: 'contact', contactOperation: 'updatePhoto' },
      group: 'photo'
    },
    
    // Group Fields
    groupResourceName: {
      type: 'string',
      label: 'Group Resource Name',
      placeholder: 'contactGroups/abc123',
      showIf: { 
        resource: 'group',
        groupOperation: ['get', 'update', 'delete', 'addMembers', 'removeMembers']
      },
      group: 'group'
    },
    
    groupName: {
      type: 'string',
      label: 'Group Name',
      showIf: { resource: 'group', groupOperation: ['create', 'update'] },
      group: 'group'
    },
    
    memberResourceNames: {
      type: 'textarea',
      label: 'Member Resource Names',
      placeholder: 'people/c123,people/c456',
      description: 'Comma-separated contact resource names',
      showIf: { resource: 'group', groupOperation: ['addMembers', 'removeMembers'] },
      group: 'group'
    },
    
    // Search
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'John Doe',
      showIf: { 
        resource: ['contact', 'otherContact'],
        contactOperation: 'search',
        otherContactOperation: 'search'
      },
      group: 'search'
    },
    
    // Fields to Return
    personFields: {
      type: 'multiselect',
      label: 'Fields to Return',
      options: [
        { value: 'names', label: 'Names' },
        { value: 'emailAddresses', label: 'Email Addresses' },
        { value: 'phoneNumbers', label: 'Phone Numbers' },
        { value: 'addresses', label: 'Addresses' },
        { value: 'organizations', label: 'Organizations' },
        { value: 'birthdays', label: 'Birthdays' },
        { value: 'photos', label: 'Photos' },
        { value: 'biographies', label: 'Notes/Bio' },
        { value: 'urls', label: 'Websites' },
        { value: 'relations', label: 'Relations' },
        { value: 'events', label: 'Events' },
        { value: 'userDefined', label: 'Custom Fields' },
        { value: 'memberships', label: 'Group Memberships' },
        { value: 'metadata', label: 'Metadata' }
      ],
      default: ['names', 'emailAddresses', 'phoneNumbers'],
      group: 'options'
    },
    
    // Sources
    sources: {
      type: 'multiselect',
      label: 'Sources',
      options: [
        { value: 'READ_SOURCE_TYPE_CONTACT', label: 'Contacts' },
        { value: 'READ_SOURCE_TYPE_PROFILE', label: 'Profile' },
        { value: 'READ_SOURCE_TYPE_DOMAIN_CONTACT', label: 'Domain Contacts' }
      ],
      default: ['READ_SOURCE_TYPE_CONTACT'],
      group: 'options'
    },
    
    // Pagination
    pageSize: {
      type: 'number',
      label: 'Page Size',
      default: 100,
      min: 1,
      max: 1000,
      showIf: { 
        resource: ['contact', 'group', 'otherContact'],
        contactOperation: ['list', 'search'],
        groupOperation: 'list',
        otherContactOperation: ['list', 'search']
      },
      group: 'pagination'
    },
    
    pageToken: {
      type: 'string',
      label: 'Page Token',
      placeholder: 'Token from previous response',
      showIf: { 
        resource: ['contact', 'group', 'otherContact'],
        contactOperation: ['list', 'search'],
        groupOperation: 'list',
        otherContactOperation: ['list', 'search']
      },
      group: 'pagination'
    },
    
    // Sync
    syncToken: {
      type: 'string',
      label: 'Sync Token',
      placeholder: 'Token for incremental sync',
      description: 'Get only changes since last sync',
      showIf: { resource: 'contact', contactOperation: 'list' },
      group: 'sync'
    },
    
    requestSyncToken: {
      type: 'boolean',
      label: 'Request Sync Token',
      default: false,
      description: 'Include sync token in response for future incremental syncs',
      showIf: { resource: 'contact', contactOperation: 'list' },
      group: 'sync'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'contact', label: 'Contact', defaultOpen: true },
    { id: 'name', label: 'Name', defaultOpen: true },
    { id: 'contactDetails', label: 'Contact Details', defaultOpen: true },
    { id: 'organization', label: 'Organization', defaultOpen: false },
    { id: 'additional', label: 'Additional Info', defaultOpen: false },
    { id: 'custom', label: 'Custom Fields', defaultOpen: false },
    { id: 'photo', label: 'Photo', defaultOpen: false },
    { id: 'group', label: 'Group', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false },
    { id: 'sync', label: 'Sync', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Contact',
      config: {
        resource: 'contact',
        contactOperation: 'create',
        givenName: 'John',
        familyName: 'Doe',
        emailAddresses: '[{"value": "john@example.com", "type": "work"}]',
        phoneNumbers: '[{"value": "+1234567890", "type": "mobile"}]',
        organizationName: 'Acme Corp',
        organizationTitle: 'Software Engineer'
      }
    },
    {
      name: 'Search Contacts',
      config: {
        resource: 'contact',
        contactOperation: 'search',
        query: 'john',
        personFields: ['names', 'emailAddresses', 'phoneNumbers'],
        pageSize: 50
      }
    },
    {
      name: 'List All Contacts',
      config: {
        resource: 'contact',
        contactOperation: 'list',
        personFields: ['names', 'emailAddresses', 'phoneNumbers', 'organizations'],
        pageSize: 100,
        requestSyncToken: true
      }
    },
    {
      name: 'Create Contact Group',
      config: {
        resource: 'group',
        groupOperation: 'create',
        groupName: 'VIP Customers'
      }
    },
    {
      name: 'Add to Group',
      config: {
        resource: 'group',
        groupOperation: 'addMembers',
        groupResourceName: 'contactGroups/abc123',
        memberResourceNames: 'people/c123,people/c456'
      }
    }
  ]
};

export default googleContactsSchema;
