/**
 * Execution Output & Log Panel
 * A resizable bottom panel for viewing workflow execution results
 * 
 * Features:
 * - Slide-up animation from bottom
 * - Resizable via drag handle
 * - Height clamping (150px min, 70% viewport max)
 * - Height persistence to localStorage
 * - Tab navigation (Output, Logs, Errors)
 * - Error count badge
 * - Scroll position preservation per tab
 * - Real-time WebSocket updates for execution progress
 * - Execution control (pause/resume/cancel)
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  GripHorizontal,
  FileOutput,
  ScrollText,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Search,
  Loader2,
  Download,
  Clock,
  CheckCircle,
  XCircle,
  History,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import OutputTab from './OutputTab';
import LogsTab from './LogsTab';
import ErrorsTab from './ErrorsTab';
import webSocketClient from '../utils/websocket';
import { api } from '../utils/api';

// Constants for panel height constraints
const MIN_PANEL_HEIGHT = 150;
const MAX_PANEL_HEIGHT_PERCENT = 0.7; // 70% of viewport
const STORAGE_KEY = 'execution_panel_height';
const DEFAULT_HEIGHT = 300;

/**
 * Clamps the panel height between min and max values
 * @param {number} height - The desired height
 * @param {number} viewportHeight - The current viewport height
 * @returns {number} - The clamped height
 */
export const clampPanelHeight = (height, viewportHeight) => {
  const maxHeight = Math.floor(viewportHeight * MAX_PANEL_HEIGHT_PERCENT);
  return Math.max(MIN_PANEL_HEIGHT, Math.min(height, maxHeight));
};

/**
 * Gets the persisted panel height from localStorage
 * @returns {number} - The stored height or default
 */
const getStoredHeight = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const height = parseInt(stored, 10);
      if (!isNaN(height) && height >= MIN_PANEL_HEIGHT) {
        return height;
      }
    }
  } catch (e) {
    console.warn('Failed to read panel height from localStorage:', e);
  }
  return DEFAULT_HEIGHT;
};

/**
 * Persists the panel height to localStorage
 * @param {number} height - The height to store
 */
const storeHeight = (height) => {
  try {
    localStorage.setItem(STORAGE_KEY, height.toString());
  } catch (e) {
    console.warn('Failed to store panel height to localStorage:', e);
  }
};

/**
 * Formats a duration in milliseconds to a human-readable string
 * @param {number} ms - Duration in milliseconds
 * @returns {string} - Formatted duration string
 */
export const formatDuration = (ms) => {
  if (!ms || ms < 0) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
};

/**
 * Formats a timestamp to a relative or absolute time string
 * @param {string} timestamp - ISO timestamp
 * @returns {string} - Formatted time string
 */
