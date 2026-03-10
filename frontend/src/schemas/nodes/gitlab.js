/**
 * GitLab Node Schema
 * Full GitLab API integration for projects, issues, merge requests, pipelines, and more
 */

import { COMMON_FIELDS } from '../common-fields.js';

const gitlabSchema = {
  type: 'gitlab',
  category: 'integrations',
  name: 'GitLab',
  description: 'GitLab: projects, issues, merge requests, pipelines, files, releases',
  icon: '🦊',
  color: '#FC6D26',
  hasErrorPort: true,
  credentialType: 'gitlab',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'gitlab',
      label: 'Connect Credential',
      description: 'Select your saved gitlab credential',
      required: false
    },
    // Connection
    baseUrl: {
      type: 'string',
      label: 'GitLab URL',
      default: 'https://gitlab.com',
      placeholder: 'https://gitlab.com',
      description: 'GitLab instance URL (use https://gitlab.com for GitLab.com)',
      group: 'connection'
    },
    
    // Operation
    operation: {
      type: 'select',
      label: 'Operation',
      required: true,
      default: 'createIssue',
      options: [
        // Issues
        { value: 'createIssue', label: 'Create Issue' },
        { value: 'updateIssue', label: 'Update Issue' },
        { value: 'getIssue', label: 'Get Issue' },
        { value: 'listIssues', label: 'List Issues' },
        { value: 'closeIssue', label: 'Close Issue' },
        { value: 'deleteIssue', label: 'Delete Issue' },
        // Merge Requests
        { value: 'createMR', label: 'Create Merge Request' },
        { value: 'updateMR', label: 'Update Merge Request' },
        { value: 'getMR', label: 'Get Merge Request' },
        { value: 'listMRs', label: 'List Merge Requests' },
        { value: 'mergeMR', label: 'Merge Merge Request' },
        { value: 'approveMR', label: 'Approve Merge Request' },
        { value: 'unapproveMR', label: 'Unapprove Merge Request' },
        // Comments
        { value: 'addComment', label: 'Add Comment' },
        { value: 'updateComment', label: 'Update Comment' },
        { value: 'deleteComment', label: 'Delete Comment' },
        { value: 'listComments', label: 'List Comments' },
        // Pipelines
        { value: 'createPipeline', label: 'Create Pipeline' },
        { value: 'getPipeline', label: 'Get Pipeline' },
        { value: 'listPipelines', label: 'List Pipelines' },
        { value: 'cancelPipeline', label: 'Cancel Pipeline' },
        { value: 'retryPipeline', label: 'Retry Pipeline' },
        // Projects
        { value: 'getProject', label: 'Get Project' },
        { value: 'listProjects', label: 'List Projects' },
        { value: 'createProject', label: 'Create Project' },
        // Files
        { value: 'getFile', label: 'Get File' },
        { value: 'createFile', label: 'Create File' },
        { value: 'updateFile', label: 'Update File' },
        { value: 'deleteFile', label: 'Delete File' },
        // Branches
        { value: 'createBranch', label: 'Create Branch' },
        { value: 'deleteBranch', label: 'Delete Branch' },
        { value: 'listBranches', label: 'List Branches' },
        // Tags
        { value: 'createTag', label: 'Create Tag' },
        { value: 'deleteTag', label: 'Delete Tag' },
        { value: 'listTags', label: 'List Tags' },
        // Releases
        { value: 'createRelease', label: 'Create Release' },
        { value: 'updateRelease', label: 'Update Release' },
        { value: 'deleteRelease', label: 'Delete Release' },
        { value: 'listReleases', label: 'List Releases' },
        // Users
        { value: 'getUser', label: 'Get User' },
        { value: 'getCurrentUser', label: 'Get Current User' }
      ],
      group: 'operation'
    },
    
    // Project
    projectId: {
      type: 'string',
      label: 'Project ID',
      placeholder: 'group/project or 12345',
      description: 'Project ID or path (e.g., "group/project" or numeric ID)',
      showIf: {
        operation: [
          'createIssue', 'updateIssue', 'getIssue', 'listIssues', 'closeIssue', 'deleteIssue',
          'createMR', 'updateMR', 'getMR', 'listMRs', 'mergeMR', 'approveMR', 'unapproveMR',
          'addComment', 'updateComment', 'deleteComment', 'listComments',
          'createPipeline', 'getPipeline', 'listPipelines', 'cancelPipeline', 'retryPipeline',
          'getProject', 'getFile', 'createFile', 'updateFile', 'deleteFile',
          'createBranch', 'deleteBranch', 'listBranches',
          'createTag', 'deleteTag', 'listTags',
          'createRelease', 'updateRelease', 'deleteRelease', 'listReleases'
        ]
      },
      group: 'project'
    },
    
    // Issue fields
    title: {
      type: 'string',
      label: 'Title',
      placeholder: 'Issue or MR title',
      showIf: { operation: ['createIssue', 'createMR'] },
      group: 'issue'
    },
    
    description: {
      type: 'textarea',
      label: 'Description',
      placeholder: 'Description or body',
      showIf: { operation: ['createIssue', 'updateIssue', 'createMR', 'updateMR', 'createProject'] },
      group: 'issue'
    },
    
    issueIid: {
      type: 'string',
      label: 'Issue IID',
      placeholder: '123',
      description: 'Issue internal ID (not the global ID)',
      showIf: { operation: ['updateIssue', 'getIssue', 'closeIssue', 'deleteIssue', 'addComment', 'updateComment', 'deleteComment', 'listComments'] },
      group: 'issue'
    },
    
    labels: {
      type: 'string',
      label: 'Labels',
      placeholder: 'bug,feature',
      description: 'Comma-separated labels',
      showIf: { operation: ['createIssue', 'updateIssue', 'listIssues', 'createMR', 'updateMR', 'listMRs'] },
      group: 'issue'
    },
    
    assignee_ids: {
      type: 'string',
      label: 'Assignee IDs',
      placeholder: '1,2,3',
      description: 'Comma-separated user IDs',
      showIf: { operation: ['createIssue', 'updateIssue', 'createMR', 'updateMR'] },
      group: 'issue'
    },
    
    // Merge Request fields
    source_branch: {
      type: 'string',
      label: 'Source Branch',
      placeholder: 'feature-branch',
      showIf: { operation: ['createMR'] },
      group: 'mergeRequest'
    },
    
    target_branch: {
      type: 'string',
      label: 'Target Branch',
      placeholder: 'main',
      default: 'main',
      showIf: { operation: ['createMR', 'updateMR', 'listMRs'] },
      group: 'mergeRequest'
    },
    
    mrIid: {
      type: 'string',
      label: 'Merge Request IID',
      placeholder: '123',
      description: 'MR internal ID',
      showIf: { operation: ['updateMR', 'getMR', 'mergeMR', 'approveMR', 'unapproveMR', 'addComment', 'updateComment', 'deleteComment', 'listComments'] },
      group: 'mergeRequest'
    },
    
    // Comment fields
    body: {
      type: 'textarea',
      label: 'Comment Body',
      placeholder: 'Comment text',
      showIf: { operation: ['addComment', 'updateComment'] },
      group: 'comment'
    },
    
    noteId: {
      type: 'string',
      label: 'Note ID',
      placeholder: '456',
      showIf: { operation: ['updateComment', 'deleteComment'] },
      group: 'comment'
    },
    
    // Pipeline fields
    ref: {
      type: 'string',
      label: 'Branch/Tag',
      placeholder: 'main',
      default: 'main',
      showIf: { operation: ['createPipeline', 'listPipelines'] },
      group: 'pipeline'
    },
    
    pipelineId: {
      type: 'string',
      label: 'Pipeline ID',
      placeholder: '789',
      showIf: { operation: ['getPipeline', 'cancelPipeline', 'retryPipeline'] },
      group: 'pipeline'
    },
    
    // File operations
    filePath: {
      type: 'string',
      label: 'File Path',
      placeholder: 'path/to/file.txt',
      showIf: { operation: ['getFile', 'createFile', 'updateFile', 'deleteFile'] },
      group: 'file'
    },
    
    content: {
      type: 'textarea',
      label: 'File Content',
      placeholder: 'File content',
      showIf: { operation: ['createFile', 'updateFile'] },
      group: 'file'
    },
    
    commit_message: {
      type: 'string',
      label: 'Commit Message',
      placeholder: 'Update file',
      showIf: { operation: ['createFile', 'updateFile', 'deleteFile'] },
      group: 'file'
    },
    
    branch: {
      type: 'string',
      label: 'Branch',
      placeholder: 'main',
      default: 'main',
      showIf: { operation: ['getFile', 'createFile', 'updateFile', 'deleteFile', 'createBranch', 'deleteBranch'] },
      group: 'branch'
    },
    
    // Tag/Release fields
    tag_name: {
      type: 'string',
      label: 'Tag Name',
      placeholder: 'v1.0.0',
      showIf: { operation: ['createTag', 'deleteTag', 'createRelease', 'updateRelease', 'deleteRelease'] },
      group: 'release'
    },
    
    name: {
      type: 'string',
      label: 'Name',
      placeholder: 'Release name or project name',
      showIf: { operation: ['createRelease', 'updateRelease', 'createProject'] },
      group: 'release'
    },
    
    // List filters
    state: {
      type: 'select',
      label: 'State',
      options: [
        { value: 'opened', label: 'Opened' },
        { value: 'closed', label: 'Closed' },
        { value: 'all', label: 'All' }
      ],
      showIf: { operation: ['listIssues', 'listMRs'] },
      group: 'filters'
    },
    
    per_page: {
      type: 'number',
      label: 'Results Per Page',
      default: 20,
      placeholder: '20',
      showIf: { operation: ['listIssues', 'listMRs', 'listPipelines', 'listProjects', 'listBranches', 'listTags', 'listReleases'] },
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'connection', label: 'Connection', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'project', label: 'Project', defaultOpen: true },
    { id: 'issue', label: 'Issue', defaultOpen: true },
    { id: 'mergeRequest', label: 'Merge Request', defaultOpen: true },
    { id: 'comment', label: 'Comment', defaultOpen: true },
    { id: 'pipeline', label: 'Pipeline', defaultOpen: true },
    { id: 'file', label: 'File', defaultOpen: true },
    { id: 'branch', label: 'Branch', defaultOpen: true },
    { id: 'release', label: 'Release', defaultOpen: true },
    { id: 'filters', label: 'Filters', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Issue',
      config: {
        operation: 'createIssue',
        projectId: 'mygroup/myproject',
        title: 'Bug: Login not working',
        description: 'Users cannot log in with valid credentials',
        labels: 'bug,high-priority'
      }
    },
    {
      name: 'Create Merge Request',
      config: {
        operation: 'createMR',
        projectId: 'mygroup/myproject',
        title: 'Feature: Add user authentication',
        source_branch: 'feature/auth',
        target_branch: 'main',
        description: 'Implements OAuth2 authentication'
      }
    },
    {
      name: 'Trigger Pipeline',
      config: {
        operation: 'createPipeline',
        projectId: 'mygroup/myproject',
        ref: 'main'
      }
    },
    {
      name: 'List Open Issues',
      config: {
        operation: 'listIssues',
        projectId: 'mygroup/myproject',
        state: 'opened',
        per_page: 50
      }
    },
    {
      name: 'Create Release',
      config: {
        operation: 'createRelease',
        projectId: 'mygroup/myproject',
        tag_name: 'v1.0.0',
        name: 'Version 1.0.0',
        description: 'Initial release with core features'
      }
    }
  ]
};

export default gitlabSchema;
