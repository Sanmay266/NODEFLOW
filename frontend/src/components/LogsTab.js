/**
 * LogsTab Component
 * Displays execution logs with timestamps, levels, and node references
 * 
 * Features:
 * - Log entry list with timestamps and levels
 * - Color styling based on level (red=error, yellow=warn)
 * - Auto-scroll toggle
 * - Log click to highlight node on canvas
 * - Log level filter (all/info/warn/error)
 * 
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 8.3
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Info,
  AlertTriangle,
  XCircle,
  ExternalLink,
  ArrowDownToLine,
  Filter
} from 'lucide-react';

/**
 * Log level configuration with colors and icons
 * Requirements: 4.3, 4.4
 */
export const LOG_LEVEL_CONFIG = {
  info: {
    icon: Info,
    bgColor: 'bg-blue-50',
    textColor: 'text-blue-700',
    borderColor: 'border-blue-200',
    badgeColor: 'bg-blue-100 text-blue-700'
  },
  warn: {
    icon: AlertTriangle,
    bgColor: 'bg-yellow-50',
    textColor: 'text-yellow-700',
    borderColor: 'border-yellow-200',
    badgeColor: 'bg-yellow-100 text-yellow-700'
  },
  error: {
    icon: XCircle,
    bgColor: 'bg-red-50',
    textColor: 'text-red-700',
    borderColor: 'border-red-200',
    badgeColor: 'bg-red-100 text-red-700'
  }
};

/**
 * Formats a timestamp for display
 * @param {string} timestamp - ISO timestamp string
 * @returns {string} - Formatted time string
 */
export const formatLogTimestamp = (timestamp) => {
  if (!timestamp) return '--:--:--';
  try {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3
    });
  } catch {
    return '--:--:--';
  }
};

/**
 * Gets the styling for a log level
 * @param {string} level - Log level: 'info' | 'warn' | 'error'
 * @returns {object} - Style configuration
 */
export const getLogLevelStyle = (level) => {
  return LOG_LEVEL_CONFIG[level] || LOG_LEVEL_CONFIG.info;
};

/**
 * Filters logs by level
 * @param {Array} logs - Array of log entries
 * @param {string} filter - Filter level: 'all' | 'info' | 'warn' | 'error'
 * @returns {Array} - Filtered logs
 */
export const filterLogsByLevel = (logs, filter) => {
  if (!logs || !Array.isArray(logs)) return [];
  if (filter === 'all') return logs;
  return logs.filter(log => log.level === filter);
};


/**
 * Single log entry component
 * Requirements: 4.2, 4.3, 4.4, 4.6
 */
const LogEntry = ({ log, onNodeHighlight, searchHighlight }) => {
  const levelConfig = getLogLevelStyle(log.level);
  const IconComponent = levelConfig.icon;
  
  const handleNodeClick = (e) => {
    e.stopPropagation();
    if (log.nodeId && onNodeHighlight) {
      onNodeHighlight(log.nodeId);
    }
  };

  // Highlight search matches in message
  const renderMessage = () => {
    if (!searchHighlight || !log.message) {
      return log.message;
    }
    
    const regex = new RegExp(`(${searchHighlight})`, 'gi');
    const parts = log.message.split(regex);
    
    return parts.map((part, i) =>
      part.toLowerCase() === searchHighlight.toLowerCase()
        ? <mark key={i} className="bg-yellow-200 px-0.5 rounded">{part}</mark>
        : part
    );
  };

  return (
    <div
      className={`
        flex items-start gap-3 px-4 py-2 border-b border-gray-100
        hover:bg-gray-50 transition-colors
        ${log.nodeId ? 'cursor-pointer' : ''}
      `}
      onClick={log.nodeId ? handleNodeClick : undefined}
    >
      {/* Level icon */}
      <div className={`mt-0.5 ${levelConfig.textColor}`}>
        <IconComponent size={16} />
      </div>
      
      {/* Timestamp */}
      <span className="text-xs text-gray-400 font-mono whitespace-nowrap mt-0.5">
        {formatLogTimestamp(log.timestamp)}
      </span>
      
      {/* Level badge */}
      <span className={`
        text-xs font-medium px-1.5 py-0.5 rounded uppercase
        ${levelConfig.badgeColor}
      `}>
        {log.level}
      </span>
      
      {/* Node name (if applicable) */}
      {log.nodeName && (
        <span className="text-xs text-gray-500 font-medium whitespace-nowrap">
          [{log.nodeName}]
        </span>
      )}
      
      {/* Message */}
      <span className="flex-1 text-sm text-gray-700 break-words">
        {renderMessage()}
      </span>
      
      {/* Go to node button */}
      {log.nodeId && onNodeHighlight && (
        <button
          onClick={handleNodeClick}
          className="p-1 hover:bg-gray-200 rounded opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
          title="Go to node"
        >
          <ExternalLink size={14} className="text-gray-400" />
        </button>
      )}
    </div>
  );
};

