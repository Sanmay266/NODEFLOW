/**
 * Google Sheets Node
 * Read, write, and manipulate Google Sheets spreadsheets
 * 
 * Features automatic token refresh via GoogleApiHelper
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleSheetsNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'read';
    this.spreadsheetId = config.spreadsheetId || '';
    this.sheetName = config.sheetName || 'Sheet1';
    this.range = config.range || 'A1:Z1000';
    this.valueInputOption = config.valueInputOption || 'USER_ENTERED';
    this.insertDataOption = config.insertDataOption || 'INSERT_ROWS';

    // For write operations
    this.values = config.values || [];
    this.rowIndex = config.rowIndex || null;

    // For lookup operations
    this.lookupColumn = config.lookupColumn || 'A';
    this.lookupValue = config.lookupValue || '';

    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    this._storeExecutionContext(inputs, context);

    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required. Please connect your Google account.');
    }

    // Store full credentials for token refresh support
    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'read':
        return await this.readSheet(inputData);
      case 'append':
        return await this.appendRows(inputData);
      case 'update':
        return await this.updateRows(inputData);
      case 'clear':
        return await this.clearRange();
      case 'lookup':
        return await this.lookupRow(inputData);
      case 'create':
        return await this.createSpreadsheet(inputData);
      case 'getSheets':
        return await this.getSheetsList();
      case 'batchRead':
        return await this.batchReadRanges(inputData);
      case 'batchUpdate':
        return await this.batchUpdateRanges(inputData);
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

  async readSheet(inputData) {
    const spreadsheetId = inputData.spreadsheetId || this.resolveConfigValue(this.spreadsheetId);
    const range = inputData.range || `${this.sheetName}!${this.range}`;

    const response = await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}`,
      'GET',
    );

    const rows = response.values || [];
    const headers = rows[0] || [];
    const data = rows.slice(1).map((row, index) => {
      const obj = { _rowIndex: index + 2 };
      headers.forEach((header, i) => {
        obj[header] = row[i] || '';
      });
      return obj;
    });

    this.operationCount++;
    return {
      spreadsheetId,
      range: response.range,
      rowCount: data.length,
      headers,
      data,
      raw: rows,
    };
  }

  async appendRows(inputData) {
    const spreadsheetId = inputData.spreadsheetId || this.resolveConfigValue(this.spreadsheetId);
    const range = `${this.sheetName}!${this.range}`;

    let values = inputData.values || inputData.rows || this.resolveConfigValue(this.values);

    // Convert a 1D array of primitives to a 2D array (single row)
    if (Array.isArray(values) && values.length > 0 && !Array.isArray(values[0]) && typeof values[0] !== 'object') {
      values = [values];
    }
    // Convert object array to 2D array if needed
    else if (Array.isArray(values) && values.length > 0 && typeof values[0] === 'object' && !Array.isArray(values[0])) {
      // FIXED: Get all unique keys from all objects to handle inconsistent structures
      const allKeys = new Set();
      values.forEach(obj => {
        if (obj && typeof obj === 'object') {
          Object.keys(obj).forEach(k => allKeys.add(k));
        }
      });
      const headers = Array.from(allKeys);

      // Map each row using all collected headers, handling undefined/null values
      values = values.map(row =>
        headers.map(h => {
          const val = row[h];
          return val !== undefined && val !== null ? String(val) : '';
        })
      );
    }

    const response = await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=${this.valueInputOption}&insertDataOption=${this.insertDataOption}`,
      'POST',
      { values },
    );

    this.operationCount++;
    return {
      spreadsheetId,
      updatedRange: response.updates?.updatedRange,
      updatedRows: response.updates?.updatedRows,
      updatedCells: response.updates?.updatedCells,
    };
  }

  async updateRows(inputData) {
    const spreadsheetId = inputData.spreadsheetId || this.resolveConfigValue(this.spreadsheetId);
    const range = inputData.range || `${this.sheetName}!${this.range}`;

    let values = inputData.values || inputData.rows || this.resolveConfigValue(this.values);

    // Convert a 1D array of primitives to a 2D array (single row)
    if (Array.isArray(values) && values.length > 0 && !Array.isArray(values[0]) && typeof values[0] !== 'object') {
      values = [values];
    }
    // FIXED: Get all unique keys from all objects to handle inconsistent structures
    else if (Array.isArray(values) && values.length > 0 && typeof values[0] === 'object' && !Array.isArray(values[0])) {
      const allKeys = new Set();
      values.forEach(obj => {
        if (obj && typeof obj === 'object') {
          Object.keys(obj).forEach(k => allKeys.add(k));
        }
      });
      const headers = Array.from(allKeys);

      // Map each row using all collected headers, handling undefined/null values
      values = values.map(row =>
        headers.map(h => {
          const val = row[h];
          return val !== undefined && val !== null ? String(val) : '';
        })
      );
    }

    const response = await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=${this.valueInputOption}`,
      'PUT',
      { values },
    );

    this.operationCount++;
    return {
      spreadsheetId,
      updatedRange: response.updatedRange,
      updatedRows: response.updatedRows,
      updatedCells: response.updatedCells,
    };
  }

  async clearRange() {
    const spreadsheetId = this.spreadsheetId;
    const range = `${this.sheetName}!${this.range}`;

    await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}:clear`,
      'POST',
    );

    this.operationCount++;
    return { spreadsheetId, clearedRange: range };
  }

  async lookupRow(inputData) {
    const readResult = await this.readSheet(inputData);
    const lookupValue = inputData.lookupValue || this.resolveConfigValue(this.lookupValue);
    const lookupColumn = inputData.lookupColumn || this.resolveConfigValue(this.lookupColumn);

    const found = readResult.data.filter(row => {
      const cellValue = row[lookupColumn] || row[Object.keys(row).find(k => k.toLowerCase() === lookupColumn.toLowerCase())];
      return cellValue && cellValue.toString().toLowerCase().includes(lookupValue.toString().toLowerCase());
    });

    return {
      spreadsheetId: readResult.spreadsheetId,
      lookupColumn,
      lookupValue,
      matchCount: found.length,
      matches: found,
    };
  }

  async createSpreadsheet(inputData) {
    const title = inputData.title || 'New Spreadsheet';
    const sheets = inputData.sheets || [{ properties: { title: 'Sheet1' } }];

    const response = await this.makeGoogleRequest(
      'https://sheets.googleapis.com/v4/spreadsheets',
      'POST',
      { properties: { title }, sheets },
    );

    this.operationCount++;
    return {
      spreadsheetId: response.spreadsheetId,
      spreadsheetUrl: response.spreadsheetUrl,
      title: response.properties.title,
      sheets: response.sheets.map(s => s.properties.title),
    };
  }

  async getSheetsList() {
    const response = await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}?fields=sheets.properties`,
      'GET',
    );

    return {
      spreadsheetId: this.spreadsheetId,
      sheets: response.sheets.map(s => ({
        sheetId: s.properties.sheetId,
        title: s.properties.title,
        index: s.properties.index,
      })),
    };
  }

  /**
   * Batch read multiple ranges in a single API call
   * More efficient than multiple individual reads
   */
  async batchReadRanges(inputData) {
    const spreadsheetId = inputData.spreadsheetId || this.spreadsheetId;
    const ranges = inputData.ranges || []; // Array of range strings

    if (!Array.isArray(ranges) || ranges.length === 0) {
      throw new Error('Batch read requires an array of ranges');
    }

    // Build query string with multiple ranges
    const rangeParams = ranges.map(r => `ranges=${encodeURIComponent(r)}`).join('&');

    const response = await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${rangeParams}`,
      'GET',
    );

    const results = response.valueRanges.map((vr, index) => {
      const rows = vr.values || [];
      const headers = rows[0] || [];
      const data = rows.slice(1).map((row, rowIndex) => {
        const obj = { _rowIndex: rowIndex + 2 };
        headers.forEach((header, i) => {
          obj[header] = row[i] || '';
        });
        return obj;
      });

      return {
        range: vr.range,
        rowCount: data.length,
        headers,
        data,
      };
    });

    this.operationCount++;
    return {
      spreadsheetId,
      rangeCount: results.length,
      results,
    };
  }

  /**
   * Batch update multiple ranges in a single API call
   * More efficient than multiple individual updates
   */
  async batchUpdateRanges(inputData) {
    const spreadsheetId = inputData.spreadsheetId || this.spreadsheetId;
    const updates = inputData.updates || []; // Array of {range, values} objects

    if (!Array.isArray(updates) || updates.length === 0) {
      throw new Error('Batch update requires an array of updates with range and values');
    }

    // Prepare batch update data
    const data = updates.map(update => {
      let values = update.values;

      // Convert object array to 2D array if needed
      if (values.length > 0 && typeof values[0] === 'object' && !Array.isArray(values[0])) {
        const allKeys = new Set();
        values.forEach(obj => {
          if (obj && typeof obj === 'object') {
            Object.keys(obj).forEach(k => allKeys.add(k));
          }
        });
        const headers = Array.from(allKeys);

        values = values.map(row =>
          headers.map(h => {
            const val = row[h];
            return val !== undefined && val !== null ? String(val) : '';
          })
        );
      }

      return {
        range: update.range,
        values,
      };
    });

    const response = await this.makeGoogleRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
      'POST',
      {
        valueInputOption: this.valueInputOption,
        data,
      },
    );

    this.operationCount++;
    return {
      spreadsheetId,
      totalUpdatedRanges: response.totalUpdatedRanges,
      totalUpdatedRows: response.totalUpdatedRows,
      totalUpdatedCells: response.totalUpdatedCells,
      responses: response.responses.map(r => ({
        updatedRange: r.updatedRange,
        updatedRows: r.updatedRows,
        updatedCells: r.updatedCells,
      })),
    };
  }

  async makeGoogleRequest(url, method, body = null) {
    // Use GoogleApiHelper for automatic token refresh
    return await googleApiHelper.makeRequest(url, method, this.credentials, body);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Sheets',
      description: 'Read, write, and manipulate Google Sheets',
      category: 'integrations',
      icon: '📊',
      color: '#0F9D58',
      inputs: [{ id: 'main', name: 'Input', type: 'object' }],
      outputs: [{ id: 'success', name: 'Success', type: 'object' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: ['read', 'append', 'update', 'clear', 'lookup', 'create', 'getSheets'],
          default: 'read',
        },
        spreadsheetId: {
          type: 'string',
          label: 'Spreadsheet ID',
          placeholder: 'Enter spreadsheet ID from URL',
          required: true,
        },
        sheetName: {
          type: 'string',
          label: 'Sheet Name',
          default: 'Sheet1',
        },
        range: {
          type: 'string',
          label: 'Range',
          default: 'A1:Z1000',
          placeholder: 'A1:Z1000',
        },
        lookupColumn: {
          type: 'string',
          label: 'Lookup Column',
          showIf: { operation: 'lookup' },
        },
        lookupValue: {
          type: 'string',
          label: 'Lookup Value',
          showIf: { operation: 'lookup' },
        },
        valueInputOption: {
          type: 'select',
          label: 'Value Input Option',
          options: ['USER_ENTERED', 'RAW'],
          default: 'USER_ENTERED',
          showIf: { operation: ['append', 'update'] },
        },
      },
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      },
    };
  }

  validateConfig(config) {
    const validOperations = ['read', 'append', 'update', 'clear', 'lookup', 'create', 'getSheets'];

    // Validate operation
    if (config.operation && !validOperations.includes(config.operation)) {
      throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
    }

    // Validate spreadsheetId for operations that require it
    if (!config.spreadsheetId && config.operation !== 'create') {
      throw new Error('Spreadsheet ID is required for this operation');
    }

    // Validate lookup operation
    if (config.operation === 'lookup') {
      if (!config.lookupValue) {
        throw new Error('Lookup value is required for lookup operation');
      }
      if (!config.lookupColumn) {
        throw new Error('Lookup column is required for lookup operation');
      }
    }

    // Validate create operation
    if (config.operation === 'create' && !config.title) {
      // Title is optional, will default to 'New Spreadsheet'
    }

    // Validate range format (basic validation)
    if (config.range && !config.range.includes('{{')) {
      const rangePattern = /^[A-Z]+\d*:[A-Z]+\d*$/i;
      if (!rangePattern.test(config.range)) {
        throw new Error('Invalid range format. Use format like A1:Z1000');
      }
    }

    // Validate valueInputOption
    const validValueInputOptions = ['USER_ENTERED', 'RAW'];
    if (config.valueInputOption && !validValueInputOptions.includes(config.valueInputOption)) {
      throw new Error(`Invalid valueInputOption: ${config.valueInputOption}. Must be one of: ${validValueInputOptions.join(', ')}`);
    }

    // Validate insertDataOption
    const validInsertDataOptions = ['INSERT_ROWS', 'OVERWRITE'];
    if (config.insertDataOption && !validInsertDataOptions.includes(config.insertDataOption)) {
      throw new Error(`Invalid insertDataOption: ${config.insertDataOption}. Must be one of: ${validInsertDataOptions.join(', ')}`);
    }

    return super.validateConfig(config);
  }
}

module.exports = GoogleSheetsNode;
