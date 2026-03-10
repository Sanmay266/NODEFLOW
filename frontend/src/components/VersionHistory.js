/**
 * Version History Component
 * Shows workflow version history with rollback capability
 */

import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';
import { SkeletonVersionHistory } from './ui/Skeleton';
import {
  History,
  RotateCcw,
  GitCompare,
  Clock,
  User,
  ChevronDown,
  ChevronUp,
  X,
  AlertCircle
} from 'lucide-react';

const VersionHistory = ({ workflowId, onRollback, onClose }) => {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedVersions, setSelectedVersions] = useState([]);
  const [diffResult, setDiffResult] = useState(null);
  const [showDiff, setShowDiff] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [expandedVersion, setExpandedVersion] = useState(null);

  const loadVersions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.workflows.getVersions(workflowId);
      setVersions(data);
    } catch (err) {
      setError('Failed to load version history');
      console.error('Error loading versions:', err);
    } finally {
      setLoading(false);
    }
  }, [workflowId]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  const handleRollback = async (versionId) => {
    if (!window.confirm('Are you sure you want to rollback to this version? Current changes will be saved as a new version.')) {
      return;
    }

    try {
      setRollingBack(true);
      const result = await api.workflows.rollback(workflowId, versionId);
      if (onRollback) {
        onRollback(result.workflow);
      }
      await loadVersions();
    } catch (err) {
      setError('Failed to rollback');
      console.error('Rollback error:', err);
    } finally {
      setRollingBack(false);
    }
  };

  const handleCompare = async () => {
    if (selectedVersions.length !== 2) return;

    try {
      const diff = await api.workflows.compareVersions(workflowId, selectedVersions[0], selectedVersions[1]);
      setDiffResult(diff);
      setShowDiff(true);
    } catch (err) {
      setError('Failed to compare versions');
      console.error('Compare error:', err);
    }
  };

  const toggleVersionSelection = (versionId) => {
    setSelectedVersions(prev => {
      if (prev.includes(versionId)) {
        return prev.filter(id => id !== versionId);
      }
      if (prev.length >= 2) {
        return [prev[1], versionId];
      }
      return [...prev, versionId];
    });
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  if (loading) {
    return <SkeletonVersionHistory />;
  }

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 max-h-[600px] overflow-hidden flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <History className="text-blue-600" size={20} />
          <h3 className="font-semibold text-gray-900">Version History</h3>
          <span className="text-sm text-gray-500">({versions.length} versions)</span>
        </div>
        <div className="flex items-center gap-2">
          {selectedVersions.length === 2 && (
            <button
              onClick={handleCompare}
              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-50 text-blue-600 rounded-md hover:bg-blue-100"
            >
              <GitCompare size={14} />
              Compare
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
              <X size={18} className="text-gray-500" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-4 p-3 bg-red-50 text-red-600 rounded-md flex items-center gap-2">
          <AlertCircle size={16} />
          {error}
        </div>
      )}


      {/* Version List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {versions.length === 0 ? (
          <p className="text-center text-gray-500 py-8">No version history available</p>
        ) : (
          versions.map((version, index) => (
            <div
              key={version.id}
              className={`border rounded-lg p-3 transition-colors ${
                selectedVersions.includes(version.id)
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedVersions.includes(version.id)}
                    onChange={() => toggleVersionSelection(version.id)}
                    className="mt-1 rounded border-gray-300 text-blue-600"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900">v{version.version_number}</span>
                      {index === 0 && (
                        <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">{version.message || 'No description'}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {formatDate(version.created_at)}
                      </span>
                      <span className="flex items-center gap-1">
                        <User size={12} />
                        {version.user_id?.substring(0, 8) || 'Unknown'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setExpandedVersion(expandedVersion === version.id ? null : version.id)}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    {expandedVersion === version.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {index > 0 && (
                    <button
                      onClick={() => handleRollback(version.id)}
                      disabled={rollingBack}
                      className="flex items-center gap-1 px-2 py-1 text-sm text-orange-600 hover:bg-orange-50 rounded disabled:opacity-50"
                    >
                      <RotateCcw size={14} />
                      Rollback
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded Details */}
              {expandedVersion === version.id && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Nodes:</span>
                      <span className="ml-2 font-medium">{version.nodes?.length || 0}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Connections:</span>
                      <span className="ml-2 font-medium">{version.connections?.length || 0}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Diff Modal */}
      {showDiff && diffResult && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b">
              <h4 className="font-semibold">Version Comparison</h4>
              <button onClick={() => setShowDiff(false)} className="p-1 hover:bg-gray-100 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              <div className="space-y-4">
                <div>
                  <h5 className="font-medium text-green-600 mb-2">+ Added Nodes ({diffResult.nodes?.added?.length || 0})</h5>
                  {diffResult.nodes?.added?.map(node => (
                    <div key={node.id} className="text-sm bg-green-50 p-2 rounded mb-1">
                      {node.data?.name || node.type} ({node.type})
                    </div>
                  ))}
                </div>
                <div>
                  <h5 className="font-medium text-red-600 mb-2">- Removed Nodes ({diffResult.nodes?.removed?.length || 0})</h5>
                  {diffResult.nodes?.removed?.map(node => (
                    <div key={node.id} className="text-sm bg-red-50 p-2 rounded mb-1">
                      {node.data?.name || node.type} ({node.type})
                    </div>
                  ))}
                </div>
                <div>
                  <h5 className="font-medium text-yellow-600 mb-2">~ Modified Nodes ({diffResult.nodes?.modified?.length || 0})</h5>
                  {diffResult.nodes?.modified?.map(node => (
                    <div key={node.id} className="text-sm bg-yellow-50 p-2 rounded mb-1">
                      {node.data?.name || node.type} ({node.type})
                    </div>
                  ))}
                </div>
                <div>
                  <h5 className="font-medium text-blue-600 mb-2">Connections Changed</h5>
                  <p className="text-sm text-gray-600">
                    Added: {diffResult.connections?.added?.length || 0}, 
                    Removed: {diffResult.connections?.removed?.length || 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VersionHistory;
