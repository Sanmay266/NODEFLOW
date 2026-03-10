/**
 * WorkflowVariablesService
 * Manages workflow-level variables and environment configuration
 */

const supabase = require('../config/supabase');
const { SecureLogger } = require('../utils/securityUtils');
const crypto = require('crypto');

class WorkflowVariablesService {
  constructor() {
    this.logger = new SecureLogger('WorkflowVariablesService');
    this.encryptionKey = process.env.VARIABLE_ENCRYPTION_KEY || process.env.CREDENTIAL_SECRET_KEY;
    this.supabase = supabase;
  }

  /**
   * Get all variables for a workflow
   */
  async getVariables(workflowId) {
    const { data, error } = await this.supabase
      .from('workflow_variables')
      .select('*')
      .eq('workflow_id', workflowId)
      .order('key');

    if (error) throw error;

    // Decrypt secret values
    return data.map(variable => ({
      ...variable,
      value: variable.is_secret ? '***HIDDEN***' : this.decryptValue(variable.value, variable.is_secret),
    }));
  }

  /**
   * Get a specific variable
   */
  async getVariable(workflowId, key) {
    const { data, error } = await this.supabase
      .from('workflow_variables')
      .select('*')
      .eq('workflow_id', workflowId)
      .eq('key', key)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    if (!data) return null;

    return {
      ...data,
      value: this.decryptValue(data.value, data.is_secret),
    };
  }

  /**
   * Set a variable
   */
  async setVariable(workflowId, key, value, options = {}) {
    const {
      type = 'string',
      isSecret = false,
      description = null,
    } = options;

    const encryptedValue = isSecret ? this.encryptValue(value) : value;

    const { data, error } = await this.supabase
      .from('workflow_variables')
      .upsert({
        workflow_id: workflowId,
        key,
        value: encryptedValue,
        type,
        is_secret: isSecret,
        description,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'workflow_id,key',
      })
      .select()
      .single();

    if (error) throw error;

    this.logger.log('Variable set', { workflowId, key, isSecret });
    return data;
  }

  /**
   * Delete a variable
   */
  async deleteVariable(workflowId, key) {
    const { error } = await this.supabase
      .from('workflow_variables')
      .delete()
      .eq('workflow_id', workflowId)
      .eq('key', key);

    if (error) throw error;

    this.logger.log('Variable deleted', { workflowId, key });
    return { success: true };
  }

  /**
   * Get variables as key-value object (for execution)
   */
  async getVariablesAsObject(workflowId) {
    const { data, error } = await this.supabase
      .from('workflow_variables')
      .select('key, value, type, is_secret')
      .eq('workflow_id', workflowId);

    if (error) throw error;

    const variables = {};
    data.forEach(variable => {
      variables[variable.key] = this.parseValue(
        this.decryptValue(variable.value, variable.is_secret),
        variable.type,
        variable.is_secret,
      );
    });

    return variables;
  }

  /**
   * Bulk set variables
   */
  async setVariables(workflowId, variables) {
    const results = [];

    for (const [key, config] of Object.entries(variables)) {
      const result = await this.setVariable(workflowId, key, config.value, {
        type: config.type || 'string',
        isSecret: config.isSecret || false,
        description: config.description,
      });
      results.push(result);
    }

    return results;
  }

  /**
   * Encrypt a value
   */
  encryptValue(value) {
    if (!this.encryptionKey) {
      this.logger.warn('No encryption key configured, storing value in plain text');
      return value;
    }

    const iv = crypto.randomBytes(16);
    const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);

    let encrypted = cipher.update(String(value), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return `${iv.toString('hex')}:${encrypted}`;
  }

  /**
   * Decrypt a value
   */
  decryptValue(value, isSecret) {
    if (!isSecret || !value) return value;
    if (!this.encryptionKey) return value;

    try {
      const [ivHex, encrypted] = value.split(':');
      const iv = Buffer.from(ivHex, 'hex');
      const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      this.logger.error('Failed to decrypt value', { error: error.message });
      return value;
    }
  }

  /**
   * Parse value based on type
   */
  parseValue(value, type, isSecret) {
    if (isSecret) return value; // Keep secrets as strings

    switch (type) {
      case 'number':
        return Number(value);
      case 'boolean':
        return value === 'true' || value === true;
      case 'json':
        try {
          return JSON.parse(value);
        } catch {
          return value;
        }
      default:
        return value;
    }
  }

  /**
   * Resolve variables in a string (replace {{var}} with values)
   */
  async resolveVariables(workflowId, text) {
    if (typeof text !== 'string') return text;

    const variables = await this.getVariablesAsObject(workflowId);

    return text.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
      const trimmedKey = key.trim();
      return variables.hasOwnProperty(trimmedKey) ? variables[trimmedKey] : match;
    });
  }

  /**
   * Validate variable name
   */
  validateVariableName(key) {
    if (!key || typeof key !== 'string') {
      return { valid: false, error: 'Variable name is required' };
    }

    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) {
      return {
        valid: false,
        error: 'Variable name must start with letter or underscore and contain only letters, numbers, and underscores',
      };
    }

    if (key.length > 255) {
      return { valid: false, error: 'Variable name too long (max 255 characters)' };
    }

    return { valid: true };
  }
}

module.exports = new WorkflowVariablesService();
