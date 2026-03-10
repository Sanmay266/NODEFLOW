/**
 * ExecutionControlPanel
 * UI component for managing execution priority, pause/resume, and cancellation
 * 
 * Features:
 * - View active, queued, and paused executions
 * - Cancel running or queued executions
 * - Pause/Resume running executions
 * - Update execution priority
 * - Extend execution timeout
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Square,
  Clock,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Loader2,
  ChevronDown,
  Timer,
  Zap,
  List,
} from 'lucide-react';
import { api } from '../utils/api';

// Priority level display config
const PRIORITY_CONFIG = {
  0: { label: 'Critical', color: 'bg-red-100 text-red-700 border-red-200', icon: Zap },
  1: { label: 'High', color: 'bg-orange-100 text-orange-700 border-orange-200', icon: ArrowUp },
  5: { label: 'Normal', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: null },
  10: { label: 'Low', color: 'bg-gray-100 text-gray-600 border-gray-200', icon: ArrowDown },
};

const getPriorityConfig = (priority) => {
  if (priority <= 0) return PRIORITY_CONFIG[0];
  if (priority <= 2) return PRIORITY_CONFIG[1];
  if (priority <= 6) return PRIORITY_CONFIG[5];
  return PRIORITY_CONFIG[10];
};

const formatDuration = (ms) => {
  if (!ms || ms < 0) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
};

const ExecutionControlPanel = ({ 
  executionId,
  onStatusChange,
  compact = false,
  showAllExecutions = false,
}) => {
  const [executionInfo, setExecutionInfo] = useState(null);
  const [allExecutions, setAllExecutions] = useState({ active: [], queued: [], paused: [] });
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState(null);
  const [showPriorityDropdown, setShowPriorityDropdown] = useState(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [additionalTimeout, setAdditionalTimeout] = useState(300);

  // Fetch execution info
  const fetchExecutionInfo = useCallback(async () => {
    if (!executionId && !showAllExecutions) return;

    setLoading(true);
    setError(null);

    try {
      if (showAllExecutions) {
        const [activeRes, queuedRes, pausedRes] = await Promise.all([
          api.executions.getActive(),
          api.executions.getQueued(),
          api.executions.getPaused(),
        ]);
        setAllExecutions({
          active: activeRes.executions || [],
          queued: queuedRes.executions || [],
          paused: pausedRes.executions || [],
        });
      }

      if (executionId) {
        const res = await api.executions.getControlInfo(executionId);
        setExecutionInfo(res.execution);
      }
    } catch (err) {
      if (!err.isOffline) {
        setError(err.message || 'Failed to fetch execution info');
      }
    } finally {
      setLoading(false);
    }
  }, [executionId, showAllExecutions]);

  useEffect(() => {
    fetchExecutionInfo();
    // Poll for updates every 2 seconds
    const interval = setInterval(fetchExecutionInfo, 2000);
    return () => clearInterval(interval);
  }, [fetchExecutionInfo]);

  // Cancel execution
  const handleCancel = async (execId, reason = 'User cancelled') => {
    setActionLoading(`cancel-${execId}`);
    try {
      await api.executions.cancel(execId, reason);
      onStatusChange?.('cancelled', execId);
      fetchExecutionInfo();
    } catch (err) {
      setError(err.message || 'Failed to cancel execution');
    } finally {
      setActionLoading(null);
    }
  };

  // Pause execution
  const handlePause = async (execId) => {
    setActionLoading(`pause-${execId}`);
    try {
      await api.executions.pause(execId);
      onStatusChange?.('paused', execId);
      fetchExecutionInfo();
    } catch (err) {
      setError(err.message || 'Failed to pause execution');
    } finally {
      setActionLoading(null);
    }
  };

  // Resume execution
  const handleResume = async (execId) => {
    setActionLoading(`resume-${execId}`);
    try {
      await api.executions.resume(execId);
      onStatusChange?.('resumed', execId);
      fetchExecutionInfo();
    } catch (err) {
      setError(err.message || 'Failed to resume execution');
    } finally {
      setActionLoading(null);
    }
  };

  // Update priority
  const handlePriorityChange = async (execId, newPriority) => {
    setActionLoading(`priority-${execId}`);
    try {
      await api.executions.updatePriority(execId, newPriority);
      setShowPriorityDropdown(false);
      fetchExecutionInfo();
    } catch (err) {
      setError(err.message || 'Failed to update priority');
    } finally {
      setActionLoading(null);
    }
  };

  // Extend timeout
  const handleExtendTimeout = async (execId) => {
    setActionLoading(`timeout-${execId}`);
    try {
      await api.executions.extendTimeout(execId, additionalTimeout);
      setShowTimeoutModal(false);
      fetchExecutionInfo();
    } catch (err) {
      setError(err.message || 'Failed to extend timeout');
    } finally {
      setActionLoading(null);
    }
  };

  // Render single execution controls
  const renderExecutionControls = (exec, isCompact = false) => {
    const priorityConfig = getPriorityConfig(exec.priority);
    const isRunning = exec.status === 'running';
    const isPaused = exec.status === 'paused' || exec.status === 'pausing';
    const isQueued = exec.status === 'queued';

    return (
      <div className={`flex items-center gap-2 ${isCompact ? '' : 'p-3 bg-gray-50 rounded-lg'}`}>
        {/* Status indicator */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isRunning && <Loader2 size={16} className="text-blue-500 animate-spin flex-shrink-0" />}
          {isPaused && <Pause size={16} className="text-yellow-500 flex-shrink-0" />}
          {isQueued && <Clock size={16} className="text-gray-400 flex-shrink-0" />}
          
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">
              {exec.workflowName || `Execution ${exec.executionId?.slice(0, 8)}`}
            </div>
            {!isCompact && (
              <div className="text-xs text-gray-500">
                {isQueued ? `Queue position: ${exec.queuePosition}` : formatDuration(exec.runningTime)}
                {exec.completedNodesCount > 0 && ` • ${exec.completedNodesCount} nodes done`}
              </div>
            )}
          </div>
        </div>

        {/* Priority badge */}
        <div className="relative">
          <button
            onClick={() => setShowPriorityDropdown(showPriorityDropdown === exec.executionId ? false : exec.executionId)}
            className={`px-2 py-0.5 text-xs font-medium rounded border ${priorityConfig.color} hover:opacity-80 transition-opacity`}
            title="Change priority"
          >
            {priorityConfig.icon && <priorityConfig.icon size={10} className="inline mr-1" />}
            {priorityConfig.label}
            <ChevronDown size={10} className="inline ml-1" />
          </button>

          {showPriorityDropdown === exec.executionId && (
            <div className="absolute right-0 top-full mt-1 bg-white border rounded-lg shadow-lg z-50 py-1 min-w-[120px]">
              {Object.entries(PRIORITY_CONFIG).map(([value, config]) => (
                <button
                  key={value}
                  onClick={() => handlePriorityChange(exec.executionId, parseInt(value))}
                  className={`w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50 flex items-center gap-2 ${
                    exec.priority === parseInt(value) ? 'bg-blue-50' : ''
                  }`}
                  disabled={actionLoading === `priority-${exec.executionId}`}
                >
                  {config.icon && <config.icon size={12} />}
                  {config.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1">
          {/* Pause/Resume */}
          {isRunning && exec.canPause && (
            <button
              onClick={() => handlePause(exec.executionId)}
              disabled={actionLoading === `pause-${exec.executionId}`}
              className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded transition-colors"
              title="Pause execution"
            >
              {actionLoading === `pause-${exec.executionId}` ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Pause size={16} />
              )}
            </button>
          )}

          {isPaused && (
            <button
              onClick={() => handleResume(exec.executionId)}
              disabled={actionLoading === `resume-${exec.executionId}`}
              className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
              title="Resume execution"
            >
              {actionLoading === `resume-${exec.executionId}` ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Play size={16} />
              )}
            </button>
          )}

          {/* Extend timeout */}
          {(isRunning || isPaused) && (
            <button
              onClick={() => setShowTimeoutModal(exec.executionId)}
              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
              title="Extend timeout"
            >
              <Timer size={16} />
            </button>
          )}

          {/* Cancel */}
          {exec.canCancel && (
            <button
              onClick={() => handleCancel(exec.executionId)}
              disabled={actionLoading === `cancel-${exec.executionId}`}
              className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
              title="Cancel execution"
            >
              {actionLoading === `cancel-${exec.executionId}` ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Square size={16} />
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  // Compact view for single execution
  if (compact && executionInfo) {
    return (
      <div className="inline-flex items-center gap-2">
        {renderExecutionControls(executionInfo, true)}
      </div>
    );
  }

  // Full panel view
  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <h3 className="font-medium text-gray-900 flex items-center gap-2">
          <List size={18} />
          Execution Control
        </h3>
        <button
          onClick={fetchExecutionInfo}
          disabled={loading}
          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded transition-colors"
          title="Refresh"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="mx-4 mt-3 p-2 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-sm text-red-700">
          <AlertCircle size={14} />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">×</button>
        </div>
      )}

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Single execution info */}
        {executionInfo && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Current Execution</h4>
            {renderExecutionControls(executionInfo)}
          </div>
        )}

        {/* All executions view */}
        {showAllExecutions && (
          <>
            {/* Active executions */}
            {allExecutions.active.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Loader2 size={14} className="text-blue-500 animate-spin" />
                  Running ({allExecutions.active.length})
                </h4>
                <div className="space-y-2">
                  {allExecutions.active.map(exec => (
                    <div key={exec.executionId}>
                      {renderExecutionControls(exec)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Queued executions */}
            {allExecutions.queued.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Clock size={14} className="text-gray-400" />
                  Queued ({allExecutions.queued.length})
                </h4>
                <div className="space-y-2">
                  {allExecutions.queued.map(exec => (
                    <div key={exec.executionId}>
                      {renderExecutionControls({ ...exec, status: 'queued', canCancel: true })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Paused executions */}
            {allExecutions.paused.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Pause size={14} className="text-yellow-500" />
                  Paused ({allExecutions.paused.length})
                </h4>
                <div className="space-y-2">
                  {allExecutions.paused.map(exec => (
                    <div key={exec.executionId}>
                      {renderExecutionControls({ ...exec, status: 'paused', canCancel: true, canPause: false })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty state */}
            {allExecutions.active.length === 0 && 
             allExecutions.queued.length === 0 && 
             allExecutions.paused.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <CheckCircle size={32} className="mx-auto mb-2 text-gray-300" />
                <p>No active executions</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Timeout extension modal */}
      {showTimeoutModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-80">
            <h3 className="font-medium text-gray-900 mb-4">Extend Timeout</h3>
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">Additional time (seconds)</label>
              <input
                type="number"
                value={additionalTimeout}
                onChange={(e) => setAdditionalTimeout(parseInt(e.target.value) || 0)}
                min="60"
                max="3600"
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                {formatDuration(additionalTimeout * 1000)} will be added
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowTimeoutModal(false)}
                className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleExtendTimeout(showTimeoutModal)}
                disabled={actionLoading?.startsWith('timeout')}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {actionLoading?.startsWith('timeout') ? (
                  <Loader2 size={16} className="animate-spin mx-auto" />
                ) : (
                  'Extend'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExecutionControlPanel;
