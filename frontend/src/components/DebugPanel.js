
import React, { useState, useEffect, useCallback } from 'react';
import {
    X,
    Play,
    Pause,
    SkipForward,
    SkipBack,
    RotateCcw,
    Trash2,
    Save,
    Bug,
    Activity,
    Database
} from 'lucide-react';
import { api } from '../utils/api';
import './DebugPanel.css';

const DebugPanel = ({
    workflowId,
    executionId,
    onClose,
    nodes = []
}) => {
    const [breakpoints, setBreakpoints] = useState([]);
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [dataEditorContent, setDataEditorContent] = useState('');
    const [selectedNodeId, setSelectedNodeId] = useState(null);

    // Fetch initial data
    useEffect(() => {
        if (workflowId) {
            fetchBreakpoints();
        }
    }, [workflowId]);

    useEffect(() => {
        if (executionId) {
            fetchSession();
            // Poll for session updates
            const interval = setInterval(fetchSession, 1000);
            return () => clearInterval(interval);
        }
    }, [executionId]);

    // Breakpoint management
    const fetchBreakpoints = async () => {
        try {
            const response = await api.debug.getBreakpoints(workflowId);
            setBreakpoints(response.breakpoints || []);
        } catch (err) {
            console.error('Failed to fetch breakpoints:', err);
        }
    };

    const toggleBreakpoint = async (nodeId) => {
        try {
            if (breakpoints.includes(nodeId)) {
                await api.debug.removeBreakpoint(workflowId, nodeId);
            } else {
                await api.debug.setBreakpoint(workflowId, nodeId);
            }
            await fetchBreakpoints();
        } catch (err) {
            setError(err.message);
        }
    };

    const clearAllBreakpoints = async () => {
        try {
            await api.debug.clearBreakpoints(workflowId);
            setBreakpoints([]);
        } catch (err) {
            setError(err.message);
        }
    };

    // Session management
    const fetchSession = async () => {
        if (!executionId) return;
        try {
            const data = await api.debug.getSession(executionId);
            setSession(data);
        } catch (err) {
            // Don't show error if just polling and session finished/not found
            console.debug('Session fetch error:', err);
        }
    };

    const handleControlAction = async (action, ...args) => {
        if (!executionId) return;
        setLoading(true);
        try {
            switch (action) {
                case 'resume':
                    await api.debug.resume(executionId);
                    break;
                case 'step-forward':
                    await api.debug.stepForward(executionId);
                    break;
                case 'step-backward':
                    await api.debug.stepBackward(executionId);
                    break;
                case 'modify':
                    const [nodeId, data] = args;
                    await api.debug.modifyNode(executionId, nodeId, data);
                    break;
            }
            await fetchSession();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveData = () => {
        if (!selectedNodeId || !dataEditorContent) return;
        try {
            const data = JSON.parse(dataEditorContent);
            handleControlAction('modify', selectedNodeId, data);
        } catch (err) {
            setError('Invalid JSON data');
        }
    };

    const getNodeName = (nodeId) => {
        const node = nodes.find(n => n.id === nodeId);
        return node?.data?.name || node?.type || nodeId;
    };

    return (
        <div className="debug-panel">
            <div className="debug-panel-header">
                <h3>Debug Console</h3>
                <button className="close-btn" onClick={onClose} title="Close Debug Panel">
                    <X size={16} />
                </button>
            </div>

            {error && (
                <div className="debug-error">
                    <span>{error}</span>
                    <button onClick={() => setError(null)}><X size={14} /></button>
                </div>
            )}

            {/* Execution Control Section */}
            <div className="debug-section">
                <div className="section-header">
                    <h4>Execution Control</h4>
                    {session && (
                        <div className={`status-indicator ${session.status}`}>
                            {session.status === 'paused' ? <Pause size={12} /> : <Activity size={12} />}
                            {session.status.toUpperCase()}
                        </div>
                    )}
                </div>

                {session && session.currentNodeId && (
                    <div className="execution-status">
                        <span className="current-node">
                            Current Node: <strong>{getNodeName(session.currentNodeId)}</strong>
                        </span>
                    </div>
                )}

                <div className="control-buttons">
                    <button
                        className="control-btn resume-btn"
                        onClick={() => handleControlAction('resume')}
                        disabled={loading || !session || session.status !== 'paused'}
                        title="Resume Execution"
                    >
                        <Play size={14} /> Resume
                    </button>
                    <button
                        className="control-btn step-btn"
                        onClick={() => handleControlAction('step-forward')}
                        disabled={loading || !session || session.status !== 'paused'}
                        title="Step Forward"
                    >
                        <SkipForward size={14} /> Step
                    </button>
                    <button
                        className="control-btn"
                        onClick={() => handleControlAction('step-backward')}
                        disabled={loading || !session || session.status !== 'paused'}
                        title="Step Backward"
                    >
                        <SkipBack size={14} /> Back
                    </button>
                </div>
            </div>

            {/* Breakpoints Section */}
            <div className="debug-section">
                <div className="section-header">
                    <h4>Breakpoints</h4>
                    <button
                        className="clear-all-btn"
                        onClick={clearAllBreakpoints}
                        disabled={breakpoints.length === 0}
                    >
                        Clear All
                    </button>
                </div>

                <div className="breakpoints-list">
                    {breakpoints.length === 0 ? (
                        <div className="empty-state">No breakpoints set</div>
                    ) : (
                        breakpoints.map(nodeId => (
                            <div key={nodeId} className="breakpoint-item">
                                <span className="breakpoint-node">
                                    <Bug size={12} className="inline mr-2" />
                                    {getNodeName(nodeId)}
                                </span>
                                <button
                                    className="remove-breakpoint-btn"
                                    onClick={() => toggleBreakpoint(nodeId)}
                                    title="Remove Breakpoint"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Data Inspection Section */}
            <div className="debug-section">
                <div className="section-header">
                    <h4>Data Inspector</h4>
                </div>

                {session?.currentNodeId ? (
                    <div className="data-display">
                        <div className="data-section">
                            <h5>Inputs</h5>
                            <pre>{JSON.stringify(session.context?.inputs || {}, null, 2)}</pre>
                        </div>
                        <div className="data-section">
                            <h5>Local Variables</h5>
                            <pre>{JSON.stringify(session.context?.variables || {}, null, 2)}</pre>
                        </div>
                        {/* Data Editor for Modifying State */}
                        <div className="data-section">
                            <div className="section-header">
                                <h5>Modify State</h5>
                                <button
                                    className="modify-btn"
                                    onClick={() => {
                                        setSelectedNodeId(session.currentNodeId);
                                        setDataEditorContent(JSON.stringify(session.context?.variables || {}, null, 2));
                                    }}
                                >
                                    Edit
                                </button>
                            </div>
                            {selectedNodeId && (
                                <div className="data-editor">
                                    <textarea
                                        className="data-textarea"
                                        value={dataEditorContent}
                                        onChange={(e) => setDataEditorContent(e.target.value)}
                                    />
                                    <button
                                        className="save-btn"
                                        onClick={handleSaveData}
                                        disabled={loading}
                                    >
                                        <Save size={14} className="inline mr-2" />
                                        Apply Changes
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="empty-state">No active execution context</div>
                )}
            </div>

            {/* Help Section */}
            <div className="debug-help">
                <p>Debug Shortcuts</p>
                <ol>
                    <li>Click node to toggle breakpoint</li>
                    <li>Use Step to execute one node</li>
                    <li>Modify variables during pause</li>
                </ol>
            </div>
        </div>
    );
};

export default DebugPanel;
