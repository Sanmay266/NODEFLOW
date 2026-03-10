const supabase = require('../config/supabase');
const CredentialService = require('../services/CredentialService');


/**
 * Credential model class
 * Handles credential data operations with encryption
 */
class Credential {
  constructor(data) {
    this.id = data.id;
    this.user_id = data.user_id;
    this.name = data.name;
    this.type = data.type;
    this.provider = data.provider; // Add provider field
    this.data = data.data; // Encrypted data
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  /**
   * Find all credentials for a user (metadata only, no decrypted data)
   */
  static async findByUserId(userId) {
    const { data, error } = await supabase
      .from('credentials')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Credential.findByUserId error:', error);
      throw new Error('Failed to fetch credentials');
    }

    return (data || []).map(row => new Credential(row));
  }

  /**
   * Find credential by ID
   */
  static async findById(id, userId = null) {
    let query = supabase
      .from('credentials')
      .select('*')
      .eq('id', id);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.single();

    if (error && error.code !== 'PGRST116') {
      console.error('Credential.findById error:', error);
    }

    return data ? new Credential(data) : null;
  }

  /**
   * Create a new credential
   */
  static async create(credentialData) {
    const { id, user_id, name, type, provider, data } = credentialData;

    // Encrypt the data
    let encryptedData;
    try {
      encryptedData = CredentialService.encrypt(data);
    } catch (error) {
      console.error('Credential encryption error:', error);
      throw new Error('Failed to encrypt credential data');
    }

    const { data: result, error } = await supabase
      .from('credentials')
      .insert([{
        id,
        user_id,
        name,
        type,
        provider,
        data: encryptedData,
      }])
      .select()
      .single();

    if (error) {
      console.error('Credential.create error:', error);
      throw error;
    }

    return new Credential(result);
  }

  /**
   * Get decrypted credential data
   */
  getDecryptedData() {
    try {
      return CredentialService.decrypt(this.data);
    } catch (error) {
      console.error('Credential decryption error:', error);
      return null;
    }
  }

  /**
   * Update credential
   */
  async save(newData = null) {
    const updateFields = {
      name: this.name,
      updated_at: new Date().toISOString(),
    };

    // If new data provided, encrypt it
    if (newData) {
      try {
        updateFields.data = CredentialService.encrypt(newData);
      } catch (error) {
        console.error('Credential encryption error:', error);
        return false;
      }
    }

    const { error } = await supabase
      .from('credentials')
      .update(updateFields)
      .eq('id', this.id)
      .eq('user_id', this.user_id);

    if (error) {
      console.error('Credential.save error:', error);
      return false;
    }
    return true;
  }

  /**
   * Delete credential
   */
  async delete() {
    const { error } = await supabase
      .from('credentials')
      .delete()
      .eq('id', this.id);

    if (error) {
      console.error('Credential.delete error:', error);
      return false;
    }
    return true;
  }

  /**
   * Get safe metadata from encrypted data (non-sensitive fields only)
   */
  getSafeMetadata() {
    try {
      const decrypted = this.getDecryptedData();
      if (!decrypted || typeof decrypted !== 'object') return {};
      // Only expose non-sensitive display fields
      const safe = {};
      if (decrypted.email) safe.email = decrypted.email;
      if (decrypted.name) safe.displayName = decrypted.name;
      if (decrypted.primaryAccountUsername) safe.username = decrypted.primaryAccountUsername;
      if (decrypted.domain) safe.domain = decrypted.domain;
      return safe;
    } catch {
      return {};
    }
  }

  toJSON({ includeMetadata = false } = {}) {
    const json = {
      id: this.id,
      name: this.name,
      type: this.type,
      provider: this.provider,
      created_at: this.created_at,
      updated_at: this.updated_at,
    };
    if (includeMetadata) {
      json.metadata = this.getSafeMetadata();
    }
    return json;
  }
}

module.exports = Credential;
