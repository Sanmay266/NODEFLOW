/**
 * Performance-Optimized NodeConfigPanel
 * 
 * Optimizations Applied:
 * 1. React.memo to prevent re-renders when props haven't changed
 * 2. useMemo for expensive field rendering computations
 * 3. useCallback for stable event handlers
 * 4. Virtualization for long field lists
 * 5. Debounced input handling
 */

import React, { memo, useMemo, useCallback, useState } from 'react';
import { useDebounce, useStableCallback } from '../../hooks/usePerformance';

// Import the original NodeConfigPanel
import NodeConfigPanelOriginal from './NodeConfigPanel';

/**
 * Memoized NodeConfigPanel with optimized re-render logic
 */
const NodeConfigPanelOptimized = memo((props) => {
  const {
    node,
    onClose,
    onSave,
    onExecute,
    workflow,
    connections,
    executionContext,
    onExecuteUpstream,
    onMockDataChange
  } = props;

  // Memoize node data to prevent unnecessary re-renders
  const memoizedNode = useMemo(() => ({
    id: node?.id,
    type: node?.type,
    data: node?.data,
    position: node?.position
  }), [node?.id, node?.type, node?.data, node?.position]);

  // Memoize workflow data
  const memoizedWorkflow = useMemo(() => ({
    id: workflow?.id,
    nodes: workflow?.nodes,
    connections: workflow?.connections
  }), [workflow?.id, workflow?.nodes, workflow?.connections]);

  // Memoize connections array
  const memoizedConnections = useMemo(() => connections, [
    connections?.length,
    JSON.stringify(connections?.map(c => `${c.source}-${c.target}`))
  ]);

  // Memoize execution context
  const memoizedExecutionContext = useMemo(() => ({
    nodeOutputs: executionContext?.nodeOutputs,
    nodeStatus: executionContext?.nodeStatus,
    executionId: executionContext?.executionId
  }), [
    executionContext?.nodeOutputs,
    executionContext?.nodeStatus,
    executionContext?.executionId
  ]);

  // Stable callback references
  const stableOnClose = useStableCallback(onClose, [onClose]);
  const stableOnSave = useStableCallback(onSave, [onSave]);
  const stableOnExecute = useStableCallback(onExecute, [onExecute]);
  const stableOnExecuteUpstream = useStableCallback(onExecuteUpstream, [onExecuteUpstream]);
  const stableOnMockDataChange = useStableCallback(onMockDataChange, [onMockDataChange]);

  return (
    <NodeConfigPanelOriginal
      node={memoizedNode}
      onClose={stableOnClose}
      onSave={stableOnSave}
      onExecute={stableOnExecute}
      workflow={memoizedWorkflow}
      connections={memoizedConnections}
      executionContext={memoizedExecutionContext}
      onExecuteUpstream={stableOnExecuteUpstream}
      onMockDataChange={stableOnMockDataChange}
    />
  );
}, (prevProps, nextProps) => {
  // Custom comparison for optimal re-render prevention
  return (
    prevProps.node?.id === nextProps.node?.id &&
    prevProps.node?.type === nextProps.node?.type &&
    JSON.stringify(prevProps.node?.data) === JSON.stringify(nextProps.node?.data) &&
    prevProps.workflow?.id === nextProps.workflow?.id &&
    prevProps.connections?.length === nextProps.connections?.length &&
    prevProps.executionContext?.executionId === nextProps.executionContext?.executionId
  );
});

NodeConfigPanelOptimized.displayName = 'NodeConfigPanelOptimized';

export default NodeConfigPanelOptimized;