export const formatExecutionTime = (timestamp) => {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Gets the status icon component for an execution status
 * @param {string} status - Execution status
 * @returns {JSX.Element} - Status icon
 */
const getStatusIcon = (status) => {
  switch (status) {
    case 'completed':
    case 'success':
      return <CheckCircle size={14} className="text-green-500" />;
    case 'failed':
    case 'error':
      return <XCircle size={14} className="text-red-500" />;
    case 'running':
      return <Loader2 size={14} className="text-blue-500 animate-spin" />;
    default:
      return <Clock size={14} className="text-gray-400" />;
  }
};

/**
 * Calculates execution duration from start and end times
 * @param {string} startedAt - Start timestamp
 * @param {string} completedAt - End timestamp
 * @returns {number} - Duration in milliseconds
 */
export const calculateExecutionDuration = (startedAt, completedAt) => {
  if (!startedAt) return 0;
  const start = new Date(startedAt);
  const end = completedAt ? new Date(completedAt) : new Date();
  return end - start;
};

const ExecutionPanel = ({
  isOpen,
  onClose,
  onOpen,
  executionId,
  executionStatus: externalExecutionStatus = {},
  workflow,
  onNodeHighlight,
  // Data props for tabs
  nodes: externalNodes = [],
  logs: externalLogs = [],
  errors: externalErrors = [],
  // Callback for status updates
  onExecutionStatusChange,
  // Callback for execution selection
  onExecutionSelect
}) => {
  // Memory leak prevention
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Panel state
  const [panelHeight, setPanelHeight] = useState(() => {
    const stored = getStoredHeight();
    return clampPanelHeight(stored, window.innerHeight);
  });
  const [isResizing, setIsResizing] = useState(false);
  const [activeTab, setActiveTab] = useState('output');
  const [userSelectedTab, setUserSelectedTab] = useState(false);
  const [logFilter, setLogFilter] = useState('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Real-time execution state - Requirements 6.5
  const [realtimeNodes, setRealtimeNodes] = useState([]);
  const [realtimeLogs, setRealtimeLogs] = useState([]);
  const [realtimeErrors, setRealtimeErrors] = useState([]);
  const [realtimeStatus, setRealtimeStatus] = useState({});
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionProgress, setExecutionProgress] = useState({ completed: 0, total: 0 });

  // Execution control state
  const [executionPaused, setExecutionPaused] = useState(false);
  const [controlActionLoading, setControlActionLoading] = useState(null);

  // Execution history state - Requirements 9.1, 9.2, 9.3, 9.4
  const [executionHistory, setExecutionHistory] = useState([]);
  const [isHistoryDropdownOpen, setIsHistoryDropdownOpen] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedExecutionId, setSelectedExecutionId] = useState(executionId);
  const historyDropdownRef = useRef(null);

  // Merge external and realtime data
  const nodes = externalNodes.length > 0 ? externalNodes : realtimeNodes;
  const logs = externalLogs.length > 0 ? externalLogs : realtimeLogs;
  const errors = externalErrors.length > 0 ? externalErrors : realtimeErrors;
  const executionStatus = Object.keys(externalExecutionStatus).length > 0
    ? externalExecutionStatus
    : realtimeStatus;

  // Scroll position preservation per tab
  const scrollPositions = useRef({ output: 0, logs: 0, errors: 0 });
  const contentRef = useRef(null);

  // Animation state
  const [isAnimating, setIsAnimating] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  // Sync selectedExecutionId with executionId prop
  useEffect(() => {
    setSelectedExecutionId(executionId);
  }, [executionId]);

  // Fetch execution data when executionId changes
  useEffect(() => {
    const fetchExecutionData = async () => {
      if (!executionId) return;

      try {
        // Try to get execution summary first (has more detailed data)
        let executionData;
        const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';
        try {
          const response = await fetch(`${apiBaseUrl}/api/executions/${executionId}/summary`, {
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
          });
          if (response.ok) {
            executionData = await response.json();
          }
        } catch (e) {
          // Fall back to regular execution endpoint
          executionData = await api.executions.get(executionId);
        }

        // Skip if component unmounted
        if (!isMountedRef.current) return;

        if (executionData) {
          // Update realtime state with loaded execution data
          if (executionData.nodes && Array.isArray(executionData.nodes)) {
            setRealtimeNodes(executionData.nodes);
          }
          if (executionData.logs && Array.isArray(executionData.logs)) {
            setRealtimeLogs(executionData.logs);
          }
          if (executionData.errors && Array.isArray(executionData.errors)) {
            setRealtimeErrors(executionData.errors);
          }
          if (executionData.nodeStatus) {
            setRealtimeStatus(executionData.nodeStatus);
          }
          setIsExecuting(executionData.status === 'running');
        }
      } catch (error) {
        console.error('Failed to load execution data:', error);
      }
    };

    if (isOpen && executionId) {
      fetchExecutionData();
    }
  }, [executionId, isOpen]);

  // Fetch execution history when workflow changes - Requirements 9.1
  useEffect(() => {
    const fetchExecutionHistory = async () => {
      if (!workflow?.id) return;

      setIsLoadingHistory(true);
      try {
        const response = await api.workflows.getExecutions(workflow.id);

        // Skip if component unmounted
        if (!isMountedRef.current) return;

        // Handle both array response and object with executions property
        const executions = Array.isArray(response)
          ? response
          : (response?.executions || response?.data || []);
        setExecutionHistory(Array.isArray(executions) ? executions : []);
      } catch (error) {
        console.error('Failed to fetch execution history:', error);

        // Skip if component unmounted
        if (!isMountedRef.current) return;
        setExecutionHistory([]);
      } finally {
        // Skip if component unmounted
        if (!isMountedRef.current) return;
        setIsLoadingHistory(false);
      }
    };

    if (isOpen) {
      fetchExecutionHistory();
    }
  }, [workflow?.id, isOpen]);

  // Close history dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (historyDropdownRef.current && !historyDropdownRef.current.contains(event.target)) {
        setIsHistoryDropdownOpen(false);
      }
    };

    if (isHistoryDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isHistoryDropdownOpen]);

  // Handle execution selection - Requirements 9.2
  const handleExecutionSelect = useCallback(async (execId) => {
    setSelectedExecutionId(execId);
    setIsHistoryDropdownOpen(false);

    if (onExecutionSelect) {
      onExecutionSelect(execId);
    }

    // Load execution data
    try {
      const executionData = await api.executions.get(execId);

      // Skip if component unmounted
      if (!isMountedRef.current) return;

      if (executionData) {
        // Update realtime state with loaded execution data
        setRealtimeNodes(executionData.nodes || []);
        setRealtimeLogs(executionData.logs || []);
        setRealtimeErrors(executionData.errors || []);
        setRealtimeStatus(executionData.nodeStatus || {});
        setIsExecuting(executionData.status === 'running');
        setExecutionPaused(executionData.status === 'paused');
      }
    } catch (error) {
      console.error('Failed to load execution data:', error);
    }
  }, [onExecutionSelect]);

  // Execution control handlers
  const handlePauseExecution = useCallback(async () => {
    if (!selectedExecutionId) return;
    setControlActionLoading('pause');
    try {
      await api.executions.pause(selectedExecutionId);

      // Skip if component unmounted
      if (!isMountedRef.current) return;

      setExecutionPaused(true);
      // Add log entry
      setRealtimeLogs(prev => [...prev, {
        id: `log-pause-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Execution paused by user',
        nodeId: null,
        nodeName: null
      }]);
    } catch (error) {
      console.error('Failed to pause execution:', error);
    } finally {
      // Skip if component unmounted
      if (!isMountedRef.current) return;
      setControlActionLoading(null);
    }
  }, [selectedExecutionId]);

  const handleResumeExecution = useCallback(async () => {
    if (!selectedExecutionId) return;
    setControlActionLoading('resume');
    try {
      await api.executions.resume(selectedExecutionId);

      // Skip if component unmounted
      if (!isMountedRef.current) return;

      setExecutionPaused(false);
      // Add log entry
      setRealtimeLogs(prev => [...prev, {
        id: `log-resume-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Execution resumed by user',
        nodeId: null,
        nodeName: null
      }]);
    } catch (error) {
      console.error('Failed to resume execution:', error);
    } finally {
      // Skip if component unmounted
      if (!isMountedRef.current) return;
      setControlActionLoading(null);
    }
  }, [selectedExecutionId]);

  const handleCancelExecution = useCallback(async () => {
    if (!selectedExecutionId) return;
    setControlActionLoading('cancel');
    try {
      await api.executions.cancel(selectedExecutionId, 'Cancelled by user');

      // Skip if component unmounted
      if (!isMountedRef.current) return;

      setIsExecuting(false);
      setExecutionPaused(false);
      // Add log entry
      setRealtimeLogs(prev => [...prev, {
        id: `log-cancel-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'warn',
        message: 'Execution cancelled by user',
        nodeId: null,
        nodeName: null
      }]);
    } catch (error) {
      console.error('Failed to cancel execution:', error);
    } finally {
      // Skip if component unmounted
      if (!isMountedRef.current) return;
      setControlActionLoading(null);
    }
  }, [selectedExecutionId]);

  // Export all execution data - Requirements 7.3, 7.4
  const handleExportAll = useCallback(() => {
    const exportData = {
      executionId: selectedExecutionId,
      workflowId: workflow?.id,
      workflowName: workflow?.name,
      exportedAt: new Date().toISOString(),
      nodes: nodes.map(node => ({
        nodeId: node.nodeId,
        nodeName: node.nodeName,
        nodeType: node.nodeType,
        status: node.status,
        inputs: node.inputs,
        outputs: node.outputs,
        error: node.error,
        executionTime: node.executionTime,
        startedAt: node.startedAt,
        completedAt: node.completedAt
      })),
      logs: logs,
      errors: errors
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `execution-${selectedExecutionId || 'export'}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [selectedExecutionId, workflow, nodes, logs, errors]);

  // WebSocket integration for real-time execution updates - Requirements 6.5
  useEffect(() => {
    if (!executionId) return;

    // Handler for workflow started event - Requirements 6.1
    const handleWorkflowStarted = (data) => {
      // Skip if component unmounted
      if (!isMountedRef.current) return;

      if (data.executionId === executionId || data.workflowId === workflow?.id) {
        setIsExecuting(true);
        setRealtimeNodes([]);
        setRealtimeLogs([]);
        setRealtimeErrors([]);
        setRealtimeStatus({});
        setExecutionProgress({ completed: 0, total: workflow?.nodes?.length || 0 });

        // Auto-open panel when execution starts - Requirements 6.1
        if (onOpen && !isOpen) {
          onOpen();
        }

        // Add initial log entry
        const startLog = {
          id: `log-start-${Date.now()}`,
          timestamp: data.timestamp || new Date().toISOString(),
          level: 'info',
          message: 'Workflow execution started',
          nodeId: null,
          nodeName: null
        };
        setRealtimeLogs(prev => [...prev, startLog]);
      }
    };

    // Handler for workflow progress (nodeStatus) event - Requirements 6.2, 6.3
    const handleWorkflowProgress = (data) => {
      if (data.executionId !== executionId) return;

      const { nodeId, status, data: nodeData, timestamp } = data;

      // Normalize status: backend sends 'completed' but UI expects 'success'
      const normalizedStatus = status === 'completed' ? 'success' :
        status === 'failed' ? 'error' : status;

      // Extract actual output data - handle various formats from different nodes
      let outputData = nodeData?.data;
      if (nodeData && typeof nodeData === 'object') {
        // Handle { data: ... } wrapper from some nodes
        if (nodeData.data !== undefined) {
          outputData = nodeData.data;
        }
        // Handle direct result (no wrapper) - common for Code/Aggregate nodes
        else if (!nodeData.success && !nodeData.error && !nodeData.executionTime) {
          outputData = nodeData;
        }
      }

      // Extract input data from nodeData
      let inputData = nodeData?.inputs;
      if (nodeData && typeof nodeData === 'object' && nodeData.inputs !== undefined) {
        inputData = nodeData.inputs;
      }

      // Update node status with full data for OutputTab to use
      setRealtimeStatus(prev => ({
        ...prev,
        [nodeId]: {
          status: normalizedStatus,
          data: outputData,  // The actual node output
          inputs: inputData, // The node inputs
          executionTime: nodeData?.executionTime,
          error: nodeData?.error,
          startedAt: timestamp,
          executedAt: timestamp
        }
      }));

      // Notify parent of status change
      if (onExecutionStatusChange) {
        onExecutionStatusChange(nodeId, normalizedStatus, nodeData);
      }

      // Update progress indicator - Requirements 6.4
      if (status === 'completed' || status === 'failed' || status === 'success' || status === 'error') {
        setExecutionProgress(prev => ({
          ...prev,
          completed: prev.completed + 1
        }));
      }

      // Find node name from workflow
      const node = workflow?.nodes?.find(n => n.id === nodeId);
      const nodeName = node?.data?.name || node?.type || nodeId;

      // Add log entry for node status change
      const logEntry = {
        id: `log-${nodeId}-${status}-${Date.now()}`,
        timestamp: timestamp || new Date().toISOString(),
        level: (status === 'failed' || status === 'error') ? 'error' : 'info',
        message: `Node "${nodeName}" ${normalizedStatus}`,
        nodeId,
        nodeName
      };
      setRealtimeLogs(prev => [...prev, logEntry]);

      // Update node data if completed
      if ((status === 'completed' || status === 'success') && (nodeData || outputData)) {
        setRealtimeNodes(prev => {
          const existing = prev.find(n => n.nodeId === nodeId);
          if (existing) {
            return prev.map(n => n.nodeId === nodeId
              ? { ...n, status: 'success', outputs: outputData, inputs: inputData || n.inputs, executionTime: nodeData?.executionTime }
              : n
            );
          }
          return [...prev, {
            nodeId,
            nodeName,
            nodeType: node?.type || 'unknown',
            status: 'success',
            inputs: inputData || {},
            outputs: outputData || {},
            executionTime: nodeData?.executionTime || 0,
            startedAt: timestamp,
            completedAt: new Date().toISOString()
          }];
        });
      }

      // Handle failed node
      if ((status === 'failed' || status === 'error') && nodeData?.error) {
        const errorEntry = {
          nodeId,
          nodeName,
          message: nodeData.error,
          stack: nodeData.stack || '',
          inputData: nodeData.inputs || {},
          timestamp: timestamp || new Date().toISOString()
        };
        setRealtimeErrors(prev => {
          const newErrors = [...prev, errorEntry];
          if (!userSelectedTab && activeTab !== 'errors') {
            setActiveTab('errors');
          }
          return newErrors;
        });

        // Update node with error
        setRealtimeNodes(prev => {
          const existing = prev.find(n => n.nodeId === nodeId);
          if (existing) {
            return prev.map(n => n.nodeId === nodeId
              ? { ...n, status: 'error', error: nodeData.error }
              : n
            );
          }
          return [...prev, {
            nodeId,
            nodeName,
            nodeType: node?.type || 'unknown',
            status: 'error',
            inputs: nodeData.inputs || {},
            outputs: {},
            error: nodeData.error,
            executionTime: 0,
            startedAt: timestamp
          }];
        });
      }

      // Handle running status
      if (status === 'running') {
        setRealtimeNodes(prev => {
          const existing = prev.find(n => n.nodeId === nodeId);
          if (existing) {
            return prev.map(n => n.nodeId === nodeId
              ? { ...n, status: 'running', inputs: inputData || n.inputs }
              : n
            );
          }
          return [...prev, {
            nodeId,
            nodeName,
            nodeType: node?.type || 'unknown',
            status: 'running',
            inputs: inputData || {},
            outputs: {},
            executionTime: 0,
            startedAt: timestamp
          }];
        });
      }
    };

    // Handler for workflow completed event
    const handleWorkflowCompleted = (data) => {
      if (data.executionId !== executionId) return;

      setIsExecuting(false);

      const completionLog = {
        id: `log-complete-${Date.now()}`,
        timestamp: data.timestamp || new Date().toISOString(),
        level: data.success ? 'info' : 'error',
        message: data.success
          ? 'Workflow execution completed successfully'
          : `Workflow execution failed: ${data.error || 'Unknown error'}`,
        nodeId: null,
        nodeName: null
      };
      setRealtimeLogs(prev => [...prev, completionLog]);

      if (!data.success && data.error) {
        const errorEntry = {
          nodeId: 'workflow',
          nodeName: 'Workflow',
          message: data.error,
          stack: '',
          inputData: {},
          timestamp: data.timestamp || new Date().toISOString()
        };
        setRealtimeErrors(prev => {
          const newErrors = [...prev, errorEntry];
          if (!userSelectedTab && activeTab !== 'errors') {
            setActiveTab('errors');
          }
          return newErrors;
        });
      }
    };

    // Handler for nodeStatus event (from ExecutionLogService)
    const handleNodeStatus = (data) => {
      if (data.executionId !== executionId) return;

      const { nodeId, status, data: nodeData } = data;

      // Normalize status
      const normalizedStatus = status === 'completed' ? 'success' :
        status === 'failed' ? 'error' : status;

      // Extract output data - handle various formats
      let outputData = nodeData?.outputs;
      if (nodeData && typeof nodeData === 'object') {
        if (nodeData.outputs !== undefined) {
          outputData = nodeData.outputs;
        } else if (nodeData.data !== undefined) {
          outputData = nodeData.data;
        }
      }

      // Extract input data from nodeData
      let inputData = nodeData?.inputs;

      // Update node status with full data for OutputTab to use
      setRealtimeStatus(prev => ({
        ...prev,
        [nodeId]: {
          status: normalizedStatus,
          data: outputData,  // ExecutionLogService sends outputs directly
          inputs: inputData, // Include inputs from ExecutionLogService
          executionTime: nodeData?.executionTime,
          error: nodeData?.error,
          executedAt: new Date().toISOString()
        }
      }));
    };

    // Subscribe to WebSocket events
    webSocketClient.on('workflowStarted', handleWorkflowStarted);
    webSocketClient.on('workflowProgress', handleWorkflowProgress);
    webSocketClient.on('workflowCompleted', handleWorkflowCompleted);
    webSocketClient.on('nodeStatus', handleNodeStatus);

    return () => {
      webSocketClient.off('workflowStarted', handleWorkflowStarted);
      webSocketClient.off('workflowProgress', handleWorkflowProgress);
      webSocketClient.off('workflowCompleted', handleWorkflowCompleted);
      webSocketClient.off('nodeStatus', handleNodeStatus);
    };
  }, [executionId, workflow, isOpen, onOpen, onExecutionStatusChange]);

  // Handle open/close animation
  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      // Small delay to trigger CSS transition
      requestAnimationFrame(() => {
        setIsAnimating(true);
      });
    } else {
      setIsAnimating(false);
      // Wait for animation to complete before hiding
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Handle viewport resize
  useEffect(() => {
    const handleResize = () => {
      setPanelHeight(prev => clampPanelHeight(prev, window.innerHeight));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Save scroll position when switching tabs
  const saveScrollPosition = useCallback(() => {
    if (contentRef.current) {
      scrollPositions.current[activeTab] = contentRef.current.scrollTop;
    }
  }, [activeTab]);

  // Restore scroll position when tab changes
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = scrollPositions.current[activeTab] || 0;
    }
  }, [activeTab]);

  // Handle tab switch
  const handleTabChange = (tab) => {
    saveScrollPosition();
    setActiveTab(tab);
    setUserSelectedTab(true);
  };

  // Resize handlers
  const handleResizeStart = useCallback((e) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const handleResizeMove = useCallback((e) => {
    if (!isResizing) return;

    const viewportHeight = window.innerHeight;
    const newHeight = viewportHeight - e.clientY;
    const clampedHeight = clampPanelHeight(newHeight, viewportHeight);

    setPanelHeight(clampedHeight);
  }, [isResizing]);

  const handleResizeEnd = useCallback(() => {
    if (isResizing) {
      setIsResizing(false);
      storeHeight(panelHeight);
    }
  }, [isResizing, panelHeight]);

  // Attach mouse event listeners for resize
  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleResizeMove);
      document.addEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = 'ns-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleResizeMove);
      document.removeEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, handleResizeMove, handleResizeEnd]);

  const errorCount = errors.length;

  // Initial set of tab if errors passed as props
  useEffect(() => {
    if (errors.length > 0 && !userSelectedTab && activeTab !== 'errors') {
      setActiveTab('errors');
    }
  }, [errors.length, userSelectedTab]);

  // Pull-up tab when panel is closed - small centered icon
  if (!isVisible) {
    return (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-40">
        <button
          onClick={onOpen}
          className="
            relative flex items-center justify-center
            w-10 h-10 rounded-full
            bg-white border border-gray-200 shadow-md
            hover:bg-gray-50 hover:shadow-lg hover:border-gray-300
            transition-all duration-200
            group
          "
          title="Open Output & Logs Panel"
        >
          <ChevronUp size={20} className="text-gray-500 group-hover:text-blue-500 transition-colors" />
          {errorCount > 0 && (
            <span className="
              absolute -top-1 -right-1
              min-w-[16px] h-[16px] 
              flex items-center justify-center
              bg-red-500 text-white text-[10px] font-bold
              rounded-full px-1
            ">
              {errorCount > 99 ? '99+' : errorCount}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`
        absolute bottom-0 left-0 right-0 z-40
        bg-white border-t border-gray-200 shadow-lg
        transition-transform duration-300 ease-out
        ${isAnimating ? 'translate-y-0' : 'translate-y-full'}
      `}
      style={{ height: panelHeight }}
    >
      {/* Resize Handle */}
      <div
        className={`
          absolute top-0 left-0 right-0 h-2 cursor-ns-resize
          flex items-center justify-center
          hover:bg-gray-100 transition-colors
          ${isResizing ? 'bg-blue-100' : ''}
        `}
        onMouseDown={handleResizeStart}
      >
        <GripHorizontal
          size={16}
          className={`text-gray-400 ${isResizing ? 'text-blue-500' : ''}`}
        />
      </div>

      {/* Header with Tabs */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-100">
        <div className="flex items-center gap-1">
          {/* Output Tab */}
          <button
            onClick={() => handleTabChange('output')}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium
              transition-colors
              ${activeTab === 'output'
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-100'}
            `}
          >
            <FileOutput size={16} />
            Output
          </button>

          {/* Logs Tab */}
          <button
            onClick={() => handleTabChange('logs')}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium
              transition-colors
              ${activeTab === 'logs'
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-100'}
            `}
          >
            <ScrollText size={16} />
            Logs
          </button>

          {/* Errors Tab with Badge */}
          <button
            onClick={() => handleTabChange('errors')}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium
              transition-colors relative
              ${activeTab === 'errors'
                ? 'bg-red-100 text-red-700'
                : 'text-gray-600 hover:bg-gray-100'}
            `}
          >
            <AlertCircle size={16} />
            Errors
            {errorCount > 0 && (
              <span className="
                absolute -top-1 -right-1
                min-w-[18px] h-[18px] 
                flex items-center justify-center
                bg-red-500 text-white text-xs font-bold
                rounded-full px-1
              ">
                {errorCount > 99 ? '99+' : errorCount}
              </span>
            )}
          </button>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2">
          {/* Progress indicator - Requirements 6.4 */}
          {isExecuting && executionProgress.total > 0 && (
            <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-lg">
              <Loader2 size={14} className="text-blue-500 animate-spin" />
              <span className="text-xs font-medium text-blue-700">
                {executionProgress.completed}/{executionProgress.total} nodes
              </span>
              <div className="w-16 h-1.5 bg-blue-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{
                    width: `${executionProgress.total > 0
                      ? (executionProgress.completed / executionProgress.total) * 100
                      : 0}%`
                  }}
                />
              </div>
            </div>
          )}

          {/* Execution Control Buttons - Pause/Resume/Cancel */}
          {isExecuting && selectedExecutionId && (
            <ExecutionControlButtons
              executionId={selectedExecutionId}
              onPause={handlePauseExecution}
              onResume={handleResumeExecution}
              onCancel={handleCancelExecution}
              isPaused={executionPaused}
              isLoading={controlActionLoading}
            />
          )}

          {/* Search input - Requirements 8.1 */}
          <div className="relative">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="pl-7 pr-3 py-1 text-sm border border-gray-200 rounded-lg w-48 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Export All button - Requirements 7.3, 7.4 */}
          {(nodes.length > 0 || logs.length > 0) && (
            <button
              onClick={handleExportAll}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Export all execution data"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}

          {/* Execution history dropdown - Requirements 9.1, 9.3, 9.4 */}
          <div className="relative" ref={historyDropdownRef}>
            <button
              onClick={() => setIsHistoryDropdownOpen(!isHistoryDropdownOpen)}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Execution history"
            >
              <History size={14} />
              <span className="truncate max-w-[100px]">
                {selectedExecutionId
                  ? (selectedExecutionId === executionId ? 'Current' : selectedExecutionId.slice(0, 8) + '...')
                  : 'History'
                }
              </span>
              <ChevronDown size={14} className={`transition-transform ${isHistoryDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown menu */}
            {isHistoryDropdownOpen && (
              <div className="absolute right-0 top-full mt-1 w-72 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-80 overflow-auto">
                <div className="p-2 border-b border-gray-100">
                  <span className="text-xs font-medium text-gray-500">Recent Executions</span>
                </div>

                {isLoadingHistory ? (
                  <div className="p-4 flex items-center justify-center">
                    <Loader2 size={16} className="animate-spin text-gray-400" />
                    <span className="ml-2 text-sm text-gray-500">Loading...</span>
                  </div>
                ) : (!Array.isArray(executionHistory) || executionHistory.length === 0) ? (
                  <div className="p-4 text-center text-sm text-gray-500">
                    No execution history
                  </div>
                ) : (
                  <div className="py-1">
                    {(Array.isArray(executionHistory) ? executionHistory : []).map((exec) => {
                      const isCurrent = exec.id === executionId;
                      const isSelected = exec.id === selectedExecutionId;
                      const duration = calculateExecutionDuration(exec.started_at, exec.completed_at);

                      return (
                        <button
                          key={exec.id}
                          onClick={() => handleExecutionSelect(exec.id)}
                          className={`
                            w-full px-3 py-2 text-left hover:bg-gray-50 transition-colors
                            ${isSelected ? 'bg-blue-50' : ''}
                          `}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {getStatusIcon(exec.status)}
                              <span className="text-sm font-medium text-gray-700">
                                {exec.id.slice(0, 8)}...
                              </span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-700 rounded">
                                  Current
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-gray-500">
                              {formatDuration(duration)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-gray-500">
                              {formatExecutionTime(exec.started_at)}
                            </span>
                            <span className={`text-xs capitalize ${exec.status === 'completed' || exec.status === 'success' ? 'text-green-600' :
                              exec.status === 'failed' || exec.status === 'error' ? 'text-red-600' :
                                exec.status === 'running' ? 'text-blue-600' : 'text-gray-500'
                              }`}>
                              {exec.status}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Close button */}
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            title="Close panel"
          >
            <X size={18} className="text-gray-500" />
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div
        ref={contentRef}
        className="overflow-auto"
        style={{ height: panelHeight - 52 }} // Subtract header height
      >
        {activeTab === 'output' && (
          <OutputTabContent
            nodes={nodes}
            executionStatus={executionStatus}
            onNodeHighlight={onNodeHighlight}
            searchQuery={searchQuery}
          />
        )}

        {activeTab === 'logs' && (
          <LogsTabContent
            logs={logs}
            onNodeHighlight={onNodeHighlight}
            logFilter={logFilter}
            onLogFilterChange={setLogFilter}
            autoScroll={autoScroll}
            onAutoScrollChange={setAutoScroll}
            searchQuery={searchQuery}
          />
        )}

        {activeTab === 'errors' && (
          <ErrorsTabContent
            errors={errors}
            onNodeHighlight={onNodeHighlight}
            hasExecutionData={nodes.length > 0 || logs.length > 0}
            searchQuery={searchQuery}
          />
        )}
      </div>
    </div>
  );
};

// OutputTabContent wrapper that uses the OutputTab component
const OutputTabContent = ({ nodes, executionStatus, onNodeHighlight, searchQuery }) => (
  <OutputTab
    nodes={nodes}
    executionStatus={executionStatus}
    onNodeHighlight={onNodeHighlight}
    searchQuery={searchQuery}
  />
);

// LogsTabContent wrapper that uses the LogsTab component
const LogsTabContent = ({ logs, onNodeHighlight, searchQuery, logFilter, onLogFilterChange, autoScroll, onAutoScrollChange }) => (
  <LogsTab
    logs={logs}
    filter={logFilter}
    onFilterChange={onLogFilterChange}
    searchQuery={searchQuery}
    autoScroll={autoScroll}
    onAutoScrollChange={onAutoScrollChange}
    onNodeHighlight={onNodeHighlight}
  />
);

// ErrorsTabContent wrapper that uses the ErrorsTab component
const ErrorsTabContent = ({ errors, onNodeHighlight, onRetryNode, searchQuery, hasExecutionData }) => (
  <ErrorsTab
    errors={errors}
    onGoToNode={onNodeHighlight}
    onRetryNode={onRetryNode}
    searchQuery={searchQuery}
    hasExecutionData={hasExecutionData}
  />
);

/**
 * Custom hook for managing ExecutionPanel state with auto-open functionality
 * Requirements 6.1: Auto-open panel when execution starts
 * 
 * @param {Object} options - Hook options
 * @param {string} options.workflowId - The workflow ID to listen for
 * @returns {Object} Panel state and handlers
 */
export const useExecutionPanel = (options = {}) => {
  const { workflowId } = options;
  const [isOpen, setIsOpen] = useState(false);
  const [executionId, setExecutionId] = useState(null);
  const [executionStatus, setExecutionStatus] = useState({});

  // Listen for workflow started events to auto-open panel
  useEffect(() => {
    const handleWorkflowStarted = (data) => {
      if (!workflowId || data.workflowId === workflowId) {
        setExecutionId(data.executionId);
        setExecutionStatus({});
        setIsOpen(true); // Auto-open panel - Requirements 6.1
      }
    };

    const handleWorkflowProgress = (data) => {
      if (executionId && data.executionId === executionId) {
        setExecutionStatus(prev => ({
          ...prev,
          [data.nodeId]: data.status
        }));
      }
    };

    const handleWorkflowCompleted = (data) => {
      if (executionId && data.executionId === executionId) {
        // Keep panel open after completion
      }
    };

    webSocketClient.on('workflowStarted', handleWorkflowStarted);
    webSocketClient.on('workflowProgress', handleWorkflowProgress);
    webSocketClient.on('workflowCompleted', handleWorkflowCompleted);

    return () => {
      webSocketClient.off('workflowStarted', handleWorkflowStarted);
      webSocketClient.off('workflowProgress', handleWorkflowProgress);
      webSocketClient.off('workflowCompleted', handleWorkflowCompleted);
    };
  }, [workflowId, executionId]);

  const openPanel = useCallback(() => setIsOpen(true), []);
  const closePanel = useCallback(() => setIsOpen(false), []);
  const togglePanel = useCallback(() => setIsOpen(prev => !prev), []);

  return {
    isOpen,
    executionId,
    executionStatus,
    openPanel,
    closePanel,
    togglePanel,
    setExecutionId
  };
};

/**
 * Calculate progress indicator values
 * Requirements 6.4: Progress indicator accuracy
 * 
 * @param {number} completed - Number of completed nodes
 * @param {number} total - Total number of nodes
 * @returns {Object} Progress data
 */
export const calculateProgress = (completed, total) => {
  if (total <= 0) {
    return { completed: 0, total: 0, percentage: 0 };
  }
  const percentage = Math.round((completed / total) * 100);
  return { completed, total, percentage };
};

/**
 * Execution Control Buttons Component
 * Provides pause/resume/cancel controls for running executions
 */
const ExecutionControlButtons = ({
  executionId,
  onPause,
  onResume,
  onCancel,
  isPaused,
  isLoading
}) => {
  return (
    <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-lg">
      {/* Pause/Resume button */}
      {isPaused ? (
        <button
          onClick={onResume}
          disabled={isLoading === 'resume'}
          className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors disabled:opacity-50"
          title="Resume execution"
        >
          {isLoading === 'resume' ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Play size={14} />
          )}
        </button>
      ) : (
        <button
          onClick={onPause}
          disabled={isLoading === 'pause'}
          className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded transition-colors disabled:opacity-50"
          title="Pause execution"
        >
          {isLoading === 'pause' ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Pause size={14} />
          )}
        </button>
      )}

      {/* Cancel button */}
      <button
        onClick={onCancel}
        disabled={isLoading === 'cancel'}
        className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
        title="Cancel execution"
      >
        {isLoading === 'cancel' ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Square size={14} />
        )}
      </button>

      {/* Status indicator */}
      {isPaused && (
        <span className="text-xs font-medium text-yellow-600 ml-1">Paused</span>
      )}
    </div>
  );
};

export default ExecutionPanel;
