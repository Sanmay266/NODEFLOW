import { COMMON_FIELDS } from '../common-fields.js';

const githubSchema = {
  type: 'github',
  category: 'integrations',
  name: 'GitHub',
  description: 'Interact with GitHub repositories, issues, PRs, and releases',
  icon: '🐙',
  color: '#24292E',
  hasErrorPort: true,
  credentialType: 'github',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'github',
      label: 'Connect Credential',
      description: 'Select your saved github credential',
      required: false
    },
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'createIssue', label: 'Create Issue' },
        { value: 'updateIssue', label: 'Update Issue' },
        { value: 'getIssue', label: 'Get Issue' },
        { value: 'listIssues', label: 'List Issues' },
        { value: 'createPR', label: 'Create Pull Request' },
        { value: 'updatePR', label: 'Update Pull Request' },
        { value: 'mergePR', label: 'Merge Pull Request' },
        { value: 'listPRs', label: 'List Pull Requests' },
        { value: 'addComment', label: 'Add Comment' },
        { value: 'editComment', label: 'Edit Comment' },
        { value: 'deleteComment', label: 'Delete Comment' },
        { value: 'createFile', label: 'Create File' },
        { value: 'updateFile', label: 'Update File' },
        { value: 'deleteFile', label: 'Delete File' },
        { value: 'getFile', label: 'Get File' },
        { value: 'createRelease', label: 'Create Release' },
        { value: 'updateRelease', label: 'Update Release' },
        { value: 'deleteRelease', label: 'Delete Release' },
        { value: 'listReleases', label: 'List Releases' },
        { value: 'getRepo', label: 'Get Repository' },
        { value: 'getUser', label: 'Get User' },
        { value: 'listReviews', label: 'List Reviews' },
        { value: 'createReview', label: 'Create Review' }
      ],
      default: 'createIssue'
    },
    token: {
      type: 'password',
      label: 'Personal Access Token',
      required: true
    },
    owner: {
      type: 'string',
      label: 'Repository Owner',
      required: true,
      placeholder: 'username or org'
    },
    repo: {
      type: 'string',
      label: 'Repository Name',
      required: true
    },
    title: {
      type: 'string',
      label: 'Issue/PR Title',
      showIf: { operation: ['createIssue', 'createPR'] }
    },
    body: {
      type: 'textarea',
      label: 'Description',
      showIf: { operation: ['createIssue', 'createPR', 'addComment', 'createReview'] }
    },
    issueNumber: {
      type: 'number',
      label: 'Issue/PR Number',
      showIf: { operation: ['addComment', 'updateIssue', 'getIssue', 'updatePR', 'mergePR', 'listReviews', 'createReview'] }
    },
    commentId: {
      type: 'string',
      label: 'Comment ID',
      showIf: { operation: ['editComment', 'deleteComment'] }
    },
    filePath: {
      type: 'string',
      label: 'File Path',
      placeholder: 'path/to/file.txt',
      showIf: { operation: ['createFile', 'updateFile', 'deleteFile', 'getFile'] }
    },
    content: {
      type: 'textarea',
      label: 'File Content',
      showIf: { operation: ['createFile', 'updateFile'] }
    },
    sha: {
      type: 'string',
      label: 'File SHA',
      description: 'Required for update/delete operations',
      showIf: { operation: ['updateFile', 'deleteFile'] }
    },
    commitMessage: {
      type: 'string',
      label: 'Commit Message',
      showIf: { operation: ['createFile', 'updateFile', 'deleteFile'] }
    },
    branch: {
      type: 'string',
      label: 'Branch',
      default: 'main',
      showIf: { operation: ['createFile', 'updateFile', 'deleteFile', 'getFile'] }
    },
    tagName: {
      type: 'string',
      label: 'Tag Name',
      showIf: { operation: ['createRelease'] }
    },
    releaseName: {
      type: 'string',
      label: 'Release Name',
      showIf: { operation: ['createRelease', 'updateRelease'] }
    },
    releaseId: {
      type: 'string',
      label: 'Release ID',
      showIf: { operation: ['updateRelease', 'deleteRelease'] }
    },
    username: {
      type: 'string',
      label: 'Username',
      showIf: { operation: 'getUser' }
    },
    reviewEvent: {
      type: 'select',
      label: 'Review Event',
      options: [
        { value: 'APPROVE', label: 'Approve' },
        { value: 'REQUEST_CHANGES', label: 'Request Changes' },
        { value: 'COMMENT', label: 'Comment' }
      ],
      default: 'COMMENT',
      showIf: { operation: 'createReview' }
    },
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'repository', label: 'Repository', defaultOpen: true },
    { id: 'issue', label: 'Issue/PR', defaultOpen: true },
    { id: 'file', label: 'File', defaultOpen: true },
    { id: 'release', label: 'Release', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Issue',
      config: {
        operation: 'createIssue',
        owner: 'myorg',
        repo: 'myrepo',
        title: 'Bug Report',
        body: 'Description of the bug'
      }
    },
    {
      name: 'List Pull Requests',
      config: {
        operation: 'listPRs',
        owner: 'myorg',
        repo: 'myrepo'
      }
    }
  ]
};

export default githubSchema;