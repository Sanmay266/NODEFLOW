/**
 * Workflow Graph Utilities
 * Provides functions for analyzing workflow DAG structure including
 * upstream node detection and topological ordering.
 */

/**
 * Gets all upstream nodes connected to a given node
 * @param {string} nodeId - The target node ID
 * @param {Array} nodes - All nodes in the workflow
 * @param {Array} connections - All connections in the workflow (edges)
 * @returns {Array} Array of upstream node data with nodeId, nodeName, nodeType
 */
export function getUpstreamNodes(nodeId, nodes, connections) {
  if (!nodeId || !Array.isArray(nodes) || !Array.isArray(connections)) {
    return [];
  }

  // Find all connections where target is the given nodeId
  const upstreamConnections = connections.filter(conn => conn.target === nodeId);
  
  // Map to upstream node data
  const upstreamNodes = upstreamConnections
    .map(conn => {
      const node = nodes.find(n => n.id === conn.source);
      if (!node) return null;
      
      return {
        nodeId: node.id,
        nodeName: node.data?.name || node.type || node.id,
        nodeType: node.type
      };
    })
    .filter(Boolean);

  return upstreamNodes;
}

/**
 * Returns nodes in topological order for execution up to a target node
 * @param {string} targetNodeId - The node to execute up to
 * @param {Array} nodes - All nodes in the workflow
 * @param {Array} connections - All connections in the workflow
 * @returns {Array} Array of node IDs in execution order
 * @throws {Error} If a cycle is detected in the workflow
 */
export function getTopologicalOrder(targetNodeId, nodes, connections) {
  if (!targetNodeId || !Array.isArray(nodes) || !Array.isArray(connections)) {
    return [];
  }

  // First, find all nodes that are ancestors of the target node
  const relevantNodeIds = new Set();
  const queue = [targetNodeId];
  
  while (queue.length > 0) {
    const currentId = queue.shift();
    if (relevantNodeIds.has(currentId)) continue;
    relevantNodeIds.add(currentId);
    
    // Find all upstream nodes
    const upstreamIds = connections
      .filter(conn => conn.target === currentId)
      .map(conn => conn.source);
    
    queue.push(...upstreamIds);
  }

  // Build adjacency list for relevant nodes only
  const adjacencyList = new Map();
  const inDegree = new Map();
  
  for (const nodeId of relevantNodeIds) {
    adjacencyList.set(nodeId, []);
    inDegree.set(nodeId, 0);
  }

  // Populate adjacency list and in-degrees
  for (const conn of connections) {
    if (relevantNodeIds.has(conn.source) && relevantNodeIds.has(conn.target)) {
      adjacencyList.get(conn.source).push(conn.target);
      inDegree.set(conn.target, inDegree.get(conn.target) + 1);
    }
  }

  // Kahn's algorithm for topological sort
  const result = [];
  const zeroInDegree = [];

  for (const [nodeId, degree] of inDegree) {
    if (degree === 0) {
      zeroInDegree.push(nodeId);
    }
  }

  while (zeroInDegree.length > 0) {
    const current = zeroInDegree.shift();
    result.push(current);

    for (const neighbor of adjacencyList.get(current)) {
      inDegree.set(neighbor, inDegree.get(neighbor) - 1);
      if (inDegree.get(neighbor) === 0) {
        zeroInDegree.push(neighbor);
      }
    }
  }

  // Check for cycle - if result doesn't contain all relevant nodes, there's a cycle
  if (result.length !== relevantNodeIds.size) {
    throw new Error('Cycle detected in workflow graph');
  }

  // Exclude the target node itself from the result (we want nodes UP TO target)
  return result.filter(id => id !== targetNodeId);
}

/**
 * Generates an expression path for a field in the JSON data
 * @param {Array} path - Array of keys representing the path
 * @param {string} sourceNodeName - The upstream node name
 * @returns {string} Expression string like {{ $json.field.nested }}
 */
export function generateFieldPath(path, sourceNodeName) {
  if (!Array.isArray(path) || path.length === 0) {
    return `{{ $node["${sourceNodeName}"].json }}`;
  }

  const pathStr = path.map(key => {
    // Use bracket notation for keys with special characters or numbers
    if (/^\d+$/.test(key) || /[^a-zA-Z0-9_]/.test(key)) {
      return `["${key}"]`;
    }
    return `.${key}`;
  }).join('');

  return `{{ $node["${sourceNodeName}"].json${pathStr} }}`;
}

const workflowGraphExports = {
  getUpstreamNodes,
  getTopologicalOrder,
  generateFieldPath
};

export default workflowGraphExports;
