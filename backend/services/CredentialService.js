const crypto = require('crypto');
const { SecureLogger } = require('../utils/securityUtils');

class CredentialService {
  constructor() {
    this.logger = new SecureLogger('CredentialService');

    // Use AES-256-GCM for authenticated encryption
    this.algorithm = 'aes-256-gcm';

    // Get encryption key from environment variable
    const envKey = process.env.CREDENTIAL_SECRET_KEY;

    if (!envKey) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('CREDENTIAL_SECRET_KEY environment variable is required in production');
      }
      // Development fallback - generate a warning
      this.logger.warn('Using default encryption key - NOT SECURE FOR PRODUCTION');
      this.secretKey = crypto.scryptSync('dev-secret-key-must-be-32-bytes!', 'salt', 32);
    } else {
      // Derive a proper 32-byte key from the environment variable using scrypt
      const salt = process.env.CREDENTIAL_SALT || 'nodeflow-credential-salt';
      this.secretKey = crypto.scryptSync(envKey, salt, 32);
    }

  }

  /**
   * Encrypt data using AES-256-GCM (authenticated encryption)
   * @param {string|object} data - Data to encrypt
   * @returns {string} - IV:AuthTag:EncryptedData hex string
   */
  encrypt(data) {
    try {
      const text = typeof data === 'object' ? JSON.stringify(data) : String(data);

      // Generate random IV (12 bytes is optimal for GCM)
      const iv = crypto.randomBytes(12);

      // Create cipher with GCM mode
      const cipher = crypto.createCipheriv(this.algorithm, this.secretKey, iv);

      // Encrypt the data
      let encrypted = cipher.update(text, 'utf8');
      encrypted = Buffer.concat([encrypted, cipher.final()]);

      // Get authentication tag (16 bytes)
      const authTag = cipher.getAuthTag();

      // Return IV:AuthTag:EncryptedData
      return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted.toString('hex');
    } catch (error) {
      this.logger.error('Encryption failed', error);
      throw new Error('Failed to encrypt credential');
    }
  }

  /**
   * Decrypt data using AES-256-GCM (authenticated encryption)
   * @param {string} text - IV:AuthTag:EncryptedData hex string
   * @returns {string|object} - Decrypted data
   */
  decrypt(text) {
    try {
      const parts = text.split(':');

      if (parts.length !== 3) {
        throw new Error('Invalid encrypted data format');
      }

      const iv = Buffer.from(parts[0], 'hex');
      const authTag = Buffer.from(parts[1], 'hex');
      const encryptedText = Buffer.from(parts[2], 'hex');

      // Create decipher with GCM mode
      const decipher = crypto.createDecipheriv(this.algorithm, this.secretKey, iv);

      // Set authentication tag
      decipher.setAuthTag(authTag);

      // Decrypt the data
      let decrypted = decipher.update(encryptedText);
      decrypted = Buffer.concat([decrypted, decipher.final()]);

      const result = decrypted.toString('utf8');

      // Try to parse as JSON
      try {
        return JSON.parse(result);
      } catch {
        return result;
      }
    } catch (error) {
      this.logger.error('Decryption failed', error);
      throw new Error('Failed to decrypt credential - data may be corrupted or tampered with');
    }
  }
  /**
   * Get and decrypt credential by ID
   * @param {string} id - Credential ID
   * @returns {Promise<object>} - Decrypted credential data
   */
  async getDecryptedCredential(id) {

    const supabase = require('../config/supabase');
    const { data: row, error } = await supabase
      .from('credentials')
      .select('type, data')
      .eq('id', id)
      .single();

    if (error || !row) {
      throw new Error('Credential not found');
    }

    try {
      const decrypted = this.decrypt(row.data);
      return {
        type: row.type,
        data: decrypted,
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Cache a credential for dev mode
   */
  cacheCredential(id, type, data) {
    // No op
  }

  /**
   * Clear dev mode cache
   */
  clearCache() {
    // No op
  }
}

module.exports = new CredentialService();
