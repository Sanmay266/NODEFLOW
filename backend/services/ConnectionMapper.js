/**
 * ConnectionMapper - Maps visual ReactFlow connections to executable data flow
 * Builds dependency graphs and determines execution order
 */

const { SecureLogger } = require('../utils/securityUtils');

class ConnectionMapper {
  constructor() {
    this.logger = new SecureLogger('ConnectionMapper');
  }

  /**
   * Build execution graph from workflow nodes and connections
   * @param {Array} nodes - Workflow nodes
   * @param {Array} connections - ReactFlow connections
   * @returns {Object} Execution graph with dependencies and order
   */
  buildExecutionGraph(nodes, connections) {
    this.logger.log('Building execution graph', {
      nodeCount: nodes.length,
      connectionCount: connections.length,
    });

    // Create node map for quick lookup
    const nodeMap = new Map();
    nodes.forEach(node => {
      nodeMap.set(node.id, {
        ...node,
        dependencies: [], // Nodes this node depends on
        dependents: [], // Nodes that depend on this node
        inputs: [], // Incoming connections
        outputs: [], // Outgoing connections
      });
    });

    // Process connections to build dependency graph
    connections.forEach(connection => {
      const sourceNode = nodeMap.get(connection.source);
      const targetNode = nodeMap.get(connection.target);

      if (sourceNode && targetNode) {
        // Add dependency relationship
        targetNode.dependencies.push(connection.source);
        sourceNode.dependents.push(connection.target);

        // Add connection details
        targetNode.inputs.push({
          sourceNodeId: connection.source,
          sourceHandle: connection.sourceHandle || 'main',
          targetHandle: connection.targetHandle || 'main',
          connectionId: connection.id,
        });

        sourceNode.outputs.push({
          targetNodeId: connection.target,
          sourceHandle: connection.sourceHandle || 'main',
          targetHandle: connection.targetHandle || 'main',
          connectionId: connection.id,
        });
      }
    });

    // Find trigger nodes (nodes with no dependencies)
    const triggerNodes = Array.from(nodeMap.values())
      .filter(node => node.dependencies.length === 0)
      .map(node => node.id);

    // Calculate execution order using topological sort
    const executionOrder = this.topologicalSort(nodeMap);

    // Validate graph (check for cycles)
    const validation = this.validateGraph(nodeMap, executionOrder);

    const graph = {
      nodes: Object.fromEntries(nodeMap),
      triggerNodes,
      executionOrder,
      validation,
      stats: {
        totalNodes: nodes.length,
        totalConnections: connections.length,
        triggerNodes: triggerNodes.length,
        maxDepth: this.calculateMaxDepth(nodeMap, triggerNodes),
      },
    };

    this.logger.log('Execution graph built', graph.stats);

    return graph;
  }

  /**
   * Topological sort to determine execution order
   * @param {Map} nodeMap - Map of nodes with dependencies
   * @returns {Array} Ordered array of node IDs
   */
  topologicalSort(nodeMap) {
    const visited = new Set();
    const visiting = new Set();
    const order = [];

    const visit = (nodeId) => {
      if (visiting.has(nodeId)) {
        throw new Error(`Circular dependency detected involving node: ${nodeId}`);
      }
      
      if (visited.has(nodeId)) {
        return;
      }

      visiting.add(nodeId);
      
      const node = nodeMap.get(nodeId);
      if (node) {
        // Visit all dependencies first
        node.dependencies.forEach(depId => {
          visit(depId);
        });
      }

      visiting.delete(nodeId);
      visited.add(nodeId);
      order.push(nodeId);
    };

    // Visit all nodes
    Array.from(nodeMap.keys()).forEach(nodeId => {
      if (!visited.has(nodeId)) {
        visit(nodeId);
      }
    });

    return order;
  }

  /**
   * Validate the execution graph
   * @param {Map} nodeMap - Map of nodes
   * @param {Array} executionOrder - Calculated execution order
   * @returns {Object} Validation results
   */
  validateGraph(nodeMap, executionOrder) {
    const validation = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check for orphaned nodes
    const orphanedNodes = Array.from(nodeMap.values())
      .filter(node => node.dependencies.length === 0 && node.dependents.length === 0 && !this.isTriggerNode(node))
      .map(node => node.id);

    if (orphanedNodes.length > 0) {
      validation.warnings.push({
        type: 'orphaned_nodes',
        message: `Found ${orphanedNodes.length} orphaned nodes`,
        nodes: orphanedNodes,
      });
    }

    // Check for nodes with no outputs (potential dead ends)
    const deadEndNodes = Array.from(nodeMap.values())
      .filter(node => node.dependents.length === 0 && !this.isOutputNode(node))
      .map(node => node.id);

    if (deadEndNodes.length > 0) {
      validation.warnings.push({
        type: 'dead_end_nodes',
        message: `Found ${deadEndNodes.length} nodes with no outputs`,
        nodes: deadEndNodes,
      });
    }

    // Validate execution order completeness
    if (executionOrder.length !== nodeMap.size) {
      validation.isValid = false;
      validation.errors.push({
        type: 'incomplete_execution_order',
        message: `Execution order missing nodes: expected ${nodeMap.size}, got ${executionOrder.length}`,
      });
    }

    return validation;
  }

