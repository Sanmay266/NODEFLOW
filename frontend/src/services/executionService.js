/**
 * Execution Service
 * 
 * Handles execution of upstream nodes and manages execution context updates.
 * 
 * Requirements: 2.1, 2.2
 */

import { api } from '../utils/api';
import { getTopologicalOrder, getUpstreamNodes } from '../utils/workflowGraph';

/**
 * Execute all upstream nodes for a target node
 * 
 * @param {Object} params - Execution parameters
 * @param {string} params.workflowId - The workflow ID
 * @param {string} params.targetNodeId - The node to execute up to (exclusive)
 * @param {Array} params.nodes - All nodes in the workflow
 * @param {Array} params.connections - All connections in the workflow
 * @param {Function} params.onNodeComplete - Callback when a node completes
 * @param {Function} params.onError - Callback when an error occurs
 * @returns {Promise<Object>} - Execution results with node outputs
 */
export async function executeUpstreamNodes({
  workflowId,
  targetNodeId,
  nodes,
  connections,
  onNodeComplete,
  onError
}) {
  try {
    // Get nodes in topological order up to target
    const executionOrder = getTopologicalOrder(targetNodeId, nodes, connections);

    if (executionOrder.length === 0) {
      return {
        success: true,
        nodeOutputs: {},
        message: 'No upstream nodes to execute'
      };
    }

    // Call the API to execute upstream nodes
    // Pass current nodes/connections to support unsaved changes
    const result = await api.workflows.executeUpstream(
      workflowId,
      targetNodeId,
      executionOrder,
      {
        nodes,
        connections
      }
    );

    // Process results and call callbacks
    if (result.nodeResults) {
      const nodeOutputs = {};

      for (const [nodeId, nodeResult] of Object.entries(result.nodeResults)) {
        nodeOutputs[nodeId] = {
          data: nodeResult.data,
          status: nodeResult.success ? 'success' : 'error',
          error: nodeResult.error,
          executedAt: nodeResult.executedAt || new Date().toISOString()
        };

        // Call completion callback for each node
        if (onNodeComplete) {
          onNodeComplete(nodeId, nodeOutputs[nodeId]);
        }
      }

      return {
        success: result.success,
        nodeOutputs,
        executionId: result.executionId
      };
    }

    return result;
  } catch (error) {
    if (onError) {
      onError(error);
    }
    throw error;
  }
}

/**
 * Get upstream node data for display in InputDataPanel
 * 
 * @param {string} nodeId - The target node ID
 * @param {Array} nodes - All nodes in the workflow
 * @param {Array} connections - All connections in the workflow
 * @param {Object} executionContext - Current execution context with node outputs
 * @param {Object} mockInputs - Mock data for nodes (takes precedence)
 * @returns {Array} - Array of upstream node data for display
 */
export function getUpstreamNodeData(nodeId, nodes, connections, executionContext, mockInputs) {
  const upstreamNodes = getUpstreamNodes(nodeId, nodes, connections);

  return upstreamNodes.map(upstreamNode => {
    // Check for mock data first (mock data takes precedence) - Requirements 3.2
    const mockData = mockInputs?.[upstreamNode.nodeId];
    const executionData = executionContext?.nodeOutputs?.[upstreamNode.nodeId];

    return {
      ...upstreamNode,
      outputData: mockData !== undefined ? mockData : executionData?.data ?? null,
      hasExecuted: mockData !== undefined || !!executionData,
      executedAt: executionData?.executedAt,
      isMockData: mockData !== undefined
    };
  });
}

/**
 * Check if a node is a trigger node (has no upstream connections)
 * 
 * @param {string} nodeId - The node ID to check
 * @param {Array} connections - All connections in the workflow
 * @returns {boolean} - True if the node is a trigger node
 */
export function isTriggerNode(nodeId, connections) {
  return !connections.some(conn => conn.target === nodeId);
}

const executionServiceExports = {
  executeUpstreamNodes,
  getUpstreamNodeData,
  isTriggerNode
};

export default executionServiceExports;
