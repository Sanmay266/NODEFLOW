const fs = require('fs');
const path = require('path');
const supabase = require('../config/supabase');

/**
 * Workflow model class
 * Handles workflow data operations and business logic
 */
class Workflow {
  constructor(data) {
    this.id = data.id;
    this.user_id = data.user_id;
    this.name = data.name;
    this.description = data.description;
    this.nodes = typeof data.nodes === 'string' ? JSON.parse(data.nodes) : data.nodes || [];
    this.connections = typeof data.connections === 'string' ? JSON.parse(data.connections) : data.connections || [];
    this.is_active = data.is_active !== undefined ? data.is_active : false;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  /**
   * Find all workflows for a user
   * @param {string} userId - User ID
   * @returns {Promise<Workflow[]>} - Array of workflow instances
   */
  static async findByUserId(userId) {
    const { data, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Workflow.findByUserId error:', error);
      return [];
    }

    return data.map(row => new Workflow(row));
  }

  /**
   * Find workflow by ID, optionally filtered by user
   * @param {string} id - Workflow ID
   * @param {string} userId - Optional user ID for access control
   * @returns {Promise<Workflow|null>} - Workflow instance or null
   */
  static async findById(id, userId = null) {
    let query = supabase
      .from('workflows')
      .select('*')
      .eq('id', id);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.single();

    if (error && error.code !== 'PGRST116') {
      console.error('Workflow.findById error:', error);
    }

    return data ? new Workflow(data) : null;
  }

  /**
   * Create a new workflow
   * @param {object} workflowData - Workflow data
   * @returns {Promise<Workflow>} - Created workflow instance
   */
  static async create(workflowData) {
    const { id, user_id, name, description, nodes, connections, is_active } = workflowData;

    const { data, error } = await supabase
      .from('workflows')
      .insert([{
        id,
        user_id,
        name,
        description: description || '',
        nodes: nodes || [],
        connections: connections || [],
        is_active: is_active !== undefined ? is_active : false,
      }])
      .select()
      .single();

    if (error) {
      console.error('Workflow.create error:', error);
      throw error;
    }

    return new Workflow(data);
  }

  /**
   * Save workflow changes to database
   * @returns {Promise<boolean>} - True if workflow was updated
   */
  async save() {
    const { data, error } = await supabase
      .from('workflows')
      .update({
        name: this.name,
        description: this.description,
        nodes: this.nodes,
        connections: this.connections,
        is_active: this.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', this.id)
      .select();

    if (error) {
      console.error('Workflow.save error:', error);
      throw error;
    }

    return true;
  }

  /**
   * Delete workflow from database
   * @returns {Promise<boolean>} - True if workflow was deleted
   */
  async delete() {
    const { error } = await supabase
      .from('workflows')
      .delete()
      .eq('id', this.id);

    if (error) {
      console.error('Workflow.delete error:', error);
      return false;
    }
    return true;
  }

  /**
   * Get all executions for this workflow
   * @returns {Promise<array>} - Array of execution records
   */
  async getExecutions() {
    const { data, error } = await supabase
      .from('executions')
      .select('*')
      .eq('workflow_id', this.id)
      .order('started_at', { ascending: false });

    if (error) {
      console.error('Workflow.getExecutions error:', error);
      return [];
    }

    return data.map(row => ({
      ...row,
      logs: typeof row.logs === 'string' ? JSON.parse(row.logs) : row.logs || [],
    }));
  }

  toJSON() {
    return {
      id: this.id,
      user_id: this.user_id,
      name: this.name,
      description: this.description,
      nodes: this.nodes,
      connections: this.connections,
      is_active: this.is_active,
      created_at: this.created_at,
      updated_at: this.updated_at,
    };
  }
}

module.exports = Workflow;