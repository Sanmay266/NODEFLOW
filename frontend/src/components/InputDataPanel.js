/**
 * InputDataPanel Component
 * Displays input data from upstream nodes in the Node Configuration Panel.
 * 
 * Features:
 * - Collapsible sections for each upstream node
 * - Execute previous nodes button
 * - Search filtering across all upstream data
 * - Mock data support indicator
 * - Trigger node detection and display
 * - Real-time updates with notifications (Requirements 6.1, 6.3, 6.4)
 * 
 * Requirements: 1.1, 1.2, 1.3, 1.6, 2.1, 2.2, 2.3, 2.4, 4.3, 4.5, 3.1, 3.3, 3.4, 6.1, 6.3, 6.4
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Play,
  Search,
  Loader2,
  AlertCircle,
  Zap,
  Database,
  FileEdit,
  Trash2,
  RefreshCw,
  X
} from 'lucide-react';
import DataViewer from './DataViewer';
import MockDataEditor, { MockDataIndicator } from './MockDataEditor';

// Note: nodeId is available for future use (e.g., generating unique field paths)

/**
 * Data Updated Notification Component
 * Shows a non-disruptive notification when new data arrives
 * Requirements: 6.3, 6.4
 */
const DataUpdatedNotification = ({ show, onDismiss, updatedNodeNames = [] }) => {
  if (!show) return null;

  return (
    <div className="mx-3 mb-2 flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg animate-fade-in">
      <RefreshCw size={14} className="text-emerald-500 animate-spin-slow" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-emerald-700">Data updated</p>
        {updatedNodeNames.length > 0 && (
          <p className="text-xs text-emerald-600 truncate">
            {updatedNodeNames.join(', ')}
          </p>
        )}
      </div>
      <button
        onClick={onDismiss}
        className="p-1 hover:bg-emerald-100 rounded transition-colors"
      >
        <X size={12} className="text-emerald-500" />
      </button>
    </div>
  );
};

/**
 * Determines if a node is a trigger node (has no upstream connections)
 * @param {Array} upstreamNodes - Array of upstream node data
 * @returns {boolean} - True if this is a trigger node
 */
export const isTriggerNode = (upstreamNodes) => {
  return !Array.isArray(upstreamNodes) || upstreamNodes.length === 0;
};

/**
 * Collapsible section for displaying a single upstream node's data
 * Requirements: 6.2 - Highlight newly updated fields briefly
 */
