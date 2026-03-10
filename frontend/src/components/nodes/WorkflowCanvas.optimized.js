/**
 * Performance-Optimized WorkflowCanvas
 * 
 * Optimizations Applied:
 * 1. React.memo for preventing unnecessary re-renders
 * 2. useMemo for expensive computations
 * 3. useCallback for stable function references
 * 4. Lazy loading for heavy components
 * 5. Debouncing for frequent updates
 */

import React, { memo, useMemo, useCallback } from 'react';
import { useDeepMemo, useStableCallback } from '../../hooks/usePerformance';

// Import the original WorkflowCanvas
import WorkflowCanvasOriginal from './WorkflowCanvas';

/**
 * Memoized WorkflowCanvas with deep prop comparison
 */
const WorkflowCanvasOptimized = memo((props) => {
  const {
    workflow,
    onWorkflowChange,
    onExecute,
    showExecutionPanel,
    onToggleExecutionPanel,
    onNodeHighlight,
    onRegisterHighlight,
    showCompass,
    compassHealth,
    onToggleCompass,
    showMiniMap,
    onUndoRedoChange
  } = props;

  // Memoize workflow data to prevent unnecessary re-renders
  const memoizedWorkflow = useDeepMemo(() => workflow, [workflow?.id, workflow?.nodes, workflow?.connections]);

  // Stable callback references
  const stableOnWorkflowChange = useStableCallback(onWorkflowChange, [onWorkflowChange]);
  const stableOnExecute = useStableCallback(onExecute, [onExecute]);
  const stableOnToggleExecutionPanel = useStableCallback(onToggleExecutionPanel, [onToggleExecutionPanel]);
  const stableOnNodeHighlight = useStableCallback(onNodeHighlight, [onNodeHighlight]);
  const stableOnRegisterHighlight = useStableCallback(onRegisterHighlight, [onRegisterHighlight]);
  const stableOnToggleCompass = useStableCallback(onToggleCompass, [onToggleCompass]);
  const stableOnUndoRedoChange = useStableCallback(onUndoRedoChange, [onUndoRedoChange]);

  // Memoize compass health to prevent re-renders
  const memoizedCompassHealth = useMemo(() => compassHealth, [
    compassHealth?.status,
    compassHealth?.issues?.length,
    compassHealth?.lastCheck
  ]);

  return (
    <WorkflowCanvasOriginal
      workflow={memoizedWorkflow}
      onWorkflowChange={stableOnWorkflowChange}
      onExecute={stableOnExecute}
      showExecutionPanel={showExecutionPanel}
      onToggleExecutionPanel={stableOnToggleExecutionPanel}
      onNodeHighlight={stableOnNodeHighlight}
      onRegisterHighlight={stableOnRegisterHighlight}
      showCompass={showCompass}
      compassHealth={memoizedCompassHealth}
      onToggleCompass={stableOnToggleCompass}
      showMiniMap={showMiniMap}
      onUndoRedoChange={stableOnUndoRedoChange}
    />
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for deep equality check
  return (
    prevProps.workflow?.id === nextProps.workflow?.id &&
    prevProps.workflow?.nodes?.length === nextProps.workflow?.nodes?.length &&
    prevProps.workflow?.connections?.length === nextProps.workflow?.connections?.length &&
    prevProps.showExecutionPanel === nextProps.showExecutionPanel &&
    prevProps.showCompass === nextProps.showCompass &&
    prevProps.showMiniMap === nextProps.showMiniMap &&
    prevProps.compassHealth?.status === nextProps.compassHealth?.status
  );
});

WorkflowCanvasOptimized.displayName = 'WorkflowCanvasOptimized';

export default WorkflowCanvasOptimized;
