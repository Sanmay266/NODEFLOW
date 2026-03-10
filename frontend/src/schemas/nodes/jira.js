/**
 * Jira Node Schema
 * Full Jira Cloud API integration for issues, projects, sprints, and more
 */

import { COMMON_FIELDS } from '../common-fields.js';

const jiraSchema = {
  type: 'jira',
  category: 'integrations',
  name: 'Jira',
  description: 'Jira: issues, projects, sprints, boards, comments, attachments',
  icon: '📋',
  color: '#0052CC',
  hasErrorPort: true,
  credentialType: 'jira',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'jira',
      label: 'Connect Credential',
      description: 'Select your saved jira credential',
      required: false
    },
    // Authentication
    domain: {
      type: 'string',
      label: 'Jira Domain',
      placeholder: 'your-domain.atlassian.net',
      required: true,
      description: 'Your Jira Cloud domain',
      group: 'authentication'
    },
    
    email: {
      type: 'string',
      label: 'Email',
      required: true,
      description: 'Email for Jira login',
      group: 'authentication'
    },
    
    apiToken: {
      type: 'password',
      label: 'API Token',
      required: true,
      description: 'Generate from Atlassian account settings',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'issue', label: 'Issue' },
        { value: 'project', label: 'Project' },
        { value: 'board', label: 'Board' },
        { value: 'sprint', label: 'Sprint' },
        { value: 'comment', label: 'Comment' },
        { value: 'attachment', label: 'Attachment' },
        { value: 'user', label: 'User' },
        { value: 'worklog', label: 'Work Log' },
        { value: 'component', label: 'Component' },
        { value: 'version', label: 'Version' }
      ],
      default: 'issue',
      group: 'operation'
    },
    
    // Issue Operations
    issueOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Issue' },
        { value: 'get', label: 'Get Issue' },
        { value: 'update', label: 'Update Issue' },
        { value: 'delete', label: 'Delete Issue' },
        { value: 'search', label: 'Search (JQL)' },
        { value: 'transition', label: 'Transition Issue' },
        { value: 'assign', label: 'Assign Issue' },
        { value: 'link', label: 'Link Issues' },
        { value: 'unlink', label: 'Unlink Issues' },
        { value: 'getTransitions', label: 'Get Transitions' },
        { value: 'watch', label: 'Add Watcher' },
        { value: 'unwatch', label: 'Remove Watcher' },
        { value: 'vote', label: 'Vote' },
        { value: 'unvote', label: 'Remove Vote' },
        { value: 'getChangelog', label: 'Get Changelog' }
      ],
      default: 'create',
      showIf: { resource: 'issue' },
      group: 'operation'
    },
    
    // Project Operations
    projectOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Projects' },
        { value: 'get', label: 'Get Project' },
        { value: 'create', label: 'Create Project' },
        { value: 'update', label: 'Update Project' },
        { value: 'delete', label: 'Delete Project' },
        { value: 'getStatuses', label: 'Get Statuses' },
        { value: 'getIssueTypes', label: 'Get Issue Types' },
        { value: 'getRoles', label: 'Get Roles' }
      ],
      default: 'getAll',
      showIf: { resource: 'project' },
      group: 'operation'
    },
    
    // Board Operations
    boardOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Boards' },
        { value: 'get', label: 'Get Board' },
        { value: 'getIssues', label: 'Get Board Issues' },
        { value: 'getBacklog', label: 'Get Backlog' },
        { value: 'getSprints', label: 'Get Sprints' },
        { value: 'getConfiguration', label: 'Get Configuration' }
      ],
      default: 'getAll',
      showIf: { resource: 'board' },
      group: 'operation'
    },
    
    // Sprint Operations
    sprintOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Sprint' },
        { value: 'create', label: 'Create Sprint' },
        { value: 'update', label: 'Update Sprint' },
        { value: 'delete', label: 'Delete Sprint' },
        { value: 'start', label: 'Start Sprint' },
        { value: 'close', label: 'Close Sprint' },
        { value: 'getIssues', label: 'Get Sprint Issues' },
        { value: 'moveIssues', label: 'Move Issues to Sprint' }
      ],
      default: 'get',
      showIf: { resource: 'sprint' },
      group: 'operation'
    },
    
    // Comment Operations
    commentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Comments' },
        { value: 'get', label: 'Get Comment' },
        { value: 'create', label: 'Add Comment' },
        { value: 'update', label: 'Update Comment' },
        { value: 'delete', label: 'Delete Comment' }
      ],
      default: 'create',
      showIf: { resource: 'comment' },
      group: 'operation'
    },
    
    // Attachment Operations
    attachmentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Attachments' },
        { value: 'get', label: 'Get Attachment' },
        { value: 'upload', label: 'Upload Attachment' },
        { value: 'delete', label: 'Delete Attachment' },
        { value: 'download', label: 'Download Attachment' }
      ],
      default: 'getAll',
      showIf: { resource: 'attachment' },
      group: 'operation'
    },
    
    // User Operations
    userOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'search', label: 'Search Users' },
        { value: 'get', label: 'Get User' },
        { value: 'getAssignable', label: 'Get Assignable Users' },
        { value: 'getCurrentUser', label: 'Get Current User' }
      ],
      default: 'search',
      showIf: { resource: 'user' },
      group: 'operation'
    },
    
    // Worklog Operations
    worklogOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Worklogs' },
        { value: 'get', label: 'Get Worklog' },
        { value: 'create', label: 'Add Worklog' },
        { value: 'update', label: 'Update Worklog' },
        { value: 'delete', label: 'Delete Worklog' }
      ],
      default: 'create',
      showIf: { resource: 'worklog' },
      group: 'operation'
    },
    
    // Component Operations
    componentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Components' },
        { value: 'get', label: 'Get Component' },
        { value: 'create', label: 'Create Component' },
        { value: 'update', label: 'Update Component' },
        { value: 'delete', label: 'Delete Component' }
      ],
      default: 'getAll',
      showIf: { resource: 'component' },
      group: 'operation'
    },
    
    // Version Operations
    versionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAll', label: 'Get All Versions' },
        { value: 'get', label: 'Get Version' },
        { value: 'create', label: 'Create Version' },
        { value: 'update', label: 'Update Version' },
        { value: 'delete', label: 'Delete Version' },
        { value: 'release', label: 'Release Version' }
      ],
      default: 'getAll',
      showIf: { resource: 'version' },
      group: 'operation'
    },
    
    // Issue Fields
    issueKey: {
      type: 'string',
      label: 'Issue Key',
      placeholder: 'PROJ-123',
      showIf: { 
        resource: ['issue', 'comment', 'attachment', 'worklog'],
        issueOperation: ['get', 'update', 'delete', 'transition', 'assign', 'link', 'unlink', 'getTransitions', 'watch', 'unwatch', 'vote', 'unvote', 'getChangelog']
      },
      group: 'issue'
    },
    
    projectKey: {
      type: 'string',
      label: 'Project Key',
      placeholder: 'PROJ',
      showIf: { 
        resource: ['issue', 'project', 'component', 'version'],
        issueOperation: 'create',
        projectOperation: ['get', 'update', 'delete', 'getStatuses', 'getIssueTypes', 'getRoles']
      },
      group: 'issue'
    },
    
    issueType: {
      type: 'select',
      label: 'Issue Type',
      options: [
        { value: 'Task', label: 'Task' },
        { value: 'Bug', label: 'Bug' },
        { value: 'Story', label: 'Story' },
        { value: 'Epic', label: 'Epic' },
        { value: 'Sub-task', label: 'Sub-task' },
        { value: 'custom', label: 'Custom (specify below)' }
      ],
      default: 'Task',
      showIf: { resource: 'issue', issueOperation: 'create' },
      group: 'issue'
    },
    
    customIssueType: {
      type: 'string',
      label: 'Custom Issue Type',
      placeholder: 'Custom type name',
      showIf: { resource: 'issue', issueOperation: 'create', issueType: 'custom' },
      group: 'issue'
    },
    
    summary: {
      type: 'string',
      label: 'Summary',
      placeholder: 'Issue summary',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    description: {
      type: 'textarea',
      label: 'Description',
      placeholder: 'Issue description (supports Jira markup)',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    priority: {
      type: 'select',
      label: 'Priority',
      options: [
        { value: 'Highest', label: 'Highest' },
        { value: 'High', label: 'High' },
        { value: 'Medium', label: 'Medium' },
        { value: 'Low', label: 'Low' },
        { value: 'Lowest', label: 'Lowest' }
      ],
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    assignee: {
      type: 'string',
      label: 'Assignee',
      placeholder: 'Account ID or email',
      showIf: { resource: 'issue', issueOperation: ['create', 'update', 'assign'] },
      group: 'issue'
    },
    
    reporter: {
      type: 'string',
      label: 'Reporter',
      placeholder: 'Account ID',
      showIf: { resource: 'issue', issueOperation: 'create' },
      group: 'issue'
    },
    
    labels: {
      type: 'string',
      label: 'Labels',
      placeholder: 'label1,label2,label3',
      description: 'Comma-separated labels',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    components: {
      type: 'string',
      label: 'Components',
      placeholder: 'component1,component2',
      description: 'Comma-separated component names',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    fixVersions: {
      type: 'string',
      label: 'Fix Versions',
      placeholder: 'v1.0,v1.1',
      description: 'Comma-separated version names',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    dueDate: {
      type: 'string',
      label: 'Due Date',
      placeholder: '2024-12-31',
      description: 'YYYY-MM-DD format',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    parentKey: {
      type: 'string',
      label: 'Parent Issue Key',
      placeholder: 'PROJ-100',
      description: 'For sub-tasks or child issues',
      showIf: { resource: 'issue', issueOperation: 'create' },
      group: 'issue'
    },
    
    epicLink: {
      type: 'string',
      label: 'Epic Link',
      placeholder: 'PROJ-50',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    storyPoints: {
      type: 'number',
      label: 'Story Points',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    customFields: {
      type: 'code',
      label: 'Custom Fields (JSON)',
      language: 'json',
      placeholder: '{"customfield_10001": "value"}',
      showIf: { resource: 'issue', issueOperation: ['create', 'update'] },
      group: 'issue'
    },
    
    // Transition
    transitionId: {
      type: 'string',
      label: 'Transition ID',
      placeholder: '21',
      description: 'Use getTransitions to find IDs',
      showIf: { resource: 'issue', issueOperation: 'transition' },
      group: 'transition'
    },
    
    transitionComment: {
      type: 'textarea',
      label: 'Transition Comment',
      showIf: { resource: 'issue', issueOperation: 'transition' },
      group: 'transition'
    },
    
    // Link
    linkType: {
      type: 'select',
      label: 'Link Type',
      options: [
        { value: 'Blocks', label: 'Blocks' },
        { value: 'Cloners', label: 'Clones' },
        { value: 'Duplicate', label: 'Duplicates' },
        { value: 'Relates', label: 'Relates to' }
      ],
      default: 'Relates',
      showIf: { resource: 'issue', issueOperation: 'link' },
      group: 'link'
    },
    
    outwardIssue: {
      type: 'string',
      label: 'Outward Issue',
      placeholder: 'PROJ-456',
      showIf: { resource: 'issue', issueOperation: 'link' },
      group: 'link'
    },
    
    // Search
    jql: {
      type: 'textarea',
      label: 'JQL Query',
      placeholder: 'project = PROJ AND status = "To Do" ORDER BY created DESC',
      showIf: { resource: 'issue', issueOperation: 'search' },
      group: 'search'
    },
    
    fields: {
      type: 'string',
      label: 'Fields',
      placeholder: 'summary,status,assignee',
      description: 'Comma-separated fields to return',
      showIf: { resource: 'issue', issueOperation: 'search' },
      group: 'search'
    },
    
    expand: {
      type: 'string',
      label: 'Expand',
      placeholder: 'changelog,renderedFields',
      description: 'Comma-separated expansions',
      showIf: { resource: 'issue', issueOperation: ['get', 'search'] },
      group: 'search'
    },
    
    // Board/Sprint
    boardId: {
      type: 'string',
      label: 'Board ID',
      showIf: { resource: ['board', 'sprint'], boardOperation: ['get', 'getIssues', 'getBacklog', 'getSprints', 'getConfiguration'] },
      group: 'board'
    },
    
    sprintId: {
      type: 'string',
      label: 'Sprint ID',
      showIf: { resource: 'sprint', sprintOperation: ['get', 'update', 'delete', 'start', 'close', 'getIssues', 'moveIssues'] },
      group: 'sprint'
    },
    
    sprintName: {
      type: 'string',
      label: 'Sprint Name',
      showIf: { resource: 'sprint', sprintOperation: ['create', 'update'] },
      group: 'sprint'
    },
    
    sprintGoal: {
      type: 'textarea',
      label: 'Sprint Goal',
      showIf: { resource: 'sprint', sprintOperation: ['create', 'update'] },
      group: 'sprint'
    },
    
    startDate: {
      type: 'string',
      label: 'Start Date',
      placeholder: '2024-01-01T00:00:00.000Z',
      showIf: { resource: 'sprint', sprintOperation: ['create', 'update', 'start'] },
      group: 'sprint'
    },
    
    endDate: {
      type: 'string',
      label: 'End Date',
      placeholder: '2024-01-14T00:00:00.000Z',
      showIf: { resource: 'sprint', sprintOperation: ['create', 'update', 'start'] },
      group: 'sprint'
    },
    
    // Comment
    commentId: {
      type: 'string',
      label: 'Comment ID',
      showIf: { resource: 'comment', commentOperation: ['get', 'update', 'delete'] },
      group: 'comment'
    },
    
    commentBody: {
      type: 'textarea',
      label: 'Comment',
      placeholder: 'Your comment (supports Jira markup)',
      showIf: { resource: 'comment', commentOperation: ['create', 'update'] },
      group: 'comment'
    },
    
    commentVisibility: {
      type: 'select',
      label: 'Visibility',
      options: [
        { value: 'public', label: 'Public' },
        { value: 'role', label: 'Role-based' },
        { value: 'group', label: 'Group-based' }
      ],
      default: 'public',
      showIf: { resource: 'comment', commentOperation: ['create', 'update'] },
      group: 'comment'
    },
    
    // Worklog
    worklogId: {
      type: 'string',
      label: 'Worklog ID',
      showIf: { resource: 'worklog', worklogOperation: ['get', 'update', 'delete'] },
      group: 'worklog'
    },
    
    timeSpent: {
      type: 'string',
      label: 'Time Spent',
      placeholder: '2h 30m',
      description: 'e.g., 2h, 30m, 1d',
      showIf: { resource: 'worklog', worklogOperation: ['create', 'update'] },
      group: 'worklog'
    },
    
    worklogStarted: {
      type: 'string',
      label: 'Started',
      placeholder: '2024-01-15T09:00:00.000+0000',
      showIf: { resource: 'worklog', worklogOperation: ['create', 'update'] },
      group: 'worklog'
    },
    
    worklogComment: {
      type: 'textarea',
      label: 'Work Description',
      showIf: { resource: 'worklog', worklogOperation: ['create', 'update'] },
      group: 'worklog'
    },
    
    // User Search
    userQuery: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'john',
      showIf: { resource: 'user', userOperation: 'search' },
      group: 'user'
    },
    
    accountId: {
      type: 'string',
      label: 'Account ID',
      showIf: { resource: 'user', userOperation: 'get' },
      group: 'user'
    },
    
    // Pagination
    startAt: {
      type: 'number',
      label: 'Start At',
      default: 0,
      min: 0,
      group: 'pagination'
    },
    
    maxResults: {
      type: 'number',
      label: 'Max Results',
      default: 50,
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
    { id: 'issue', label: 'Issue', defaultOpen: true },
    { id: 'transition', label: 'Transition', defaultOpen: true },
    { id: 'link', label: 'Link', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'board', label: 'Board', defaultOpen: true },
    { id: 'sprint', label: 'Sprint', defaultOpen: true },
    { id: 'comment', label: 'Comment', defaultOpen: true },
    { id: 'worklog', label: 'Work Log', defaultOpen: true },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Bug',
      config: {
        resource: 'issue',
        issueOperation: 'create',
        projectKey: 'PROJ',
        issueType: 'Bug',
        summary: 'Login button not working',
        priority: 'High',
        labels: 'bug,frontend'
      }
    },
    {
      name: 'Search Issues',
      config: {
        resource: 'issue',
        issueOperation: 'search',
        jql: 'project = PROJ AND status = "In Progress" AND assignee = currentUser()',
        maxResults: 50
      }
    },
    {
      name: 'Transition Issue',
      config: {
        resource: 'issue',
        issueOperation: 'transition',
        issueKey: 'PROJ-123',
        transitionId: '31',
        transitionComment: 'Moving to Done'
      }
    },
    {
      name: 'Add Comment',
      config: {
        resource: 'comment',
        commentOperation: 'create',
        issueKey: 'PROJ-123',
        commentBody: 'This has been fixed in the latest release.'
      }
    }
  ]
};

export default jiraSchema;
