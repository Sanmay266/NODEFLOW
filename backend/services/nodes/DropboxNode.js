/**
 * Dropbox Node
 * Full Dropbox API: files, folders, sharing, paper, team, account
 */

const ActionNode = require('../ActionNode');
const https = require('https');

class DropboxNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    this.opsCount = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'file';
    this.operation = config.fileOperation || config.folderOperation || config.sharingOperation ||
                     config.paperOperation || config.teamOperation || config.accountOperation ||
                     config.operation || 'upload';
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);
    const credentials = context.getNodeCredentials?.(this.id);
    const accessToken = credentials?.data?.accessToken || this.config.accessToken;

    if (!accessToken) throw new Error('Dropbox access token is required');

    const c = this.config;
    const d = inputData;
    const resolve = (field) => this.processTemplate(c[field] || d[field] || '', inputs, context);

    try {
      let result;
      switch (this.resource) {
        case 'file':    result = await this.executeFile(accessToken, resolve, inputData); break;
        case 'folder':  result = await this.executeFolder(accessToken, resolve); break;
        case 'sharing': result = await this.executeSharing(accessToken, resolve); break;
        case 'paper':   result = await this.executePaper(accessToken, resolve); break;
        case 'team':    result = await this.executeTeam(accessToken, resolve); break;
        case 'account': result = await this.executeAccount(accessToken); break;
        default: throw new Error(`Unknown resource: ${this.resource}`);
      }
      this.opsCount++;
      return { success: true, resource: this.resource, operation: this.operation, data: result };
    } catch (error) {
      throw new Error(`Dropbox ${this.resource}/${this.operation} failed: ${error.message}`);
    }
  }

  // ===== FILE =====
  async executeFile(token, r, inputData) {
    const c = this.config;
    const path = r('path');
    switch (this.operation) {
      case 'upload': {
        const content = c.fileContent || inputData.content || inputData.data || inputData.file;
        if (!content) throw new Error('File content is required');
        return this.makeRequest(token, 'files/upload', {
          arg: { path, mode: c.writeMode || 'add', autorename: c.autorename !== false, mute: !!c.mute },
          content,
        }, true);
      }
      case 'download': return this.makeRequest(token, 'files/download', { arg: { path } }, true);
      case 'getMetadata': return this.makeRequest(token, 'files/get_metadata', { path, include_media_info: true });
      case 'delete': return this.makeRequest(token, 'files/delete_v2', { path });
      case 'copy': return this.makeRequest(token, 'files/copy_v2', { from_path: path, to_path: r('toPath'), autorename: c.autorename !== false });
      case 'move': return this.makeRequest(token, 'files/move_v2', { from_path: path, to_path: r('toPath'), autorename: c.autorename !== false });
      case 'search': {
        const body = { query: r('query'), options: { max_results: 100, file_status: 'active' } };
        if (c.searchPath) body.options.path = c.searchPath;
        if (c.fileExtensions) body.options.file_extensions = c.fileExtensions.split(',').map(s => s.trim());
        if (c.fileCategories?.length) body.options.file_categories = c.fileCategories.map(cat => ({ '.tag': cat }));
        return this.makeRequest(token, 'files/search_v2', body);
      }
      case 'getPreview': return this.makeRequest(token, 'files/get_preview', { arg: { path } }, true);
      case 'getThumbnail': return this.makeRequest(token, 'files/get_thumbnail_v2', {
        arg: { resource: { '.tag': 'path', path }, format: { '.tag': c.thumbnailFormat || 'jpeg' }, size: { '.tag': c.thumbnailSize || 'w128h128' } },
      }, true);
      case 'getTemporaryLink': return this.makeRequest(token, 'files/get_temporary_link', { path });
      case 'saveUrl': return this.makeRequest(token, 'files/save_url', { path, url: c.saveUrl });
      case 'getRevisions': return this.makeRequest(token, 'files/list_revisions', { path, limit: c.revisionLimit || 10 });
      case 'restore': return this.makeRequest(token, 'files/restore', { path, rev: c.rev });
      default: throw new Error(`Unknown file operation: ${this.operation}`);
    }
  }

  // ===== FOLDER =====
  async executeFolder(token, r) {
    const c = this.config;
    const path = r('path');
    switch (this.operation) {
      case 'create': return this.makeRequest(token, 'files/create_folder_v2', { path, autorename: c.autorename !== false });
      case 'list': {
        const normalizedPath = path === '/' || path === '' ? '' : path;
        return this.makeRequest(token, 'files/list_folder', {
          path: normalizedPath, recursive: !!c.recursive, include_deleted: !!c.includeDeleted,
          include_media_info: !!c.includeMediaInfo, limit: c.limit || 100,
        });
      }
      case 'delete': return this.makeRequest(token, 'files/delete_v2', { path });
      case 'copy': return this.makeRequest(token, 'files/copy_v2', { from_path: path, to_path: r('toPath'), autorename: c.autorename !== false });
      case 'move': return this.makeRequest(token, 'files/move_v2', { from_path: path, to_path: r('toPath'), autorename: c.autorename !== false });
      case 'getMetadata': return this.makeRequest(token, 'files/get_metadata', { path, include_media_info: true });
      case 'listContinue': return this.makeRequest(token, 'files/list_folder/continue', { cursor: c.cursor });
      default: throw new Error(`Unknown folder operation: ${this.operation}`);
    }
  }

  // ===== SHARING =====
  async executeSharing(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'createSharedLink': {
        const settings = { requested_visibility: { '.tag': c.linkAccess === 'editor' ? 'public' : 'public' } };
        if (c.linkExpiry) settings.expires = c.linkExpiry;
        if (c.linkPassword) settings.link_password = c.linkPassword;
        try {
          return await this.makeRequest(token, 'sharing/create_shared_link_with_settings', { path: r('sharedLinkPath'), settings });
        } catch (err) {
          if (err.message.includes('shared_link_already_exists')) {
            const links = await this.makeRequest(token, 'sharing/list_shared_links', { path: r('sharedLinkPath') });
            return links.links?.[0] || links;
          }
          throw err;
        }
      }
      case 'getSharedLink': return this.makeRequest(token, 'sharing/list_shared_links', { path: r('sharedLinkPath') });
      case 'listSharedLinks': return this.makeRequest(token, 'sharing/list_shared_links', { path: r('sharedLinkPath') || undefined });
      case 'revokeSharedLink': return this.makeRequest(token, 'sharing/revoke_shared_link', { url: c.sharedLinkUrl });
      case 'modifySharedLink': {
        const settings = {};
        if (c.linkExpiry) settings.expires = c.linkExpiry;
        if (c.linkPassword) settings.link_password = c.linkPassword;
        return this.makeRequest(token, 'sharing/modify_shared_link_settings', { url: c.sharedLinkUrl, settings });
      }
      case 'shareFolder': return this.makeRequest(token, 'sharing/share_folder', { path: r('path'), member_policy: { '.tag': 'anyone' }, acl_update_policy: { '.tag': 'editors' } });
      case 'unshareFolder': return this.makeRequest(token, 'sharing/unshare_folder', { shared_folder_id: c.sharedFolderId });
      case 'addFolderMember': return this.makeRequest(token, 'sharing/add_folder_member', {
        shared_folder_id: c.sharedFolderId, members: [{ member: { '.tag': 'email', email: c.memberEmail }, access_level: { '.tag': c.memberAccessLevel || 'viewer' } }],
        custom_message: c.customMessage || undefined,
      });
      case 'removeFolderMember': return this.makeRequest(token, 'sharing/remove_folder_member', {
        shared_folder_id: c.sharedFolderId, member: { '.tag': 'email', email: c.memberEmail }, leave_a_copy: false,
      });
      case 'listFolderMembers': return this.makeRequest(token, 'sharing/list_folder_members', { shared_folder_id: c.sharedFolderId });
      case 'transferFolder': return this.makeRequest(token, 'sharing/transfer_folder', {
        shared_folder_id: c.sharedFolderId, to_dropbox_id: c.memberEmail,
      });
      default: throw new Error(`Unknown sharing operation: ${this.operation}`);
    }
  }

  // ===== PAPER =====
  async executePaper(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': return this.makeRequest(token, 'paper/docs/create', {
        import_format: { '.tag': c.paperFormat || 'markdown' }, title: c.paperTitle || '', content: c.paperContent || '',
        parent_folder_id: c.paperFolderId || undefined,
      });
      case 'update': return this.makeRequest(token, 'paper/docs/update', {
        doc_id: r('paperDocId'), import_format: { '.tag': c.paperFormat || 'markdown' },
        doc_update_policy: { '.tag': 'overwrite_all' }, content: c.paperContent || '',
      });
      case 'get': return this.makeRequest(token, 'paper/docs/get_metadata', { doc_id: r('paperDocId') });
      case 'download': return this.makeRequest(token, 'paper/docs/download', {
        doc_id: r('paperDocId'), export_format: { '.tag': c.paperExportFormat || 'markdown' },
      });
      case 'archive': return this.makeRequest(token, 'paper/docs/archive', { doc_id: r('paperDocId') });
      case 'permanentlyDelete': return this.makeRequest(token, 'paper/docs/permanently_delete', { doc_id: r('paperDocId') });
      case 'listDocs': return this.makeRequest(token, 'paper/docs/list', {});
      case 'listFolders': return this.makeRequest(token, 'paper/docs/get_folder_info', { doc_id: r('paperDocId') });
      case 'getSharing': return this.makeRequest(token, 'paper/docs/sharing_policy/get', { doc_id: r('paperDocId') });
      case 'setSharing': return this.makeRequest(token, 'paper/docs/sharing_policy/set', { doc_id: r('paperDocId'), sharing_policy: {} });
      default: throw new Error(`Unknown paper operation: ${this.operation}`);
    }
  }

  // ===== TEAM =====
  async executeTeam(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'listMembers': return this.makeRequest(token, 'team/members/list_v2', { limit: 100 });
      case 'getMember': return this.makeRequest(token, 'team/members/get_info_v2', { members: [{ '.tag': 'team_member_id', team_member_id: r('teamMemberId') }] });
      case 'addMember': return this.makeRequest(token, 'team/members/add_v2', {
        new_members: [{ member_email: c.memberNewEmail, member_given_name: c.memberGivenName || '', member_surname: c.memberSurname || '', role: { '.tag': c.memberRole || 'member_only' }, send_welcome_email: c.sendWelcomeEmail !== false }],
      });
      case 'removeMember': return this.makeRequest(token, 'team/members/remove', { user: { '.tag': 'team_member_id', team_member_id: r('teamMemberId') } });
      case 'suspendMember': return this.makeRequest(token, 'team/members/suspend', { user: { '.tag': 'team_member_id', team_member_id: r('teamMemberId') } });
      case 'unsuspendMember': return this.makeRequest(token, 'team/members/unsuspend', { user: { '.tag': 'team_member_id', team_member_id: r('teamMemberId') } });
      case 'setProfile': return this.makeRequest(token, 'team/members/set_profile_v2', {
        user: { '.tag': 'team_member_id', team_member_id: r('teamMemberId') },
        new_email: c.memberNewEmail || undefined, new_given_name: c.memberGivenName || undefined, new_surname: c.memberSurname || undefined,
      });
      case 'listGroups': return this.makeRequest(token, 'team/groups/list', { limit: 100 });
      case 'createGroup': return this.makeRequest(token, 'team/groups/create', { group_name: c.groupName, group_external_id: c.groupExternalId || undefined, group_management_type: { '.tag': c.groupManagementType || 'company_managed' } });
      case 'deleteGroup': return this.makeRequest(token, 'team/groups/delete', { '.tag': 'group_id', group_id: c.groupId });
      case 'addGroupMember': return this.makeRequest(token, 'team/groups/members/add', { group: { '.tag': 'group_id', group_id: c.groupId }, members: [{ user: { '.tag': 'team_member_id', team_member_id: r('teamMemberId') }, access_type: { '.tag': 'member' } }] });
      case 'removeGroupMember': return this.makeRequest(token, 'team/groups/members/remove', { group: { '.tag': 'group_id', group_id: c.groupId }, users: [{ '.tag': 'team_member_id', team_member_id: r('teamMemberId') }] });
      case 'getTeamInfo': return this.makeRequest(token, 'team/get_info', null);
      case 'getStorageUsage': return this.makeRequest(token, 'team/get_info', null);
      default: throw new Error(`Unknown team operation: ${this.operation}`);
    }
  }

  // ===== ACCOUNT =====
  async executeAccount(token) {
    switch (this.operation) {
      case 'getCurrentAccount': return this.makeRequest(token, 'users/get_current_account', null);
      case 'getSpaceUsage': return this.makeRequest(token, 'users/get_space_usage', null);
      default: throw new Error(`Unknown account operation: ${this.operation}`);
    }
  }

  async makeRequest(accessToken, endpoint, body, isContent = false) {
    const host = isContent ? 'content.dropboxapi.com' : 'api.dropboxapi.com';
    
    return new Promise((resolve, reject) => {
      const options = {
        hostname: host,
        path: `/2/${endpoint}`,
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      };

      if (isContent && body) {
        options.headers['Dropbox-API-Arg'] = JSON.stringify(body.arg);
        options.headers['Content-Type'] = 'application/octet-stream';
      } else {
        options.headers['Content-Type'] = 'application/json';
      }

      const req = https.request(options, (res) => {
        let data = [];

        res.on('data', (chunk) => data.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(data);
          
          if (res.statusCode >= 400) {
            try {
              const error = JSON.parse(buffer.toString());
              reject(new Error(error.error_summary || error.error?.message || 'API error'));
            } catch {
              reject(new Error(`HTTP ${res.statusCode}: ${buffer.toString()}`));
            }
            return;
          }

          // For download, return buffer
          if (endpoint === 'files/download') {
            const metadata = res.headers['dropbox-api-result'];
            resolve({
              content: buffer.toString('base64'),
              metadata: metadata ? JSON.parse(metadata) : {},
            });
            return;
          }

          try {
            resolve(JSON.parse(buffer.toString()));
          } catch {
            resolve({ raw: buffer.toString() });
          }
        });
      });

      req.on('error', reject);

      if (isContent && body?.content) {
        const content = typeof body.content === 'string' 
          ? Buffer.from(body.content, 'base64')
          : body.content;
        req.write(content);
      } else if (body && !isContent) {
        req.write(JSON.stringify(body));
      }

      req.end();
    });
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Dropbox',
      description: 'Dropbox: files, folders, sharing, paper, team, account',
      icon: '📦',
      color: '#0061FF',
      category: 'integrations',
      credentials: { required: true, type: 'oauth2', provider: 'dropbox' },
    };
  }
}

module.exports = DropboxNode;