const UpstreamNodeSection = ({
  node,
  searchQuery,
  onFieldClick,
  defaultExpanded = true,
  isRecentlyUpdated = false
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const hasData = node.outputData !== null && node.outputData !== undefined;
  const hasExecuted = node.hasExecuted;

  // Highlight effect for recently updated nodes
  const highlightClass = isRecentlyUpdated
    ? 'ring-2 ring-emerald-300 ring-opacity-75 animate-pulse-once'
    : '';

  return (
    <div className={`border border-slate-200 rounded-lg overflow-hidden mb-3 bg-white transition-all duration-300 ${highlightClass}`}>
      {/* Section Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={`w-full flex items-center gap-2 px-3 py-2.5 hover:bg-slate-100 transition-colors text-left ${isRecentlyUpdated ? 'bg-emerald-50' : 'bg-slate-50'
          }`}
      >
        {isExpanded ? (
          <ChevronDown size={14} className="text-slate-500" />
        ) : (
          <ChevronRight size={14} className="text-slate-500" />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-slate-700 truncate">
              {node.nodeName}
            </span>
            <span className="text-xs text-slate-400 px-1.5 py-0.5 bg-slate-200 rounded">
              {node.nodeType}
            </span>
            {isRecentlyUpdated && (
              <span className="text-xs text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded animate-fade-in">
                new
              </span>
            )}
          </div>
        </div>

        {/* Status indicator */}
        {hasExecuted ? (
          <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
            executed
          </span>
        ) : (
          <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
            no data
          </span>
        )}
      </button>

      {/* Section Content */}
      {isExpanded && (
        <div className="p-3 border-t border-slate-100">
          {hasData ? (
            <DataViewer
              data={node.outputData}
              maxHeight={250}
              searchable={!!searchQuery}
              showHeader={true}
              showStats={true}
              onFieldClick={onFieldClick}
              rootPrefix={`$node["${node.nodeName}"]`}
              emptyMessage="No data available"
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Database size={24} className="text-slate-300 mb-2" />
              <p className="text-sm text-slate-500">
                No data available
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Execute previous nodes to see data
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Trigger node display component
 */
const TriggerNodeDisplay = ({ nodeType }) => {
  const getTriggerInfo = (type) => {
    const triggerTypes = {
      'webhook-trigger': {
        title: 'Webhook Trigger',
        description: 'This node receives data from incoming webhook requests',
        icon: '🔗'
      },
      'manual-trigger': {
        title: 'Manual Trigger',
        description: 'This node starts when you click "Test workflow"',
        icon: '👆'
      },
      'schedule-trigger': {
        title: 'Schedule Trigger',
        description: 'This node runs on a scheduled interval',
        icon: '⏰'
      },
      'email-trigger': {
        title: 'Email Trigger',
        description: 'This node triggers when new emails arrive',
        icon: '📧'
      }
    };
    return triggerTypes[type] || {
      title: 'Trigger Node',
      description: 'This is the starting point of the workflow',
      icon: '⚡'
    };
  };

  const triggerInfo = getTriggerInfo(nodeType);

  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
      <div className="w-16 h-16 bg-gradient-to-br from-amber-100 to-orange-100 rounded-2xl flex items-center justify-center mb-4 shadow-sm">
        <Zap size={28} className="text-amber-500" />
      </div>
      <h4 className="font-medium text-slate-700 mb-1">
        {triggerInfo.title}
      </h4>
      <p className="text-sm text-slate-500 max-w-[200px]">
        {triggerInfo.description}
      </p>
      <div className="mt-4 text-2xl">
        {triggerInfo.icon}
      </div>
    </div>
  );
};

/**
 * Main InputDataPanel component
 * Requirements: 6.1, 6.3, 6.4 - Real-time updates
 */
const InputDataPanel = ({
  nodeId,
  nodeType,
  nodeName = 'Node',
  upstreamNodes = [],
  mockData = null,
  isLoading = false,
  executionError = null,
  onExecutePrevious,
  onSetMockData,
  onClearMockData,
  onFieldClick,
  // New props for real-time updates - Requirements 6.1, 6.3, 6.4
  lastUpdated = null,
  onDataUpdateAcknowledged = null
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isMockEditorOpen, setIsMockEditorOpen] = useState(false);

  // Real-time update state - Requirements 6.1, 6.3, 6.4
  const [showUpdateNotification, setShowUpdateNotification] = useState(false);
  const [recentlyUpdatedNodes, setRecentlyUpdatedNodes] = useState(new Set());
  const [updatedNodeNames, setUpdatedNodeNames] = useState([]);
  const previousDataRef = useRef(null);
  const notificationTimeoutRef = useRef(null);
  const highlightTimeoutRef = useRef(null);

  // Determine if this is a trigger node based on type, not just connections
  // This ensures unconnected actions still show the input panel footer
  const triggerTypes = ['manual-trigger', 'webhook-trigger', 'schedule-trigger', 'email-trigger'];
  const isTrigger = triggerTypes.includes(nodeType);
  const hasMockData = mockData !== null && mockData !== undefined;

  /**
   * Track data changes and show notification when upstream nodes complete
   * Requirements: 6.1 - Update automatically when upstream nodes complete
   * Requirements: 6.3 - Don't disrupt user editing
   * Requirements: 6.4 - Show "Data updated" notification
   */
  useEffect(() => {
    if (!upstreamNodes || upstreamNodes.length === 0) {
      previousDataRef.current = null;
      return;
    }

    // Create a snapshot of current data for comparison
    const currentDataSnapshot = upstreamNodes.reduce((acc, node) => {
      acc[node.nodeId] = {
        hasData: node.outputData !== null && node.outputData !== undefined,
        executedAt: node.executedAt,
        dataHash: node.outputData ? JSON.stringify(node.outputData).length : 0
      };
      return acc;
    }, {});

    // Compare with previous data to detect updates
    if (previousDataRef.current) {
      const updatedIds = new Set();
      const names = [];

      upstreamNodes.forEach(node => {
        const prev = previousDataRef.current[node.nodeId];
        const curr = currentDataSnapshot[node.nodeId];

        // Check if this node was updated (new data or different execution time)
        if (prev && curr) {
          const wasUpdated = (
            (!prev.hasData && curr.hasData) || // New data appeared
            (prev.executedAt !== curr.executedAt && curr.executedAt) || // Different execution time
            (prev.dataHash !== curr.dataHash && curr.hasData) // Data content changed
          );

          if (wasUpdated) {
            updatedIds.add(node.nodeId);
            names.push(node.nodeName);
          }
        } else if (!prev && curr && curr.hasData) {
          // New node with data
          updatedIds.add(node.nodeId);
          names.push(node.nodeName);
        }
      });

      // Show notification if any nodes were updated
      if (updatedIds.size > 0) {
        setRecentlyUpdatedNodes(updatedIds);
        setUpdatedNodeNames(names);
        setShowUpdateNotification(true);

        // Clear notification after 5 seconds (non-disruptive)
        if (notificationTimeoutRef.current) {
          clearTimeout(notificationTimeoutRef.current);
        }
        notificationTimeoutRef.current = setTimeout(() => {
          setShowUpdateNotification(false);
        }, 5000);

        // Clear highlight after 3 seconds
        if (highlightTimeoutRef.current) {
          clearTimeout(highlightTimeoutRef.current);
        }
        highlightTimeoutRef.current = setTimeout(() => {
          setRecentlyUpdatedNodes(new Set());
        }, 3000);
      }
    }

    previousDataRef.current = currentDataSnapshot;

    // Cleanup timeouts on unmount
    return () => {
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, [upstreamNodes, lastUpdated]);

  // Handle dismissing the update notification
  const handleDismissNotification = useCallback(() => {
    setShowUpdateNotification(false);
    if (onDataUpdateAcknowledged) {
      onDataUpdateAcknowledged();
    }
  }, [onDataUpdateAcknowledged]);

  // Handle opening mock data editor
  const handleOpenMockEditor = useCallback(() => {
    setIsMockEditorOpen(true);
  }, []);

  // Handle closing mock data editor
  const handleCloseMockEditor = useCallback(() => {
    setIsMockEditorOpen(false);
  }, []);

  // Handle saving mock data
  const handleSaveMockData = useCallback((data) => {
    if (onSetMockData) {
      onSetMockData(data);
    }
    setIsMockEditorOpen(false);
  }, [onSetMockData]);

  // Handle clearing mock data
  const handleClearMockData = useCallback(() => {
    if (onClearMockData) {
      onClearMockData();
    }
  }, [onClearMockData]);

  const handleSearchChange = useCallback((e) => {
    setSearchQuery(e.target.value);
  }, []);

  const handleExecutePrevious = useCallback(async () => {
    if (onExecutePrevious) {
      await onExecutePrevious();
    }
  }, [onExecutePrevious]);

  const handleFieldClick = useCallback((fieldPath) => {
    if (onFieldClick) {
      onFieldClick(fieldPath);
    }
  }, [onFieldClick]);

  // Check if any upstream node has data matching the search
  const hasSearchResults = useCallback(() => {
    if (!searchQuery) return true;

    const searchLower = searchQuery.toLowerCase();
    return upstreamNodes.some(node => {
      if (!node.outputData) return false;
      const dataStr = JSON.stringify(node.outputData).toLowerCase();
      return dataStr.includes(searchLower);
    });
  }, [searchQuery, upstreamNodes]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-white/80 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
            Input
          </h3>
          {hasMockData && (
            <MockDataIndicator onClear={handleClearMockData} />
          )}
        </div>
      </div>

      {/* Search Input - only show if not a trigger node type */}
      {!isTrigger && (
        <div className="px-3 py-2 border-b border-slate-100">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search fields..."
              className="w-full pl-8 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/20 transition-all"
            />
          </div>
        </div>
      )}

      {/* Data Updated Notification - Requirements 6.3, 6.4 */}
      <DataUpdatedNotification
        show={showUpdateNotification && !isLoading}
        onDismiss={handleDismissNotification}
        updatedNodeNames={updatedNodeNames}
      />

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-3">
        {/* Loading State */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 size={24} className="text-indigo-500 animate-spin mb-2" />
            <p className="text-sm text-slate-500">Executing previous nodes...</p>
          </div>
        )}

        {/* Error State */}
        {executionError && !isLoading && (
          <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg mb-3">
            <AlertCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-700">Execution failed</p>
              <p className="text-xs text-red-600 mt-0.5">{executionError}</p>
            </div>
          </div>
        )}

        {/* Trigger Node Display */}
        {isTrigger && !isLoading && (
          <TriggerNodeDisplay nodeType={nodeType} />
        )}

        {/* Upstream Nodes Display */}
        {!isTrigger && !isLoading && (
          <>
            {/* No search results message */}
            {searchQuery && !hasSearchResults() && (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <Search size={24} className="text-slate-300 mb-2" />
                <p className="text-sm text-slate-500">No matching fields found</p>
                <p className="text-xs text-slate-400 mt-1">
                  Try a different search term
                </p>
              </div>
            )}

            {/* Upstream node sections - Requirements 6.1, 6.2 */}
            {(!searchQuery || hasSearchResults()) && upstreamNodes.map((node) => (
              <UpstreamNodeSection
                key={node.nodeId}
                node={node}
                searchQuery={searchQuery}
                onFieldClick={handleFieldClick}
                defaultExpanded={upstreamNodes.length <= 3}
                isRecentlyUpdated={recentlyUpdatedNodes.has(node.nodeId)}
              />
            ))}
          </>
        )}
      </div>

      {/* Footer Actions */}
      {!isTrigger && (
        <div className="px-3 py-3 border-t border-slate-200 bg-slate-50/80 space-y-2">
          <button
            onClick={handleExecutePrevious}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Play size={14} />
            )}
            Execute previous nodes
          </button>

          {/* Mock Data Button */}
          <button
            onClick={handleOpenMockEditor}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-600 hover:border-purple-300 hover:text-purple-600 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileEdit size={14} />
            {hasMockData ? 'Edit mock data' : 'Set mock data'}
          </button>

          {/* Clear Mock Data Button - only show when mock data exists */}
          {hasMockData && (
            <button
              onClick={handleClearMockData}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-red-200 rounded-lg text-sm text-red-600 hover:border-red-300 hover:bg-red-50 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              Clear mock data
            </button>
          )}

          <p className="text-xs text-slate-400 text-center">
            (From the earliest node that needs it)
          </p>
        </div>
      )}

      {/* Mock Data Editor Modal */}
      <MockDataEditor
        initialData={mockData}
        onSave={handleSaveMockData}
        onCancel={handleCloseMockEditor}
        isOpen={isMockEditorOpen}
        nodeName={nodeName}
      />
    </div>
  );
};

export default InputDataPanel;
