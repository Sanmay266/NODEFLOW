/**
 * LinkedIn Node Schema
 * Professional network integration for posts, profiles, companies, and messaging
 */

import { COMMON_FIELDS } from '../common-fields.js';

const linkedinSchema = {
  type: 'linkedin',
  category: 'social',
  name: 'LinkedIn',
  description: 'LinkedIn integration: posts, profiles, companies, messaging, analytics',
  icon: '💼',
  color: '#0A66C2',
  
  hasErrorPort: true,
  credentialType: 'linkedin',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    accessToken: {
      type: 'password',
      label: 'Access Token',
      placeholder: 'LinkedIn OAuth access token',
      description: 'OAuth 2.0 access token from LinkedIn',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'post', label: 'Post' },
        { value: 'profile', label: 'Profile' },
        { value: 'company', label: 'Company' },
        { value: 'message', label: 'Message' },
        { value: 'analytics', label: 'Analytics' }
      ],
      default: 'post',
      group: 'operation'
    },
    
    // Post Operations
    postOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Post' },
        { value: 'get', label: 'Get Post' },
        { value: 'delete', label: 'Delete Post' },
        { value: 'share', label: 'Share Post' }
      ],
      default: 'create',
      showIf: { resource: 'post' },
      group: 'operation'
    },

    // Profile Operations
    profileOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Profile' },
        { value: 'getConnections', label: 'Get Connections' }
      ],
      default: 'get',
      showIf: { resource: 'profile' },
      group: 'operation'
    },
    
    // Company Operations
    companyOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Company' },
        { value: 'getFollowers', label: 'Get Followers' },
        { value: 'getPosts', label: 'Get Posts' },
        { value: 'createPost', label: 'Create Company Post' }
      ],
      default: 'get',
      showIf: { resource: 'company' },
      group: 'operation'
    },
    
    // Message Operations
    messageOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'send', label: 'Send Message' }
      ],
      default: 'send',
      showIf: { resource: 'message' },
      group: 'operation'
    },
    
    // Analytics Operations
    analyticsOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getPostAnalytics', label: 'Get Post Analytics' },
        { value: 'getPageAnalytics', label: 'Get Page Analytics' }
      ],
      default: 'getPostAnalytics',
      showIf: { resource: 'analytics' },
      group: 'operation'
    },
    
    // Post Fields
    authorId: {
      type: 'string',
      label: 'Author ID',
      placeholder: 'Your LinkedIn member ID',
      description: 'LinkedIn member URN ID (without urn:li:person: prefix)',
      showIf: { resource: 'post', postOperation: 'create' },
      group: 'post'
    },
    
    text: {
      type: 'textarea',
      label: 'Post Text',
      placeholder: 'Share your thoughts...',
      description: 'The content of your LinkedIn post',
      showIf: { resource: ['post', 'company'], postOperation: 'create', companyOperation: 'createPost' },
      group: 'post'
    },
    
    visibility: {
      type: 'select',
      label: 'Visibility',
      options: [
        { value: 'PUBLIC', label: 'Public' },
        { value: 'CONNECTIONS', label: 'Connections Only' }
      ],
      default: 'PUBLIC',
      showIf: { resource: ['post', 'company'], postOperation: 'create', companyOperation: 'createPost' },
      group: 'post'
    },
    
    postId: {
      type: 'string',
      label: 'Post ID',
      placeholder: 'urn:li:share:123456789',
      showIf: { resource: ['post', 'analytics'], postOperation: ['get', 'delete'], analyticsOperation: 'getPostAnalytics' },
      group: 'post'
    },
    
    // Media Fields
    mediaUrl: {
      type: 'string',
      label: 'Media URL',
      placeholder: 'https://example.com/article',
      description: 'URL to share with the post',
      showIf: { resource: 'post', postOperation: 'create' },
      group: 'media'
    },
    
    mediaTitle: {
      type: 'string',
      label: 'Media Title',
      placeholder: 'Article title',
      showIf: { resource: 'post', postOperation: 'create' },
      group: 'media'
    },
    
    mediaDescription: {
      type: 'string',
      label: 'Media Description',
      placeholder: 'Brief description',
      showIf: { resource: 'post', postOperation: 'create' },
      group: 'media'
    },

    // Company Fields
    companyId: {
      type: 'string',
      label: 'Company ID',
      placeholder: '12345678',
      description: 'LinkedIn organization ID',
      showIf: { resource: ['company', 'analytics'], companyOperation: ['get', 'getFollowers', 'getPosts', 'createPost'], analyticsOperation: 'getPageAnalytics' },
      group: 'company'
    },
    
    // Message Fields
    recipientId: {
      type: 'string',
      label: 'Recipient ID',
      placeholder: 'LinkedIn member ID',
      showIf: { resource: 'message' },
      group: 'message'
    },
    
    subject: {
      type: 'string',
      label: 'Subject',
      placeholder: 'Message subject',
      showIf: { resource: 'message' },
      group: 'message'
    },
    
    messageBody: {
      type: 'textarea',
      label: 'Message Body',
      placeholder: 'Your message...',
      showIf: { resource: 'message' },
      group: 'message'
    },
    
    // Pagination
    start: {
      type: 'number',
      label: 'Start Index',
      default: 0,
      min: 0,
      showIf: { resource: ['profile', 'company'], profileOperation: 'getConnections', companyOperation: ['getFollowers', 'getPosts'] },
      group: 'pagination'
    },
    
    count: {
      type: 'number',
      label: 'Count',
      default: 50,
      min: 1,
      max: 100,
      showIf: { resource: ['profile', 'company'], profileOperation: 'getConnections', companyOperation: ['getFollowers', 'getPosts'] },
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'post', label: 'Post', defaultOpen: true },
    { id: 'media', label: 'Media', defaultOpen: false },
    { id: 'company', label: 'Company', defaultOpen: true },
    { id: 'message', label: 'Message', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Text Post',
      config: {
        resource: 'post',
        postOperation: 'create',
        authorId: 'your-member-id',
        text: 'Excited to share this update!',
        visibility: 'PUBLIC'
      }
    },
    {
      name: 'Get Company Info',
      config: {
        resource: 'company',
        companyOperation: 'get',
        companyId: '12345678'
      }
    }
  ]
};

export default linkedinSchema;
