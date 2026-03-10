/**
 * Unified Workflow Designer
 * Consolidates ModernWorkflowDesigner (foundation) + Legacy WorkflowDesigner (features)
 * 
 * Features:
 * - Clean architecture from ModernWorkflowDesigner
 * - Export/Import from legacy
 * - Duplicate/Reset from legacy
 * - Editable workflow name from legacy
 * - WebSocket support (replaces polling)
 */

import React, { useState, useEffect, useContext, lazy, Suspense, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import AuthContext from '../contexts/AuthContext';
import { ExecutionContextProvider, useExecutionContext, useExecutionActions } from '../contexts/ExecutionContext';
import { api } from '../utils/api';
import { useNotifications } from './NotificationProvider';
import webSocketClient from '../utils/websocket';
import Sidebar from './layout/Sidebar';
import { SkeletonCanvas, SkeletonVersionHistory } from './ui/Skeleton';
import ConfirmationModal from './ui/ConfirmationModal';
import {
    Save,
    ArrowLeft,
    Activity,
    Download,
    Upload,
    Copy,
    RotateCcw,
    History,
    Edit2,
    Undo2,
    Redo2,
    Eye,
    EyeOff,
    Plus,
    X,
    MessageSquare
} from 'lucide-react';

// Lazy load heavy components
const WorkflowCanvas = lazy(() => import(/* webpackChunkName: "workflow-canvas" */ './nodes/WorkflowCanvas'));
const VersionHistory = lazy(() => import(/* webpackChunkName: "version-history" */ './VersionHistory'));
const ExecutionReplay = lazy(() => import(/* webpackChunkName: "execution-replay" */ './ExecutionReplay'));
const CompassPanel = lazy(() => import(/* webpackChunkName: "compass" */ './CompassPanel'));
const ExecutionPanel = lazy(() => import(/* webpackChunkName: "execution-panel" */ './ExecutionPanel'));

// Memoized Canvas Toolbar to prevent re-renders
const CanvasToolbarButtons = React.memo(({
    isExecuting,
    hasNodes,
    showAIChat,
    isPaletteOpen,
    onExecute,
    onStopExecution,
    onTogglePalette,
    onToggleAIChat
}) => {
    return (
        <>
            {/* Floating Execute Button - Top Left of Canvas */}
            <div className="absolute top-4 left-4 z-50 flex items-center gap-2">
                <button
                    onClick={onExecute}
                    disabled={isExecuting || !hasNodes}
                    className={`
                        flex items-center gap-2 px-5 py-2 rounded-lg font-semibold text-sm transition-all shadow-lg
                        ${isExecuting || !hasNodes
                            ? 'bg-gray-300 cursor-not-allowed text-gray-500'
                            : 'bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white shadow-green-500/25 hover:shadow-green-500/40'
                        }
                    `}
                    title={!hasNodes ? "Add nodes to execute workflow" : "Execute entire workflow"}
                >
                    <Activity size={16} className={isExecuting ? 'animate-spin' : ''} />
                    {isExecuting ? 'Running...' : 'Execute'}
                </button>
                {isExecuting && (
                    <button
                        onClick={onStopExecution}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all bg-red-500 hover:bg-red-600 text-white shadow-lg"
                        title="Stop execution"
                    >
                        <span className="w-2.5 h-2.5 bg-white rounded-sm"></span>
                        Stop
                    </button>
                )}
            </div>

            {/* Floating Node Library Button - Top Right of Canvas */}
            <div className="absolute top-4 right-4 z-50 flex flex-col gap-2">
                <button
                    onClick={onTogglePalette}
                    className={`flex items-center justify-center w-10 h-10 rounded-lg border shadow-lg transition-all hover:shadow-xl ${isPaletteOpen
                        ? 'bg-blue-50 hover:bg-blue-100 border-blue-200'
                        : 'bg-white hover:bg-gray-50 border-gray-200'
                        }`}
                    title={isPaletteOpen ? "Close Node Library" : "Open Node Library"}
                >
                    {isPaletteOpen
                        ? <X size={20} className="text-blue-600" />
                        : <Plus size={20} className="text-gray-600" />
                    }
                </button>
                <button
                    onClick={onToggleAIChat}
                    className={`flex items-center justify-center w-10 h-10 rounded-lg border shadow-lg transition-all hover:shadow-xl ${showAIChat
                        ? 'bg-gradient-to-r from-violet-600 to-indigo-600 border-violet-500 text-white'
                        : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-600'
                        }`}
                    title="AI Assistant"
                >
                    <MessageSquare size={20} />
                </button>
            </div>
        </>
    );
}, (prevProps, nextProps) => {
    // Only re-render if these specific props change
    return (
        prevProps.isExecuting === nextProps.isExecuting &&
        prevProps.hasNodes === nextProps.hasNodes &&
        prevProps.isPaletteOpen === nextProps.isPaletteOpen &&
        prevProps.showAIChat === nextProps.showAIChat &&
        prevProps.onExecute === nextProps.onExecute &&
        prevProps.onStopExecution === nextProps.onStopExecution &&
        prevProps.onTogglePalette === nextProps.onTogglePalette &&
        prevProps.onToggleAIChat === nextProps.onToggleAIChat
    );
});
const AIChatPanel = lazy(() => import(/* webpackChunkName: "ai-chat" */ './AIChatPanel'));

// Skeleton loading fallback for canvas
const CanvasLoadingFallback = () => (
    <SkeletonCanvas className="flex-1" />
);

// Skeleton loading fallback for panels
const PanelLoadingFallback = () => (
    <SkeletonVersionHistory />
);

// Skeleton for execution replay
const ReplayLoadingFallback = () => (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-4 h-full">
        <div className="flex items-center gap-2 mb-4">
            <div className="w-5 h-5 bg-gray-200 rounded animate-pulse" />
            <div className="h-5 w-32 bg-gray-200 rounded animate-pulse" />
        </div>
        <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 p-3 border border-gray-100 rounded-lg">
                    <div className="w-6 h-6 bg-gray-200 rounded-full animate-pulse" />
                    <div className="flex-1">
                        <div className="h-4 w-3/4 bg-gray-200 rounded animate-pulse mb-1" />
                        <div className="h-3 w-1/2 bg-gray-100 rounded animate-pulse" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const WorkflowDesignerContent = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    useContext(AuthContext);
    const notifications = useNotifications();

    // Get execution context actions
    const { setNodeOutputs, setNodeStatus } = useExecutionActions();

    const searchParams = new URLSearchParams(location.search);
    const initialExecutionId = searchParams.get('executionId');

    const [workflow, setWorkflow] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isExecuting, setIsExecuting] = useState(false);
    const [executionResult, setExecutionResult] = useState(null);
    const [showVersionHistory, setShowVersionHistory] = useState(false);
    const [showExecutionReplay, setShowExecutionReplay] = useState(false);
    const [replayExecutionId, setReplayExecutionId] = useState(null);
    const [showCompass, setShowCompass] = useState(() => {
        return localStorage.getItem('compass_panel_open') === 'true';
    });
    const [showAIChat, setShowAIChat] = useState(false);
    const [compassIssueCount, setCompassIssueCount] = useState(0);
    const [compassHealthScore, setCompassHealthScore] = useState(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    // LLM config state — kept in sync with localStorage via onConfigChange callback
    const [llmConfig, setLlmConfig] = useState(() => {
        let savedModel = localStorage.getItem('compass_model');
        if (savedModel === 'gemini-1.5-flash' || savedModel === 'gemini-1.5-flash-002') savedModel = 'gemini-2.0-flash';
        if (savedModel === 'llama3-70b-8192') savedModel = 'llama-3.3-70b-versatile';
        if (savedModel === 'llama3-8b-8192') savedModel = 'llama-3.1-8b-instant';
        if (savedModel === 'gemma-7b-it') savedModel = 'gemma2-9b-it';
        
        return {
            provider: localStorage.getItem('compass_provider') || 'openai',
            model: savedModel || 'gpt-3.5-turbo',
            apiKey: localStorage.getItem('compass_api_key') || ''
        };
    });

    // Called by CompassPanel when the user clicks "Save Configuration"
    const handleLlmConfigChange = useCallback(() => {
        let savedModel = localStorage.getItem('compass_model');
        if (savedModel === 'gemini-1.5-flash' || savedModel === 'gemini-1.5-flash-002') savedModel = 'gemini-2.0-flash';
        if (savedModel === 'llama3-70b-8192') savedModel = 'llama-3.3-70b-versatile';
        if (savedModel === 'llama3-8b-8192') savedModel = 'llama-3.1-8b-instant';
        if (savedModel === 'gemma-7b-it') savedModel = 'gemma2-9b-it';

        setLlmConfig({
            provider: localStorage.getItem('compass_provider') || 'openai',
            model: savedModel || 'gpt-3.5-turbo',
            apiKey: localStorage.getItem('compass_api_key') || ''
        });
    }, []);

    // Execution Panel state - Requirements 1.1, 6.1, 6.2, 6.3
    const [showExecutionPanel, setShowExecutionPanel] = useState(!!initialExecutionId);
    const [currentExecutionId, setCurrentExecutionId] = useState(initialExecutionId);

    // Watch for URL changes
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const execId = params.get('executionId');
        if (execId) {
            setCurrentExecutionId(execId);
            setShowExecutionPanel(true);
        }
    }, [location.search]);

    // Fetch historical execution data and apply node statuses to the canvas
    // This runs when viewing a past execution via the Eye icon (?executionId=...)
    useEffect(() => {
        if (!currentExecutionId || !workflow?.id) return;

        const fetchAndApplyExecutionStatus = async () => {
            try {
                const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';
                const response = await fetch(`${apiBaseUrl}/api/executions/${currentExecutionId}/summary`, {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    }
                });
                if (!response.ok) return;
                const data = await response.json();

                if (!isMountedRef.current) return;

                // Apply node statuses to ExecutionContext so the canvas colors update
                if (data.nodes && Array.isArray(data.nodes)) {
                    const statusMap = {};
                    const outputMap = {};
                    data.nodes.forEach(node => {
                        if (node.status && node.status !== 'pending') {
                            statusMap[node.nodeId] = node.status;
                            outputMap[node.nodeId] = {
                                data: node.outputs,
                                status: node.status,
                                executedAt: node.completedAt || node.startedAt,
                                error: node.error
                            };
                        }
                    });
                    // Bulk update nodeStatus via setNodeStatus (called per node)
                    Object.entries(statusMap).forEach(([nodeId, status]) => {
                        setNodeStatus(nodeId, status);
                    });
                    setNodeOutputs(outputMap);
                }
            } catch (error) {
                console.warn('Failed to load execution status for canvas:', error);
            }
        };

        fetchAndApplyExecutionStatus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentExecutionId, workflow?.id]);

    // Handle execution status change from ExecutionPanel
    const handleExecutionStatusChange = useCallback((nodeId, status, nodeData) => {
        if (nodeId && status) {
            // Map backend status to frontend status
            const mappedStatus = status === 'completed' ? 'success' :
                status === 'failed' ? 'error' : status;
            setNodeStatus(nodeId, mappedStatus);
        }
    }, [setNodeStatus]);

    // Save Confirmation Modal state
    const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
    // Reset Confirmation Modal state
    const [showResetConfirmation, setShowResetConfirmation] = useState(false);

    // Minimap visibility state
    const [showMiniMap, setShowMiniMap] = useState(() => {
        const saved = localStorage.getItem('minimap_visible');
        return saved !== null ? saved === 'true' : true;
    });

    // Workflow name editing state
    const [isEditingName, setIsEditingName] = useState(false);
    const nameInputRef = useRef(null);

    // Undo/Redo state - will be set by WorkflowCanvas
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const undoRef = useRef(null);
    const redoRef = useRef(null);

    // CRITICAL: Track if component is mounted to prevent state updates after unmount
    // This is the key fix for slow navigation
    const isMountedRef = useRef(true);

    // Cleanup on unmount - set mounted flag to false immediately
    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    // Handle sidebar state changes
    const handleSidebarToggle = useCallback((isCollapsed) => {
        // Skip if unmounted - prevents slow navigation
        if (!isMountedRef.current) return;
        setSidebarCollapsed(isCollapsed);
    }, []);

    // Track if workflow has been loaded to prevent duplicate fetches
    const [hasLoaded, setHasLoaded] = useState(false);

    // Connect WebSocket on mount
    useEffect(() => {
        // Connect to WebSocket server for real-time updates
        webSocketClient.connect('dev-user-123').catch(err => {
            console.warn('WebSocket connection failed:', err);
        });

        return () => {
            // Don't disconnect on unmount - keep connection alive for other components
        };
    }, []);

    useEffect(() => {
        // Only fetch once per workflow ID
        if (hasLoaded) return;

        // Create abort controller to cancel fetch if component unmounts
        const abortController = new AbortController();

        const fetchWorkflow = async () => {
            if (!id || id === 'new') {
                // Skip if unmounted - prevents slow navigation
                if (!isMountedRef.current) return;

                // Create new workflow
                setWorkflow({
                    id: null,
                    name: 'Untitled Workflow',
                    description: '',
                    nodes: [],
                    connections: [],
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                });
                setLoading(false);
                setHasLoaded(true);
                return;
            }

            try {
                setLoading(true);
                const response = await api.workflows.get(id, { signal: abortController.signal });

                // Skip if unmounted during fetch - prevents slow navigation
                if (!isMountedRef.current) return;

                // Convert workflow data to ReactFlow format
                const workflowData = response;
                const nodes = workflowData.nodes?.map(node => ({
                    id: node.id,
                    type: node.type,
                    position: node.position || { x: 0, y: 0 },
                    data: {
                        ...node.data,
                        name: node.data?.name || node.type,
                        description: node.data?.description || '',
                        config: node.data?.config || {},
                        status: 'idle'
                    }
                })) || [];

                const connections = workflowData.connections?.map(conn => ({
                    id: `${conn.source}-${conn.target}`,
                    source: conn.source,
                    target: conn.target,
                    sourceHandle: conn.sourceHandle || null,
                    targetHandle: conn.targetHandle || null
                })) || [];

                setWorkflow({
                    ...workflowData,
                    nodes,
                    connections
                });

                notifications.success(`Workflow "${workflowData.name}" loaded successfully`);
            } catch (error) {
                // Skip if unmounted - prevents slow navigation
                if (!isMountedRef.current) return;

                console.error('Error fetching workflow:', error);

                // Check if it's an authentication error
                // Handle both axios errors (error.response.status) and formatted API errors (error.status)
                const errorStatus = error.response?.status || error.status;
                if (errorStatus === 401 || errorStatus === 403) {
                    notifications.error('Session expired. Please login again.');
                    // Clear invalid token
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    // Redirect to login
                    navigate('/login');
                } else {
                    notifications.error(error.message || 'Failed to load workflow');
                    navigate('/dashboard');
                }
            } finally {
                // Skip if unmounted - prevents slow navigation
                if (!isMountedRef.current) return;

                setLoading(false);
                setHasLoaded(true);
            }
        };

        fetchWorkflow();

        // Cleanup: abort fetch if component unmounts during request
        return () => {
            abortController.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    // WebSocket integration for real-time execution updates
    useEffect(() => {
        // Auto-open panel when workflow starts - Requirements 6.1
        const handleWorkflowStarted = (data) => {
            // Skip if unmounted - prevents slow navigation
            if (!isMountedRef.current) return;

            if (data.workflowId === workflow?.id) {
                setCurrentExecutionId(data.executionId);
                setShowExecutionPanel(true);
            }
        };

        // Handle instant webhook notifications
        const handleWebhookTriggered = (data) => {
            // Skip if unmounted - prevents slow navigation
            if (!isMountedRef.current) return;

            if (data.workflowId === workflow?.id) {
                notifications.success(`⚡ Webhook triggered! Execution started.`, {
                    duration: 4000
                });
                setCurrentExecutionId(data.executionId);
                setShowExecutionPanel(true);
            }
        };

        webSocketClient.on('workflowStarted', handleWorkflowStarted);
        webSocketClient.on('webhookTriggered', handleWebhookTriggered);

        return () => {
            webSocketClient.off('workflowStarted', handleWorkflowStarted);
            webSocketClient.off('webhookTriggered', handleWebhookTriggered);
        };
        // Only depend on workflow id to avoid re-subscribing on unrelated state changes
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [workflow?.id]);

    // Track unsaved changes for auto-save
    const isDirtyRef = useRef(false);
    const saveTimeoutRef = useRef(null);

    const handleWorkflowChange = useCallback((updatedWorkflow) => {
        // Skip if unmounted - prevents slow navigation
        if (!isMountedRef.current) return;
        setWorkflow(updatedWorkflow);
        isDirtyRef.current = true;
    }, []);

    const handleSave = useCallback(async (quiet = false) => {
        // Skip if unmounted - prevents slow navigation and stale saves
        if (!isMountedRef.current) return;

        try {
            setSaving(true);

            // Convert ReactFlow format back to backend format
            const workflowData = {
                ...workflow,
                nodes: workflow.nodes?.map(node => ({
                    id: node.id,
                    type: node.type,
                    position: node.position,
                    data: node.data
                })) || [],
                connections: workflow.connections?.map(conn => ({
                    source: conn.source,
                    target: conn.target,
                    sourceHandle: conn.sourceHandle,
                    targetHandle: conn.targetHandle
                })) || []
            };

            let response;
            if (workflow.id) {
                const result = await api.workflows.update(workflow.id, workflowData);
                response = result.workflow; // Extract workflow object from structure { message: '', workflow: {} }
            } else {
                response = await api.workflows.create(workflowData);
            }

            // MERGE response with current state to prevent reverting to stale backend data
            // We trust our local nodes/connections more than what the backend just returned immediately after save
            setWorkflow(prev => ({
                ...response,
                nodes: prev.nodes,
                connections: prev.connections
            }));

            // Also update activeWorkflowRef if exists or just let state flow

            isDirtyRef.current = false; // Reset dirty flag
            if (!quiet) {
                notifications.success('Workflow saved successfully');
            }

            // Navigate to the saved workflow if it was new
            if (!workflow.id && response.id) {
                navigate(`/workflows/${response.id}/designer`);
            }

            return response; // Return the saved workflow
        } catch (error) {
            console.error('Save error:', error);

            // Skip if unmounted - prevents slow navigation
            if (!isMountedRef.current) return;

            // Only show error notification if NOT suppressed
            if (!error.suppressErrorToast) {
                notifications.error(error.message || 'Failed to save workflow');
            }
        } finally {
            // Skip if unmounted - prevents slow navigation
            if (!isMountedRef.current) return;
            setSaving(false);
        }
    }, [workflow, navigate, notifications]);

    // Auto-save effect
    useEffect(() => {
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

        if (isDirtyRef.current && workflow?.id) {
            saveTimeoutRef.current = setTimeout(() => {
                // Check if still mounted before auto-saving
                if (isMountedRef.current) {
                    handleSave(true); // true = quiet mode (no toast unless error)
                }
            }, 2000);
        }

        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
                saveTimeoutRef.current = null;
            }
        };
    }, [workflow, handleSave]);

    const handleToggleActive = async (e) => {
        const newActiveState = e.target.checked;

        try {
            // Optimistically update UI
            setWorkflow(prev => ({ ...prev, is_active: newActiveState }));

        // Update backend
            await api.workflows.update(workflow.id, {
                is_active: newActiveState
            });

            // Invalidate dashboard cache so it fetches fresh data on next visit
            if (window.__optimisticCache) {
                window.__optimisticCache.delete('dashboard-workflows');
            }

            notifications.success(
                `Workflow ${newActiveState ? 'activated' : 'deactivated'} successfully`
            );
        } catch (error) {
            console.error('Error toggling workflow active state:', error);
            // Revert on error
            setWorkflow(prev => ({ ...prev, is_active: !newActiveState }));
            notifications.error('Failed to update workflow status', {
                details: error.message
            });
        }
    };

    const handleExecute = useCallback(async (workflowData) => {
        try {
            setIsExecuting(true);
            setExecutionResult(null);

            // Reset node status/outputs to ensure fresh UI
            // But don't clear output tab yet to show persistency
            setNodeOutputs({});
            setNodeStatus({});

            // Save workflow first if it has changes or is new.
            // Always save to ensuring backend has latest version.
            let activeWorkflow = workflow;

            if (isDirtyRef.current || !workflow.id) {
                try {
                    const savedWorkflow = await handleSave(true); // Quiet save
                    if (savedWorkflow) {
                        activeWorkflow = savedWorkflow;
                    }
                } catch (saveError) {
                    console.warn('Save failed before execution (offline mode)', saveError);
                    if (!workflow.id) {
                        // Can't execute a new workflow without ID, but we can try to generate a temp ID or fail gracefully.
                        // For now, let's proceed and see if we can execute in-memory with a temp ID.
                        // But realistically, backend expects an ID in URL. 
                        // Check if handleSave generated an ID locally? No. 
                        // If it's a new workflow and save fails, we are in trouble unless we mock an ID.
                        if (!workflow.id) {
                            notifications.error('Cannot run new unsaved workflow offline. Please save at least once when online.');
                            setIsExecuting(false);
                            return;
                        }
                    }
                    notifications.info('Network issue - Executing in Offline Mode');
                }
            }

            // Client-side validation if API validation fails/is unreacahble
            // (Skipping API validation if we suspect offline)

            // Prepare payload with FULL workflow definition
            const payload = {
                workflow: activeWorkflow, // CRITICAL: Send current workflow state
                executionMode: 'sequential'
            };

            // Execute
            // We pass workflow.id. If offline, api.workflows.execute might fail if it relies on axios without a mock. 
            // BUT, our plan changed backend to accept it. Frontend API calls still need to reach backend (localhost).
            // "Offline" means "No Internet", but user is on localhost?
            // User said "run without internet". This usually means Supabase is down, but Localhost Backend is UP.
            // So API call to localhost:4000 works.
            const response = await api.workflows.execute(activeWorkflow.id, payload);

            const executionId = response.executionId;

            if (!executionId) {
                throw new Error('No executionId in response');
            }

            // If user navigated away while execution request was in-flight, skip updates
            if (!isMountedRef.current) {
                return;
            }

            if (isMountedRef.current) {
                setExecutionResult({ executionId, ...response });
                setCurrentExecutionId(executionId);

                // Auto-open execution panel when execution starts
                setShowExecutionPanel(true);

                if (response.success) {
                    notifications.success(`Workflow executed successfully!`);
                    setIsExecuting(false);
                } else {
                    if (response.status === 'running') {
                        notifications.success('Workflow execution started');
                    } else {
                        // If it completed immediately with failure
                        notifications.error('Workflow execution failed');
                        setIsExecuting(false);
                    }
                }
            }

        } catch (error) {
            console.error('Error executing workflow:', error);

            // If user navigated away during error handling, skip updates
            if (!isMountedRef.current) {
                return;
            }

            // Determine if it's a network error (Supabase or Backend)
            // If it's backend axios error:
            if (error.message && error.message.includes('Network')) {
                notifications.error('Network error - Backend unreachable');
            } else {
                notifications.error(`Failed to execute: ${error.message}`);
            }
            setIsExecuting(false);
        }
    }, [workflow, handleSave, setNodeOutputs, setNodeStatus, notifications]);

    // ===== PORTED FEATURES FROM LEGACY =====

    // Export workflow to JSON (using backend API)
    const exportWorkflow = async () => {
        try {
            if (!workflow.id) {
                notifications.error('Please save the workflow first');
                return;
            }

            const exportData = await api.workflows.export(workflow.id, 'json');
            const dataBlob = new Blob([exportData], { type: 'application/json' });
            const url = URL.createObjectURL(dataBlob);

            const link = document.createElement('a');
            link.href = url;
            link.download = `${workflow.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_workflow.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            notifications.success('Workflow exported successfully');
        } catch (error) {
            console.error('Export error:', error);
            notifications.error('Failed to export workflow');
        }
    };

    // Import workflow from JSON (using backend API)
    const importWorkflow = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const fileContent = e.target.result;
                const format = file.name.endsWith('.yaml') || file.name.endsWith('.yml') ? 'yaml' : 'json';

                // Use backend API for import with validation
                const importedWorkflow = await api.workflows.import(fileContent, format);

                notifications.success(`Workflow "${importedWorkflow.name}" imported successfully`);
                navigate(`/workflows/${importedWorkflow.id}/designer`);
            } catch (error) {
                console.error('Import error:', error);
                notifications.error(error.message || 'Failed to import workflow - Invalid file format');
            }
        };
        reader.readAsText(file);

        // Clear the input
        event.target.value = '';
    };

    // Duplicate workflow (using backend clone API)
    const duplicateWorkflow = async () => {
        try {
            if (!workflow.id) {
                notifications.error('Please save the workflow first');
                return;
            }

            const result = await api.workflows.clone(workflow.id);

            notifications.success('Workflow duplicated successfully');
            navigate(`/workflows/${result.id}/designer`);
        } catch (error) {
            console.error('Clone error:', error);
            notifications.error('Failed to duplicate workflow');
        }
    };

    // Reset workflow
    const handleResetConfirm = () => {
        setWorkflow({
            ...workflow,
            nodes: [],
            connections: []
        });
        setExecutionResult(null);
        setShowResetConfirmation(false);
        notifications.info('Workflow reset successfully');
    };

    const resetWorkflow = () => {
        setShowResetConfirmation(true);
    };

    // Ref to store the canvas highlight function
    const canvasHighlightRef = useRef(null);

    // Handle node highlighting from ExecutionPanel - Requirements 3.5, 4.6, 5.4
    const handleNodeHighlight = useCallback((nodeId) => {
        // Call the canvas highlight function if available
        if (canvasHighlightRef.current) {
            canvasHighlightRef.current(nodeId);
        }
    }, []);

    // Callback for undo/redo state changes from WorkflowCanvas
    const handleUndoRedoChange = useCallback((undo, redo, _canUndo, _canRedo) => {
        undoRef.current = undo;
        redoRef.current = redo;
        setCanUndo(_canUndo);
        setCanRedo(_canRedo);
    }, []);

    // Callback to receive the highlight function from WorkflowCanvas
    const setCanvasHighlightFunction = useCallback((highlightFn) => {
        canvasHighlightRef.current = highlightFn;
    }, []);

    // Ref to store the toggle palette function from WorkflowCanvas
    const togglePaletteRef = useRef(null);

    // Track palette open/close state for the toolbar button icon
    const [isPaletteOpen, setIsPaletteOpen] = useState(false);

    // Callback to receive the toggle palette function from WorkflowCanvas
    const setTogglePaletteFunction = useCallback((toggleFn) => {
        togglePaletteRef.current = toggleFn;
    }, []);

    // Toggle node palette visibility
    const handleTogglePalette = useCallback(() => {
        if (togglePaletteRef.current) {
            togglePaletteRef.current();
        }
    }, []);

    // Toggle execution panel visibility
    const toggleExecutionPanel = useCallback(() => {
        setShowExecutionPanel(prev => !prev);
    }, []);

    // Toggle compass panel visibility
    const toggleCompass = useCallback(() => {
        setShowCompass(prev => {
            const newValue = !prev;
            localStorage.setItem('compass_panel_open', newValue.toString());
            return newValue;
        });
    }, []);

    // Toggle AI chat panel visibility
    const toggleAIChat = useCallback(() => {
        setShowAIChat(prev => {
            const newValue = !prev;
            localStorage.setItem('ai_chat_panel_open', String(newValue));
            return newValue;
        });
    }, []);

    // Stop execution handler
    const handleStopExecution = useCallback(() => {
        setIsExecuting(false);
        notifications.info('Execution stopped');
    }, [notifications]);

    // Toggle minimap visibility
    const toggleMiniMap = useCallback(() => {
        setShowMiniMap(prev => {
            const newValue = !prev;
            localStorage.setItem('minimap_visible', newValue.toString());
            return newValue;
        });
    }, []);

    // Undo/Redo handlers
    const handleUndo = useCallback((event) => {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (undoRef.current) {
            undoRef.current();
        }
    }, []);

    const handleRedo = useCallback((event) => {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (redoRef.current) {
            redoRef.current();
        }
    }, []);

    // Handle compass issue count changes
    const handleCompassIssueCountChange = useCallback((count) => {
        setCompassIssueCount(count);
    }, []);

    // Handle compass health score changes
    const handleCompassHealthChange = useCallback((healthScore) => {
        setCompassHealthScore(healthScore?.score ?? null);
    }, []);

    // Handle workflow name editing
    const handleNameEdit = useCallback(() => {
        setIsEditingName(true);
        // Focus the input after state update
        setTimeout(() => {
            if (nameInputRef.current) {
                nameInputRef.current.focus();
                nameInputRef.current.select();
            }
        }, 0);
    }, []);

    const handleNameBlur = useCallback(() => {
        setIsEditingName(false);
        // Ensure name is not empty
        if (!workflow?.name?.trim()) {
            setWorkflow(prev => ({ ...prev, name: 'Untitled Workflow' }));
        }
    }, [workflow?.name]);

    const handleNameKeyDown = useCallback((e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            nameInputRef.current?.blur();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            nameInputRef.current?.blur();
        }
    }, []);

    if (loading) {
        return (
            <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
                <Sidebar onSidebarToggle={handleSidebarToggle} />
                <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
                    <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden">
                        {/* Header skeleton */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border/40">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-gray-200 rounded-xl animate-pulse" />
                                <div>
                                    <div className="h-6 w-48 bg-gray-200 rounded animate-pulse mb-1" />
                                    <div className="h-4 w-32 bg-gray-100 rounded animate-pulse" />
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-32 bg-primary/20 rounded-xl animate-pulse" />
                            </div>
                        </div>
                        {/* Canvas skeleton */}
                        <SkeletonCanvas className="flex-1" />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
            {/* Sidebar */}
            <Sidebar
                className="hidden md:flex flex-shrink-0"
                compassIssueCount={compassIssueCount}
                onCompassClick={toggleCompass}
                onSidebarToggle={handleSidebarToggle}
            />

            {/* Main Content Area */}
            <div className={`flex-1 flex min-w-0 bg-background p-4 pl-0 transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
                {/* Compass Panel - Left Side */}
                {showCompass && (
                    <Suspense fallback={<PanelLoadingFallback />}>
                        <CompassPanel
                            workflow={workflow}
                            isOpen={showCompass}
                            onClose={() => {
                                setShowCompass(false);
                                localStorage.setItem('compass_panel_open', 'false');
                            }}
                            onNodeHighlight={handleNodeHighlight}
                            onIssueCountChange={handleCompassIssueCountChange}
                            onHealthChange={handleCompassHealthChange}
                            onConfigChange={handleLlmConfigChange}
                            onAddNode={(nodeType) => {
                                // Add node to workflow - will be picked up by canvas
                                const newNode = {
                                    id: `${nodeType}-${Date.now()}`,
                                    type: nodeType,
                                    position: { x: 250, y: 250 },
                                    data: {
                                        name: nodeType.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                                        config: {},
                                        status: 'idle'
                                    }
                                };
                                setWorkflow(prev => ({
                                    ...prev,
                                    nodes: [...(prev.nodes || []), newNode]
                                }));
                            }}
                        />
                    </Suspense>
                )}

                <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden relative">

                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-border/40 bg-white/80 backdrop-blur-sm z-10">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground"
                            >
                                <ArrowLeft size={20} />
                            </button>

                            <div>
                                <div className="flex items-center gap-2">
                                    {isEditingName ? (
                                        <input
                                            ref={nameInputRef}
                                            type="text"
                                            value={workflow?.name || ''}
                                            onChange={(e) => setWorkflow({ ...workflow, name: e.target.value })}
                                            onBlur={handleNameBlur}
                                            onKeyDown={handleNameKeyDown}
                                            className="text-xl font-bold text-foreground bg-white border-2 border-primary rounded-lg px-3 py-1 outline-none placeholder:text-muted-foreground w-full max-w-md"
                                            placeholder="Workflow Name"
                                        />
                                    ) : (
                                        <>
                                            <h1 className="text-xl font-bold text-foreground">
                                                {workflow?.name || 'Untitled Workflow'}
                                            </h1>
                                            <button
                                                onClick={handleNameEdit}
                                                className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground flex-shrink-0"
                                                title="Edit workflow name"
                                            >
                                                <Edit2 size={18} />
                                            </button>
                                        </>
                                    )}
                                </div>
                                {workflow?.description && (
                                    <p className="text-sm text-muted-foreground mt-1">{workflow.description}</p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            {/* Execution Status */}
                            {isExecuting && (
                                <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-full text-sm font-medium animate-pulse">
                                    <Activity size={16} />
                                    <span>Executing...</span>
                                </div>
                            )}

                            {/* Active Toggle - Always visible, disabled for unsaved workflows */}
                            <label
                                className={`relative inline-flex items-center ${workflow?.id ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
                                title={
                                    !workflow?.id
                                        ? "Save workflow first to activate"
                                        : workflow?.is_active
                                            ? "Workflow is active"
                                            : "Workflow is inactive"
                                }
                            >
                                <input
                                    type="checkbox"
                                    checked={workflow?.is_active || false}
                                    onChange={handleToggleActive}
                                    disabled={!workflow?.id}
                                    className="sr-only peer disabled:cursor-not-allowed"
                                />
                                <div className={`w-11 h-6 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all ${workflow?.id
                                    ? 'bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 after:border-gray-300 peer-checked:bg-primary'
                                    : 'bg-gray-100 after:border-gray-200 cursor-not-allowed'
                                    }`}></div>
                                <span className="ml-2 text-sm font-medium text-muted-foreground">
                                    {workflow?.is_active ? 'Active' : 'Inactive'}
                                </span>
                            </label>

                            <div className="h-6 w-px bg-border mx-2" />

                            {/* Action Buttons */}
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={exportWorkflow}
                                    className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground"
                                    title="Export workflow as JSON file"
                                >
                                    <Download size={18} />
                                </button>

                                <label className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground cursor-pointer" title="Import workflow from JSON/YAML file">
                                    <Upload size={18} />
                                    <input
                                        type="file"
                                        accept=".json,.yaml,.yml"
                                        onChange={importWorkflow}
                                        className="hidden"
                                    />
                                </label>

                                <button
                                    onClick={duplicateWorkflow}
                                    className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground"
                                    title="Create a copy of this workflow"
                                >
                                    <Copy size={18} />
                                </button>

                                <button
                                    onClick={() => setShowVersionHistory(true)}
                                    disabled={!workflow?.id}
                                    className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
                                    title="View and restore previous versions"
                                >
                                    <History size={18} />
                                </button>

                                <button
                                    onClick={resetWorkflow}
                                    className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground"
                                    title="Clear all nodes and connections"
                                >
                                    <RotateCcw size={18} />
                                </button>

                                <div className="h-6 w-px bg-border mx-1" />

                                {/* Undo/Redo buttons */}
                                <button
                                    onClick={handleUndo}
                                    onMouseDown={(e) => e.preventDefault()}
                                    disabled={!canUndo}
                                    className={`p-2 rounded-xl transition-colors ${canUndo ? 'hover:bg-secondary text-muted-foreground hover:text-foreground' : 'text-muted-foreground/40 cursor-not-allowed'}`}
                                    title="Undo (Ctrl+Z)"
                                >
                                    <Undo2 size={18} />
                                </button>

                                <button
                                    onClick={handleRedo}
                                    onMouseDown={(e) => e.preventDefault()}
                                    disabled={!canRedo}
                                    className={`p-2 rounded-xl transition-colors ${canRedo ? 'hover:bg-secondary text-muted-foreground hover:text-foreground' : 'text-muted-foreground/40 cursor-not-allowed'}`}
                                    title="Redo (Ctrl+Shift+Z)"
                                >
                                    <Redo2 size={18} />
                                </button>

                                <div className="h-6 w-px bg-border mx-1" />

                                {/* Minimap toggle */}
                                <button
                                    onClick={toggleMiniMap}
                                    className={`p-2 rounded-xl transition-colors ${showMiniMap ? 'bg-primary/10 text-primary' : 'hover:bg-secondary text-muted-foreground hover:text-foreground'}`}
                                    title={showMiniMap ? "Hide canvas minimap" : "Show canvas minimap"}
                                >
                                    {showMiniMap ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>

                            <button
                                onClick={() => setShowSaveConfirmation(true)}
                                disabled={saving}
                                className={`
                                    flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs transition-all
                                    ${saving
                                        ? 'bg-primary/80 cursor-not-allowed'
                                        : 'bg-primary hover:bg-primary/90 shadow-md shadow-primary/10'} 
                                    text-primary-foreground
                                `}
                            >
                                {saving ? 'Saving...' : 'Save'}
                            </button>
                        </div>
                    </div>

                    {/* Canvas Area */}
                    <div className="flex-1 relative bg-slate-50/50" style={{ minHeight: '500px', height: '100%' }}>
                        {/* Memoized Canvas Toolbar Buttons */}
                        <CanvasToolbarButtons
                            isExecuting={isExecuting}
                            hasNodes={!!workflow?.nodes?.length}
                            showAIChat={showAIChat}
                            isPaletteOpen={isPaletteOpen}
                            onExecute={handleExecute}
                            onStopExecution={handleStopExecution}
                            onTogglePalette={handleTogglePalette}
                            onToggleAIChat={toggleAIChat}
                        />

                        <Suspense fallback={<CanvasLoadingFallback />}>
                            <WorkflowCanvas
                                workflow={workflow}
                                onWorkflowChange={handleWorkflowChange}
                                onExecute={handleExecute}
                                showExecutionPanel={showExecutionPanel}
                                onToggleExecutionPanel={toggleExecutionPanel}
                                onNodeHighlight={handleNodeHighlight}
                                onRegisterHighlight={setCanvasHighlightFunction}
                                onTogglePalette={setTogglePaletteFunction}
                                onPaletteVisibilityChange={setIsPaletteOpen}
                                showCompass={showCompass}
                                compassHealth={compassHealthScore}
                                onToggleCompass={toggleCompass}
                                showMiniMap={showMiniMap}
                                onUndoRedoChange={handleUndoRedoChange}
                            />
                        </Suspense>
                    </div>

                    {/* Version History Panel */}
                    {showVersionHistory && workflow?.id && (
                        <div className="absolute right-4 top-20 w-96 z-50">
                            <Suspense fallback={<PanelLoadingFallback />}>
                                <VersionHistory
                                    workflowId={workflow.id}
                                    onRollback={(updatedWorkflow) => {
                                        setWorkflow(updatedWorkflow);
                                        setShowVersionHistory(false);
                                        notifications.success('Workflow rolled back successfully');
                                    }}
                                    onClose={() => setShowVersionHistory(false)}
                                />
                            </Suspense>
                        </div>
                    )}

                    {/* Execution Replay Panel */}
                    {showExecutionReplay && replayExecutionId && (
                        <div className="absolute right-4 top-20 w-96 h-[600px] z-50">
                            <Suspense fallback={<ReplayLoadingFallback />}>
                                <ExecutionReplay
                                    executionId={replayExecutionId}
                                    onClose={() => {
                                        setShowExecutionReplay(false);
                                        setReplayExecutionId(null);
                                    }}
                                    onNodeHighlight={(nodeId) => {
                                        // Could highlight node on canvas
                                    }}
                                />
                            </Suspense>
                        </div>
                    )}

                    {/* Save Confirmation Modal */}
                    <ConfirmationModal
                        isOpen={showSaveConfirmation}
                        onClose={() => setShowSaveConfirmation(false)}
                        onConfirm={() => {
                            setShowSaveConfirmation(false);
                            handleSave();
                        }}
                        title="Save Workflow?"
                        message="Are you sure you want to save the changes to this workflow?"
                        confirmText="Save Changes"
                        type="info"
                    />

                    {/* Reset Confirmation Modal */}
                    <ConfirmationModal
                        isOpen={showResetConfirmation}
                        onClose={() => setShowResetConfirmation(false)}
                        onConfirm={handleResetConfirm}
                        title="Reset Workflow?"
                        message="Are you sure you want to reset this workflow? This will clear all nodes and connections."
                        confirmText="Reset Workflow"
                        type="danger"
                    />

                    {/* Execution Panel - Requirements 1.1, 6.1, 6.2, 6.3 */}
                    <Suspense fallback={null}>
                        <ExecutionPanel
                            isOpen={showExecutionPanel}
                            onClose={() => setShowExecutionPanel(false)}
                            onOpen={() => setShowExecutionPanel(true)}
                            executionId={currentExecutionId || executionResult?.executionId}
                            workflow={workflow}
                            onNodeHighlight={handleNodeHighlight}
                            onExecutionStatusChange={handleExecutionStatusChange}
                        />
                    </Suspense>

                    {/* AI Chat Panel */}
                    <Suspense fallback={null}>
                        <AIChatPanel
                            isOpen={showAIChat}
                            onClose={() => setShowAIChat(false)}
                            workflow={workflow}
                            workflowId={workflow?.id}
                            llmConfig={llmConfig}
                            onNodeHighlight={handleNodeHighlight}
                        />
                    </Suspense>
                </div>
            </div>
        </div>
    );
};

export default function WorkflowDesigner() {
    return (
        <ExecutionContextProvider>
            <WorkflowDesignerContent />
        </ExecutionContextProvider>
    );
}
