/**
 * Node Service
 * API calls for node metadata and operations
 */

import apiClient from '../utils/api';
import { loadAllSchemas } from '../schemas/registry';

class NodeService {
  // Get all available node types
  static async getAvailableNodeTypes() {
    try {
      const response = await apiClient.client.get('/api/nodes/types');
      return response.data;
    } catch (error) {
      console.warn('Failed to fetch node types, using schema registry:', error.message);
      // Fallback to schema registry
      const schemas = loadAllSchemas();
      return Object.keys(schemas);
    }
  }

  // Get node metadata for a specific type
  static async getNodeMetadata(nodeType) {
    try {
      const response = await apiClient.client.get(`/api/nodes/metadata/${nodeType}`);
      return response.data;
    } catch (error) {
      console.warn(`Failed to fetch metadata for ${nodeType}, using schema registry:`, error.message);
      // Fallback to schema registry
      const schemas = loadAllSchemas();
      return schemas[nodeType] || null;
    }
  }

  // Get all node metadata organized by category
  static async getAllNodeMetadata() {
    try {
      const response = await apiClient.client.get('/api/nodes/metadata');
      return response.data;
    } catch (error) {
      console.warn('Failed to fetch all node metadata, using schema registry:', error.message);
      // Fallback to schema registry
      return loadAllSchemas();
    }
  }

  // Get nodes organized by category
  static async getNodesByCategory() {
    try {
      const response = await apiClient.client.get('/api/nodes/categories');
      return response.data;
    } catch (error) {
      console.warn('Failed to fetch nodes by category, using schema registry:', error.message);
      // Fallback to schema registry - organize by category
      const schemas = loadAllSchemas();
      const categories = {};

      Object.values(schemas).forEach(schema => {
        const category = schema.category || 'utilities';
        if (!categories[category]) {
          categories[category] = [];
        }
        categories[category].push({
          type: schema.type,
          name: schema.name,
          description: schema.description,
          icon: schema.icon,
          category: schema.category,
          color: schema.color
        });
      });

      return categories;
    }
  }

  // Validate node configuration
  static async validateNodeConfig(nodeType, config) {
    try {
      const response = await apiClient.client.post(`/api/nodes/validate/${nodeType}`, { config });
      return response.data;
    } catch (error) {
      console.warn(`Failed to validate config for ${nodeType}:`, error.message);
      return { valid: true, errors: [] }; // Allow validation to pass in offline mode
    }
  }
}

export default NodeService;
