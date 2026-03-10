/**
 * OutputTab Component
 * Displays executed nodes with their input/output data
 * 
 * Features:
 * - Node list sidebar with status indicators (pending/running/success/error)
 * - Execution time per node
 * - Selected node highlighting
 * - Robust data viewer with multiple view modes
 * - Node click to highlight on canvas
 * - Error display for failed nodes
 * - Dynamic formatting based on data structure
 * 
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 6.2, 6.3, 7.1, 7.2
 */

import React, { useState, useCallback } from 'react';
import {
  Clock,
  CheckCircle,
  XCircle,
  Loader,
  Circle,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import DataViewer from './DataViewer';

/**
 * Status icon component for node execution status
 * @param {string} status - Node status: 'pending' | 'running' | 'success' | 'error'
 */
const StatusIcon = ({ status }) => {
  switch (status) {
    case 'success':
      return <CheckCircle size={16} className="text-green-500" />;
    case 'error':
      return <XCircle size={16} className="text-red-500" />;
    case 'running':
      return <Loader size={16} className="text-blue-500 animate-spin" />;
    case 'pending':
    default:
      return <Circle size={16} className="text-gray-300" />;
  }
};

/**
 * Formats execution time in a human-readable format
 * @param {number} ms - Execution time in milliseconds
 * @returns {string} - Formatted time string
 */
export const formatExecutionTime = (ms) => {
  if (ms === undefined || ms === null || ms < 0) return '-';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = ((ms % 60000) / 1000).toFixed(1);
  return `${minutes}m ${seconds}s`;
};

/**
 * Node list item component
 */
const NodeListItem = ({ node, isSelected, onClick, onHighlight }) => {
  const handleClick = () => {
    onClick(node.nodeId);
  };

  const handleHighlightClick = (e) => {
    e.stopPropagation();
    onHighlight(node.nodeId);
  };

  return (
    <div
      onClick={handleClick}
      className={`
        flex items-center gap-2 px-3 py-2 cursor-pointer
        border-b border-gray-100 transition-colors
        ${isSelected
          ? 'bg-blue-50 border-l-2 border-l-blue-500'
          : 'hover:bg-gray-50 border-l-2 border-l-transparent'}
      `}
    >
      <StatusIcon status={node.status} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`
            text-sm font-medium truncate
            ${isSelected ? 'text-blue-700' : 'text-gray-700'}
          `}>
            {node.nodeName || node.nodeId}
          </span>
          {node.status === 'error' && (
            <AlertTriangle size={12} className="text-red-500 flex-shrink-0" />
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span className="truncate">{node.nodeType}</span>
          {node.executionTime !== undefined && (
            <>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock size={10} />
                {formatExecutionTime(node.executionTime)}
              </span>
            </>
          )}
        </div>
      </div>

      <button
        onClick={handleHighlightClick}
        className="p-1 hover:bg-gray-200 rounded opacity-0 group-hover:opacity-100 transition-opacity"
        title="Highlight on canvas"
      >
        <ExternalLink size={14} className="text-gray-400" />
      </button>
    </div>
  );
};

/**
 * Node data display component showing input/output and errors
 */
const NodeDataDisplay = ({ node, onNodeHighlight, searchQuery }) => {
  if (!node) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        Select a node to view its data
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {/* Node header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium text-gray-800">
            {node.nodeName || node.nodeId}
          </h3>
          <p className="text-sm text-gray-500">{node.nodeType}</p>
        </div>
        <button
          onClick={() => onNodeHighlight(node.nodeId)}
          className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
        >
          <ExternalLink size={12} />
          Go to node
        </button>
      </div>

      {/* Execution info */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-1">
          <StatusIcon status={node.status} />
          <span className="capitalize">{node.status}</span>
        </div>
        {node.executionTime !== undefined && (
          <div className="flex items-center gap-1 text-gray-500">
            <Clock size={14} />
            {formatExecutionTime(node.executionTime)}
          </div>
        )}
        {node.startedAt && (
          <span className="text-gray-400 text-xs">
            Started: {new Date(node.startedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* Error message for failed nodes - Requirements 3.6 */}
      {node.status === 'error' && node.error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <XCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-700">Error</p>
              <p className="text-sm text-red-600 mt-1">{node.error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Input data - Requirements 8.4: Search within JSON keys and values */}
      <div>
        <DataViewer
          data={node.inputs}
          title="Input"
          maxHeight={200}
          searchable={false}
          showStats={true}
          rootPrefix="$input"
          emptyMessage="No input data"
        />
      </div>

      {/* Output data - Requirements 8.4: Search within JSON keys and values */}
      <div>
        {node.outputs !== undefined && node.outputs !== null ? (
          <DataViewer
            data={node.outputs}
            title="Output"
            maxHeight={300}
            searchable={true}
            showStats={true}
            rootPrefix="$json"
            emptyMessage={
              node.status === 'running' ? 'Node is still executing...' :
              node.status === 'error' ? 'Node failed to execute' :
              node.status === 'pending' ? 'Node has not executed yet' :
              'No output data available'
            }
          />
        ) : (
          <div className="text-gray-400 text-sm p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-center gap-2">
              <Circle size={14} className="text-gray-300" />
              <span>
                No output data available
                {node.status === 'running' && ' (node is still executing)'}
                {node.status === 'error' && ' (node failed to execute)'}
                {node.status === 'pending' && ' (node has not executed yet)'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Main OutputTab component
 */
const OutputTab = ({
  nodes = [],
  executionStatus = {},
  onNodeHighlight,
  searchQuery = ''
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  // Merge execution status with node data
  const enrichedNodes = nodes.map(node => {
    const status = executionStatus[node.nodeId];
    
    // Normalize status: handle both 'completed' and 'success'
    let normalizedStatus = status?.status || node.status || 'pending';
    if (normalizedStatus === 'completed') normalizedStatus = 'success';
    if (normalizedStatus === 'failed') normalizedStatus = 'error';
    
    // Extract output data - handle various formats
    // Extract output data - use status.data if available, otherwise node.outputs
    let outputData = status?.data !== undefined ? status.data : node.outputs;

    
    // Extract input data from status or node
    let inputData = status?.inputs !== undefined ? status.inputs : node.inputs;
    
    return {
      ...node,
      status: normalizedStatus,
      // Merge execution data if available
      inputs: inputData,
      outputs: outputData,
      error: status?.error || node.error,
      executionTime: status?.executionTime,
      startedAt: status?.startedAt || status?.executedAt
    };
  });

  // Filter nodes based on search query
  const filteredNodes = searchQuery
    ? enrichedNodes.filter(node =>
      node.nodeName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      node.nodeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      node.nodeType?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    : enrichedNodes;

  const selectedNode = enrichedNodes.find(n => n.nodeId === selectedNodeId);

  const handleNodeSelect = useCallback((nodeId) => {
    setSelectedNodeId(nodeId);
  }, []);

  const handleNodeHighlight = useCallback((nodeId) => {
    if (onNodeHighlight) {
      onNodeHighlight(nodeId);
    }
  }, [onNodeHighlight]);

  if (nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm p-8">
        <div className="text-center">
          <Circle size={48} className="mx-auto mb-4 text-gray-300" />
          <p>No execution data available</p>
          <p className="text-xs mt-1">Run the workflow to see node outputs</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Node list sidebar - Requirements 3.1, 6.2, 6.3 */}
      <div className="w-64 border-r border-gray-200 overflow-y-auto flex-shrink-0">
        <div className="sticky top-0 bg-gray-50 px-3 py-2 border-b border-gray-200">
          <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Nodes ({filteredNodes.length})
          </span>
        </div>
        <div className="group">
          {filteredNodes.map(node => (
            <NodeListItem
              key={node.nodeId}
              node={node}
              isSelected={selectedNodeId === node.nodeId}
              onClick={handleNodeSelect}
              onHighlight={handleNodeHighlight}
            />
          ))}
        </div>
        {filteredNodes.length === 0 && searchQuery && (
          <div className="p-4 text-center text-gray-400 text-sm">
            No nodes match "{searchQuery}"
          </div>
        )}
      </div>

      {/* Node data display - Requirements 3.2, 3.3, 3.5, 3.6, 8.4 */}
      <div className="flex-1 overflow-y-auto">
        <NodeDataDisplay
          node={selectedNode}
          onNodeHighlight={handleNodeHighlight}
          searchQuery={searchQuery}
        />
      </div>
    </div>
  );
};

export default OutputTab;
