/**
 * MySQL Node
 * Execute MySQL database queries
 */

const ActionNode = require('../ActionNode');

class MySQLNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.operation = config.operation || 'select';
    this.table = config.table || '';
    this.query = config.query || '';
    this.columns = config.columns || '*';
    this.where = config.where || '';
    this.orderBy = config.orderBy || '';
    this.limit = config.limit || null;
    this.values = config.values || {};
  }

  reset() {
    super.reset && super.reset();
  }

  async performExecution(inputs, context) {
        const credentials = context.getNodeCredentials(this.id);
        if (!credentials?.data?.apiKey && !credentials?.data?.token) {
            throw new Error('mysql credentials required (API Key/Token)');
        }
        const apiKey = credentials.data.apiKey || credentials.data.token;

    try {
      const inputData = this.extractInputData(inputs);
      const credentials = await this.getCredentials(context);
      
      this.logger.log('MySQL node performExecution', {
        operation: this.operation,
        table: this.table,
        hasCredentials: !!credentials,
      });

      // Build and execute query
      let result;

      switch (this.operation) {
        case 'select':
          result = await this.executeSelect(credentials, inputData);
          break;
        case 'insert':
          result = await this.executeInsert(credentials, inputData);
          break;
        case 'update':
          result = await this.executeUpdate(credentials, inputData);
          break;
        case 'delete':
          result = await this.executeDelete(credentials, inputData);
          break;
        case 'raw':
          result = await this.executeRaw(credentials, inputData);
          break;
        default:
          throw new Error(`Unsupported operation: ${this.operation}`);
      }

      return result;

    } catch (error) {
      this.logger.error('MySQL operation failed', error);
      throw new Error(`MySQL operation failed: ${error.message}`);
    }
  }

  async getCredentials(context) {
    // Get credentials from context or config
    const credentialId = this.config.credentialId;
    
    if (credentialId && context.credentialService) {
      const creds = await context.credentialService.getDecryptedCredential(credentialId);
      return creds;
    }

    // Fallback to config credentials (for testing)
    return {
      host: this.config.host || 'localhost',
      port: this.config.port || 3306,
      user: this.config.user || 'root',
      password: this.config.password || '',
      database: this.config.database || '',
    };
  }

  async getConnection(credentials) {
    // Dynamic import for mysql2
    let mysql;
    try {
      mysql = require('mysql2/promise');
    } catch (e) {
      throw new Error('mysql2 package not installed. Run: npm install mysql2');
    }

    const connection = await mysql.createConnection({
      host: credentials.host,
      port: credentials.port,
      user: credentials.user,
      password: credentials.password,
      database: credentials.database,
    });

    return connection;
  }

  async executeSelect(credentials, inputData) {
    const connection = await this.getConnection(credentials);
    
    try {
      let query = `SELECT ${this.columns} FROM ${this.escapeIdentifier(this.table)}`;
      const params = [];

      // Add WHERE clause
      if (this.where) {
        const whereClause = this.processTemplate(this.where, inputData);
        query += ` WHERE ${whereClause}`;
      }

      // Add ORDER BY
      if (this.orderBy) {
        query += ` ORDER BY ${this.orderBy}`;
      }

      // Add LIMIT
      if (this.limit) {
        query += ` LIMIT ${parseInt(this.limit, 10)}`;
      }

      this.logger.log('Executing SELECT', { query });

      const [rows] = await connection.execute(query, params);

      return {
        success: true,
        operation: 'select',
        table: this.table,
        rowCount: rows.length,
        rows,
      };
    } finally {
      await connection.end();
    }
  }

  async executeInsert(credentials, inputData) {
    const connection = await this.getConnection(credentials);
    
    try {
      // Get values from config or input
      const values = this.mergeValues(inputData);
      
      if (Object.keys(values).length === 0) {
        throw new Error('No values provided for insert');
      }

      const columns = Object.keys(values);
      const placeholders = columns.map(() => '?').join(', ');
      const params = Object.values(values);

      const query = `INSERT INTO ${this.escapeIdentifier(this.table)} (${columns.map(c => this.escapeIdentifier(c)).join(', ')}) VALUES (${placeholders})`;

      this.logger.log('Executing INSERT', { query, paramCount: params.length });

      const [result] = await connection.execute(query, params);

      return {
        success: true,
        operation: 'insert',
        table: this.table,
        insertId: result.insertId,
        affectedRows: result.affectedRows,
      };
    } finally {
      await connection.end();
    }
  }

  async executeUpdate(credentials, inputData) {
    const connection = await this.getConnection(credentials);
    
    try {
      const values = this.mergeValues(inputData);
      
      if (Object.keys(values).length === 0) {
        throw new Error('No values provided for update');
      }

      const setClause = Object.keys(values)
        .map(col => `${this.escapeIdentifier(col)} = ?`)
        .join(', ');
      const params = Object.values(values);

      let query = `UPDATE ${this.escapeIdentifier(this.table)} SET ${setClause}`;

      // Add WHERE clause (required for safety)
      if (this.where) {
        const whereClause = this.processTemplate(this.where, inputData);
        query += ` WHERE ${whereClause}`;
      } else {
        throw new Error('WHERE clause is required for UPDATE operations');
      }

      this.logger.log('Executing UPDATE', { query, paramCount: params.length });

      const [result] = await connection.execute(query, params);

      return {
        success: true,
        operation: 'update',
        table: this.table,
        affectedRows: result.affectedRows,
        changedRows: result.changedRows,
      };
    } finally {
      await connection.end();
    }
  }

  async executeDelete(credentials, inputData) {
    const connection = await this.getConnection(credentials);
    
    try {
      let query = `DELETE FROM ${this.escapeIdentifier(this.table)}`;

      // WHERE clause is required for safety
      if (this.where) {
        const whereClause = this.processTemplate(this.where, inputData);
        query += ` WHERE ${whereClause}`;
      } else {
        throw new Error('WHERE clause is required for DELETE operations');
      }

      this.logger.log('Executing DELETE', { query });

      const [result] = await connection.execute(query);

      return {
        success: true,
        operation: 'delete',
        table: this.table,
        affectedRows: result.affectedRows,
      };
    } finally {
      await connection.end();
    }
  }

  async executeRaw(credentials, inputData) {
    const connection = await this.getConnection(credentials);
    
    try {
      if (!this.query) {
        throw new Error('Query is required for raw operation');
      }

      const query = this.processTemplate(this.query, inputData);

      this.logger.log('Executing RAW query', { query });

      const [result] = await connection.execute(query);

      // Handle SELECT vs other queries
      if (Array.isArray(result)) {
        return {
          success: true,
          operation: 'raw',
          rowCount: result.length,
          rows: result,
        };
      }

      return {
        success: true,
        operation: 'raw',
        affectedRows: result.affectedRows,
        insertId: result.insertId,
      };
    } finally {
      await connection.end();
    }
  }

  extractInputData(inputs) {
    if (!inputs) return {};

    if (inputs.main && Array.isArray(inputs.main)) {
      if (inputs.main.length === 0) return {};
      const firstItem = inputs.main[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    if (Array.isArray(inputs) && inputs.length > 0) {
      const firstItem = inputs[0];
      if (firstItem && typeof firstItem === 'object' && 'json' in firstItem) {
        return firstItem.json;
      }
      return firstItem || {};
    }

    if (typeof inputs === 'object' && 'json' in inputs) {
      return inputs.json;
    }

    return inputs || {};
  }

  mergeValues(inputData) {
    // Merge config values with input data
    const result = { ...this.values };
    
    // Process templates in values
    for (const [key, value] of Object.entries(result)) {
      if (typeof value === 'string' && value.includes('{{')) {
        result[key] = this.processTemplate(value, inputData);
      }
    }

    return result;
  }

  processTemplate(template, inputs) {
    if (!template || !template.includes('{{')) return template;

    let result = template;
    const inputPattern = /\{\{inputs\.([^}]+)\}\}/g;
    
    result = result.replace(inputPattern, (match, path) => {
      const value = this.getNestedValue(inputs, path);
      return value !== undefined ? String(value) : match;
    });

    return result;
  }

  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  escapeIdentifier(identifier) {
    // Basic SQL identifier escaping
    return `\`${identifier.replace(/`/g, '``')}\``;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'MySQL',
      description: 'Execute MySQL database queries',
      icon: '🐬',
      color: '#00758F',
      category: 'integrations',
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
      configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'mysql',
          label: 'Connect Credential',
          description: 'Select your saved mysql credential',
          required: false
        },
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'select', label: 'Select' },
            { value: 'insert', label: 'Insert' },
            { value: 'update', label: 'Update' },
            { value: 'delete', label: 'Delete' },
            { value: 'raw', label: 'Raw Query' },
          ],
          default: 'select',
        },
        table: {
          type: 'string',
          label: 'Table',
          placeholder: 'users',
          description: 'Table name',
        },
        columns: {
          type: 'string',
          label: 'Columns',
          default: '*',
          description: 'Columns to select (comma-separated)',
        },
        where: {
          type: 'string',
          label: 'WHERE Clause',
          placeholder: 'id = 1',
          description: 'WHERE condition (without WHERE keyword)',
        },
        orderBy: {
          type: 'string',
          label: 'ORDER BY',
          placeholder: 'created_at DESC',
          description: 'Order by clause',
        },
        limit: {
          type: 'number',
          label: 'Limit',
          description: 'Maximum rows to return',
        },
        values: {
          type: 'json',
          label: 'Values',
          placeholder: '{"name": "John", "email": "john@example.com"}',
          description: 'Values for insert/update. Use {{inputs.field}} for dynamic values.',
        },
        query: {
          type: 'code',
          label: 'Raw Query',
          language: 'sql',
          placeholder: 'SELECT * FROM users WHERE id = 1',
          description: 'Raw SQL query (for raw operation)',
        },
      },
      credentialType: 'mysql',
    };
  }

  validateConfig(config) {
    if (config.operation !== 'raw' && !config.table) {
      throw new Error('Table is required');
    }
    
    if (config.operation === 'raw' && !config.query) {
      throw new Error('Query is required for raw operation');
    }

    if (['update', 'delete'].includes(config.operation) && !config.where) {
      throw new Error(`WHERE clause is required for ${config.operation} operation`);
    }

    return super.validateConfig(config);
  }
}

module.exports = MySQLNode;
