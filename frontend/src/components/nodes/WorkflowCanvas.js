/**
 * Modern Workflow Canvas with ReactFlow
 * Integrates the new node system with drag & drop functionality
 * 
 * Requirements: 1.1, 2.5 - Pass execution context to NodeConfigPanel
 */

import { useState, useCallback, useRef, useEffect, useLayoutEffect, lazy, Suspense, useMemo } from 'react';
import React from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
  ReactFlowProvider,
  MarkerType
} from 'reactflow';
import { AlertTriangle, Trash2, CheckCircle2 } from 'lucide-react';
import 'reactflow/dist/style.css';
import './WorkflowCanvas.css';
import { nodeTypes, DEFAULT_NODE_IO } from './NodeTypes';
import CustomEdge from './CustomEdge';
import ErrorBoundary from '../ErrorBoundary';
import { SkeletonNodePalette, SkeletonConfigPanel } from '../ui/Skeleton';
import { useExecutionContext } from '../../contexts/ExecutionContext';
import { NodeActionsProvider } from '../../contexts/NodeActionsContext';
import { executeUpstreamNodes } from '../../services/executionService';
import useKeyboardShortcuts from '../../hooks/useKeyboardShortcuts';
import useUndoRedo from '../../hooks/useUndoRedo';

// Lazy load heavy panel components
const NodePalette = lazy(() => import(/* webpackChunkName: "node-palette" */ './NodePalette'));
const NodeConfigPanel = lazy(() => import(/* webpackChunkName: "node-config" */ './NodeConfigPanel'));

// Skeleton loading fallbacks
const PaletteLoadingFallback = () => (
  <div className="w-80 bg-white border-l border-gray-200">
    <SkeletonNodePalette />
  </div>
);

const ConfigPanelLoadingFallback = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
    <div className="w-[900px] max-w-[95vw]">
      <SkeletonConfigPanel />
    </div>
  </div>
);

// Memoized ReactFlow canvas component to prevent re-renders when config panel opens/closes
const MemoizedReactFlowCanvas = React.memo(({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDrop,
  onDragOver,
  onNodeClick,
  onPaneClick,
  reactFlowProps,
  showMiniMap,
  isExecuting,
  reactFlowWrapperRef
}) => {
  return (
    <div ref={reactFlowWrapperRef} className={`react-flow-wrapper ${isExecuting ? 'executing-workflow' : ''}`} style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      height: '100%',
      width: '100%'
    }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        {...reactFlowProps}
      >
        <Background
          variant="dots"
          gap={20}
          size={1.5}
          color="#cbd5e1"
          style={{ backgroundColor: '#f8fafc' }}
        />
        <Controls />
        {showMiniMap && (
          <MiniMap
            nodeColor={(node) => {
              const colors = {
                triggers: '#10b981',
                actions: '#3b82f6',
                processors: '#f59e0b',
                'flow-control': '#8b5cf6',
                messaging: '#f97316',
                utilities: '#6b7280'
              };
              return colors[node.data?.category] || colors.utilities;
            }}
            nodeStrokeWidth={3}
            zoomable
            pannable
          />
        )}
      </ReactFlow>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison - only re-render when these specific props change
  // This prevents re-renders when selectedNode changes in parent
  if (prevProps.nodes !== nextProps.nodes) return false;
  if (prevProps.edges !== nextProps.edges) return false;
  if (prevProps.showMiniMap !== nextProps.showMiniMap) return false;
  if (prevProps.isExecuting !== nextProps.isExecuting) return false;
  // Callbacks are memoized, so reference equality is fine
  if (prevProps.onNodesChange !== nextProps.onNodesChange) return false;
  if (prevProps.onEdgesChange !== nextProps.onEdgesChange) return false;
  if (prevProps.onConnect !== nextProps.onConnect) return false;
  if (prevProps.onNodeClick !== nextProps.onNodeClick) return false;
  if (prevProps.onPaneClick !== nextProps.onPaneClick) return false;
  // Skip re-render
  return true;
});


// Helper function to infer category from node type
const inferCategory = (nodeType) => {
  if (nodeType.includes('trigger')) return 'triggers';
  if (['if-else', 'switch', 'loop', 'wait', 'merge'].includes(nodeType)) return 'flow-control';
  if (['slack', 'discord', 'telegram', 'whatsapp'].includes(nodeType)) return 'messaging';
  if (['google-sheets', 'gmail', 'google-drive', 'google-calendar', 'airtable', 'notion', 'github'].includes(nodeType)) return 'integrations';
  if (['json-transform', 'code', 'set', 'filter', 'split', 'aggregate'].includes(nodeType)) return 'processors';
  if (['http-request', 'database'].includes(nodeType)) return 'actions';
  return 'utilities';
};

// Helper function to ensure nodes have proper inputs/outputs
const ensureNodeHandles = (nodeType, metadata) => {
  // Use DEFAULT_NODE_IO from NodeTypes if available
  const defaultIO = DEFAULT_NODE_IO?.[nodeType];

  if (defaultIO) {
    return {
      inputs: metadata.inputs?.length > 0 ? metadata.inputs : defaultIO.inputs,
      outputs: metadata.outputs?.length > 0 ? metadata.outputs : defaultIO.outputs
    };
  }

  const defaultOutputs = [{ id: 'output', name: 'Output', type: 'any' }];

  // Triggers typically have no inputs, only outputs
  if (nodeType.includes('trigger')) {
    return {
      inputs: [],
      outputs: metadata.outputs || [{ id: 'trigger', name: 'Trigger Data', type: 'object' }]
    };
  }

  // Actions and processors typically have both inputs and outputs
  return {
    inputs: metadata.inputs || [{ id: 'input', name: 'Input', type: 'any' }],
    outputs: metadata.outputs || defaultOutputs
  };
};

const defaultEdgeOptions = {
  type: 'custom', // Use our custom edge type
  animated: false,
  style: {
    stroke: '#94a3b8', // Neutral gray (slate-400)
    strokeWidth: 2
  },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    color: '#94a3b8',
    width: 20,
    height: 20,
  },
};

// Custom edge types with delete functionality
const edgeTypes = {
  custom: CustomEdge,
};

