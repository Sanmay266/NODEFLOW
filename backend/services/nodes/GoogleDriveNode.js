/**
 * Google Drive Node
 * Upload, download, and manage files in Google Drive
 * 
 * Features automatic token refresh via GoogleApiHelper
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleDriveNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'list';

    // File options
    this.fileId = config.fileId || '';
    this.fileName = config.fileName || '';
    this.folderId = config.folderId || '';
    this.mimeType = config.mimeType || '';
    this.content = config.content || '';

    // List/search options
    this.query = config.query || '';
    this.maxResults = config.maxResults || 100;
    this.orderBy = config.orderBy || 'modifiedTime desc';

    // Share options
    this.shareEmail = config.shareEmail || '';
    this.shareRole = config.shareRole || 'reader'; // reader, writer, commenter

    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    this._storeExecutionContext(inputs, context);

    const credentials = context.getNodeCredentials(this.id);

    // DEBUG:
    console.log(`[GoogleDriveNode DEBUG] type of credentials for ${this.id}:`, typeof credentials);
    console.log(`[GoogleDriveNode DEBUG] credentials keys:`, credentials ? Object.keys(credentials) : 'null');
    if (credentials?.data) {
      console.log(`[GoogleDriveNode DEBUG] credentials.data keys:`, Object.keys(credentials.data));
    }

    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required. Please connect your Google account.');
    }

    // Store full credentials for token refresh support
    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'list':
        return await this.listFiles(inputData);
      case 'get':
        return await this.getFile(inputData);
      case 'download':
        return await this.downloadFile(inputData);
      case 'upload':
        return await this.uploadFile(inputData);
      case 'create':
        return await this.createFile(inputData);
      case 'createFolder':
        return await this.createFolder(inputData);
      case 'update':
        return await this.updateFile(inputData);
      case 'delete':
        return await this.deleteFile(inputData);
      case 'copy':
        return await this.copyFile(inputData);
      case 'move':
        return await this.moveFile(inputData);
      case 'share':
        return await this.shareFile(inputData);
      case 'search':
        return await this.searchFiles(inputData);
      default:
        throw new Error(`Unknown operation: ${this.operation}`);
    }
  }



  async listFiles(inputData) {
    const folderId = inputData.folderId || this.resolveConfigValue(this.folderId) || 'root';
    const maxResults = inputData.maxResults || this.maxResults;

    const query = `'${folderId}' in parents and trashed = false`;
    const params = new URLSearchParams({
      q: query,
      pageSize: maxResults.toString(),
      orderBy: this.orderBy,
      fields: 'files(id,name,mimeType,size,createdTime,modifiedTime,parents,webViewLink)',
    });

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files?${params}`,
      'GET',
    );

    this.operationCount++;
    return {
      folderId,
      fileCount: response.files?.length || 0,
      files: response.files || [],
    };
  }

  async getFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,mimeType,size,createdTime,modifiedTime,parents,webViewLink,webContentLink`,
      'GET',
    );

    return response;
  }

  async downloadFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);

    // Get file metadata first
    const metadata = await this.getFile({ fileId });

    // Check if it's a Google Docs file (needs export)
    const exportMimeTypes = {
      'application/vnd.google-apps.document': 'application/pdf',
      'application/vnd.google-apps.spreadsheet': 'text/csv',
      'application/vnd.google-apps.presentation': 'application/pdf',
    };

    let url;
    if (exportMimeTypes[metadata.mimeType]) {
      const exportMime = inputData.exportMimeType || exportMimeTypes[metadata.mimeType];
      url = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=${encodeURIComponent(exportMime)}`;
    } else {
      url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
    }

    // Use GoogleApiHelper for download with token refresh
    const buffer = await googleApiHelper.downloadFile(url, this.credentials);

    this.operationCount++;
    return {
      fileId,
      fileName: metadata.name,
      mimeType: metadata.mimeType,
      size: buffer.length,
      content: buffer.toString('base64'),
      encoding: 'base64',
    };
  }

  async uploadFile(inputData) {
    const fileName = inputData.fileName || this.resolveConfigValue(this.fileName);
    const folderId = inputData.folderId || this.resolveConfigValue(this.folderId);
    let mimeType = inputData.mimeType || this.mimeType;
    let content = inputData.content || this.resolveConfigValue(this.content);

    // FIXED: Auto-detect MIME type from file extension if not provided
    if (!mimeType || mimeType === 'application/octet-stream') {
      mimeType = this.detectMimeType(fileName);
    }

    // Decode base64 if needed
    if (inputData.encoding === 'base64') {
      content = Buffer.from(content, 'base64');
    }

    const metadata = {
      name: fileName,
      mimeType,
    };
    if (folderId) {
      metadata.parents = [folderId];
    }

    // Use GoogleApiHelper for multipart upload with token refresh
    const response = await googleApiHelper.makeMultipartRequest(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink',
      this.credentials,
      metadata,
      content,
      mimeType,
    );

    this.operationCount++;
    return {
      fileId: response.id,
      fileName: response.name,
      mimeType: response.mimeType,
      size: response.size,
      webViewLink: response.webViewLink,
    };
  }

  /**
   * Detect MIME type from file extension
   * @param {string} fileName - The file name with extension
   * @returns {string} - The detected MIME type
   */
  detectMimeType(fileName) {
    if (!fileName) return 'application/octet-stream';

    const ext = fileName.toLowerCase().split('.').pop();

    // Common MIME types mapping
    const mimeTypes = {
      // Text
      'txt': 'text/plain',
      'html': 'text/html',
      'htm': 'text/html',
      'css': 'text/css',
      'js': 'text/javascript',
      'json': 'application/json',
      'xml': 'application/xml',
      'csv': 'text/csv',

      // Images
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'bmp': 'image/bmp',
      'svg': 'image/svg+xml',
      'webp': 'image/webp',
      'ico': 'image/x-icon',

      // Documents
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'ppt': 'application/vnd.ms-powerpoint',
      'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'odt': 'application/vnd.oasis.opendocument.text',
      'ods': 'application/vnd.oasis.opendocument.spreadsheet',

      // Archives
      'zip': 'application/zip',
      'rar': 'application/x-rar-compressed',
      'tar': 'application/x-tar',
      'gz': 'application/gzip',
      '7z': 'application/x-7z-compressed',

      // Audio
      'mp3': 'audio/mpeg',
      'wav': 'audio/wav',
      'ogg': 'audio/ogg',
      'm4a': 'audio/mp4',
      'flac': 'audio/flac',

      // Video
      'mp4': 'video/mp4',
      'avi': 'video/x-msvideo',
      'mov': 'video/quicktime',
      'wmv': 'video/x-ms-wmv',
      'flv': 'video/x-flv',
      'webm': 'video/webm',
      'mkv': 'video/x-matroska',

      // Other
      'bin': 'application/octet-stream',
      'exe': 'application/x-msdownload',
      'dmg': 'application/x-apple-diskimage',
    };

    return mimeTypes[ext] || 'application/octet-stream';
  }

  async createFile(inputData) {
    return await this.uploadFile(inputData);
  }

  async createFolder(inputData) {
    const folderName = inputData.folderName || inputData.fileName || this.resolveConfigValue(this.fileName);
    const parentId = inputData.folderId || this.resolveConfigValue(this.folderId);

    const metadata = {
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    };
    if (parentId) {
      metadata.parents = [parentId];
    }

    const response = await this.makeGoogleRequest(
      'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink',
      'POST',
      metadata,
    );

    this.operationCount++;
    return {
      folderId: response.id,
      folderName: response.name,
      webViewLink: response.webViewLink,
    };
  }

  async updateFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);
    const content = inputData.content || this.resolveConfigValue(this.content);
    const mimeType = inputData.mimeType || this.mimeType || 'application/octet-stream';

    // For file content updates, we need direct fetch with proper content type
    const fetch = (await import('node-fetch')).default;
    const accessToken = this.credentials.accessToken;

    const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&fields=id,name,mimeType,modifiedTime`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': mimeType,
      },
      body: content,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Update failed');
    }

    this.operationCount++;
    return data;
  }

  async deleteFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);

    await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}`,
      'DELETE',
    );

    this.operationCount++;
    return { fileId, deleted: true };
  }

  async copyFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);
    const newName = inputData.newName || inputData.fileName;
    const folderId = inputData.folderId || this.resolveConfigValue(this.folderId);

    const body = {};
    if (newName) body.name = newName;
    if (folderId) body.parents = [folderId];

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}/copy?fields=id,name,mimeType,webViewLink`,
      'POST',
      body,
    );

    this.operationCount++;
    return response;
  }

  async moveFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);
    const newFolderId = inputData.newFolderId || inputData.folderId || this.resolveConfigValue(this.folderId);

    // Get current parents
    const file = await this.getFile({ fileId });
    const previousParents = file.parents?.join(',') || '';

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}?addParents=${newFolderId}&removeParents=${previousParents}&fields=id,name,parents`,
      'PATCH',
    );

    this.operationCount++;
    return { fileId, movedTo: newFolderId, ...response };
  }

  async shareFile(inputData) {
    const fileId = inputData.fileId || this.resolveConfigValue(this.fileId);
    const email = inputData.shareEmail || this.resolveConfigValue(this.shareEmail);
    const role = inputData.shareRole || this.shareRole;

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`,
      'POST',
      {
        type: 'user',
        role,
        emailAddress: email,
      },
    );

    this.operationCount++;
    return { fileId, sharedWith: email, role, permissionId: response.id };
  }

  async searchFiles(inputData) {
    const query = inputData.query || this.resolveConfigValue(this.query);
    const maxResults = inputData.maxResults || this.maxResults;

    const params = new URLSearchParams({
      q: `${query} and trashed = false`,
      pageSize: maxResults.toString(),
      orderBy: this.orderBy,
      fields: 'files(id,name,mimeType,size,createdTime,modifiedTime,parents,webViewLink)',
    });

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/drive/v3/files?${params}`,
      'GET',
    );

    this.operationCount++;
    return {
      query,
      fileCount: response.files?.length || 0,
      files: response.files || [],
    };
  }

  async makeGoogleRequest(url, method, body = null) {
    // Use GoogleApiHelper for automatic token refresh
    return await googleApiHelper.makeRequest(url, method, this.credentials, body);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Drive',
      description: 'Upload, download, and manage Google Drive files',
      category: 'integrations',
      icon: '📁',
      color: '#4285F4',
      inputs: [{ id: 'main', name: 'Input', type: 'object' }],
      outputs: [{ id: 'success', name: 'Success', type: 'object' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: ['list', 'get', 'download', 'upload', 'create', 'createFolder', 'update', 'delete', 'copy', 'move', 'share', 'search'],
          default: 'list',
        },
        fileId: {
          type: 'string',
          label: 'File ID',
          showIf: { operation: ['get', 'download', 'update', 'delete', 'copy', 'move', 'share'] },
        },
        fileName: {
          type: 'string',
          label: 'File Name',
          showIf: { operation: ['upload', 'create', 'createFolder', 'copy'] },
        },
        folderId: {
          type: 'string',
          label: 'Folder ID',
          placeholder: 'Leave empty for root',
        },
        content: {
          type: 'textarea',
          label: 'Content',
          showIf: { operation: ['upload', 'create', 'update'] },
        },
        mimeType: {
          type: 'string',
          label: 'MIME Type',
          placeholder: 'application/octet-stream',
          showIf: { operation: ['upload', 'create', 'update'] },
        },
        query: {
          type: 'string',
          label: 'Search Query',
          placeholder: "name contains 'report'",
          showIf: { operation: 'search' },
        },
        maxResults: {
          type: 'number',
          label: 'Max Results',
          default: 100,
          showIf: { operation: ['list', 'search'] },
        },
        shareEmail: {
          type: 'string',
          label: 'Share With Email',
          showIf: { operation: 'share' },
        },
        shareRole: {
          type: 'select',
          label: 'Permission',
          options: ['reader', 'writer', 'commenter'],
          default: 'reader',
          showIf: { operation: 'share' },
        },
      },
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/drive'],
      },
    };
  }

  validateConfig(config) {
    const validOperations = ['list', 'get', 'download', 'upload', 'create', 'createFolder', 'update', 'delete', 'copy', 'move', 'share', 'search'];

    // Validate operation
    if (config.operation && !validOperations.includes(config.operation)) {
      throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
    }

    // Validate fileId for operations that require it
    const fileIdRequiredOps = ['get', 'download', 'update', 'delete', 'copy', 'move', 'share'];
    if (fileIdRequiredOps.includes(config.operation) && !config.fileId) {
      throw new Error(`File ID is required for ${config.operation} operation`);
    }

    // Validate fileName for operations that require it
    const fileNameRequiredOps = ['upload', 'create', 'createFolder'];
    if (fileNameRequiredOps.includes(config.operation) && !config.fileName) {
      throw new Error(`File name is required for ${config.operation} operation`);
    }

    // Validate share operation
    if (config.operation === 'share') {
      if (!config.shareEmail) {
        throw new Error('Share email is required for share operation');
      }
      // Basic email validation
      if (config.shareEmail && !config.shareEmail.includes('{{')) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(config.shareEmail)) {
          throw new Error('Invalid email format for shareEmail');
        }
      }
      const validRoles = ['reader', 'writer', 'commenter'];
      if (config.shareRole && !validRoles.includes(config.shareRole)) {
        throw new Error(`Invalid share role: ${config.shareRole}. Must be one of: ${validRoles.join(', ')}`);
      }
    }

    // Validate search operation
    if (config.operation === 'search' && !config.query) {
      throw new Error('Search query is required for search operation');
    }

    // Validate maxResults
    if (config.maxResults !== undefined) {
      if (typeof config.maxResults !== 'number' || isNaN(config.maxResults)) {
        throw new Error('maxResults must be a valid number');
      }
      if (config.maxResults < 1 || config.maxResults > 1000) {
        throw new Error('maxResults must be between 1 and 1000');
      }
    }

    // Validate move operation
    if (config.operation === 'move' && !config.folderId && !config.newFolderId) {
      throw new Error('Target folder ID is required for move operation');
    }

    return super.validateConfig(config);
  }
}

module.exports = GoogleDriveNode;
