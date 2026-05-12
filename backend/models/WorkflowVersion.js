const supabase = require('../config/supabase');
const { v4: uuidv4 } = require('uuid');


/**
 * WorkflowVersion model class
 * Handles workflow version history, rollback, and diff capabilities
 */
class WorkflowVersion {
  constructor(data) {
    this.id = data.id;
    this.workflow_id = data.workflow_id;
    this.version_number = data.version_number;
    this.nodes = typeof data.nodes === 'string' ? JSON.parse(data.nodes) : data.nodes || [];
    this.connections = typeof data.connections === 'string' ? JSON.parse(data.connections) : data.connections || [];
    this.user_id = data.user_id;
    this.message = data.message || '';
    this.created_at = data.created_at;
  }

  /**
   * Create a new version for a workflow
   */
  static async createVersion(workflowId, nodes, connections, userId, message = '') {
    const maxRetries = 5;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const id = uuidv4();
      const versionNumber = await this.getNextVersionNumber(workflowId);

      const { data, error } = await supabase
        .from('workflow_versions')
        .insert([{
          id,
          workflow_id: workflowId,
          version_number: versionNumber,
          nodes: nodes || [],
          connections: connections || [],
          user_id: userId,
          message,
        }])
        .select()
        .single();

      if (!error) {
        return new WorkflowVersion(data);
      }

      const isVersionConflict = error.code === '23505'
        || error.message?.includes('workflow_versions_workflow_id_version_number_key');

      if (!isVersionConflict || attempt === maxRetries) {
        console.error('WorkflowVersion.createVersion error:', error);
        throw error;
      }

      await new Promise(resolve => setTimeout(resolve, attempt * 50));
    }

    throw new Error('Failed to create workflow version after retries');
  }


  /**
   * Get next version number for a workflow
   */
  static async getNextVersionNumber(workflowId) {
    const { data, error } = await supabase
      .from('workflow_versions')
      .select('version_number')
      .eq('workflow_id', workflowId)
      .order('version_number', { ascending: false })
      .limit(1);

    if (error) {
      console.error('WorkflowVersion.getNextVersionNumber error:', error);
      return 1;
    }

    return data.length > 0 ? data[0].version_number + 1 : 1;
  }

  /**
   * Get all versions for a workflow
   */
  static async getVersions(workflowId, limit = 50) {
    const { data, error } = await supabase
      .from('workflow_versions')
      .select('*')
      .eq('workflow_id', workflowId)
      .order('version_number', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('WorkflowVersion.getVersions error:', error);
      return [];
    }

    return data.map(row => new WorkflowVersion(row));
  }

  /**
   * Get a specific version by ID
   */
  static async findById(versionId) {
    const { data, error } = await supabase
      .from('workflow_versions')
      .select('*')
      .eq('id', versionId)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('WorkflowVersion.findById error:', error);
    }

    return data ? new WorkflowVersion(data) : null;
  }

  /**
   * Rollback workflow to a specific version
   */
  static async rollback(workflowId, versionId, userId) {
    const version = await this.findById(versionId);
    if (!version || version.workflow_id !== workflowId) {
      throw new Error('Version not found or does not belong to this workflow');
    }

    const Workflow = require('./Workflow');
    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    // Create a new version before rollback (to preserve current state)
    await this.createVersion(
      workflowId,
      workflow.nodes,
      workflow.connections,
      userId,
      `Auto-save before rollback to v${version.version_number}`,
    );

    // Update workflow with version data
    workflow.nodes = version.nodes;
    workflow.connections = version.connections;
    await workflow.save();

    // Create rollback version entry
    await this.createVersion(
      workflowId,
      version.nodes,
      version.connections,
      userId,
      `Rolled back to v${version.version_number}`,
    );

    return workflow;
  }

  /**
   * Compare two versions and return diff
   */
  static async diff(versionId1, versionId2) {
    const [v1, v2] = await Promise.all([
      this.findById(versionId1),
      this.findById(versionId2),
    ]);

    if (!v1 || !v2) {
      throw new Error('One or both versions not found');
    }

    return {
      version1: { id: v1.id, version_number: v1.version_number },
      version2: { id: v2.id, version_number: v2.version_number },
      nodes: {
        added: v2.nodes.filter(n2 => !v1.nodes.find(n1 => n1.id === n2.id)),
        removed: v1.nodes.filter(n1 => !v2.nodes.find(n2 => n2.id === n1.id)),
        modified: v2.nodes.filter(n2 => {
          const n1 = v1.nodes.find(n => n.id === n2.id);
          return n1 && JSON.stringify(n1) !== JSON.stringify(n2);
        }),
      },
      connections: {
        added: v2.connections.filter(c2 =>
          !v1.connections.find(c1 => c1.source === c2.source && c1.target === c2.target),
        ),
        removed: v1.connections.filter(c1 =>
          !v2.connections.find(c2 => c2.source === c1.source && c2.target === c1.target),
        ),
      },
    };
  }

  /**
   * Delete old versions (keep last N versions)
   */
  static async pruneVersions(workflowId, keepCount = 50) {
    const { data: versions } = await supabase
      .from('workflow_versions')
      .select('id')
      .eq('workflow_id', workflowId)
      .order('version_number', { ascending: false });

    if (versions && versions.length > keepCount) {
      const toDelete = versions.slice(keepCount).map(v => v.id);
      await supabase
        .from('workflow_versions')
        .delete()
        .in('id', toDelete);
    }
  }

  toJSON() {
    return {
      id: this.id,
      workflow_id: this.workflow_id,
      version_number: this.version_number,
      nodes: this.nodes,
      connections: this.connections,
      user_id: this.user_id,
      message: this.message,
      created_at: this.created_at,
    };
  }
}

module.exports = WorkflowVersion;
