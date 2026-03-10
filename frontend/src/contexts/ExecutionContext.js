/**
 * ExecutionContextProvider
 * 
 * Provides execution context to components, storing node outputs from executions.
 * Updates on WebSocket events for real-time data.
 * 
 * Requirements: 2.5, 6.1
 */

import { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import webSocketClient from '../utils/websocket';

/**
 * @typedef {Object} NodeOutput
 * @property {string} nodeId - The node ID
 * @property {any} data - The output data from the node
 * @property {string} executedAt - ISO timestamp of execution
 * @property {'success' | 'error'} status - Execution status
 * @property {string} [error] - Error message if status is 'error'
 */

/**
 * @typedef {Object} ExecutionContextState
 * @property {string | null} executionId - Current execution ID
 * @property {Record<string, NodeOutput>} nodeOutputs - Map of node ID to output data
 * @property {string} lastUpdated - ISO timestamp of last update
 * @property {boolean} isExecuting - Whether an execution is in progress
 * @property {string | null} currentWorkflowId - The workflow being executed
 */

/**
 * Initial state for execution context
 */
const initialState = {
  executionId: null,
  nodeOutputs: {},
  nodeStatus: {},
  lastUpdated: new Date().toISOString(),
  isExecuting: false,
  currentWorkflowId: null
};

// Create two separate contexts
const ExecutionStateContext = createContext(initialState);
const ExecutionActionsContext = createContext(null);

// Legacy context for backward compatibility
const ExecutionContext = createContext(null);

/**
 * ExecutionContextProvider component
 * Manages execution state and provides it to child components
 */
export function ExecutionContextProvider({ children }) {
  const [state, setState] = useState(initialState);
  const stateRef = useRef(state);

  // Keep ref in sync with state for use in callbacks
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /**
   * Set node execution status (running, success, error, idle)
   */
  const setNodeStatus = useCallback((nodeId, status) => {
    setState(prev => ({
      ...prev,
      nodeStatus: {
        ...prev.nodeStatus,
        [nodeId]: status
      },
      lastUpdated: new Date().toISOString()
    }));
  }, []);

  /**
   * Store output data for a node after execution
   * Requirements: 2.5 - Execution Data Persistence
   */
  const setNodeOutput = useCallback((nodeId, data, status = 'success', error = null) => {
    setState(prev => ({
      ...prev,
      nodeOutputs: {
        ...prev.nodeOutputs,
        [nodeId]: {
          nodeId,
          data,
          executedAt: new Date().toISOString(),
          status,
          error
        }
      },
      nodeStatus: {
        ...prev.nodeStatus,
        [nodeId]: status
      },
      lastUpdated: new Date().toISOString()
    }));
  }, []);

  /**
   * Store multiple node outputs at once (batch update)
   */
  const setNodeOutputs = useCallback((outputs) => {
    setState(prev => {
      const newOutputs = { ...prev.nodeOutputs };
      const timestamp = new Date().toISOString();

      Object.entries(outputs).forEach(([nodeId, output]) => {
        newOutputs[nodeId] = {
          nodeId,
          data: output.data,
          executedAt: output.executedAt || timestamp,
          status: output.status || 'success',
          error: output.error || null
        };
      });

      return {
        ...prev,
        nodeOutputs: newOutputs,
        lastUpdated: timestamp
      };
    });
  }, []);

  /**
   * Get output data for a specific node
   */
  const getNodeOutput = useCallback((nodeId) => {
    return stateRef.current.nodeOutputs[nodeId] || null;
  }, []);

  /**
   * Clear output data for a specific node
   */
  const clearNodeOutput = useCallback((nodeId) => {
    setState(prev => {
      const { [nodeId]: removed, ...rest } = prev.nodeOutputs;
      return {
        ...prev,
        nodeOutputs: rest,
        lastUpdated: new Date().toISOString()
      };
    });
  }, []);

  /**
   * Clear all execution data
   */
  const clearAllOutputs = useCallback(() => {
    setState(prev => ({
      ...prev,
      nodeOutputs: {},
      nodeStatus: {},
      executionId: null,
      lastUpdated: new Date().toISOString()
    }));
  }, []);

  /**
   * Start a new execution
   */
  const startExecution = useCallback((executionId, workflowId) => {
    setState(prev => ({
      ...prev,
      executionId,
      currentWorkflowId: workflowId,
      isExecuting: true,
      lastUpdated: new Date().toISOString()
    }));
  }, []);

  /**
   * End the current execution
   */
  const endExecution = useCallback((success = true) => {
    setState(prev => ({
      ...prev,
      isExecuting: false,
      lastUpdated: new Date().toISOString()
    }));
  }, []);

  /**
   * Handle WebSocket events for real-time updates
   * Requirements: 6.1 - Real-time Updates
   */
  useEffect(() => {
    // Buffers for batching updates to prevent UI flickering
    const updateBuffer = {
      nodeStatus: {},
      nodeOutputs: {},
      hasUpdates: false
    };

    // Batch processing timer
    let batchTimer = null;

    const processBatch = () => {
      if (!updateBuffer.hasUpdates) return;

      setState(prev => {
        let newState = { ...prev };
        let updated = false;

        // Apply batched status updates
        if (Object.keys(updateBuffer.nodeStatus).length > 0) {
          newState.nodeStatus = {
            ...newState.nodeStatus,
            ...updateBuffer.nodeStatus
          };
          updateBuffer.nodeStatus = {};
          updated = true;
        }

        // Apply batched output updates
        if (Object.keys(updateBuffer.nodeOutputs).length > 0) {
          newState.nodeOutputs = {
            ...newState.nodeOutputs,
            ...updateBuffer.nodeOutputs
          };
          updateBuffer.nodeOutputs = {};
          updated = true;
        }

        if (updated) {
          newState.lastUpdated = new Date().toISOString();
          updateBuffer.hasUpdates = false;
          return newState;
        }
        return prev;
      });

      batchTimer = null;
    };

    const scheduleUpdate = () => {
      if (!batchTimer) {
        batchTimer = setTimeout(processBatch, 100); // 100ms debounce/batch window
      }
    };

    // Handler for workflow progress events
    const handleWorkflowProgress = (message) => {
      if (!message) return;

      const { nodeId, data, status, executionId } = message;

      // Only update if this is for our current execution
      if (stateRef.current.executionId && executionId !== stateRef.current.executionId) {
        return;
      }

      if (nodeId && status) {
        // Queue status update
        // Handle both 'running' and 'started' status
        if (status === 'running' || status === 'started') {
          updateBuffer.nodeStatus[nodeId] = 'running';
          updateBuffer.hasUpdates = true;
        } 
        // Handle both 'completed' and 'success' status from backend
        else if (status === 'completed' || status === 'success') {
          // Extract actual output data - handle various formats from different nodes
          let outputData = data;
          
          // If data is wrapped in a result object, extract it
          if (data && typeof data === 'object') {
            // Handle { data: ... } wrapper from some nodes
            if (data.data !== undefined && !data.success) {
              outputData = data.data;
            }
            // Handle { success: true, data: ... } wrapper
            else if (data.success !== undefined && data.data !== undefined) {
              outputData = data.data;
            }
          }
          
          updateBuffer.nodeOutputs[nodeId] = {
            nodeId,
            data: outputData,
            executedAt: new Date().toISOString(),
            status: 'success',
            error: null
          };
          updateBuffer.nodeStatus[nodeId] = 'success';
          updateBuffer.hasUpdates = true;
        } 
        // Handle both 'failed' and 'error' status
        else if (status === 'failed' || status === 'error') {
          const error = data?.error || data?.message || 'Execution failed';
          updateBuffer.nodeOutputs[nodeId] = {
            nodeId,
            data: null,
            executedAt: new Date().toISOString(),
            status: 'error',
            error
          };
          updateBuffer.nodeStatus[nodeId] = 'error';
          updateBuffer.hasUpdates = true;
        }
        scheduleUpdate();
      }
    };

    // Handler for workflow completion (Immediate update, no batching needed for final state)
    const handleWorkflowCompleted = (message) => {
      if (!message) return;

      // Flush pending updates first
      if (batchTimer) {
        clearTimeout(batchTimer);
        processBatch();
      }

      const { executionId, nodeResults } = message;

      if (stateRef.current.executionId && executionId !== stateRef.current.executionId) {
        return;
      }

      if (nodeResults) {
        const outputs = {};
        Object.entries(nodeResults).forEach(([nodeId, result]) => {
          outputs[nodeId] = {
            data: result.data,
            status: result.success ? 'success' : 'error',
            error: result.error,
            executedAt: result.executedAt || new Date().toISOString()
          };
        });
        setNodeOutputs(outputs);
      }

      endExecution(true);
    };

    // Handler for workflow start
    const handleWorkflowStarted = (message) => {
      if (!message) return;
      const { executionId, workflowId } = message;
      startExecution(executionId, workflowId);
    };

    // Subscribe to WebSocket events
    webSocketClient.on('workflowProgress', handleWorkflowProgress);
    webSocketClient.on('workflowCompleted', handleWorkflowCompleted);
    webSocketClient.on('workflowStarted', handleWorkflowStarted);

    // RECONNECT HANDLER: Fetch latest state when socket reconnects
    // This fixes the "Pending" state issue when network drops
    const handleReconnect = async () => {
      const currentExecId = stateRef.current.executionId;
      if (currentExecId && stateRef.current.isExecuting) {
        console.log('[ExecutionContext] Reconnected, syncing execution state...', currentExecId);
        try {
          const response = await fetch(`http://localhost:3001/api/executions/${currentExecId}/status`);
          if (response.ok) {
            const status = await response.json();

            // Bulk update state
            if (status.nodeResults) {
              const outputs = {};
              Object.entries(status.nodeResults).forEach(([nodeId, result]) => {
                outputs[nodeId] = {
                  data: result.data || (result.hasData ? {} : null), // Handle simplified response
                  status: result.success ? 'success' : (result.error ? 'error' : 'running'),
                  error: result.error,
                  executedAt: result.executionTime ? new Date().toISOString() : null
                };
              });
              setNodeOutputs(outputs);
            }

            // Check if execution completed while we were offline
            if (status.status === 'completed' || status.status === 'failed' || status.status === 'cancelled') {
              endExecution(status.status === 'completed');
            }
          }
        } catch (err) {
          console.error('[ExecutionContext] Failed to sync state on reconnect:', err);
        }
      }
    };

    webSocketClient.on('connect', handleReconnect);

    return () => {
      if (batchTimer) clearTimeout(batchTimer);
      webSocketClient.off('workflowProgress', handleWorkflowProgress);
      webSocketClient.off('workflowCompleted', handleWorkflowCompleted);
      webSocketClient.off('workflowStarted', handleWorkflowStarted);
      webSocketClient.off('connect', handleReconnect);
    };
  }, [setNodeOutputs, startExecution, endExecution]);

  // Memoize actions object to prevent unnecessary re-renders
  const actions = useMemo(() => ({
    setNodeStatus,
    setNodeOutput,
    setNodeOutputs,
    getNodeOutput,
    clearNodeOutput,
    clearAllOutputs,
    startExecution,
    endExecution
  }), [setNodeStatus, setNodeOutput, setNodeOutputs, getNodeOutput, clearNodeOutput, clearAllOutputs, startExecution, endExecution]);

  // CRITICAL FIX: Memoize legacy value to prevent cascading re-renders
  // This was a major cause of component twitching - every state change
  // was creating a new object reference, causing all consumers to re-render
  const legacyValue = useMemo(() => ({
    ...state,
    ...actions
  }), [state, actions]);

  return (
    <ExecutionActionsContext.Provider value={actions}>
      <ExecutionStateContext.Provider value={state}>
        {/* We still provide the legacy context for backward compatibility if we kept the old ExecutionContext export 
            But we are replacing it. To handle legacy consumers, we can use the State context 
            OR we can make ExecutionContext be the "State" context and add a new "Actions" context.
            Let's stick to the plan: One provider rendering two contexts.
        */}
        <ExecutionContext.Provider value={legacyValue}>
          {children}
        </ExecutionContext.Provider>
      </ExecutionStateContext.Provider>
    </ExecutionActionsContext.Provider>
  );
}

/**
 * Hook to access execution state (will re-render on updates)
 * @returns {ExecutionContextState}
 */
export function useExecutionState() {
  const context = useContext(ExecutionStateContext);
  if (!context) {
    throw new Error('useExecutionState must be used within an ExecutionContextProvider');
  }
  return context;
}

/**
 * Hook to access execution actions (stable, no re-renders on state update)
 * @returns {ExecutionActions}
 */
export function useExecutionActions() {
  const context = useContext(ExecutionActionsContext);
  if (!context) {
    throw new Error('useExecutionActions must be used within an ExecutionContextProvider');
  }
  return context;
}

/**
 * Legacy hook - returns both state and actions
 * @deprecated Use useExecutionState or useExecutionActions to optimize performance
 * @returns {ExecutionContextState & ExecutionContextActions}
 */
export function useExecutionContext() {
  const context = useContext(ExecutionContext);
  if (!context) {
    throw new Error('useExecutionContext must be used within an ExecutionContextProvider');
  }
  return context;
}

/**
 * Hook to get output for a specific node
 * @param {string} nodeId - The node ID to get output for
 * @returns {NodeOutput | null}
 */
export function useNodeOutput(nodeId) {
  const { nodeOutputs } = useExecutionState();
  return nodeOutputs[nodeId] || null;
}

/**
 * Hook to check if a node has been executed
 * @param {string} nodeId - The node ID to check
 * @returns {boolean}
 */
export function useNodeHasExecuted(nodeId) {
  const { nodeOutputs } = useExecutionState();
  return !!nodeOutputs[nodeId];
}

export default ExecutionContext;
