/**
 * WorkflowImportExportService - Import/Export workflows as JSON/YAML
 * Handles validation, ID regeneration, and format conversion
 */

const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../utils/securityUtils');

// Optional YAML support - gracefully handle if not installed
let yaml = null;
try {
  yaml = require('js-yaml');
} catch (e) {
  console.warn('js-yaml not installed. YAML import/export will be disabled.');
}

const EXPORT_VERSION = '1.0';

class WorkflowImportExportService {
  constructor() {
    this.logger = new SecureLogger('WorkflowImportExportService');
  }

  /**
   * Export workflow to JSON format
   */
  exportToJSON(workflow, options = {}) {
    const { includeMetadata = true, pretty = true } = options;

    const exportData = {
      exportVersion: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      workflow: {
        name: workflow.name,
        description: workflow.description || '',
        nodes: this.sanitizeNodes(workflow.nodes || []),
        connections: workflow.connections || [],
      },
    };

    if (includeMetadata) {
      exportData.metadata = {
        originalId: workflow.id,
        nodeCount: (workflow.nodes || []).length,
        connectionCount: (workflow.connections || []).length,
      };
    }

    return pretty 
      ? JSON.stringify(exportData, null, 2) 
      : JSON.stringify(exportData);
  }

  /**
   * Export workflow to YAML format
   */
  exportToYAML(workflow, options = {}) {
    if (!yaml) {
      throw new Error('YAML support not available. Install js-yaml package.');
    }

    const { includeMetadata = true } = options;

    const exportData = {
      exportVersion: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      workflow: {
        name: workflow.name,
        description: workflow.description || '',
        nodes: this.sanitizeNodes(workflow.nodes || []),
        connections: workflow.connections || [],
      },
    };

    if (includeMetadata) {
      exportData.metadata = {
        originalId: workflow.id,
        nodeCount: (workflow.nodes || []).length,
        connectionCount: (workflow.connections || []).length,
      };
    }

    return yaml.dump(exportData, { indent: 2, lineWidth: -1 });
  }

  /**
   * Sanitize nodes for export (remove sensitive data)
   */
  sanitizeNodes(nodes) {
    return nodes.map(node => {
      const sanitized = { ...node };
      
      // Remove credential IDs (user must re-configure)
      if (sanitized.data) {
        sanitized.data = { ...sanitized.data };
        delete sanitized.data.credentialId;
        
        // Remove any sensitive config values
        if (sanitized.data.config) {
          sanitized.data.config = { ...sanitized.data.config };
          delete sanitized.data.config.apiKey;
          delete sanitized.data.config.password;
          delete sanitized.data.config.secret;
          delete sanitized.data.config.token;
        }
      }
      
      return sanitized;
    });
  }


  /**
   * Import workflow from JSON string
   */
  importFromJSON(jsonString, userId) {
    let data;
    try {
      data = JSON.parse(jsonString);
    } catch (e) {
      throw new Error('Invalid JSON format');
    }

    return this.processImport(data, userId);
  }

  /**
   * Import workflow from YAML string
   */
  importFromYAML(yamlString, userId) {
    if (!yaml) {
      throw new Error('YAML support not available. Install js-yaml package.');
    }

    let data;
    try {
      data = yaml.load(yamlString);
    } catch (e) {
      throw new Error('Invalid YAML format');
    }

    return this.processImport(data, userId);
  }

  /**
   * Process imported data
   */
  processImport(data, userId) {
    // Validate structure
    const validation = this.validateImportData(data);
    if (!validation.valid) {
      throw new Error(`Import validation failed: ${validation.errors.join(', ')}`);
    }

    const workflow = data.workflow;

    // Regenerate all IDs
    const idMap = new Map();
    const newNodes = workflow.nodes.map(node => {
      const newId = uuidv4();
      idMap.set(node.id, newId);
      return {
        ...node,
        id: newId,
      };
    });

    // Update connection references
    const newConnections = workflow.connections.map(conn => ({
      ...conn,
      source: idMap.get(conn.source) || conn.source,
      target: idMap.get(conn.target) || conn.target,
    }));

    return {
      id: uuidv4(),
      user_id: userId,
      name: workflow.name || 'Imported Workflow',
      description: workflow.description || '',
      nodes: newNodes,
      connections: newConnections,
      importedFrom: data.metadata?.originalId || null,
      importedAt: new Date().toISOString(),
    };
  }

  /**
   * Validate import data structure
   */
  validateImportData(data) {
    const errors = [];

    if (!data) {
      errors.push('No data provided');
      return { valid: false, errors };
    }

    if (!data.workflow) {
      errors.push('Missing workflow object');
      return { valid: false, errors };
    }

    const workflow = data.workflow;

    if (!workflow.name || typeof workflow.name !== 'string') {
      errors.push('Invalid or missing workflow name');
    }

    if (!Array.isArray(workflow.nodes)) {
      errors.push('Nodes must be an array');
    } else {
      workflow.nodes.forEach((node, index) => {
        if (!node.id) errors.push(`Node at index ${index} missing id`);
        if (!node.type) errors.push(`Node at index ${index} missing type`);
        if (!node.position) errors.push(`Node at index ${index} missing position`);
      });
    }

    if (!Array.isArray(workflow.connections)) {
      errors.push('Connections must be an array');
    } else {
      workflow.connections.forEach((conn, index) => {
        if (!conn.source) errors.push(`Connection at index ${index} missing source`);
        if (!conn.target) errors.push(`Connection at index ${index} missing target`);
      });
    }

    // Note: We no longer reject unknown node types since NodeFactory supports GenericNode fallback
    // This allows users to import workflows with custom node types

    return { valid: errors.length === 0, errors };
  }

  /**
   * Get list of known node types (for reference, not validation)
   */
  getKnownNodeTypes() {
    // Get from NodeFactory for accurate list
    try {
      const NodeFactory = require('./NodeFactory');
      return NodeFactory.getAvailableNodeTypes();
    } catch {
      // Fallback list
      return [
        'manual-trigger', 'schedule-trigger', 'webhook-trigger',
        'http-request', 'if-else', 'switch', 'merge', 'loop', 'wait',
        'telegram', 'whatsapp', 'google-sheets', 'gmail', 
        'google-drive', 'google-calendar',
      ];
    }
  }

  /**
   * Clone a workflow with new IDs
   */
  cloneWorkflow(workflow, userId, newName = null) {
    const idMap = new Map();
    
    // Generate new IDs for all nodes
    const newNodes = (workflow.nodes || []).map(node => {
      const newId = uuidv4();
      idMap.set(node.id, newId);
      return {
        ...node,
        id: newId,
        data: {
          ...node.data,
          credentialId: undefined, // Remove credential references
        },
      };
    });

    // Update connection references
    const newConnections = (workflow.connections || []).map(conn => ({
      ...conn,
      source: idMap.get(conn.source) || conn.source,
      target: idMap.get(conn.target) || conn.target,
    }));

    return {
      id: uuidv4(),
      user_id: userId,
      name: newName || `${workflow.name} (Copy)`,
      description: workflow.description || '',
      nodes: newNodes,
      connections: newConnections,
      clonedFrom: workflow.id,
      created_at: new Date().toISOString(),
    };
  }
}

// Singleton instance
module.exports = new WorkflowImportExportService();
