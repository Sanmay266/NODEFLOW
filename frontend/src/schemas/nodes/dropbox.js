/**
 * Dropbox Node Schema
 * Full Dropbox API integration for files, folders, sharing, team, and Paper docs
 */

import { COMMON_FIELDS } from '../common-fields.js';

const dropboxSchema = {
  type: 'dropbox',
  category: 'integrations',
  name: 'Dropbox',
  description: 'Upload, download, share, and manage Dropbox files with team support',
  icon: '📦',
  color: '#0061FF',
  hasErrorPort: true,
  credentialType: 'dropbox',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    accessToken: {
      type: 'password',
      label: 'Access Token',
      required: true,
      description: 'Dropbox OAuth access token',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'file', label: 'File' },
        { value: 'folder', label: 'Folder' },
        { value: 'sharing', label: 'Sharing' },
        { value: 'paper', label: 'Paper' },
        { value: 'team', label: 'Team' },
        { value: 'account', label: 'Account' }
      ],
      default: 'file',
      group: 'operation'
    },

    // File Operations
    fileOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'upload', label: 'Upload File' },
        { value: 'download', label: 'Download File' },
        { value: 'getMetadata', label: 'Get Metadata' },
        { value: 'delete', label: 'Delete File' },
        { value: 'copy', label: 'Copy File' },
        { value: 'move', label: 'Move File' },
        { value: 'search', label: 'Search Files' },
        { value: 'getPreview', label: 'Get Preview' },
        { value: 'getThumbnail', label: 'Get Thumbnail' },
        { value: 'getTemporaryLink', label: 'Get Temporary Link' },
        { value: 'saveUrl', label: 'Save URL to Dropbox' },
        { value: 'getRevisions', label: 'Get Revisions' },
        { value: 'restore', label: 'Restore Version' }
      ],
      default: 'upload',
      showIf: { resource: 'file' },
      group: 'operation'
    },
    
    // Folder Operations
    folderOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Folder' },
        { value: 'list', label: 'List Contents' },
        { value: 'delete', label: 'Delete Folder' },
        { value: 'copy', label: 'Copy Folder' },
        { value: 'move', label: 'Move Folder' },
        { value: 'getMetadata', label: 'Get Metadata' },
        { value: 'listContinue', label: 'List Continue (Pagination)' }
      ],
      default: 'list',
      showIf: { resource: 'folder' },
      group: 'operation'
    },
    
    // Sharing Operations
    sharingOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'createSharedLink', label: 'Create Shared Link' },
        { value: 'getSharedLink', label: 'Get Shared Link' },
        { value: 'listSharedLinks', label: 'List Shared Links' },
        { value: 'revokeSharedLink', label: 'Revoke Shared Link' },
        { value: 'modifySharedLink', label: 'Modify Shared Link' },
        { value: 'shareFolder', label: 'Share Folder' },
        { value: 'unshareFolder', label: 'Unshare Folder' },
        { value: 'addFolderMember', label: 'Add Folder Member' },
        { value: 'removeFolderMember', label: 'Remove Folder Member' },
        { value: 'listFolderMembers', label: 'List Folder Members' },
        { value: 'transferFolder', label: 'Transfer Folder Ownership' }
      ],
      default: 'createSharedLink',
      showIf: { resource: 'sharing' },
      group: 'operation'
    },
    
    // Paper Operations
    paperOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Paper Doc' },
        { value: 'update', label: 'Update Paper Doc' },
        { value: 'get', label: 'Get Paper Doc' },
        { value: 'download', label: 'Download Paper Doc' },
        { value: 'archive', label: 'Archive Paper Doc' },
        { value: 'permanentlyDelete', label: 'Permanently Delete' },
        { value: 'listDocs', label: 'List Paper Docs' },
        { value: 'listFolders', label: 'List Paper Folders' },
        { value: 'getSharing', label: 'Get Sharing Policy' },
        { value: 'setSharing', label: 'Set Sharing Policy' }
      ],
      default: 'create',
      showIf: { resource: 'paper' },
      group: 'operation'
    },

    // Team Operations
    teamOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'listMembers', label: 'List Team Members' },
        { value: 'getMember', label: 'Get Member Info' },
        { value: 'addMember', label: 'Add Team Member' },
        { value: 'removeMember', label: 'Remove Team Member' },
        { value: 'suspendMember', label: 'Suspend Member' },
        { value: 'unsuspendMember', label: 'Unsuspend Member' },
        { value: 'setProfile', label: 'Set Member Profile' },
        { value: 'listGroups', label: 'List Groups' },
        { value: 'createGroup', label: 'Create Group' },
        { value: 'deleteGroup', label: 'Delete Group' },
        { value: 'addGroupMember', label: 'Add Group Member' },
        { value: 'removeGroupMember', label: 'Remove Group Member' },
        { value: 'getTeamInfo', label: 'Get Team Info' },
        { value: 'getStorageUsage', label: 'Get Storage Usage' }
      ],
      default: 'listMembers',
      showIf: { resource: 'team' },
      group: 'operation'
    },
    
    // Account Operations
    accountOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getCurrentAccount', label: 'Get Current Account' },
        { value: 'getSpaceUsage', label: 'Get Space Usage' }
      ],
      default: 'getCurrentAccount',
      showIf: { resource: 'account' },
      group: 'operation'
    },
    
    // Path Fields
    path: {
      type: 'string',
      label: 'Path',
      placeholder: '/folder/file.txt',
      description: 'File or folder path. Use empty or / for root.',
      showIf: { 
        resource: ['file', 'folder'],
        fileOperation: ['upload', 'download', 'getMetadata', 'delete', 'copy', 'move', 'getPreview', 'getThumbnail', 'getTemporaryLink', 'getRevisions', 'restore'],
        folderOperation: ['create', 'list', 'delete', 'copy', 'move', 'getMetadata']
      },
      group: 'path'
    },
    
    toPath: {
      type: 'string',
      label: 'Destination Path',
      placeholder: '/new-folder/file.txt',
      description: 'Destination path for copy/move operations',
      showIf: { 
        resource: ['file', 'folder'],
        fileOperation: ['copy', 'move'],
        folderOperation: ['copy', 'move']
      },
      group: 'path'
    },
    
    // Upload Options
    fileContent: {
      type: 'textarea',
      label: 'File Content',
      placeholder: 'Text content or base64 encoded data',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'upload'
    },
    
    contentType: {
      type: 'select',
      label: 'Content Type',
      options: [
        { value: 'text', label: 'Text' },
        { value: 'base64', label: 'Base64' },
        { value: 'binary', label: 'Binary (from previous node)' }
      ],
      default: 'text',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'upload'
    },
    
    writeMode: {
      type: 'select',
      label: 'Write Mode',
      options: [
        { value: 'add', label: 'Add (fail if exists)' },
        { value: 'overwrite', label: 'Overwrite' },
        { value: 'update', label: 'Update (specify rev)' }
      ],
      default: 'add',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'upload'
    },
    
    autorename: {
      type: 'boolean',
      label: 'Auto-rename if exists',
      default: false,
      showIf: { 
        resource: ['file', 'folder'],
        fileOperation: ['upload', 'copy', 'move'],
        folderOperation: ['create', 'copy', 'move']
      },
      group: 'upload'
    },
    
    mute: {
      type: 'boolean',
      label: 'Mute Notifications',
      default: false,
      description: 'Don\'t notify users about this change',
      showIf: { resource: 'file', fileOperation: 'upload' },
      group: 'upload'
    },

    // Search Options
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'report.pdf',
      showIf: { resource: 'file', fileOperation: 'search' },
      group: 'search'
    },
    
    searchPath: {
      type: 'string',
      label: 'Search Path',
      placeholder: '/Documents',
      description: 'Limit search to this folder',
      showIf: { resource: 'file', fileOperation: 'search' },
      group: 'search'
    },
    
    fileExtensions: {
      type: 'string',
      label: 'File Extensions',
      placeholder: 'pdf,docx,xlsx',
      description: 'Comma-separated extensions to filter',
      showIf: { resource: 'file', fileOperation: 'search' },
      group: 'search'
    },
    
    fileCategories: {
      type: 'multiselect',
      label: 'File Categories',
      options: [
        { value: 'image', label: 'Images' },
        { value: 'document', label: 'Documents' },
        { value: 'pdf', label: 'PDFs' },
        { value: 'spreadsheet', label: 'Spreadsheets' },
        { value: 'presentation', label: 'Presentations' },
        { value: 'audio', label: 'Audio' },
        { value: 'video', label: 'Video' },
        { value: 'folder', label: 'Folders' },
        { value: 'paper', label: 'Paper Docs' }
      ],
      showIf: { resource: 'file', fileOperation: 'search' },
      group: 'search'
    },
    
    // List Options
    recursive: {
      type: 'boolean',
      label: 'Include Subfolders',
      default: false,
      showIf: { resource: 'folder', folderOperation: 'list' },
      group: 'list'
    },
    
    includeDeleted: {
      type: 'boolean',
      label: 'Include Deleted',
      default: false,
      showIf: { resource: 'folder', folderOperation: 'list' },
      group: 'list'
    },
    
    includeMediaInfo: {
      type: 'boolean',
      label: 'Include Media Info',
      default: false,
      description: 'Include photo/video metadata',
      showIf: { resource: 'folder', folderOperation: 'list' },
      group: 'list'
    },
    
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      min: 1,
      max: 2000,
      showIf: { resource: 'folder', folderOperation: 'list' },
      group: 'list'
    },
    
    cursor: {
      type: 'string',
      label: 'Cursor',
      placeholder: 'Cursor from previous response',
      showIf: { resource: 'folder', folderOperation: 'listContinue' },
      group: 'list'
    },
    
    // Sharing Options
    sharedLinkPath: {
      type: 'string',
      label: 'Path',
      placeholder: '/folder/file.txt',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['createSharedLink', 'getSharedLink', 'listSharedLinks']
      },
      group: 'sharing'
    },
    
    sharedLinkUrl: {
      type: 'string',
      label: 'Shared Link URL',
      placeholder: 'https://www.dropbox.com/s/...',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['revokeSharedLink', 'modifySharedLink']
      },
      group: 'sharing'
    },
    
    linkAccess: {
      type: 'select',
      label: 'Link Access',
      options: [
        { value: 'viewer', label: 'Viewer (view only)' },
        { value: 'editor', label: 'Editor (can edit)' },
        { value: 'max', label: 'Max (inherit from folder)' }
      ],
      default: 'viewer',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['createSharedLink', 'modifySharedLink']
      },
      group: 'sharing'
    },
    
    linkExpiry: {
      type: 'string',
      label: 'Link Expiry',
      placeholder: '2024-12-31T23:59:59Z',
      description: 'When the link expires (optional)',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['createSharedLink', 'modifySharedLink']
      },
      group: 'sharing'
    },
    
    linkPassword: {
      type: 'password',
      label: 'Link Password',
      description: 'Password protect the link (optional)',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['createSharedLink', 'modifySharedLink']
      },
      group: 'sharing'
    },

    // Folder Sharing
    sharedFolderId: {
      type: 'string',
      label: 'Shared Folder ID',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['unshareFolder', 'addFolderMember', 'removeFolderMember', 'listFolderMembers', 'transferFolder']
      },
      group: 'folderSharing'
    },
    
    memberEmail: {
      type: 'string',
      label: 'Member Email',
      placeholder: 'user@example.com',
      showIf: { 
        resource: 'sharing',
        sharingOperation: ['addFolderMember', 'removeFolderMember', 'transferFolder']
      },
      group: 'folderSharing'
    },
    
    memberAccessLevel: {
      type: 'select',
      label: 'Access Level',
      options: [
        { value: 'viewer', label: 'Viewer' },
        { value: 'editor', label: 'Editor' },
        { value: 'owner', label: 'Owner' }
      ],
      default: 'viewer',
      showIf: { resource: 'sharing', sharingOperation: 'addFolderMember' },
      group: 'folderSharing'
    },
    
    customMessage: {
      type: 'textarea',
      label: 'Custom Message',
      placeholder: 'Message to include in invitation',
      showIf: { resource: 'sharing', sharingOperation: ['shareFolder', 'addFolderMember'] },
      group: 'folderSharing'
    },
    
    // Paper Doc Fields
    paperDocId: {
      type: 'string',
      label: 'Paper Doc ID',
      showIf: { 
        resource: 'paper',
        paperOperation: ['update', 'get', 'download', 'archive', 'permanentlyDelete', 'getSharing', 'setSharing']
      },
      group: 'paper'
    },
    
    paperTitle: {
      type: 'string',
      label: 'Document Title',
      showIf: { resource: 'paper', paperOperation: 'create' },
      group: 'paper'
    },
    
    paperContent: {
      type: 'textarea',
      label: 'Document Content',
      placeholder: 'Markdown content',
      description: 'Supports Markdown formatting',
      showIf: { resource: 'paper', paperOperation: ['create', 'update'] },
      group: 'paper'
    },
    
    paperFormat: {
      type: 'select',
      label: 'Import Format',
      options: [
        { value: 'markdown', label: 'Markdown' },
        { value: 'html', label: 'HTML' },
        { value: 'plain_text', label: 'Plain Text' }
      ],
      default: 'markdown',
      showIf: { resource: 'paper', paperOperation: ['create', 'update'] },
      group: 'paper'
    },
    
    paperExportFormat: {
      type: 'select',
      label: 'Export Format',
      options: [
        { value: 'markdown', label: 'Markdown' },
        { value: 'html', label: 'HTML' }
      ],
      default: 'markdown',
      showIf: { resource: 'paper', paperOperation: 'download' },
      group: 'paper'
    },
    
    paperFolderId: {
      type: 'string',
      label: 'Paper Folder ID',
      description: 'Folder to create document in',
      showIf: { resource: 'paper', paperOperation: 'create' },
      group: 'paper'
    },

    // Team Member Fields
    teamMemberId: {
      type: 'string',
      label: 'Team Member ID',
      showIf: { 
        resource: 'team',
        teamOperation: ['getMember', 'removeMember', 'suspendMember', 'unsuspendMember', 'setProfile']
      },
      group: 'team'
    },
    
    memberNewEmail: {
      type: 'string',
      label: 'Email',
      placeholder: 'user@example.com',
      showIf: { resource: 'team', teamOperation: ['addMember', 'setProfile'] },
      group: 'team'
    },
    
    memberGivenName: {
      type: 'string',
      label: 'First Name',
      showIf: { resource: 'team', teamOperation: ['addMember', 'setProfile'] },
      group: 'team'
    },
    
    memberSurname: {
      type: 'string',
      label: 'Last Name',
      showIf: { resource: 'team', teamOperation: ['addMember', 'setProfile'] },
      group: 'team'
    },
    
    memberRole: {
      type: 'select',
      label: 'Role',
      options: [
        { value: 'member_only', label: 'Member' },
        { value: 'team_admin', label: 'Team Admin' },
        { value: 'user_management_admin', label: 'User Management Admin' },
        { value: 'support_admin', label: 'Support Admin' }
      ],
      default: 'member_only',
      showIf: { resource: 'team', teamOperation: 'addMember' },
      group: 'team'
    },
    
    sendWelcomeEmail: {
      type: 'boolean',
      label: 'Send Welcome Email',
      default: true,
      showIf: { resource: 'team', teamOperation: 'addMember' },
      group: 'team'
    },
    
    // Team Group Fields
    groupId: {
      type: 'string',
      label: 'Group ID',
      showIf: { 
        resource: 'team',
        teamOperation: ['deleteGroup', 'addGroupMember', 'removeGroupMember']
      },
      group: 'teamGroup'
    },
    
    groupName: {
      type: 'string',
      label: 'Group Name',
      showIf: { resource: 'team', teamOperation: 'createGroup' },
      group: 'teamGroup'
    },
    
    groupExternalId: {
      type: 'string',
      label: 'External ID',
      description: 'External identifier for the group',
      showIf: { resource: 'team', teamOperation: 'createGroup' },
      group: 'teamGroup'
    },
    
    groupManagementType: {
      type: 'select',
      label: 'Management Type',
      options: [
        { value: 'user_managed', label: 'User Managed' },
        { value: 'company_managed', label: 'Company Managed' }
      ],
      default: 'company_managed',
      showIf: { resource: 'team', teamOperation: 'createGroup' },
      group: 'teamGroup'
    },
    
    // Thumbnail Options
    thumbnailFormat: {
      type: 'select',
      label: 'Format',
      options: [
        { value: 'jpeg', label: 'JPEG' },
        { value: 'png', label: 'PNG' }
      ],
      default: 'jpeg',
      showIf: { resource: 'file', fileOperation: 'getThumbnail' },
      group: 'thumbnail'
    },
    
    thumbnailSize: {
      type: 'select',
      label: 'Size',
      options: [
        { value: 'w32h32', label: '32x32' },
        { value: 'w64h64', label: '64x64' },
        { value: 'w128h128', label: '128x128' },
        { value: 'w256h256', label: '256x256' },
        { value: 'w480h320', label: '480x320' },
        { value: 'w640h480', label: '640x480' },
        { value: 'w960h640', label: '960x640' },
        { value: 'w1024h768', label: '1024x768' },
        { value: 'w2048h1536', label: '2048x1536' }
      ],
      default: 'w128h128',
      showIf: { resource: 'file', fileOperation: 'getThumbnail' },
      group: 'thumbnail'
    },
    
    // Revision Fields
    rev: {
      type: 'string',
      label: 'Revision',
      placeholder: 'Revision ID',
      showIf: { resource: 'file', fileOperation: 'restore' },
      group: 'revision'
    },
    
    revisionLimit: {
      type: 'number',
      label: 'Revision Limit',
      default: 10,
      min: 1,
      max: 100,
      showIf: { resource: 'file', fileOperation: 'getRevisions' },
      group: 'revision'
    },
    
    // Save URL
    saveUrl: {
      type: 'string',
      label: 'URL to Save',
      placeholder: 'https://example.com/file.pdf',
      showIf: { resource: 'file', fileOperation: 'saveUrl' },
      group: 'saveUrl'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'path', label: 'Path', defaultOpen: true },
    { id: 'upload', label: 'Upload Options', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'list', label: 'List Options', defaultOpen: false },
    { id: 'sharing', label: 'Sharing', defaultOpen: true },
    { id: 'folderSharing', label: 'Folder Sharing', defaultOpen: true },
    { id: 'paper', label: 'Paper', defaultOpen: true },
    { id: 'team', label: 'Team', defaultOpen: true },
    { id: 'teamGroup', label: 'Team Groups', defaultOpen: false },
    { id: 'thumbnail', label: 'Thumbnail', defaultOpen: false },
    { id: 'revision', label: 'Revisions', defaultOpen: false },
    { id: 'saveUrl', label: 'Save URL', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Upload File',
      config: {
        resource: 'file',
        fileOperation: 'upload',
        path: '/Documents/report.txt',
        fileContent: 'Report content here',
        contentType: 'text',
        writeMode: 'overwrite'
      }
    },
    {
      name: 'List Folder',
      config: {
        resource: 'folder',
        folderOperation: 'list',
        path: '/Documents',
        recursive: false,
        limit: 100
      }
    },
    {
      name: 'Create Shared Link',
      config: {
        resource: 'sharing',
        sharingOperation: 'createSharedLink',
        sharedLinkPath: '/Documents/report.pdf',
        linkAccess: 'viewer'
      }
    },
    {
      name: 'Search Files',
      config: {
        resource: 'file',
        fileOperation: 'search',
        query: 'quarterly report',
        searchPath: '/Documents',
        fileCategories: ['document', 'pdf']
      }
    },
    {
      name: 'Create Paper Doc',
      config: {
        resource: 'paper',
        paperOperation: 'create',
        paperTitle: 'Meeting Notes',
        paperContent: '# Meeting Notes\n\n## Attendees\n- John\n- Jane',
        paperFormat: 'markdown'
      }
    },
    {
      name: 'Add Team Member',
      config: {
        resource: 'team',
        teamOperation: 'addMember',
        memberNewEmail: 'newuser@company.com',
        memberGivenName: 'John',
        memberSurname: 'Doe',
        memberRole: 'member_only',
        sendWelcomeEmail: true
      }
    }
  ]
};

export default dropboxSchema;
