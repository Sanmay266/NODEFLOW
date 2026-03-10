/**
 * Google Docs Node
 * Create, read, and manipulate Google Docs documents
 * 
 * Features automatic token refresh via GoogleApiHelper
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleDocsNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'get';
    
    // Document options
    this.documentId = config.documentId || '';
    this.title = config.title || 'Untitled Document';
    
    // Content options
    this.text = config.text || '';
    this.index = config.index || 1; // Insert position (1 = start of document)
    this.endIndex = config.endIndex || null;
    
    // Replace options
    this.replaceText = config.replaceText || '';
    this.replaceWith = config.replaceWith || '';
    this.matchCase = config.matchCase !== false;
    
    // Append options
    this.appendText = config.appendText || '';
    
    // Format options
    this.bold = config.bold || false;
    this.italic = config.italic || false;
    this.fontSize = config.fontSize || 11;
    this.fontFamily = config.fontFamily || 'Arial';
    
    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required. Please connect your Google account.');
    }

    // Store full credentials for token refresh support
    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'get':
        return await this.getDocument(inputData);
      case 'create':
        return await this.createDocument(inputData);
      case 'append':
        return await this.appendToDocument(inputData);
      case 'insert':
        return await this.insertText(inputData);
      case 'replace':
        return await this.replaceTextInDoc(inputData);
      case 'delete':
        return await this.deleteContent(inputData);
      case 'clear':
        return await this.clearDocument(inputData);
      case 'format':
        return await this.formatText(inputData);
      case 'createFromTemplate':
        return await this.createFromTemplate(inputData);
      case 'export':
        return await this.exportDocument(inputData);
      default:
        throw new Error(`Unknown operation: ${this.operation}`);
    }
  }

  extractInputData(inputs) {
    if (inputs?.main?.[0]?.json) {
      return inputs.main[0].json;
    }
    return inputs || {};
  }

  /**
   * Get document content
   */
  async getDocument(inputData) {
    const documentId = inputData.documentId || this.documentId;

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}`,
      'GET',
    );

    // Extract plain text from document
    const text = this.extractText(response.body.content);

    this.operationCount++;
    return {
      documentId: response.documentId,
      title: response.title,
      revisionId: response.revisionId,
      text,
      wordCount: text.split(/\s+/).filter(w => w.length > 0).length,
      characterCount: text.length,
      raw: response,
    };
  }

  /**
   * Create a new document
   */
  async createDocument(inputData) {
    const title = inputData.title || this.title;

    const response = await this.makeGoogleRequest(
      'https://docs.googleapis.com/v1/documents',
      'POST',
      { title },
    );

    // If initial content provided, append it
    if (inputData.text || this.text) {
      await this.appendToDocument({
        documentId: response.documentId,
        text: inputData.text || this.text,
      });
    }

    this.operationCount++;
    return {
      documentId: response.documentId,
      title: response.title,
      revisionId: response.revisionId,
      documentUrl: `https://docs.google.com/document/d/${response.documentId}/edit`,
    };
  }

  /**
   * Append text to end of document
   */
  async appendToDocument(inputData) {
    const documentId = inputData.documentId || this.documentId;
    const text = inputData.text || inputData.appendText || this.appendText;

    if (!text) {
      throw new Error('Text to append is required');
    }

    // Get document to find end index
    const doc = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}`,
      'GET',
    );

    const endIndex = doc.body.content[doc.body.content.length - 1].endIndex - 1;

    const requests = [{
      insertText: {
        location: { index: endIndex },
        text: text + '\n',
      },
    }];

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      'POST',
      { requests },
    );

    this.operationCount++;
    return {
      documentId,
      operation: 'append',
      textLength: text.length,
      revisionId: response.documentId,
    };
  }

  /**
   * Insert text at specific position
   */
  async insertText(inputData) {
    const documentId = inputData.documentId || this.documentId;
    const text = inputData.text || this.text;
    const index = inputData.index || this.index;

    if (!text) {
      throw new Error('Text to insert is required');
    }

    const requests = [{
      insertText: {
        location: { index },
        text,
      },
    }];

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      'POST',
      { requests },
    );

    this.operationCount++;
    return {
      documentId,
      operation: 'insert',
      index,
      textLength: text.length,
      revisionId: response.documentId,
    };
  }

  /**
   * Replace text in document
   */
  async replaceTextInDoc(inputData) {
    const documentId = inputData.documentId || this.documentId;
    const replaceText = inputData.replaceText || this.replaceText;
    const replaceWith = inputData.replaceWith || this.replaceWith;
    const matchCase = inputData.matchCase ?? this.matchCase;

    if (!replaceText) {
      throw new Error('Text to replace is required');
    }

    const requests = [{
      replaceAllText: {
        containsText: {
          text: replaceText,
          matchCase,
        },
        replaceText: replaceWith,
      },
    }];

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      'POST',
      { requests },
    );

    this.operationCount++;
    return {
      documentId,
      operation: 'replace',
      searchText: replaceText,
      replacementText: replaceWith,
      occurrencesChanged: response.replies?.[0]?.replaceAllText?.occurrencesChanged || 0,
      revisionId: response.documentId,
    };
  }

  /**
   * Delete content from document
   */
  async deleteContent(inputData) {
    const documentId = inputData.documentId || this.documentId;
    const startIndex = inputData.startIndex || inputData.index || this.index;
    const endIndex = inputData.endIndex || this.endIndex;

    if (!endIndex) {
      throw new Error('End index is required for delete operation');
    }

    const requests = [{
      deleteContentRange: {
        range: {
          startIndex,
          endIndex,
        },
      },
    }];

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      'POST',
      { requests },
    );

    this.operationCount++;
    return {
      documentId,
      operation: 'delete',
      startIndex,
      endIndex,
      deletedLength: endIndex - startIndex,
      revisionId: response.documentId,
    };
  }

  /**
   * Clear all content from document
   */
  async clearDocument(inputData) {
    const documentId = inputData.documentId || this.documentId;

    // Get document to find content range
    const doc = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}`,
      'GET',
    );

    const endIndex = doc.body.content[doc.body.content.length - 1].endIndex - 1;

    const requests = [{
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex,
        },
      },
    }];

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      'POST',
      { requests },
    );

    this.operationCount++;
    return {
      documentId,
      operation: 'clear',
      cleared: true,
      revisionId: response.documentId,
    };
  }

  /**
   * Format text in document
   */
  async formatText(inputData) {
    const documentId = inputData.documentId || this.documentId;
    const startIndex = inputData.startIndex || inputData.index || this.index;
    const endIndex = inputData.endIndex || this.endIndex;
    const bold = inputData.bold ?? this.bold;
    const italic = inputData.italic ?? this.italic;
    const fontSize = inputData.fontSize || this.fontSize;
    const fontFamily = inputData.fontFamily || this.fontFamily;

    if (!endIndex) {
      throw new Error('End index is required for format operation');
    }

    const textStyle = {};
    if (bold !== undefined) textStyle.bold = bold;
    if (italic !== undefined) textStyle.italic = italic;
    if (fontSize) textStyle.fontSize = { magnitude: fontSize, unit: 'PT' };
    if (fontFamily) textStyle.weightedFontFamily = { fontFamily };

    const requests = [{
      updateTextStyle: {
        range: {
          startIndex,
          endIndex,
        },
        textStyle,
        fields: Object.keys(textStyle).join(','),
      },
    }];

    const response = await this.makeGoogleRequest(
      `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
      'POST',
      { requests },
    );

    this.operationCount++;
    return {
      documentId,
      operation: 'format',
      startIndex,
      endIndex,
      formatting: textStyle,
      revisionId: response.documentId,
    };
  }

  /**
   * Create document from template with variable replacement
   */
  async createFromTemplate(inputData) {
    const templateId = inputData.templateId || inputData.documentId || this.documentId;
    const title = inputData.title || this.title;
    const variables = inputData.variables || {};

    // First, copy the template using Drive API via GoogleApiHelper
    const copyResponse = await googleApiHelper.makeRequest(
      `https://www.googleapis.com/drive/v3/files/${templateId}/copy`,
      'POST',
      this.credentials,
      { name: title },
    );

    const newDocumentId = copyResponse.id;

    // Replace variables in the new document
    const requests = [];
    for (const [key, value] of Object.entries(variables)) {
      requests.push({
        replaceAllText: {
          containsText: {
            text: `{{${key}}}`,
            matchCase: true,
          },
          replaceText: String(value),
        },
      });
    }

    if (requests.length > 0) {
      await this.makeGoogleRequest(
        `https://docs.googleapis.com/v1/documents/${newDocumentId}:batchUpdate`,
        'POST',
        { requests },
      );
    }

    this.operationCount++;
    return {
      documentId: newDocumentId,
      title,
      templateId,
      variablesReplaced: Object.keys(variables).length,
      documentUrl: `https://docs.google.com/document/d/${newDocumentId}/edit`,
    };
  }

  /**
   * Export document to different formats
   */
  async exportDocument(inputData) {
    const documentId = inputData.documentId || this.documentId;
    const format = inputData.format || 'pdf';
    
    const mimeTypes = {
      pdf: 'application/pdf',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      txt: 'text/plain',
      html: 'text/html',
      rtf: 'application/rtf',
      odt: 'application/vnd.oasis.opendocument.text',
      epub: 'application/epub+zip',
    };

    const mimeType = mimeTypes[format] || mimeTypes.pdf;
    
    // Use GoogleApiHelper for download with token refresh
    const buffer = await googleApiHelper.downloadFile(
      `https://www.googleapis.com/drive/v3/files/${documentId}/export?mimeType=${encodeURIComponent(mimeType)}`,
      this.credentials,
    );

    this.operationCount++;
    return {
      documentId,
      format,
      mimeType,
      size: buffer.length,
      content: buffer.toString('base64'),
      encoding: 'base64',
    };
  }

  /**
   * Extract plain text from document structure
   */
  extractText(content) {
    let text = '';
    
    if (!content) return text;

    for (const element of content) {
      if (element.paragraph) {
        for (const elem of element.paragraph.elements || []) {
          if (elem.textRun?.content) {
            text += elem.textRun.content;
          }
        }
      } else if (element.table) {
        // Extract text from tables
        for (const row of element.table.tableRows || []) {
          for (const cell of row.tableCells || []) {
            text += this.extractText(cell.content);
          }
        }
      }
    }

    return text;
  }

  /**
   * Make Google API request
   */
  async makeGoogleRequest(url, method, body = null) {
    // Use GoogleApiHelper for automatic token refresh
    return await googleApiHelper.makeRequest(url, method, this.credentials, body);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Docs',
      description: 'Create, read, and manipulate Google Docs documents',
      category: 'integrations',
      icon: '📄',
      color: '#4285F4',
      inputs: [{ id: 'main', name: 'Input', type: 'object' }],
      outputs: [{ id: 'success', name: 'Success', type: 'object' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            'get',
            'create',
            'append',
            'insert',
            'replace',
            'delete',
            'clear',
            'format',
            'createFromTemplate',
            'export',
          ],
          default: 'get',
        },
        documentId: {
          type: 'string',
          label: 'Document ID',
          placeholder: 'Enter document ID from URL',
          showIf: { operation: ['get', 'append', 'insert', 'replace', 'delete', 'clear', 'format', 'export'] },
        },
        title: {
          type: 'string',
          label: 'Document Title',
          default: 'Untitled Document',
          showIf: { operation: ['create', 'createFromTemplate'] },
        },
        text: {
          type: 'textarea',
          label: 'Text',
          showIf: { operation: ['create', 'insert', 'append'] },
        },
        index: {
          type: 'number',
          label: 'Insert Position',
          default: 1,
          placeholder: '1 = start of document',
          showIf: { operation: ['insert', 'delete', 'format'] },
        },
        endIndex: {
          type: 'number',
          label: 'End Position',
          showIf: { operation: ['delete', 'format'] },
        },
        replaceText: {
          type: 'string',
          label: 'Text to Replace',
          showIf: { operation: 'replace' },
        },
        replaceWith: {
          type: 'string',
          label: 'Replace With',
          showIf: { operation: 'replace' },
        },
        matchCase: {
          type: 'boolean',
          label: 'Match Case',
          default: true,
          showIf: { operation: 'replace' },
        },
        bold: {
          type: 'boolean',
          label: 'Bold',
          showIf: { operation: 'format' },
        },
        italic: {
          type: 'boolean',
          label: 'Italic',
          showIf: { operation: 'format' },
        },
        fontSize: {
          type: 'number',
          label: 'Font Size',
          default: 11,
          showIf: { operation: 'format' },
        },
        fontFamily: {
          type: 'string',
          label: 'Font Family',
          default: 'Arial',
          showIf: { operation: 'format' },
        },
        templateId: {
          type: 'string',
          label: 'Template Document ID',
          showIf: { operation: 'createFromTemplate' },
        },
        variables: {
          type: 'object',
          label: 'Template Variables',
          placeholder: '{"name": "John", "date": "2024-01-15"}',
          showIf: { operation: 'createFromTemplate' },
        },
        format: {
          type: 'select',
          label: 'Export Format',
          options: ['pdf', 'docx', 'txt', 'html', 'rtf', 'odt', 'epub'],
          default: 'pdf',
          showIf: { operation: 'export' },
        },
      },
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/documents', 'https://www.googleapis.com/auth/drive'],
      },
    };
  }

  validateConfig(config) {
    const validOperations = ['get', 'create', 'append', 'insert', 'replace', 'delete', 'clear', 'format', 'createFromTemplate', 'export'];
    
    // Validate operation
    if (config.operation && !validOperations.includes(config.operation)) {
      throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
    }

    // Validate documentId for operations that require it
    const documentIdRequiredOps = ['get', 'append', 'insert', 'replace', 'delete', 'clear', 'format', 'export'];
    if (documentIdRequiredOps.includes(config.operation) && !config.documentId) {
      throw new Error(`Document ID is required for ${config.operation} operation`);
    }

    // Validate create operation
    if (config.operation === 'create' && !config.title) {
      // Title is optional, will default to 'Untitled Document'
    }

    // Validate append operation
    if (config.operation === 'append' && !config.text && !config.appendText) {
      throw new Error('Text is required for append operation');
    }

    // Validate insert operation
    if (config.operation === 'insert') {
      if (!config.text) {
        throw new Error('Text is required for insert operation');
      }
      if (config.index !== undefined && config.index < 1) {
        throw new Error('Insert position must be at least 1');
      }
    }

    // Validate replace operation
    if (config.operation === 'replace') {
      if (!config.replaceText) {
        throw new Error('Text to replace is required for replace operation');
      }
    }

    // Validate delete operation
    if (config.operation === 'delete') {
      if (!config.endIndex) {
        throw new Error('End index is required for delete operation');
      }
      if (config.index !== undefined && config.endIndex !== undefined && config.index >= config.endIndex) {
        throw new Error('Start index must be less than end index');
      }
    }

    // Validate format operation
    if (config.operation === 'format') {
      if (!config.endIndex) {
        throw new Error('End index is required for format operation');
      }
      if (config.index !== undefined && config.endIndex !== undefined && config.index >= config.endIndex) {
        throw new Error('Start index must be less than end index');
      }
      if (config.fontSize !== undefined && (config.fontSize < 1 || config.fontSize > 400)) {
        throw new Error('Font size must be between 1 and 400');
      }
    }

    // Validate createFromTemplate operation
    if (config.operation === 'createFromTemplate') {
      if (!config.templateId && !config.documentId) {
        throw new Error('Template ID is required for createFromTemplate operation');
      }
      if (config.variables !== undefined && typeof config.variables !== 'object') {
        throw new Error('Variables must be an object');
      }
    }

    // Validate export operation
    if (config.operation === 'export') {
      const validFormats = ['pdf', 'docx', 'txt', 'html', 'rtf', 'odt', 'epub'];
      if (config.format && !validFormats.includes(config.format)) {
        throw new Error(`Invalid export format: ${config.format}. Must be one of: ${validFormats.join(', ')}`);
      }
    }

    // Validate title length
    if (config.title && config.title.length > 255) {
      throw new Error('Document title cannot exceed 255 characters');
    }

    return super.validateConfig(config);
  }
}

module.exports = GoogleDocsNode;
