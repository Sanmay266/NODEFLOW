/**
 * Notion Node Schema
 * Full Notion API integration for pages, databases, blocks, users, and comments
 */

import { COMMON_FIELDS } from '../common-fields.js';

const notionSchema = {
  type: 'notion',
  category: 'integrations',
  name: 'Notion',
  description: 'Create and manage Notion pages, databases, blocks, and comments',
  icon: '📝',
  color: '#000000',
  hasErrorPort: true,
  credentialType: 'notion',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'notion',
      label: 'Connect Credential',
      description: 'Select your saved notion credential',
      required: false
    },
    // Authentication
    apiKey: {
      type: 'password',
      label: 'Integration Token',
      required: true,
      description: 'Notion internal integration token',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'page', label: 'Page' },
        { value: 'database', label: 'Database' },
        { value: 'block', label: 'Block' },
        { value: 'user', label: 'User' },
        { value: 'comment', label: 'Comment' },
        { value: 'search', label: 'Search' }
      ],
      default: 'page',
      group: 'operation'
    },

    // Page Operations
    pageOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Page' },
        { value: 'get', label: 'Get Page' },
        { value: 'update', label: 'Update Page' },
        { value: 'archive', label: 'Archive Page' },
        { value: 'restore', label: 'Restore Page' },
        { value: 'getProperty', label: 'Get Page Property' }
      ],
      default: 'create',
      showIf: { resource: 'page' },
      group: 'operation'
    },
    
    // Database Operations
    databaseOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Database' },
        { value: 'get', label: 'Get Database' },
        { value: 'query', label: 'Query Database' },
        { value: 'update', label: 'Update Database' },
        { value: 'createPage', label: 'Create Database Item' }
      ],
      default: 'query',
      showIf: { resource: 'database' },
      group: 'operation'
    },
    
    // Block Operations
    blockOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Block' },
        { value: 'getChildren', label: 'Get Block Children' },
        { value: 'append', label: 'Append Block Children' },
        { value: 'update', label: 'Update Block' },
        { value: 'delete', label: 'Delete Block' }
      ],
      default: 'getChildren',
      showIf: { resource: 'block' },
      group: 'operation'
    },
    
    // User Operations
    userOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Users' },
        { value: 'get', label: 'Get User' },
        { value: 'getBot', label: 'Get Bot User' }
      ],
      default: 'list',
      showIf: { resource: 'user' },
      group: 'operation'
    },
    
    // Comment Operations
    commentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Comment' },
        { value: 'list', label: 'List Comments' }
      ],
      default: 'create',
      showIf: { resource: 'comment' },
      group: 'operation'
    },
    
    // Search Operation
    searchOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'search', label: 'Search' }
      ],
      default: 'search',
      showIf: { resource: 'search' },
      group: 'operation'
    },
    
    // Page Fields
    pageId: {
      type: 'string',
      label: 'Page ID',
      placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      showIf: { 
        resource: ['page', 'block', 'comment'],
        pageOperation: ['get', 'update', 'archive', 'restore', 'getProperty'],
        blockOperation: ['get', 'getChildren', 'append'],
        commentOperation: ['create', 'list']
      },
      group: 'page'
    },
    
    parentType: {
      type: 'select',
      label: 'Parent Type',
      options: [
        { value: 'page', label: 'Page' },
        { value: 'database', label: 'Database' },
        { value: 'workspace', label: 'Workspace' }
      ],
      default: 'page',
      showIf: { resource: 'page', pageOperation: 'create' },
      group: 'page'
    },
    
    parentId: {
      type: 'string',
      label: 'Parent ID',
      placeholder: 'Page or Database ID',
      showIf: { 
        resource: ['page', 'database'],
        pageOperation: 'create',
        databaseOperation: 'create'
      },
      group: 'page'
    },
    
    // Page Properties
    title: {
      type: 'string',
      label: 'Title',
      showIf: { 
        resource: ['page', 'database'],
        pageOperation: ['create', 'update'],
        databaseOperation: ['create', 'update']
      },
      group: 'properties'
    },
    
    icon: {
      type: 'object',
      label: 'Icon',
      collapsible: true,
      showIf: { 
        resource: ['page', 'database'],
        pageOperation: ['create', 'update'],
        databaseOperation: ['create', 'update']
      },
      group: 'properties',
      properties: {
        type: {
          type: 'select',
          label: 'Icon Type',
          options: [
            { value: 'emoji', label: 'Emoji' },
            { value: 'external', label: 'External URL' }
          ],
          default: 'emoji'
        },
        emoji: {
          type: 'string',
          label: 'Emoji',
          placeholder: '📄',
          showIf: { type: 'emoji' }
        },
        url: {
          type: 'string',
          label: 'Icon URL',
          placeholder: 'https://example.com/icon.png',
          showIf: { type: 'external' }
        }
      }
    },
    
    cover: {
      type: 'string',
      label: 'Cover Image URL',
      placeholder: 'https://example.com/cover.jpg',
      showIf: { 
        resource: ['page', 'database'],
        pageOperation: ['create', 'update'],
        databaseOperation: ['create', 'update']
      },
      group: 'properties'
    },
    
    properties: {
      type: 'code',
      label: 'Properties',
      language: 'json',
      placeholder: '{"Name": {"title": [{"text": {"content": "My Page"}}]}}',
      description: 'Page properties as JSON',
      showIf: { 
        resource: ['page', 'database'],
        pageOperation: ['create', 'update'],
        databaseOperation: 'createPage'
      },
      group: 'properties'
    },
    
    propertyId: {
      type: 'string',
      label: 'Property ID',
      showIf: { resource: 'page', pageOperation: 'getProperty' },
      group: 'properties'
    },

    // Content Blocks
    content: {
      type: 'textarea',
      label: 'Content',
      placeholder: 'Page content (plain text)',
      description: 'Simple text content for the page',
      showIf: { resource: 'page', pageOperation: 'create' },
      group: 'content'
    },
    
    children: {
      type: 'code',
      label: 'Content Blocks',
      language: 'json',
      placeholder: '[{"object": "block", "type": "paragraph", "paragraph": {"rich_text": [{"type": "text", "text": {"content": "Hello"}}]}}]',
      description: 'Array of block objects',
      showIf: { 
        resource: ['page', 'block'],
        pageOperation: 'create',
        blockOperation: 'append'
      },
      group: 'content'
    },
    
    // Database Fields
    databaseId: {
      type: 'string',
      label: 'Database ID',
      placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      showIf: { 
        resource: ['database', 'comment'],
        databaseOperation: ['get', 'query', 'update', 'createPage'],
        commentOperation: 'list'
      },
      group: 'database'
    },
    
    databaseProperties: {
      type: 'code',
      label: 'Database Properties',
      language: 'json',
      placeholder: '{"Name": {"title": {}}, "Status": {"select": {"options": [{"name": "Active"}]}}}',
      description: 'Database property schema',
      showIf: { resource: 'database', databaseOperation: ['create', 'update'] },
      group: 'database'
    },
    
    isInline: {
      type: 'boolean',
      label: 'Inline Database',
      default: false,
      description: 'Create as inline database',
      showIf: { resource: 'database', databaseOperation: 'create' },
      group: 'database'
    },
    
    // Query Filter & Sort
    filter: {
      type: 'code',
      label: 'Filter',
      language: 'json',
      placeholder: '{"property": "Status", "select": {"equals": "Active"}}',
      description: 'Filter conditions',
      showIf: { resource: 'database', databaseOperation: 'query' },
      group: 'query'
    },
    
    sorts: {
      type: 'code',
      label: 'Sorts',
      language: 'json',
      placeholder: '[{"property": "Created", "direction": "descending"}]',
      description: 'Sort conditions',
      showIf: { resource: 'database', databaseOperation: 'query' },
      group: 'query'
    },
    
    filterProperties: {
      type: 'string',
      label: 'Filter Properties',
      placeholder: 'Name,Status,Created',
      description: 'Comma-separated property names to return',
      showIf: { resource: 'database', databaseOperation: 'query' },
      group: 'query'
    },
    
    // Block Fields
    blockId: {
      type: 'string',
      label: 'Block ID',
      placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      showIf: { 
        resource: 'block',
        blockOperation: ['get', 'getChildren', 'append', 'update', 'delete']
      },
      group: 'block'
    },
    
    blockContent: {
      type: 'code',
      label: 'Block Content',
      language: 'json',
      placeholder: '{"paragraph": {"rich_text": [{"text": {"content": "Updated text"}}]}}',
      description: 'Block content to update',
      showIf: { resource: 'block', blockOperation: 'update' },
      group: 'block'
    },
    
    // User Fields
    userId: {
      type: 'string',
      label: 'User ID',
      placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      showIf: { resource: 'user', userOperation: 'get' },
      group: 'user'
    },
    
    // Comment Fields
    discussionId: {
      type: 'string',
      label: 'Discussion ID',
      placeholder: 'Discussion thread ID',
      showIf: { resource: 'comment', commentOperation: 'create' },
      group: 'comment'
    },
    
    commentContent: {
      type: 'code',
      label: 'Comment Content',
      language: 'json',
      placeholder: '[{"type": "text", "text": {"content": "This is a comment"}}]',
      description: 'Rich text content for comment',
      showIf: { resource: 'comment', commentOperation: 'create' },
      group: 'comment'
    },
    
    // Search Fields
    searchQuery: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'Search term',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    searchFilter: {
      type: 'select',
      label: 'Filter By',
      options: [
        { value: 'all', label: 'All' },
        { value: 'page', label: 'Pages Only' },
        { value: 'database', label: 'Databases Only' }
      ],
      default: 'all',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    searchSort: {
      type: 'select',
      label: 'Sort By',
      options: [
        { value: 'relevance', label: 'Relevance' },
        { value: 'last_edited_time', label: 'Last Edited' }
      ],
      default: 'relevance',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    searchDirection: {
      type: 'select',
      label: 'Sort Direction',
      options: [
        { value: 'ascending', label: 'Ascending' },
        { value: 'descending', label: 'Descending' }
      ],
      default: 'descending',
      showIf: { resource: 'search' },
      group: 'search'
    },

    // Pagination
    pageSize: {
      type: 'number',
      label: 'Page Size',
      default: 100,
      min: 1,
      max: 100,
      showIf: { 
        resource: ['database', 'block', 'user', 'comment', 'search'],
        databaseOperation: 'query',
        blockOperation: 'getChildren',
        userOperation: 'list',
        commentOperation: 'list'
      },
      group: 'pagination'
    },
    
    startCursor: {
      type: 'string',
      label: 'Start Cursor',
      placeholder: 'Cursor from previous response',
      showIf: { 
        resource: ['database', 'block', 'user', 'comment', 'search'],
        databaseOperation: 'query',
        blockOperation: 'getChildren',
        userOperation: 'list',
        commentOperation: 'list'
      },
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'page', label: 'Page', defaultOpen: true },
    { id: 'properties', label: 'Properties', defaultOpen: true },
    { id: 'content', label: 'Content', defaultOpen: true },
    { id: 'database', label: 'Database', defaultOpen: true },
    { id: 'query', label: 'Query', defaultOpen: true },
    { id: 'block', label: 'Block', defaultOpen: true },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'comment', label: 'Comment', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Page',
      config: {
        resource: 'page',
        pageOperation: 'create',
        parentType: 'page',
        parentId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
        title: 'My New Page',
        icon: { type: 'emoji', emoji: '📄' },
        content: 'This is the page content.'
      }
    },
    {
      name: 'Query Database',
      config: {
        resource: 'database',
        databaseOperation: 'query',
        databaseId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
        filter: '{"property": "Status", "select": {"equals": "In Progress"}}',
        sorts: '[{"property": "Due Date", "direction": "ascending"}]',
        pageSize: 50
      }
    },
    {
      name: 'Create Database Item',
      config: {
        resource: 'database',
        databaseOperation: 'createPage',
        databaseId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
        properties: '{"Name": {"title": [{"text": {"content": "New Task"}}]}, "Status": {"select": {"name": "To Do"}}}'
      }
    },
    {
      name: 'Append Blocks',
      config: {
        resource: 'block',
        blockOperation: 'append',
        blockId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
        children: '[{"object": "block", "type": "heading_2", "heading_2": {"rich_text": [{"text": {"content": "New Section"}}]}}, {"object": "block", "type": "paragraph", "paragraph": {"rich_text": [{"text": {"content": "Content here"}}]}}]'
      }
    },
    {
      name: 'Search Pages',
      config: {
        resource: 'search',
        searchOperation: 'search',
        searchQuery: 'project plan',
        searchFilter: 'page',
        searchSort: 'last_edited_time',
        searchDirection: 'descending',
        pageSize: 20
      }
    },
    {
      name: 'Add Comment',
      config: {
        resource: 'comment',
        commentOperation: 'create',
        pageId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
        commentContent: '[{"type": "text", "text": {"content": "Great work on this!"}}]'
      }
    }
  ]
};

export default notionSchema;
