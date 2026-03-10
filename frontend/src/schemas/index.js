/**
 * Node Schema Module - Main Entry Point
 * Provides backward-compatible API for accessing node schemas
 */

import { loadAllSchemas } from './registry';

// Re-export COMMON_FIELDS for direct access
export { COMMON_FIELDS } from './common-fields';

/**
 * Main node schemas object
 * Contains all registered node schemas keyed by node type
 */
const NODE_SCHEMAS = loadAllSchemas();

export { NODE_SCHEMAS };

/**
 * Get schema for a specific node type
 * @param {string} nodeType - The node type identifier (e.g., 'http-request')
 * @returns {Object|null} The node schema object, or null if not found
 */
export function getNodeSchema(nodeType) {
  return NODE_SCHEMAS[nodeType] || null;
}

/**
 * Get all registered node schemas
 * @returns {Object} Object containing all node schemas keyed by type
 */
export function getAllNodeSchemas() {
  return NODE_SCHEMAS;
}

/**
 * Check if a node type has an error output port
 * @param {string} nodeType - The node type identifier
 * @returns {boolean} True if the node has an error port, false otherwise
 */
export function hasErrorPort(nodeType) {
  const schema = NODE_SCHEMAS[nodeType];
  return schema ? schema.hasErrorPort : false;
}

/**
 * Get the category of a node type
 * @param {string} nodeType - The node type identifier
 * @returns {string} The node category, or 'utilities' as default
 */
export function getNodeCategory(nodeType) {
  const schema = NODE_SCHEMAS[nodeType];
  return schema ? schema.category : 'utilities';
}