const ModernWorkflowCanvas = ({
  workflow,
  onWorkflowChange,
  onExecute,
  showExecutionPanel = false,
  onToggleExecutionPanel,
  onNodeHighlight,
  onRegisterHighlight,
  showCompass = false,
  compassHealth,
  onToggleCompass,
  showMiniMap = true,
  onUndoRedoChange,
  onTogglePalette,
  onPaletteVisibilityChange
}) => {
  const [nodes, setNodes, onNodesChange] = useNodesState(workflow?.nodes || []);
  const [edges, setEdges, onEdgesChange] = useEdgesState(workflow?.connections || []);
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedNodes, setSelectedNodes] = useState([]);
  const [showPalette, setShowPalette] = useState(false); // Start hidden, open with + button
  const [copiedNodes, setCopiedNodes] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, type: '', title: '', message: '', onConfirm: null });
  const [showSaveToast, setShowSaveToast] = useState(false);
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, setCenter, getNode, zoomIn, zoomOut, fitView } = useReactFlow();

  // NOTE: We removed useDeferredValue for nodes/edges because it was causing
  // selection state to not update immediately when clicking nodes.
  // The deferred rendering was delaying the visual feedback of node selection.

  // Get execution context for node outputs - Requirements 1.1, 2.5
  const executionContext = useExecutionContext();

  // CRITICAL: Track if component is mounted to prevent state updates after unmount
  // This is the key fix for slow navigation - prevents async operations from updating unmounted component
  const isMountedRef = useRef(true);

  // Cleanup on unmount - use useLayoutEffect for synchronous cleanup before paint
  useLayoutEffect(() => {
    isMountedRef.current = true;
    return () => {
      // CRITICAL: Set to false IMMEDIATELY to stop all pending operations
      isMountedRef.current = false;
    };
  }, []);

  // CRITICAL: Use refs to always have access to current state (avoids stale closures)
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);

  // Keep refs in sync with state
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);

  // Track initial load to prevent circular updates
  const initialLoadRef = useRef(true);
  const workflowIdRef = useRef(workflow?.id);
  const isUndoRedoRef = useRef(false); // Track if we're in an undo/redo operation

  // Track the last workflow nodes/connections to detect external resets
  const lastWorkflowNodesRef = useRef(workflow?.nodes?.length || 0);
  const lastWorkflowConnectionsRef = useRef(workflow?.connections?.length || 0);

  // Undo/Redo functionality
  const {
    setState: setWorkflowState,
    undo: undoInternal,
    redo: redoInternal,
    canUndo,
    canRedo
  } = useUndoRedo(
    { nodes: workflow?.nodes || [], edges: workflow?.connections || [] },
    {
      debounceMs: 300, // Reduced from 500ms for faster response
      shouldSaveState: (state) => {
        // Don't save state during initial load, undo/redo operations, or if nodes/edges are empty
        return !initialLoadRef.current && !isUndoRedoRef.current && (state.nodes.length > 0 || state.edges.length > 0);
      }
    }
  );

  // Wrap undo/redo to ensure immediate state updates
  const undo = useCallback((event) => {
    // Prevent any default behavior and stop propagation
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    isUndoRedoRef.current = true; // Mark as undo/redo operation
    const previousState = undoInternal();
    if (previousState) {
      // Immediately update ReactFlow state
      setNodes(previousState.nodes);
      setEdges(previousState.edges);

      // Also notify parent immediately
      if (onWorkflowChange) {
        onWorkflowChange({
          ...workflow,
          nodes: previousState.nodes,
          connections: previousState.edges
        });
      }
    }
    // Reset flag immediately - no need for delay
    requestAnimationFrame(() => {
      isUndoRedoRef.current = false;
    });
  }, [undoInternal, setNodes, setEdges, onWorkflowChange, workflow]);

  const redo = useCallback((event) => {
    // Prevent any default behavior and stop propagation
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    isUndoRedoRef.current = true; // Mark as undo/redo operation
    const nextState = redoInternal();
    if (nextState) {
      // Immediately update ReactFlow state
      setNodes(nextState.nodes);
      setEdges(nextState.edges);

      // Also notify parent immediately
      if (onWorkflowChange) {
        onWorkflowChange({
          ...workflow,
          nodes: nextState.nodes,
          connections: nextState.edges
        });
      }
    }
    // Reset flag immediately - no need for delay
    requestAnimationFrame(() => {
      isUndoRedoRef.current = false;
    });
  }, [redoInternal, setNodes, setEdges, onWorkflowChange, workflow]);

  // Notify parent about undo/redo state changes - only when canUndo/canRedo actually changes
  const prevCanUndoRef = useRef(canUndo);
  const prevCanRedoRef = useRef(canRedo);
  useEffect(() => {
    // Only notify if the undo/redo availability actually changed
    if (prevCanUndoRef.current !== canUndo || prevCanRedoRef.current !== canRedo) {
      prevCanUndoRef.current = canUndo;
      prevCanRedoRef.current = canRedo;
      if (onUndoRedoChange) {
        onUndoRedoChange(undo, redo, canUndo, canRedo);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUndo, canRedo]);

  // Confirmation dialog helpers (defined early to avoid hoisting issues)
  const showConfirmDialog = useCallback((options) => {
    setConfirmDialog({
      isOpen: true,
      type: options.type || 'danger',
      title: options.title || 'Confirm Action',
      message: options.message || 'Are you sure?',
      details: options.details || '',
      confirmText: options.confirmText || 'Confirm',
      onConfirm: options.onConfirm || (() => { })
    });
  }, []);

  const hideConfirmDialog = useCallback(() => {
    setConfirmDialog(prev => ({ ...prev, isOpen: false }));
  }, []);

  const confirmAction = useCallback(() => {
    if (confirmDialog.onConfirm) {
      confirmDialog.onConfirm();
    }
    hideConfirmDialog();
  }, [confirmDialog, hideConfirmDialog]);

  // Node action handlers for hover buttons - USE REFS to avoid stale closures
  const handleRunSingleNode = useCallback(async (nodeId) => {
    console.log('[WorkflowCanvas] handleRunSingleNode called for:', nodeId);

    // Use ref to get current nodes (avoids stale closure)
    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;
    const node = currentNodes.find(n => n.id === nodeId);

    if (!node) {
      console.warn('[WorkflowCanvas] Node not found in ref:', nodeId, 'Available nodes:', currentNodes.map(n => n.id));
      return;
    }

    console.log('[WorkflowCanvas] Found node, starting execution');

    // Update node status to running
    setNodes(nds => nds.map(n =>
      n.id === nodeId ? { ...n, data: { ...n.data, status: 'running' } } : n
    ));

    const startTime = Date.now();

    try {
      const result = await executeUpstreamNodes({
        workflowId: workflow?.id,
        targetNodeId: nodeId,
        nodes: currentNodes,
        connections: currentEdges,
        executeTarget: true,
        onNodeComplete: (completedNodeId, output) => {
          // Skip updates if canvas is unmounting to avoid navigation lag
          if (!isMountedRef.current) return;

          if (executionContext?.setNodeOutput) {
            executionContext.setNodeOutput(
              completedNodeId,
              output.data,
              output.status,
              output.error
            );
          }
          setNodes(nds => nds.map(n =>
            n.id === completedNodeId ? {
              ...n,
              data: {
                ...n.data,
                status: output.status || 'success',
                executionTime: output.executionTime,
                outputCount: Array.isArray(output.data) ? output.data.length : 1
              }
            } : n
          ));
        },
        onError: (error) => {
          console.error('Node execution error:', error);
        }
      });

      const executionTime = Date.now() - startTime;

      if (isMountedRef.current) {
        setNodes(nds => nds.map(n =>
          n.id === nodeId ? {
            ...n,
            data: {
              ...n.data,
              status: 'success',
              executionTime,
              outputCount: result?.nodeOutputs?.[nodeId]
                ? (Array.isArray(result.nodeOutputs[nodeId].data) ? result.nodeOutputs[nodeId].data.length : 1)
                : undefined
            }
          } : n
        ));
      }

      if (result?.nodeOutputs && executionContext?.setNodeOutputs && isMountedRef.current) {
        executionContext.setNodeOutputs(result.nodeOutputs);
      }

      return result;
    } catch (error) {
      if (isMountedRef.current) {
        setNodes(nds => nds.map(n =>
          n.id === nodeId ? {
            ...n,
            data: {
              ...n.data,
              status: 'error',
              error: error.message
            }
          } : n
        ));
      }
      console.error('Node execution failed:', error);
      throw error;
    }
  }, [workflow?.id, executionContext, setNodes]);

  const handleEditSingleNode = useCallback((nodeId) => {
    console.log('[WorkflowCanvas] handleEditSingleNode called for:', nodeId);

    // Use ref to get current nodes
    const currentNodes = nodesRef.current;
    const node = currentNodes.find(n => n.id === nodeId);

    if (node) {
      console.log('[WorkflowCanvas] Found node, opening config panel');
      setSelectedNode(node);
    } else {
      console.warn('[WorkflowCanvas] Node not found in ref:', nodeId, 'Available nodes:', currentNodes.map(n => n.id));
    }
  }, []);

  const handleDuplicateSingleNode = useCallback((nodeId) => {
    console.log('[WorkflowCanvas] handleDuplicateSingleNode called for:', nodeId);

    // Use ref to get current nodes
    const currentNodes = nodesRef.current;
    const node = currentNodes.find(n => n.id === nodeId);

    if (!node) {
      console.warn('[WorkflowCanvas] Node not found in ref:', nodeId, 'Available nodes:', currentNodes.map(n => n.id));
      return;
    }

    console.log('[WorkflowCanvas] Duplicating node');
    const newNode = {
      ...node,
      id: `${node.type}-${Date.now()}`,
      position: {
        x: node.position.x + 50,
        y: node.position.y + 50
      },
      data: {
        ...node.data,
        name: `${node.data?.name || node.type} (copy)`,
        status: 'idle'
      },
      selected: false
    };

    setNodes(nds => [...nds, newNode]);
  }, [setNodes]);

  const handleDeleteSingleNode = useCallback((nodeId) => {
    console.log('[WorkflowCanvas] handleDeleteSingleNode called for:', nodeId);

    // Use ref to get current nodes
    const currentNodes = nodesRef.current;
    const nodeToDelete = currentNodes.find(n => n.id === nodeId);

    if (!nodeToDelete) {
      console.warn('[WorkflowCanvas] Node not found in ref:', nodeId, 'Available nodes:', currentNodes.map(n => n.id));
      return;
    }

    console.log('[WorkflowCanvas] Deleting node');
    setNodes(nds => nds.filter(n => n.id !== nodeId));
    setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));

    setSelectedNode(prev => prev?.id === nodeId ? null : prev);
    setSelectedNodes(prev => prev.filter(id => id !== nodeId));
  }, [setNodes, setEdges]);

  // Handle adding node from output handle (n8n-style + button)
  const [pendingConnection, setPendingConnection] = useState(null);

  const handleAddNodeFromHandle = useCallback((sourceNodeId, sourceHandleId) => {
    // Store the pending connection info
    setPendingConnection({ sourceNodeId, sourceHandleId });
    // Open the palette
    setShowPalette(true);
  }, []);

  // Handle edge (connection) deletion — uses refs to stay stable across renders
  const handleDeleteEdge = useCallback((edgeId) => {
    const currentEdges = edgesRef.current;
    const currentNodes = nodesRef.current;
    const newEdges = currentEdges.filter(e => e.id !== edgeId);
    setEdges(newEdges);
    setWorkflowState({ nodes: currentNodes, edges: newEdges }, true);
  }, [setEdges, setWorkflowState]);

  // Keyboard shortcut handlers — use refs to avoid re-creating on every state change
  const handleSave = useCallback(() => {
    if (onWorkflowChangeRef.current) {
      onWorkflowChangeRef.current({ ...workflowRef.current, nodes: nodesRef.current, connections: edgesRef.current });
    }
    setShowSaveToast(true);
    setTimeout(() => setShowSaveToast(false), 3000);
  }, []);

  const handleDeleteSelected = useCallback((selectedNodeIds) => {
    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;
    const nodesToDelete = currentNodes.filter(n => selectedNodeIds.includes(n.id));
    const nodeCount = nodesToDelete.length;
    const nodeNames = nodesToDelete.map(n => n.data?.name || n.type || n.id);

    const performDelete = () => {
      const newNodes = nodesRef.current.filter(n => !selectedNodeIds.includes(n.id));
      const newEdges = edgesRef.current.filter(e =>
        !selectedNodeIds.includes(e.source) && !selectedNodeIds.includes(e.target)
      );

      setNodes(newNodes);
      setEdges(newEdges);
      setWorkflowState({ nodes: newNodes, edges: newEdges }, true);
      setSelectedNodes([]);
      setSelectedNode(null);
    };

    if (nodeCount === 0) return;

    const isMultiple = nodeCount > 1;
    const displayNames = nodeNames.slice(0, 2).join(', ');
    const hasMore = nodeNames.length > 2;

    showConfirmDialog({
      type: 'danger',
      title: isMultiple ? `Delete ${nodeCount} Nodes` : 'Delete Node',
      message: isMultiple
        ? `Delete ${nodeCount} selected nodes?`
        : `Delete "${displayNames}"?`,
      details: isMultiple
        ? `${displayNames}${hasMore ? ` and ${nodeNames.length - 2} more` : ''}. All connections will be removed.`
        : 'All connections to this node will be removed.',
      confirmText: isMultiple ? 'Delete Nodes' : 'Delete Node',
      onConfirm: performDelete
    });
  }, [setNodes, setEdges, setWorkflowState, showConfirmDialog]);

  const handleDuplicateSelected = useCallback((selectedNodeIds) => {
    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;
    const nodesToDuplicate = currentNodes.filter(n => selectedNodeIds.includes(n.id));
    const duplicatedNodes = nodesToDuplicate.map(node => ({
      ...node,
      id: `${node.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      position: {
        x: node.position.x + 50,
        y: node.position.y + 50
      },
      data: {
        ...node.data,
        name: `${node.data?.name || node.type} (copy)`,
        status: 'idle'
      },
      selected: false
    }));

    const newNodes = [...currentNodes, ...duplicatedNodes];
    setNodes(newNodes);
    setWorkflowState({ nodes: newNodes, edges: currentEdges }, true);
  }, [setNodes, setWorkflowState]);

  const handleSelectAll = useCallback(() => {
    const allNodeIds = nodesRef.current.map(n => n.id);
    setSelectedNodes(allNodeIds);
    // Only recreate nodes that weren't already selected
    setNodes(nds => nds.map(n => n.selected ? n : { ...n, selected: true }));
  }, [setNodes]);

  const handleCopySelected = useCallback((selectedNodeIds) => {
    const nodesToCopy = nodesRef.current.filter(n => selectedNodeIds.includes(n.id));
    setCopiedNodes(nodesToCopy);
  }, []);

  const handlePaste = useCallback(() => {
    if (copiedNodes.length === 0) return;

    const pastedNodes = copiedNodes.map(node => ({
      ...node,
      id: `${node.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      position: {
        x: node.position.x + 100,
        y: node.position.y + 100
      },
      data: {
        ...node.data,
        name: `${node.data?.name || node.type} (pasted)`,
        status: 'idle'
      },
      selected: false
    }));

    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;
    const newNodes = [...currentNodes, ...pastedNodes];
    setNodes(newNodes);
    setWorkflowState({ nodes: newNodes, edges: currentEdges }, true);
  }, [copiedNodes, setNodes, setWorkflowState]);

  const handleDeselect = useCallback(() => {
    setSelectedNodes([]);
    setSelectedNode(null);
    // Only recreate nodes that were actually selected
    setNodes(nds => nds.map(n => n.selected ? { ...n, selected: false } : n));
  }, [setNodes]);

  const handleUndo = useCallback(() => {
    undo();
  }, [undo]);

  const handleRedo = useCallback(() => {
    redo();
  }, [redo]);

  // Initialize keyboard shortcuts
  useKeyboardShortcuts({
    onSave: handleSave,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onDelete: handleDeleteSelected,
    onDuplicate: handleDuplicateSelected,
    onSelectAll: handleSelectAll,
    onCopy: handleCopySelected,
    onPaste: handlePaste,
    onDeselect: handleDeselect,
    onZoomIn: zoomIn,
    onZoomOut: zoomOut,
    onFitView: fitView,
    selectedNodes,
    canUndo,
    canRedo,
    disabled: !!selectedNode // Disable shortcuts when config panel is open
  });

  // Update nodes when workflow changes (only on initial load or workflow ID change)
  // Also update when workflow is externally reset (nodes cleared from parent)
  // CRITICAL: This should NOT run when we ourselves triggered the workflow change via onWorkflowChange
  const isInternalChangeRef = useRef(false);

  useEffect(() => {
    // Skip if component is unmounting - prevents slow navigation
    if (!isMountedRef.current) return;

    // Skip if this change originated from us (via onWorkflowChange callback)
    // This prevents the circular update: drag -> onWorkflowChange -> parent setState -> this effect
    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      return;
    }

    const workflowNodesLength = workflow?.nodes?.length || 0;
    const prevWorkflowNodesLength = lastWorkflowNodesRef.current;

    // Detect if this is an external reset (workflow nodes went from >0 to 0)
    const isExternalReset = prevWorkflowNodesLength > 0 && workflowNodesLength === 0;

    // Update the ref for next comparison
    lastWorkflowNodesRef.current = workflowNodesLength;

    if (workflow?.nodes && (initialLoadRef.current || workflowIdRef.current !== workflow?.id || isExternalReset)) {
      setNodes(workflow.nodes.map(node => {
        // Ensure node has proper inputs/outputs
        const handles = ensureNodeHandles(node.type, node.data || {});
        const status = executionContext?.nodeStatus?.[node.id] || 'idle';

        // Track which output handles have connections
        const connectedOutputs = edges
          .filter(e => e.source === node.id)
          .map(e => e.sourceHandle || 'output-0');

        return {
          ...node,
          data: {
            ...node.data,
            name: node.data?.name || node.type?.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase()),
            category: node.data?.category || inferCategory(node.type),
            inputs: handles.inputs,
            outputs: handles.outputs,
            status,
            connectedOutputs
            // Action handlers are provided via NodeActionsContext — not in node.data
          }
        };
      }));

      // Also clear edges if this is an external reset
      if (isExternalReset) {
        setEdges([]);
      }

      workflowIdRef.current = workflow?.id;
      initialLoadRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflow?.id, workflow?.nodes, workflow?.connections]);

  // Update edges when workflow changes (only on initial load or workflow ID change)
  // Also update when workflow is externally reset (connections cleared from parent)
  useEffect(() => {
    // Skip if component is unmounting - prevents slow navigation
    if (!isMountedRef.current) return;

    const workflowConnectionsLength = workflow?.connections?.length || 0;
    const prevWorkflowConnectionsLength = lastWorkflowConnectionsRef.current;

    // Detect if this is an external reset (workflow connections went from >0 to 0)
    const isExternalReset = prevWorkflowConnectionsLength > 0 && workflowConnectionsLength === 0;

    // Update the ref for next comparison
    lastWorkflowConnectionsRef.current = workflowConnectionsLength;

    if (workflow?.connections && (initialLoadRef.current || workflowIdRef.current !== workflow?.id || isExternalReset)) {
      // Add delete callback to each edge (use ref wrapper to stay stable)
      setEdges(workflow.connections.map(conn => ({
        ...conn,
        type: 'custom',
        data: { ...conn.data, onDelete: (...args) => handleDeleteEdgeRef.current(...args) }
      })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflow?.id, workflow?.connections]);

  // NOTE: Node action handlers (run, edit, duplicate, delete, addFromHandle) are now
  // provided exclusively via NodeActionsContext. No need to attach them to node.data.
  // This eliminates a major source of unnecessary re-renders.

  // Update nodes when edges change to track connected outputs (for + button visibility)
  // Optimized to only update nodes that actually changed
  const edgesLengthRef = useRef(edges.length);
  const edgesMapRef = useRef(new Map());

  useEffect(() => {
    // Skip if component is unmounting or on initial load - prevents slow navigation
    if (!isMountedRef.current || initialLoadRef.current) return;

    // Only run if edges actually changed (not just re-render)
    if (edgesLengthRef.current === edges.length) {
      // Check if edge connections actually changed
      const currentEdgesMap = new Map();
      edges.forEach(e => {
        const key = `${e.source}-${e.sourceHandle || 'output-0'}`;
        currentEdgesMap.set(key, true);
      });

      // Compare with previous map
      let hasChanges = false;
      if (currentEdgesMap.size !== edgesMapRef.current.size) {
        hasChanges = true;
      } else {
        for (const [key] of currentEdgesMap) {
          if (!edgesMapRef.current.has(key)) {
            hasChanges = true;
            break;
          }
        }
      }

      if (!hasChanges) return;
      edgesMapRef.current = currentEdgesMap;
    }

    edgesLengthRef.current = edges.length;

    // Build a map of which nodes have changed connections
    const nodeConnectionsMap = new Map();
    edges.forEach(e => {
      const handleId = e.sourceHandle || 'output-0';
      if (!nodeConnectionsMap.has(e.source)) {
        nodeConnectionsMap.set(e.source, []);
      }
      nodeConnectionsMap.get(e.source).push(handleId);
    });

    setNodes(nds => nds.map(node => {
      // Track which output handles have connections
      const connectedOutputs = nodeConnectionsMap.get(node.id) || [];

      // Only update if connectedOutputs changed
      const currentConnected = node.data?.connectedOutputs || [];
      const connectedChanged = JSON.stringify(currentConnected.sort()) !== JSON.stringify(connectedOutputs.sort());

      if (!connectedChanged) {
        return node;
      }

      return {
        ...node,
        data: {
          ...node.data,
          connectedOutputs
        }
      };
    }));
    // Only depend on edges - handlers are attached separately
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edges]);

  // Update edge styles based on node execution status to show data flow
  // Only run when there's actually an execution happening (not on mount/unmount)
  const nodeStatusRef = useRef(executionContext?.nodeStatus);
  const lastEdgeUpdateRef = useRef(0);
  useEffect(() => {
    // Skip if component is unmounting - prevents slow navigation
    if (!isMountedRef.current) return;

    // Skip if no actual status change (prevents running on every render)
    const currentStatus = executionContext?.nodeStatus;
    const statusKeys = Object.keys(currentStatus || {});
    const prevStatusKeys = Object.keys(nodeStatusRef.current || {});

    // Only update if there's actually execution status to show
    if (statusKeys.length === 0 && prevStatusKeys.length === 0) return;

    // Check if status actually changed
    let statusChanged = false;
    if (statusKeys.length !== prevStatusKeys.length) {
      statusChanged = true;
    } else {
      for (const key of statusKeys) {
        if (currentStatus[key] !== nodeStatusRef.current?.[key]) {
          statusChanged = true;
          break;
        }
      }
    }

    if (!statusChanged) return;

    // THROTTLE: Only update edges every 100ms prevents canvas freezing on fast execution
    // Exception: Update immediately if execution just finished (status keys indicate completion)
    const now = Date.now();
    const isExecutionComplete = !executionContext?.isExecuting; // Check if execution finished

    if (!isExecutionComplete && now - lastEdgeUpdateRef.current < 100) {
      return;
    }
    lastEdgeUpdateRef.current = now;

    nodeStatusRef.current = currentStatus;

    // Pre-compute styles to avoid creating new objects in the map
    const runningStyle = { stroke: '#3b82f6', strokeWidth: 3 };
    const runningMarker = { ...defaultEdgeOptions.markerEnd, color: '#3b82f6' };
    const transferringStyle = { stroke: '#22c55e', strokeWidth: 3 };
    const transferringMarker = { ...defaultEdgeOptions.markerEnd, color: '#22c55e' };
    const successStyle = { stroke: '#22c55e', strokeWidth: 2 };
    const successMarker = { ...defaultEdgeOptions.markerEnd, color: '#22c55e' };
    const errorStyle = { stroke: '#ef4444', strokeWidth: 2 };
    const errorMarker = { ...defaultEdgeOptions.markerEnd, color: '#ef4444' };

    setEdges(eds => eds.map(edge => {
      const sourceStatus = currentStatus?.[edge.source] || 'idle';
      const targetStatus = currentStatus?.[edge.target] || 'idle';

      // Determine edge status based on connected nodes
      let edgeStatus = 'idle';
      let animated = false;
      let style = defaultEdgeOptions.style;
      let markerEnd = defaultEdgeOptions.markerEnd;

      // If source is running and target is pending/idle, show data flowing
      if (sourceStatus === 'running') {
        edgeStatus = 'running';
        animated = true;
        style = runningStyle;
        markerEnd = runningMarker;
      }
      // If source completed successfully and target is running, show data transferred
      else if (sourceStatus === 'success' && targetStatus === 'running') {
        edgeStatus = 'transferring';
        animated = true;
        style = transferringStyle;
        markerEnd = transferringMarker;
      }
      // If both completed successfully, show success state briefly
      else if (sourceStatus === 'success' && targetStatus === 'success') {
        edgeStatus = 'success';
        animated = false;
        style = successStyle;
        markerEnd = successMarker;
      }
      // If either has error, show error state
      else if (sourceStatus === 'error' || targetStatus === 'error') {
        edgeStatus = 'error';
        animated = false;
        style = errorStyle;
        markerEnd = errorMarker;
      }

      // Only update edge if something actually changed
      if (edge.data?.status === edgeStatus &&
        edge.animated === animated &&
        edge.style?.stroke === style.stroke) {
        return edge; // Return same reference to prevent re-render
      }

      return {
        ...edge,
        animated,
        style,
        markerEnd,
        data: {
          ...edge.data,
          status: edgeStatus,
          onDelete: edge.data?.onDelete || handleDeleteEdge // Preserve onDelete callback
        }
      };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [executionContext?.nodeStatus, executionContext?.isExecuting]);

  // Update node status indicators when execution status changes from WebSocket
  // This ensures the green tick/red X appears on nodes during workflow execution
  // OPTIMIZED: Throttled to prevent rapid re-renders during fast execution
  const lastNodeStatusUpdateRef = useRef(0);
  const pendingNodeStatusRef = useRef(null);
  useEffect(() => {
    // Skip if component is unmounting - prevents slow navigation
    if (!isMountedRef.current) return;

    const currentStatus = executionContext?.nodeStatus;
    if (!currentStatus || Object.keys(currentStatus).length === 0) return;

    // Throttle updates to max once per 50ms during execution
    const now = Date.now();
    const timeSinceLastUpdate = now - lastNodeStatusUpdateRef.current;

    if (executionContext?.isExecuting && timeSinceLastUpdate < 50) {
      // Queue the update for later
      if (pendingNodeStatusRef.current) {
        clearTimeout(pendingNodeStatusRef.current);
      }
      pendingNodeStatusRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;
        lastNodeStatusUpdateRef.current = Date.now();
        setNodes(nds => nds.map(node => {
          const nodeStatus = currentStatus[node.id];
          if (!nodeStatus || node.data?.status === nodeStatus) {
            return node;
          }
          return {
            ...node,
            data: {
              ...node.data,
              status: nodeStatus
            }
          };
        }));
      }, 50 - timeSinceLastUpdate);
      return;
    }

    lastNodeStatusUpdateRef.current = now;
    setNodes(nds => nds.map(node => {
      const nodeStatus = currentStatus[node.id];
      // Only update if status actually changed
      if (!nodeStatus || node.data?.status === nodeStatus) {
        return node;
      }
      return {
        ...node,
        data: {
          ...node.data,
          status: nodeStatus
        }
      };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [executionContext?.nodeStatus, executionContext?.isExecuting]);

  // Notify parent of changes (with proper dependency management to avoid infinite loops)
  // OPTIMIZED: Use reference tracking instead of expensive JSON.stringify
  const prevNodesRefIdentity = useRef(nodes);
  const prevEdgesRefIdentity = useRef(edges);
  const onWorkflowChangeRef = useRef(onWorkflowChange);
  const workflowRef = useRef(workflow);
  const notifyTimeoutRef = useRef(null);
  const isDraggingRef = useRef(false);

  // Keep refs updated
  useEffect(() => {
    onWorkflowChangeRef.current = onWorkflowChange;
    workflowRef.current = workflow;
  }, [onWorkflowChange, workflow]);

  // Track dragging state to debounce updates
  const handleNodesChangeWrapper = useCallback((changes) => {
    // Check if any change is a position change (dragging)
    const isDragging = changes.some(change => change.type === 'position' && change.dragging);
    isDraggingRef.current = isDragging;
    onNodesChange(changes);
  }, [onNodesChange]);

  useEffect(() => {
    // Skip on initial render, during undo/redo operations, or if unmounting
    if (initialLoadRef.current || isUndoRedoRef.current || !isMountedRef.current) return;

    // Fast check: skip if same array references (no change at all)
    const nodesChanged = prevNodesRefIdentity.current !== nodes;
    const edgesChanged = prevEdgesRefIdentity.current !== edges;

    if (!nodesChanged && !edgesChanged) return;

    prevNodesRefIdentity.current = nodes;
    prevEdgesRefIdentity.current = edges;

    if (onWorkflowChangeRef.current) {
      // Update undo/redo state
      setWorkflowState({ nodes, edges });

      // CRITICAL FIX: Debounce parent notification during drag to prevent re-render cascade
      if (notifyTimeoutRef.current) {
        clearTimeout(notifyTimeoutRef.current);
      }

      // During drag, debounce heavily (300ms). Otherwise, debounce lightly (16ms — one frame)
      // to batch multiple rapid state updates into a single parent notification.
      const debounceTime = isDraggingRef.current ? 300 : 16;

      notifyTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current && onWorkflowChangeRef.current) {
          isInternalChangeRef.current = true;
          onWorkflowChangeRef.current({
            ...workflowRef.current,
            nodes: nodesRef.current,
            connections: edgesRef.current
          });
        }
      }, debounceTime);
    }

    // Cleanup timeout on unmount
    return () => {
      if (notifyTimeoutRef.current) {
        clearTimeout(notifyTimeoutRef.current);
      }
    };
  }, [nodes, edges, setWorkflowState]); // Only depend on nodes and edges

  // Stable ref for handleDeleteEdge so edge data doesn't go stale
  const handleDeleteEdgeRef = useRef(handleDeleteEdge);
  useEffect(() => { handleDeleteEdgeRef.current = handleDeleteEdge; }, [handleDeleteEdge]);

  const onConnect = useCallback(
    (params) => {
      const newEdge = {
        ...params,
        type: 'custom',
        data: { onDelete: (...args) => handleDeleteEdgeRef.current(...args) }
      };
      const currentEdges = edgesRef.current;
      const currentNodes = nodesRef.current;
      const newEdges = addEdge(newEdge, currentEdges);
      setEdges(newEdges);
      setWorkflowState({ nodes: currentNodes, edges: newEdges }, true);
    },
    [setEdges, setWorkflowState]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    async (event) => {
      event.preventDefault();

      const nodeDataString = event.dataTransfer.getData('application/reactflow');

      if (!nodeDataString) return;

      const nodeData = JSON.parse(nodeDataString);
      if (!nodeData) return;

      // Calculate position accounting for zoom and pan
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      // Get full node metadata including inputs/outputs
      let metadata = nodeData.data || {};

      try {
        const NodeService = (await import('../../services/nodeService')).default;
        const nodeMetadata = await NodeService.getNodeMetadata(nodeData.type);
        if (nodeMetadata) {
          metadata = { ...metadata, ...nodeMetadata };
        }
      } catch (error) {
        console.warn('Could not fetch node metadata:', error);
      }

      // Ensure proper handles
      const handles = ensureNodeHandles(nodeData.type, metadata);

      const newNode = {
        id: `${nodeData.type}-${Date.now()}`,
        type: nodeData.type,
        position,
        data: {
          ...metadata,
          name: metadata.name || nodeData.type,
          description: metadata.description || '',
          category: metadata.category || inferCategory(nodeData.type),
          config: {},
          status: 'idle',
          connectedOutputs: [],
          // Ensure inputs and outputs are properly set
          inputs: handles.inputs,
          outputs: handles.outputs
        }
      };

      const currentNodes = nodesRef.current;
      const currentEdges = edgesRef.current;
      const newNodes = currentNodes.concat(newNode);
      setNodes(newNodes);
      setWorkflowState({ nodes: newNodes, edges: currentEdges }, true);
    },
    [screenToFlowPosition, setNodes, setWorkflowState]
  );

  const onNodeClick = useCallback((event, node) => {
    if (event.ctrlKey || event.metaKey) {
      // Multi-select with Ctrl/Cmd
      setSelectedNodes(prev => {
        const isSelected = prev.includes(node.id);
        if (isSelected) {
          return prev.filter(id => id !== node.id);
        } else {
          return [...prev, node.id];
        }
      });

      // Only recreate the toggled node, not all nodes
      setNodes(nds => nds.map(n =>
        n.id === node.id ? { ...n, selected: !n.selected } : n
      ));
    } else {
      // Single select - open config panel
      setSelectedNode(node);
      setSelectedNodes([node.id]);
      // Only recreate nodes whose selected state actually changed
      setNodes(nds => nds.map(n => {
        const shouldBeSelected = n.id === node.id;
        if (n.selected === shouldBeSelected) return n; // Same reference — no re-render
        return { ...n, selected: shouldBeSelected };
      }));
    }
  }, [setNodes]);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setSelectedNodes([]);
    // Only recreate nodes that were actually selected — avoids new refs for all nodes
    setNodes(nds => nds.map(n => n.selected ? { ...n, selected: false } : n));
  }, [setNodes]);

  const handleNodeAdd = useCallback((nodeType, nodeData) => {
    // Use the metadata already passed from NodePalette - no need for async API call
    const metadata = nodeData;

    // Ensure proper handles
    const handles = ensureNodeHandles(nodeType, metadata);

    // Calculate position - if there's a pending connection, position next to source node
    let centerX = 250;
    let centerY = 250;

    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;

    if (pendingConnection) {
      // Position the new node to the right of the source node
      const sourceNode = currentNodes.find(n => n.id === pendingConnection.sourceNodeId);
      if (sourceNode) {
        centerX = sourceNode.position.x + 300;
        centerY = sourceNode.position.y;
      }
    } else {
      // Calculate center position of the current viewport
      const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect();

      if (reactFlowBounds) {
        const viewportCenterX = reactFlowBounds.width / 2;
        const viewportCenterY = reactFlowBounds.height / 2;

        try {
          const flowPosition = screenToFlowPosition({
            x: reactFlowBounds.left + viewportCenterX,
            y: reactFlowBounds.top + viewportCenterY
          });

          if (flowPosition && typeof flowPosition.x === 'number' && typeof flowPosition.y === 'number') {
            const offset = 30;
            centerX = flowPosition.x + (Math.random() * (offset * 2) - offset);
            centerY = flowPosition.y + (Math.random() * (offset * 2) - offset);
          }
        } catch (err) {
          console.warn('[WorkflowCanvas] screenToFlowPosition failed, using default position:', err);
        }
      }
    }

    const newNode = {
      id: `${nodeType}-${Date.now()}`,
      type: nodeType,
      position: { x: centerX, y: centerY },
      data: {
        ...metadata,
        category: metadata.category || inferCategory(nodeType),
        config: {},
        status: 'idle',
        connectedOutputs: [],
        inputs: handles.inputs,
        outputs: handles.outputs
      }
    };

    const newNodes = currentNodes.concat(newNode);

    // If there's a pending connection, create the edge
    let newEdges = currentEdges;
    if (pendingConnection) {
      const newEdge = {
        id: `${pendingConnection.sourceNodeId}-${pendingConnection.sourceHandleId}-${newNode.id}`,
        source: pendingConnection.sourceNodeId,
        sourceHandle: pendingConnection.sourceHandleId,
        target: newNode.id,
        targetHandle: handles.inputs[0]?.id || 'input-0',
        type: 'custom',
        data: { onDelete: (...args) => handleDeleteEdgeRef.current(...args) }
      };
      newEdges = [...currentEdges, newEdge];
      setEdges(newEdges);
      setPendingConnection(null);
    }

    setNodes(newNodes);
    setWorkflowState({ nodes: newNodes, edges: newEdges }, true);
  }, [setNodes, setEdges, setWorkflowState, screenToFlowPosition, pendingConnection]);

  const handleNodeSave = useCallback((updatedNode) => {
    const currentEdges = edgesRef.current;
    setNodes(nds => {
      const newNodes = nds.map(node => node.id === updatedNode.id ? updatedNode : node);
      // Sync to undo/redo
      setWorkflowState({ nodes: newNodes, edges: currentEdges }, true);
      // Sync to parent immediately so handleExecute uses latest data
      if (onWorkflowChangeRef.current) {
        isInternalChangeRef.current = true;
        onWorkflowChangeRef.current({
          ...workflowRef.current,
          nodes: newNodes,
          connections: currentEdges
        });
      }
      return newNodes;
    });
    setSelectedNode(updatedNode);
  }, [setNodes, setWorkflowState]);

  const handleNodeDelete = useCallback((nodeToDelete) => {
    const performDelete = () => {
      const newNodes = nodesRef.current.filter((node) => node.id !== nodeToDelete.id);
      const newEdges = edgesRef.current.filter((edge) =>
        edge.source !== nodeToDelete.id && edge.target !== nodeToDelete.id
      );
      setNodes(newNodes);
      setEdges(newEdges);
      setWorkflowState({ nodes: newNodes, edges: newEdges }, true);
      setSelectedNode(null);
      setSelectedNodes(prev => prev.filter(id => id !== nodeToDelete.id));
    };

    const nodeName = nodeToDelete.data?.name || nodeToDelete.type || nodeToDelete.id;
    showConfirmDialog({
      type: 'danger',
      title: 'Delete Node',
      message: `Delete "${nodeName}"?`,
      details: 'All connections to this node will be removed.',
      confirmText: 'Delete Node',
      onConfirm: performDelete
    });
  }, [setNodes, setEdges, setWorkflowState, showConfirmDialog]);

  // Memoized callbacks for NodeConfigPanel to prevent re-renders
  const handleConfigPanelClose = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const handleConfigPanelExecute = useCallback(async (node) => {
    try {
      const result = await handleRunSingleNode(node.id);
      // Return the specific node output data for display
      if (result && result.nodeOutputs && result.nodeOutputs[node.id]) {
        return result.nodeOutputs[node.id].data;
      }
      return result;
    } catch (error) {
      console.error('Node execution failed:', error);
      throw error;
    }
  }, [handleRunSingleNode]);

  const handleConfigPanelExecuteUpstream = useCallback(async (nodeId) => {
    if (!workflow?.id) {
      throw new Error('Please save the workflow before executing nodes');
    }

    try {
      // Execute upstream nodes using the execution service
      const result = await executeUpstreamNodes({
        workflowId: workflow.id,
        targetNodeId: nodeId,
        nodes: nodesRef.current,
        connections: edgesRef.current,
        onNodeComplete: (completedNodeId, output) => {
          // Skip updates if canvas is unmounting to avoid navigation lag
          if (!isMountedRef.current) return;

          // Update execution context with each completed node
          executionContext?.setNodeOutput(
            completedNodeId,
            output.data,
            output.status,
            output.error
          );
        },
        onError: (error) => {
          console.error('Upstream execution error:', error);
        }
      });

      // Update all node outputs at once if batch results available
      if (result.nodeOutputs && isMountedRef.current) {
        executionContext?.setNodeOutputs(result.nodeOutputs);
      }

      return result;
    } catch (error) {
      console.error('Failed to execute upstream nodes:', error);
      throw error;
    }
  }, [workflow?.id, executionContext]);

  const handleMockDataChange = useCallback((nodeId, mockInputs) => {
    // Update node with mock data - Requirements 3.2, 3.5
    setNodes((nds) =>
      nds.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...n.data, mockInputs } }
          : n
      )
    );
  }, [setNodes]);

  // Memoize workflow object for NodeConfigPanel to prevent re-renders
  const workflowForConfigPanel = useMemo(() => ({
    ...workflow,
    nodes
  }), [workflow, nodes]);


  // Handle node highlighting from ExecutionPanel - Requirements 3.5, 4.6, 5.4
  const handleNodeHighlight = useCallback((nodeId) => {
    const node = getNode(nodeId);
    if (node) {
      // Center the view on the node
      setCenter(node.position.x + 100, node.position.y + 50, { zoom: 1, duration: 500 });
      // Select the node
      setSelectedNode(node);
    }
    // Also call parent handler if provided
    if (onNodeHighlight) {
      onNodeHighlight(nodeId);
    }
  }, [getNode, setCenter, onNodeHighlight]);

  // Register the highlight function with the parent component
  useEffect(() => {
    if (onRegisterHighlight) {
      onRegisterHighlight(handleNodeHighlight);
    }
  }, [onRegisterHighlight, handleNodeHighlight]);

  // Register toggle palette function with parent
  useEffect(() => {
    if (onTogglePalette) {
      onTogglePalette(() => setShowPalette(prev => !prev));
    }
  }, [onTogglePalette]);

  // Notify parent when palette visibility changes
  useEffect(() => {
    if (onPaletteVisibilityChange) {
      onPaletteVisibilityChange(showPalette);
    }
  }, [showPalette, onPaletteVisibilityChange]);

  // Memoize ReactFlow props to prevent unnecessary re-renders
  // CRITICAL: Don't depend on nodes.length - use a ref instead to avoid re-creating props during drag
  const nodesLengthForRenderRef = useRef(nodes.length);

  // Only update the ref when nodes length crosses the threshold (50)
  useEffect(() => {
    const shouldRenderOnlyVisible = nodes.length > 50;
    const wasRenderingOnlyVisible = nodesLengthForRenderRef.current > 50;
    if (shouldRenderOnlyVisible !== wasRenderingOnlyVisible) {
      nodesLengthForRenderRef.current = nodes.length;
    }
  }, [nodes.length]);

  const reactFlowProps = useMemo(() => ({
    nodeTypes,
    edgeTypes,
    defaultEdgeOptions,
    attributionPosition: "bottom-left",
    proOptions: { hideAttribution: true },
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    minZoom: 0.1,
    maxZoom: 2,
    snapToGrid: true,
    snapGrid: [15, 15],
    fitView: true,
    style: { width: '100%', height: '100%' },
    // Performance optimizations for large workflows
    nodesDraggable: true,
    nodesConnectable: true,
    elementsSelectable: true,
    selectNodesOnDrag: false,
    panOnDrag: true,
    zoomOnScroll: true,
    zoomOnPinch: true,
    zoomOnDoubleClick: false,
    preventScrolling: true,
    // Only render nodes in viewport for large workflows (50+ nodes)
    onlyRenderVisibleElements: nodesLengthForRenderRef.current > 50
  }), []); // Empty deps - props are static, onlyRenderVisibleElements uses ref

  return (
    <ErrorBoundary>
      <NodeActionsProvider
        onRunNode={handleRunSingleNode}
        onEditNode={handleEditSingleNode}
        onDuplicateNode={handleDuplicateSingleNode}
        onDeleteNode={handleDeleteSingleNode}
        onAddNodeFromHandle={handleAddNodeFromHandle}
      >
        <div style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          backgroundColor: '#f9fafb',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Main Canvas */}
          <div style={{ flex: 1, position: 'relative', height: '100%', minHeight: '400px' }}>


            {/* ReactFlow Canvas */}
            <MemoizedReactFlowCanvas
              nodes={nodes}
              edges={edges}
              onNodesChange={handleNodesChangeWrapper}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeClick={onNodeClick}
              onPaneClick={onPaneClick}
              reactFlowProps={reactFlowProps}
              showMiniMap={showMiniMap}
              isExecuting={executionContext?.isExecuting}
              reactFlowWrapperRef={reactFlowWrapper}
            />

            {/* Node Configuration Panel */}
            {selectedNode && (
              <Suspense fallback={<ConfigPanelLoadingFallback />}>
                <NodeConfigPanel
                  node={selectedNode}
                  onClose={handleConfigPanelClose}
                  onSave={handleNodeSave}
                  onDelete={handleNodeDelete}
                  onExecute={handleConfigPanelExecute}
                  // Workflow context props - Requirements 1.1, 2.5, 3.2, 3.5
                  workflow={workflowForConfigPanel}
                  connections={edges}
                  // Pass full execution context with nodeOutputs - Requirements 1.1, 2.5
                  executionContext={executionContext}
                  // Execute upstream nodes callback - Requirements 2.1, 2.2
                  onExecuteUpstream={handleConfigPanelExecuteUpstream}
                  onMockDataChange={handleMockDataChange}
                />
              </Suspense>
            )}

          </div>

          {/* Node Palette (Right Side) */}
          {showPalette && (
            <Suspense fallback={<PaletteLoadingFallback />}>
              <NodePalette
                onNodeAdd={handleNodeAdd}
                onClose={() => setShowPalette(false)}
                style={{ width: '280px', flexShrink: 0, borderLeft: '1px solid #e5e7eb', borderRight: 'none' }}
              />
            </Suspense>
          )}

          {/* Floating Add Node Button (N8N style) - Center of Canvas, only when empty */}
          {!showPalette && nodes.length === 0 && (
            <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-3 pointer-events-none">
              <button
                onClick={() => setShowPalette(true)}
                className="w-20 h-20 flex items-center justify-center bg-white border-2 border-dashed border-gray-300 hover:border-gray-400 text-gray-400 hover:text-gray-500 rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 group pointer-events-auto"
                title="Add First Node"
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="transition-transform group-hover:scale-110 duration-200"
                >
                  <path
                    d="M12 5V19M5 12H19"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <span className="text-gray-400 text-xs font-medium pointer-events-none">Add first node</span>
            </div>
          )}



          {/* Confirmation Dialog */}
          {confirmDialog.isOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm"
              onClick={(e) => e.target === e.currentTarget && hideConfirmDialog()}
            >
              <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
                <div className="flex items-center gap-3 p-6 border-b border-gray-200">
                  {confirmDialog.type === 'danger' && <Trash2 size={24} className="text-red-500" />}
                  {confirmDialog.type === 'warning' && <AlertTriangle size={24} className="text-yellow-500" />}
                  <h3 className="text-lg font-semibold text-gray-900">{confirmDialog.title}</h3>
                </div>
                <div className="p-6">
                  <p className="text-gray-700 mb-4">{confirmDialog.message}</p>
                  {confirmDialog.details && (
                    <div className="bg-gray-50 rounded-lg p-3 mb-4">
                      <p className="text-sm text-gray-600">{confirmDialog.details}</p>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200 bg-gray-50 rounded-b-lg">
                  <button
                    onClick={hideConfirmDialog}
                    className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmAction}
                    className={`px-4 py-2 rounded-lg transition-colors ${confirmDialog.type === 'danger'
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                  >
                    {confirmDialog.confirmText}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Success Toast for Save */}
          {showSaveToast && (
            <div className="fixed top-4 right-4 z-50 animate-slide-in-right">
              <div className="bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2">
                <CheckCircle2 size={20} />
                <span className="font-medium">Workflow saved successfully</span>
              </div>
            </div>
          )}


        </div>
      </NodeActionsProvider>
    </ErrorBoundary>
  );
};

// Wrapper component with ReactFlowProvider and ExecutionContextProvider
// Requirements: 1.1, 2.5 - Provide execution context to child components
// Memoized to prevent unnecessary re-renders from parent
const ModernWorkflowCanvasWrapper = React.memo((props) => (
  <ReactFlowProvider>
    <ModernWorkflowCanvas {...props} />
  </ReactFlowProvider>
), (prevProps, nextProps) => {
  // CRITICAL FIX: Only re-render when workflow ID changes or when workflow is first loaded
  // During drag operations, the parent's workflow state updates but we DON'T want to re-render
  // because the canvas already has the latest state internally via useNodesState/useEdgesState

  // Always re-render if workflow ID changed (different workflow loaded)
  if (prevProps.workflow?.id !== nextProps.workflow?.id) {
    return false;
  }

  // Re-render if panel visibility changed
  if (prevProps.showExecutionPanel !== nextProps.showExecutionPanel ||
    prevProps.showCompass !== nextProps.showCompass ||
    prevProps.showMiniMap !== nextProps.showMiniMap) {
    return false;
  }

  // Re-render if compass health changed
  if (JSON.stringify(prevProps.compassHealth) !== JSON.stringify(nextProps.compassHealth)) {
    return false;
  }

  // CRITICAL: Don't re-render just because workflow.nodes or workflow.connections changed
  // The canvas manages its own internal state via useNodesState/useEdgesState
  // Re-rendering here would cause the full canvas to re-render during drag

  // Only re-render if the workflow was externally reset (nodes went from >0 to 0)
  const prevNodesLen = prevProps.workflow?.nodes?.length || 0;
  const nextNodesLen = nextProps.workflow?.nodes?.length || 0;
  if (prevNodesLen > 0 && nextNodesLen === 0) {
    return false; // External reset - need to re-render
  }

  // Skip re-render - props are effectively equal for our purposes
  return true;
});

// Export the wrapper as default
export default ModernWorkflowCanvasWrapper;