/**
 * Log level filter dropdown
 * Requirements: 8.3
 */
const LogLevelFilter = ({ filter, onFilterChange }) => {
  return (
    <div className="flex items-center gap-2">
      <Filter size={14} className="text-gray-400" />
      <select
        value={filter}
        onChange={(e) => onFilterChange(e.target.value)}
        className="text-xs border border-gray-200 rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="all">All Levels</option>
        <option value="info">Info</option>
        <option value="warn">Warning</option>
        <option value="error">Error</option>
      </select>
    </div>
  );
};

/**
 * Auto-scroll toggle button
 * Requirements: 4.5
 */
const AutoScrollToggle = ({ enabled, onToggle }) => {
  return (
    <button
      onClick={onToggle}
      className={`
        flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors
        ${enabled 
          ? 'bg-blue-100 text-blue-700' 
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}
      `}
      title={enabled ? 'Auto-scroll enabled' : 'Auto-scroll disabled'}
    >
      <ArrowDownToLine size={14} />
      Auto-scroll
    </button>
  );
};


/**
 * Main LogsTab component
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 8.3
 */
const LogsTab = ({
  logs = [],
  filter = 'all',
  onFilterChange,
  searchQuery = '',
  autoScroll = true,
  onAutoScrollChange,
  onNodeHighlight
}) => {
  const [localFilter, setLocalFilter] = useState(filter);
  const [localAutoScroll, setLocalAutoScroll] = useState(autoScroll);
  const logsContainerRef = useRef(null);
  const prevLogsLengthRef = useRef(logs.length);

  // Use local state if no external handlers provided
  const currentFilter = onFilterChange ? filter : localFilter;
  const currentAutoScroll = onAutoScrollChange ? autoScroll : localAutoScroll;

  const handleFilterChange = useCallback((newFilter) => {
    if (onFilterChange) {
      onFilterChange(newFilter);
    } else {
      setLocalFilter(newFilter);
    }
  }, [onFilterChange]);

  const handleAutoScrollToggle = useCallback(() => {
    const newValue = !currentAutoScroll;
    if (onAutoScrollChange) {
      onAutoScrollChange(newValue);
    } else {
      setLocalAutoScroll(newValue);
    }
  }, [currentAutoScroll, onAutoScrollChange]);

  // Filter logs by level
  const levelFilteredLogs = useMemo(() => {
    return filterLogsByLevel(logs, currentFilter);
  }, [logs, currentFilter]);

  // Filter logs by search query
  const filteredLogs = useMemo(() => {
    if (!searchQuery) return levelFilteredLogs;
    const query = searchQuery.toLowerCase();
    return levelFilteredLogs.filter(log =>
      log.message?.toLowerCase().includes(query) ||
      log.nodeName?.toLowerCase().includes(query) ||
      log.level?.toLowerCase().includes(query)
    );
  }, [levelFilteredLogs, searchQuery]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (currentAutoScroll && logsContainerRef.current && logs.length > prevLogsLengthRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
    }
    prevLogsLengthRef.current = logs.length;
  }, [logs.length, currentAutoScroll]);

  // Empty state
  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400 p-8">
        <Info size={48} className="mb-4 text-gray-300" />
        <p className="text-sm">No logs available</p>
        <p className="text-xs mt-1">Logs will appear here during workflow execution</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header with controls */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center gap-4">
          <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Logs ({filteredLogs.length}{filteredLogs.length !== logs.length ? ` of ${logs.length}` : ''})
          </span>
          <LogLevelFilter 
            filter={currentFilter} 
            onFilterChange={handleFilterChange} 
          />
        </div>
        <AutoScrollToggle 
          enabled={currentAutoScroll} 
          onToggle={handleAutoScrollToggle} 
        />
      </div>

      {/* Logs list */}
      <div 
        ref={logsContainerRef}
        className="flex-1 overflow-y-auto group"
      >
        {filteredLogs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            {searchQuery 
              ? `No logs match "${searchQuery}"`
              : `No ${currentFilter} logs`}
          </div>
        ) : (
          filteredLogs.map((log, index) => (
            <LogEntry
              key={log.id || index}
              log={log}
              onNodeHighlight={onNodeHighlight}
              searchHighlight={searchQuery}
            />
          ))
        )}
      </div>
    </div>
  );
};

export default LogsTab;
