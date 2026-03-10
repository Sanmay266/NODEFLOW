/**
 * Node Actions Context
 * Provides node action handlers (run, edit, duplicate, delete) to all nodes
 * This avoids the issue of handlers being lost when ReactFlow updates nodes internally
 */

import React, { createContext, useContext, useCallback, useRef } from 'react';

const NodeActionsContext = createContext(null);

export const useNodeActions = () => {
  const context = useContext(NodeActionsContext);
  if (!context) {
    console.warn('[NodeActionsContext] useNodeActions called outside of provider');
    return {
      onRunNode: null,
      onEditNode: null,
      onDuplicateNode: null,
      onDeleteNode: null,
      onAddNodeFromHandle: null
    };
  }
  return context;
};

export const NodeActionsProvider = ({ 
  children,
  onRunNode,
  onEditNode,
  onDuplicateNode,
  onDeleteNode,
  onAddNodeFromHandle
}) => {
  // Use refs to always have the latest handlers without causing re-renders
  const handlersRef = useRef({
    onRunNode,
    onEditNode,
    onDuplicateNode,
    onDeleteNode,
    onAddNodeFromHandle
  });

  // Update refs when handlers change
  handlersRef.current = {
    onRunNode,
    onEditNode,
    onDuplicateNode,
    onDeleteNode,
    onAddNodeFromHandle
  };

  // Create stable wrapper functions that use refs
  const runNode = useCallback((nodeId) => {
    console.log('[NodeActionsContext] runNode called for:', nodeId);
    if (handlersRef.current.onRunNode) {
      return handlersRef.current.onRunNode(nodeId);
    }
    console.warn('[NodeActionsContext] onRunNode handler not available');
  }, []);

  const editNode = useCallback((nodeId) => {
    console.log('[NodeActionsContext] editNode called for:', nodeId);
    if (handlersRef.current.onEditNode) {
      handlersRef.current.onEditNode(nodeId);
    } else {
      console.warn('[NodeActionsContext] onEditNode handler not available');
    }
  }, []);

  const duplicateNode = useCallback((nodeId) => {
    console.log('[NodeActionsContext] duplicateNode called for:', nodeId);
    if (handlersRef.current.onDuplicateNode) {
      handlersRef.current.onDuplicateNode(nodeId);
    } else {
      console.warn('[NodeActionsContext] onDuplicateNode handler not available');
    }
  }, []);

  const deleteNode = useCallback((nodeId) => {
    console.log('[NodeActionsContext] deleteNode called for:', nodeId);
    if (handlersRef.current.onDeleteNode) {
      handlersRef.current.onDeleteNode(nodeId);
    } else {
      console.warn('[NodeActionsContext] onDeleteNode handler not available');
    }
  }, []);

  const addNodeFromHandle = useCallback((sourceNodeId, sourceHandleId) => {
    console.log('[NodeActionsContext] addNodeFromHandle called for:', sourceNodeId, sourceHandleId);
    if (handlersRef.current.onAddNodeFromHandle) {
      handlersRef.current.onAddNodeFromHandle(sourceNodeId, sourceHandleId);
    } else {
      console.warn('[NodeActionsContext] onAddNodeFromHandle handler not available');
    }
  }, []);

  // Memoize the context value to prevent unnecessary re-renders
  const value = React.useMemo(() => ({
    onRunNode: runNode,
    onEditNode: editNode,
    onDuplicateNode: duplicateNode,
    onDeleteNode: deleteNode,
    onAddNodeFromHandle: addNodeFromHandle
  }), [runNode, editNode, duplicateNode, deleteNode, addNodeFromHandle]);

  return (
    <NodeActionsContext.Provider value={value}>
      {children}
    </NodeActionsContext.Provider>
  );
};

export default NodeActionsContext;
