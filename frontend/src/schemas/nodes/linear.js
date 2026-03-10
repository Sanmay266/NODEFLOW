/**
 * Linear Node Schema
 * Full Linear API integration for issues, projects, teams, and more
 */

import { COMMON_FIELDS } from '../common-fields.js';

const linearSchema = {
  type: 'linear',
  category: 'integrations',
  name: 'Linear',
  description: 'Linear: issues, projects, teams, comments, labels, workflow states',
  icon: '📐',
  color: '#5E6AD2',
  hasErrorPort: true,
  credentialType: 'linear',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'linear',
      label: 'Connect Credential',
      description: 'Select your saved linear credential',
      required: false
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
        { value: 'deleteIssue', label: 'Delete Issue' },
        { value: 'archiveIssue', label: 'Archive Issue' },
        // Comments
        { value: 'addComment', label: 'Add Comment' },
        { value: 'updateComment', label: 'Update Comment' },
        { value: 'deleteComment', label: 'Delete Comment' },
        // Projects
        { value: 'createProject', label: 'Create Project' },
        { value: 'updateProject', label: 'Update Project' },
        { value: 'getProject', label: 'Get Project' },
        { value: 'listProjects', label: 'List Projects' },
        { value: 'deleteProject', label: 'Delete Project' },
        // Teams
        { value: 'getTeam', label: 'Get Team' },
        { value: 'listTeams', label: 'List Teams' },
        // Users
        { value: 'getUser', label: 'Get User' },
        { value: 'getCurrentUser', label: 'Get Current User' },
        { value: 'listUsers', label: 'List Users' },
        // Workflow
        { value: 'listWorkflowStates', label: 'List Workflow States' },
        // Labels
        { value: 'createLabel', label: 'Create Label' },
        { value: 'listLabels', label: 'List Labels' }
      ],
      group: 'operation'
    },
    
    // Issue fields
    title: {
      type: 'string',
      label: 'Title',
      placeholder: 'Issue title',
      showIf: { operation: ['createIssue', 'updateIssue'] },
      group: 'issue'
    },
    
    description: {
      type: 'textarea',
      label: 'Description',
      placeholder: 'Issue description (supports Markdown)',
      showIf: { operation: ['createIssue', 'updateIssue', 'createProject', 'updateProject'] },
      group: 'issue'
    },
    
    teamId: {
      type: 'string',
      label: 'Team ID',
      placeholder: 'team-id-here',
      description: 'Team ID (required for creating issues)',
      showIf: { operation: ['createIssue', 'listIssues', 'getTeam', 'listWorkflowStates', 'createLabel', 'listLabels'] },
      group: 'team'
    },
    
    issueId: {
      type: 'string',
      label: 'Issue ID',
      placeholder: 'issue-id-here',
      showIf: { operation: ['updateIssue', 'getIssue', 'deleteIssue', 'archiveIssue', 'addComment'] },
      group: 'issue'
    },
    
    priority: {
      type: 'select',
      label: 'Priority',
      options: [
        { value: '0', label: 'No Priority' },
        { value: '1', label: 'Urgent' },
        { value: '2', label: 'High' },
        { value: '3', label: 'Medium' },
        { value: '4', label: 'Low' }
      ],
      showIf: { operation: ['createIssue', 'updateIssue', 'listIssues'] },
      group: 'issue'
    },
    
    stateId: {
      type: 'string',
      label: 'State ID',
      placeholder: 'state-id-here',
      description: 'Workflow state ID',
      showIf: { operation: ['createIssue', 'updateIssue', 'listIssues'] },
      group: 'issue'
    },
    
    assigneeId: {
      type: 'string',
      label: 'Assignee ID',
      placeholder: 'user-id-here',
      showIf: { operation: ['createIssue', 'updateIssue', 'listIssues'] },
      group: 'issue'
    },
    
    projectId: {
      type: 'string',
      label: 'Project ID',
      placeholder: 'project-id-here',
      showIf: { operation: ['createIssue', 'updateIssue', 'listIssues', 'updateProject', 'getProject', 'deleteProject'] },
      group: 'project'
    },
    
    labelIds: {
      type: 'string',
      label: 'Label IDs',
      placeholder: 'label-id-1,label-id-2',
      description: 'Comma-separated label IDs',
      showIf: { operation: ['createIssue', 'updateIssue'] },
      group: 'issue'
    },
    
    estimate: {
      type: 'number',
      label: 'Estimate',
      placeholder: '5',
      description: 'Story points estimate',
      showIf: { operation: ['createIssue', 'updateIssue'] },
      group: 'issue'
    },
    
    dueDate: {
      type: 'string',
      label: 'Due Date',
      placeholder: '2026-12-31',
      description: 'Due date in YYYY-MM-DD format',
      showIf: { operation: ['createIssue', 'updateIssue'] },
      group: 'issue'
    },
    
    // Comment fields
    body: {
      type: 'textarea',
      label: 'Comment Body',
      placeholder: 'Comment text (supports Markdown)',
      showIf: { operation: ['addComment', 'updateComment'] },
      group: 'comment'
    },
    
    commentId: {
      type: 'string',
      label: 'Comment ID',
      placeholder: 'comment-id-here',
      showIf: { operation: ['updateComment', 'deleteComment'] },
      group: 'comment'
    },
    
    // Project fields
    name: {
      type: 'string',
      label: 'Name',
      placeholder: 'Project or label name',
      showIf: { operation: ['createProject', 'updateProject', 'createLabel'] },
      group: 'project'
    },
    
    teamIds: {
      type: 'string',
      label: 'Team IDs',
      placeholder: 'team-id-1,team-id-2',
      description: 'Comma-separated team IDs (required for projects)',
      showIf: { operation: ['createProject'] },
      group: 'project'
    },
    
    state: {
      type: 'select',
      label: 'Project State',
      options: [
        { value: 'planned', label: 'Planned' },
        { value: 'started', label: 'Started' },
        { value: 'paused', label: 'Paused' },
        { value: 'completed', label: 'Completed' },
        { value: 'canceled', label: 'Canceled' }
      ],
      showIf: { operation: ['createProject', 'updateProject', 'listProjects'] },
      group: 'project'
    },

    leadId: {
      type: 'string',
      label: 'Lead ID',
      placeholder: 'user-id-here',
      description: 'Project lead user ID',
      showIf: { operation: ['createProject', 'updateProject'] },
      group: 'project'
    },
    
    targetDate: {
      type: 'string',
      label: 'Target Date',
      placeholder: '2026-12-31',
      description: 'Target date in YYYY-MM-DD format',
      showIf: { operation: ['createProject', 'updateProject'] },
      group: 'project'
    },
    
    // User fields
    userId: {
      type: 'string',
      label: 'User ID',
      placeholder: 'user-id-here',
      showIf: { operation: ['getUser'] },
      group: 'user'
    },
    
    // Label fields
    color: {
      type: 'string',
      label: 'Color',
      placeholder: '#FF0000',
      description: 'Hex color code',
      showIf: { operation: ['createLabel'] },
      group: 'label'
    },
    
    // List filters
    search: {
      type: 'string',
      label: 'Search',
      placeholder: 'Search term',
      showIf: { operation: ['listIssues', 'listProjects'] },
      group: 'filters'
    },
    
    limit: {
      type: 'number',
      label: 'Limit',
      default: 50,
      placeholder: '50',
      description: 'Maximum number of results',
      showIf: { operation: ['listIssues', 'listProjects', 'listTeams', 'listUsers', 'listWorkflowStates', 'listLabels'] },
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'issue', label: 'Issue', defaultOpen: true },
    { id: 'team', label: 'Team', defaultOpen: true },
    { id: 'project', label: 'Project', defaultOpen: true },
    { id: 'comment', label: 'Comment', defaultOpen: true },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'label', label: 'Label', defaultOpen: true },
    { id: 'filters', label: 'Filters', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Issue',
      config: {
        operation: 'createIssue',
        teamId: 'team-abc123',
        title: 'Bug: Login page not loading',
        description: 'Users report the login page shows a blank screen',
        priority: '2',
        labelIds: 'label-bug,label-frontend'
      }
    },
    {
      name: 'Update Issue Status',
      config: {
        operation: 'updateIssue',
        issueId: 'issue-xyz789',
        stateId: 'state-in-progress'
      }
    },
    {
      name: 'List Team Issues',
      config: {
        operation: 'listIssues',
        teamId: 'team-abc123',
        priority: '1',
        limit: 25
      }
    },
    {
      name: 'Add Comment',
      config: {
        operation: 'addComment',
        issueId: 'issue-xyz789',
        body: 'Fixed in PR #123. Ready for review.'
      }
    },
    {
      name: 'Create Project',
      config: {
        operation: 'createProject',
        name: 'Q1 2026 Roadmap',
        description: 'Features planned for Q1 2026',
        teamIds: 'team-abc123',
        state: 'planned',
        targetDate: '2026-03-31'
      }
    }
  ]
};

export default linearSchema;