  /**
   * Calculate maximum depth of the workflow
   * @param {Map} nodeMap - Map of nodes
   * @param {Array} triggerNodes - Trigger node IDs
   * @returns {number} Maximum depth
   */
  calculateMaxDepth(nodeMap, triggerNodes) {
    const depths = new Map();
    
    const calculateDepth = (nodeId, visited = new Set()) => {
      if (visited.has(nodeId)) {
        return 0; // Circular reference, return 0
      }
      
      if (depths.has(nodeId)) {
        return depths.get(nodeId);
      }

      visited.add(nodeId);
      const node = nodeMap.get(nodeId);
      
      if (!node || node.dependencies.length === 0) {
        depths.set(nodeId, 0);
        visited.delete(nodeId);
        return 0;
      }

      const maxDepDepth = Math.max(
        ...node.dependencies.map(depId => calculateDepth(depId, visited)),
      );
      
      const depth = maxDepDepth + 1;
      depths.set(nodeId, depth);
      visited.delete(nodeId);
      
      return depth;
    };

    // Calculate depth for all nodes
    Array.from(nodeMap.keys()).forEach(nodeId => {
      calculateDepth(nodeId);
    });

    return Math.max(...Array.from(depths.values()), 0);
  }

  /**
   * Get nodes that can be executed in parallel at each level
   * @param {Object} executionGraph - Built execution graph
   * @returns {Array} Array of arrays, each containing nodes that can run in parallel
   */
  getParallelExecutionLevels(executionGraph) {
    const levels = [];
    const processed = new Set();
    const nodeMap = executionGraph.nodes;

    while (processed.size < Object.keys(nodeMap).length) {
      const currentLevel = [];
      
      // Find nodes that can be executed (all dependencies processed)
      Object.values(nodeMap).forEach(node => {
        if (!processed.has(node.id)) {
          const canExecute = node.dependencies.every(depId => processed.has(depId));
          if (canExecute) {
            currentLevel.push(node.id);
          }
        }
      });

      if (currentLevel.length === 0) {
        // This shouldn't happen with a valid graph
        this.logger.error('No nodes can be executed in current level', {
          processed: Array.from(processed),
          remaining: Object.keys(nodeMap).filter(id => !processed.has(id)),
        });
        break;
      }

      levels.push(currentLevel);
      currentLevel.forEach(nodeId => processed.add(nodeId));
    }

    this.logger.log('Parallel execution levels calculated', {
      totalLevels: levels.length,
      levels: levels.map((level, index) => ({ level: index, nodes: level.length })),
    });

    return levels;
  }

  /**
   * Helper methods
   */
  isTriggerNode(node) {
    return node.type && node.type.includes('trigger');
  }

  isOutputNode(node) {
    // Define output node types that are expected to have no dependents
    const outputNodeTypes = ['email', 'webhook-response', 'file-write', 'database-insert'];
    return outputNodeTypes.some(type => node.type && node.type.includes(type));
  }

  /**
   * Get connection details for debugging
   * @param {Object} executionGraph - Built execution graph
   * @returns {Object} Connection analysis
   */
  analyzeConnections(executionGraph) {
    const analysis = {
      totalConnections: 0,
      connectionTypes: {},
      nodeConnectivity: {},
      handleUsage: {},
    };

    Object.values(executionGraph.nodes).forEach(node => {
      analysis.nodeConnectivity[node.id] = {
        inputs: node.inputs.length,
        outputs: node.outputs.length,
        dependencies: node.dependencies.length,
        dependents: node.dependents.length,
      };

      // Analyze input connections
      node.inputs.forEach(input => {
        analysis.totalConnections++;
        
        const connType = `${input.sourceHandle}->${input.targetHandle}`;
        analysis.connectionTypes[connType] = (analysis.connectionTypes[connType] || 0) + 1;
        
        analysis.handleUsage[input.sourceHandle] = (analysis.handleUsage[input.sourceHandle] || 0) + 1;
        analysis.handleUsage[input.targetHandle] = (analysis.handleUsage[input.targetHandle] || 0) + 1;
      });
    });

    return analysis;
  }
}

module.exports = ConnectionMapper;
