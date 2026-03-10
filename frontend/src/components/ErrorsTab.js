/**
 * ErrorsTab Component - Enhanced Error Display
 * Displays execution errors with comprehensive details, categorization, and actions
 * 
 * Features:
 * - Error categorization by type (validation, runtime, timeout, network, etc.)
 * - Error severity levels (critical, error, warning)
 * - Expandable stack traces with syntax highlighting
 * - Input data that caused the error
 * - Retry information and attempt count
 * - Copy error details functionality
 * - Error grouping for similar errors
 * - Error statistics summary
 * - Quick actions (go to node, copy, retry)
 * - Export errors functionality
 * - Search and filter capabilities
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4, 5.5
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  XCircle,
  CheckCircle,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Code,
  Copy,
  Check,
  Clock,
  Wifi,
  WifiOff,
  ShieldAlert,
  Bug,
  Timer,
  Database,
  FileWarning,
  RefreshCw,
  Download,
  Filter,
  BarChart3,
  Layers,
  AlertOctagon,
  Info
} from 'lucide-react';
import JsonViewer from './JsonViewer';

/**
 * Error type configuration with icons and colors
 */
const ERROR_TYPE_CONFIG = {
  validation: {
    icon: FileWarning,
    label: 'Validation',
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200'
  },
  runtime: {
    icon: Bug,
    label: 'Runtime',
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200'
  },
  timeout: {
    icon: Timer,
    label: 'Timeout',
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-200'
  },
  network: {
    icon: WifiOff,
    label: 'Network',
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200'
  },
  authentication: {
    icon: ShieldAlert,
    label: 'Auth',
    color: 'text-pink-600',
    bgColor: 'bg-pink-50',
    borderColor: 'border-pink-200'
  },
  database: {
    icon: Database,
    label: 'Database',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200'
  },
  unknown: {
    icon: AlertOctagon,
    label: 'Error',
    color: 'text-gray-600',
    bgColor: 'bg-gray-50',
    borderColor: 'border-gray-200'
  }
};

/**
 * Severity level configuration
 */
const SEVERITY_CONFIG = {
  critical: {
    label: 'Critical',
    color: 'text-red-700',
    bgColor: 'bg-red-100',
    dotColor: 'bg-red-500'
  },
  error: {
    label: 'Error',
    color: 'text-orange-700',
    bgColor: 'bg-orange-100',
    dotColor: 'bg-orange-500'
  },
  warning: {
    label: 'Warning',
    color: 'text-yellow-700',
    bgColor: 'bg-yellow-100',
    dotColor: 'bg-yellow-500'
  }
};

/**
 * Categorizes an error based on its message and properties
 */
const categorizeError = (error) => {
  const message = (error.message || '').toLowerCase();
  const stack = (error.stack || '').toLowerCase();
  
  // Timeout errors
  if (message.includes('timeout') || message.includes('timed out') || message.includes('etimedout')) {
    return 'timeout';
  }

  // Database errors
  if (message.includes('database') || message.includes('sql') || 
      message.includes('query') || message.includes('postgres') ||
      message.includes('mysql') || message.includes('mongo')) {
    return 'database';
  }
  
  // Network errors
  if (message.includes('network') || message.includes('econnrefused') || 
      message.includes('enotfound') || message.includes('fetch failed') ||
      message.includes('connection refused') || message.includes('socket')) {
    return 'network';
  }
  
  // Authentication errors
  if (message.includes('auth') || message.includes('unauthorized') || 
      message.includes('forbidden') || message.includes('401') || 
      message.includes('403') || message.includes('credential')) {
    return 'authentication';
  }
  
  // Validation errors
  if (message.includes('validation') || message.includes('invalid') || 
      message.includes('required') || message.includes('missing') ||
      message.includes('schema') || message.includes('type error')) {
    return 'validation';
  }
  
  // Runtime errors (check stack for common patterns)
  if (stack.includes('typeerror') || stack.includes('referenceerror') ||
      stack.includes('syntaxerror') || message.includes('undefined') ||
      message.includes('null')) {
    return 'runtime';
  }
  
  return 'unknown';
};

/**
 * Determines error severity based on error properties
 */
const determineSeverity = (error) => {
  const message = (error.message || '').toLowerCase();
  
  // Critical: workflow-stopping errors
  if (error.nodeId === 'workflow' || message.includes('fatal') || 
      message.includes('critical') || message.includes('crash')) {
    return 'critical';
  }
  
  // Warning: non-blocking errors
  if (message.includes('warning') || message.includes('deprecated') ||
      error.recoverable === true) {
    return 'warning';
  }
  
  return 'error';
};

/**
 * Formats timestamp for display
 */
const formatTimestamp = (timestamp) => {
  if (!timestamp) return '';
  try {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return '';
  }
};

/**
 * Formats stack trace with basic syntax highlighting
 */
const formatStackTrace = (stack) => {
  if (!stack) return null;
  
  const lines = stack.split('\n');
  return lines.map((line, index) => {
    // Highlight file paths and line numbers
    const fileMatch = line.match(/at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/);
    const simpleMatch = line.match(/at\s+(.+?):(\d+):(\d+)/);
    
    if (fileMatch) {
      return (
        <div key={index} className="flex items-start gap-2">
          <span className="text-gray-500">at</span>
          <span className="text-blue-400">{fileMatch[1]}</span>
          <span className="text-gray-500">(</span>
          <span className="text-green-400">{fileMatch[2]}</span>
          <span className="text-yellow-400">:{fileMatch[3]}:{fileMatch[4]}</span>
          <span className="text-gray-500">)</span>
        </div>
      );
    } else if (simpleMatch) {
      return (
        <div key={index} className="flex items-start gap-2">
          <span className="text-gray-500">at</span>
          <span className="text-green-400">{simpleMatch[1]}</span>
          <span className="text-yellow-400">:{simpleMatch[2]}:{simpleMatch[3]}</span>
        </div>
      );
    }
    
    // Error message line (usually first)
    if (index === 0) {
      return <div key={index} className="text-red-400 font-medium">{line}</div>;
    }
    
    return <div key={index} className="text-gray-400">{line}</div>;
  });
};

/**
 * Copy button with feedback
 */
const CopyButton = ({ text, label = 'Copy' }) => {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };
  
  return (
    <button
      onClick={handleCopy}
      className={`
        flex items-center gap-1 px-2 py-1 text-xs rounded transition-all
        ${copied 
          ? 'bg-green-100 text-green-700' 
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}
      `}
      title={copied ? 'Copied!' : label}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? 'Copied' : label}
    </button>
  );
};


/**
 * Single error item component - Enhanced version
 * Displays error details with expandable sections and actions
 */
const ErrorItem = ({ 
  error, 
  onGoToNode, 
  onRetryNode,
  isExpanded, 
  onToggle,
  searchHighlight 
}) => {
  const [showStackTrace, setShowStackTrace] = useState(false);
  const [showInputData, setShowInputData] = useState(false);
  
  const errorType = categorizeError(error);
  const severity = determineSeverity(error);
  const typeConfig = ERROR_TYPE_CONFIG[errorType];
  const severityConfig = SEVERITY_CONFIG[severity];
  const TypeIcon = typeConfig.icon;

  const handleGoToNode = (e) => {
    e.stopPropagation();
    if (error.nodeId && onGoToNode) {
      onGoToNode(error.nodeId);
    }
  };

  const handleRetry = (e) => {
    e.stopPropagation();
    if (error.nodeId && onRetryNode) {
      onRetryNode(error.nodeId);
    }
  };

  // Build copyable error text
  const getErrorText = () => {
    let text = `Error in ${error.nodeName || error.nodeId || 'Unknown Node'}\n`;
    text += `Type: ${typeConfig.label}\n`;
    text += `Severity: ${severityConfig.label}\n`;
    text += `Message: ${error.message || 'Unknown error'}\n`;
    if (error.timestamp) {
      text += `Time: ${new Date(error.timestamp).toISOString()}\n`;
    }
    if (error.stack) {
      text += `\nStack Trace:\n${error.stack}\n`;
    }
    if (error.inputData) {
      text += `\nInput Data:\n${JSON.stringify(error.inputData, null, 2)}\n`;
    }
    return text;
  };

  // Highlight search matches in message
  const renderMessage = () => {
    const message = error.message || 'An error occurred';
    if (!searchHighlight) return message;
    
    const regex = new RegExp(`(${searchHighlight})`, 'gi');
    const parts = message.split(regex);
    
    return parts.map((part, i) =>
      part.toLowerCase() === searchHighlight.toLowerCase()
        ? <mark key={i} className="bg-yellow-200 px-0.5 rounded">{part}</mark>
        : part
    );
  };

  return (
    <div className={`border rounded-lg bg-white overflow-hidden mb-3 ${typeConfig.borderColor}`}>
      {/* Error header - clickable to expand */}
      <div
        onClick={onToggle}
        className={`flex items-start gap-3 p-4 cursor-pointer hover:bg-opacity-50 transition-colors ${typeConfig.bgColor}`}
      >
        {/* Expand/collapse icon */}
        <div className="mt-0.5 text-gray-400">
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </div>

        {/* Error type icon */}
        <div className={`mt-0.5 ${typeConfig.color}`}>
          <TypeIcon size={18} />
        </div>

        {/* Error info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Node name */}
            <span className="font-medium text-gray-800">
              {error.nodeName || error.nodeId || 'Unknown Node'}
            </span>
            
            {/* Error type badge */}
            <span className={`text-xs px-1.5 py-0.5 rounded ${typeConfig.bgColor} ${typeConfig.color} font-medium`}>
              {typeConfig.label}
            </span>
            
            {/* Severity indicator */}
            <span className={`flex items-center gap-1 text-xs px-1.5 py-0.5 rounded ${severityConfig.bgColor} ${severityConfig.color}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${severityConfig.dotColor}`} />
              {severityConfig.label}
            </span>
            
            {/* Retry count if applicable */}
            {error.retryCount > 0 && (
              <span className="flex items-center gap-1 text-xs text-gray-500">
                <RefreshCw size={10} />
                {error.retryCount} retries
              </span>
            )}
            
            {/* Timestamp */}
            {error.timestamp && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Clock size={10} />
                {formatTimestamp(error.timestamp)}
              </span>
            )}
          </div>
          
          {/* Error message */}
          <p className={`text-sm mt-1 break-words ${typeConfig.color}`}>
            {renderMessage()}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Copy button */}
          <CopyButton text={getErrorText()} label="Copy" />
          
          {/* Go to node button */}
          {error.nodeId && error.nodeId !== 'workflow' && onGoToNode && (
            <button
              onClick={handleGoToNode}
              className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
              title="Go to node on canvas"
            >
              <ExternalLink size={12} />
              Go to Node
            </button>
          )}
          
          {/* Retry button */}
          {error.nodeId && error.nodeId !== 'workflow' && onRetryNode && (
            <button
              onClick={handleRetry}
              className="flex items-center gap-1 px-2 py-1 text-xs text-green-600 hover:bg-green-50 rounded transition-colors"
              title="Retry this node"
            >
              <RefreshCw size={12} />
              Retry
            </button>
          )}
        </div>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className={`border-t ${typeConfig.borderColor} bg-white`}>
          {/* Stack trace section */}
          {error.stack && (
            <div className="px-4 py-3 border-b border-gray-100">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowStackTrace(!showStackTrace);
                }}
                className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 w-full"
              >
                {showStackTrace ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <Code size={14} />
                Stack Trace
                <span className="text-xs text-gray-400 ml-auto">
                  {error.stack.split('\n').length} lines
                </span>
              </button>
              {showStackTrace && (
                <div className="mt-2 relative">
                  <pre className="p-3 bg-gray-900 text-gray-100 text-xs rounded-lg overflow-x-auto font-mono">
                    {formatStackTrace(error.stack)}
                  </pre>
                  <div className="absolute top-2 right-2">
                    <CopyButton text={error.stack} label="Copy Stack" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Input data section */}
          {error.inputData !== undefined && error.inputData !== null && (
            <div className="px-4 py-3 border-b border-gray-100">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowInputData(!showInputData);
                }}
                className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 w-full"
              >
                {showInputData ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <AlertTriangle size={14} />
                Input Data (caused error)
              </button>
              {showInputData && (
                <div className="mt-2">
                  <JsonViewer
                    data={error.inputData}
                    maxHeight={200}
                    collapsible={true}
                  />
                </div>
              )}
            </div>
          )}

          {/* Additional error details */}
          {(error.code || error.statusCode || error.details) && (
            <div className="px-4 py-3 grid grid-cols-2 gap-4 text-sm">
              {error.code && (
                <div>
                  <span className="text-gray-500">Error Code:</span>
                  <span className="ml-2 font-mono text-gray-800">{error.code}</span>
                </div>
              )}
              {error.statusCode && (
                <div>
                  <span className="text-gray-500">HTTP Status:</span>
                  <span className="ml-2 font-mono text-gray-800">{error.statusCode}</span>
                </div>
              )}
              {error.details && (
                <div className="col-span-2">
                  <span className="text-gray-500">Details:</span>
                  <span className="ml-2 text-gray-800">{error.details}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};


/**
 * Error statistics summary component
 */
const ErrorStatistics = ({ errors }) => {
  const stats = useMemo(() => {
    const byType = {};
    const bySeverity = {};
    const byNode = {};
    
    errors.forEach(error => {
      const type = categorizeError(error);
      const severity = determineSeverity(error);
      const nodeName = error.nodeName || error.nodeId || 'Unknown';
      
      byType[type] = (byType[type] || 0) + 1;
      bySeverity[severity] = (bySeverity[severity] || 0) + 1;
      byNode[nodeName] = (byNode[nodeName] || 0) + 1;
    });
    
    // Find most problematic node
    const mostProblematic = Object.entries(byNode)
      .sort((a, b) => b[1] - a[1])[0];
    
    return { byType, bySeverity, byNode, mostProblematic };
  }, [errors]);

  if (errors.length === 0) return null;

  return (
    <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
      <div className="flex items-center gap-6 text-sm">
        {/* Total errors */}
        <div className="flex items-center gap-2">
          <BarChart3 size={14} className="text-gray-400" />
          <span className="text-gray-600">
            <span className="font-medium text-gray-800">{errors.length}</span> total errors
          </span>
        </div>
        
        {/* By severity */}
        <div className="flex items-center gap-3">
          {stats.bySeverity.critical > 0 && (
            <span className="flex items-center gap-1 text-red-600">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              {stats.bySeverity.critical} critical
            </span>
          )}
          {stats.bySeverity.error > 0 && (
            <span className="flex items-center gap-1 text-orange-600">
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              {stats.bySeverity.error} errors
            </span>
          )}
          {stats.bySeverity.warning > 0 && (
            <span className="flex items-center gap-1 text-yellow-600">
              <span className="w-2 h-2 rounded-full bg-yellow-500" />
              {stats.bySeverity.warning} warnings
            </span>
          )}
        </div>
        
        {/* Most problematic node */}
        {stats.mostProblematic && stats.mostProblematic[1] > 1 && (
          <div className="flex items-center gap-1 text-gray-600 ml-auto">
            <AlertTriangle size={12} className="text-orange-500" />
            <span className="font-medium">{stats.mostProblematic[0]}</span>
            <span>has {stats.mostProblematic[1]} errors</span>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Error type filter component
 */
const ErrorTypeFilter = ({ filter, onFilterChange, errors }) => {
  const typeCounts = useMemo(() => {
    const counts = { all: errors.length };
    errors.forEach(error => {
      const type = categorizeError(error);
      counts[type] = (counts[type] || 0) + 1;
    });
    return counts;
  }, [errors]);

  return (
    <div className="flex items-center gap-2">
      <Filter size={14} className="text-gray-400" />
      <select
        value={filter}
        onChange={(e) => onFilterChange(e.target.value)}
        className="text-xs border border-gray-200 rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="all">All Types ({typeCounts.all})</option>
        {Object.entries(ERROR_TYPE_CONFIG).map(([type, config]) => (
          typeCounts[type] > 0 && (
            <option key={type} value={type}>
              {config.label} ({typeCounts[type]})
            </option>
          )
        ))}
      </select>
    </div>
  );
};

/**
 * Group toggle for similar errors
 */
const GroupToggle = ({ grouped, onToggle }) => {
  return (
    <button
      onClick={onToggle}
      className={`
        flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors
        ${grouped 
          ? 'bg-blue-100 text-blue-700' 
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}
      `}
      title={grouped ? 'Showing grouped errors' : 'Show grouped errors'}
    >
      <Layers size={14} />
      Group Similar
    </button>
  );
};

/**
 * Success state component when no errors exist
 */
const SuccessState = () => {
  return (
    <div className="flex flex-col items-center justify-center h-full p-8">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
        <CheckCircle size={32} className="text-green-500" />
      </div>
      <h3 className="text-lg font-medium text-gray-800 mb-2">
        No Errors
      </h3>
      <p className="text-sm text-gray-500 text-center max-w-xs">
        The workflow executed successfully without any errors.
      </p>
    </div>
  );
};

/**
 * Empty state when no execution has run yet
 */
const EmptyState = () => {
  return (
    <div className="flex flex-col items-center justify-center h-full text-gray-400 p-8">
      <AlertTriangle size={48} className="mb-4 text-gray-300" />
      <p className="text-sm">No execution data available</p>
      <p className="text-xs mt-1">Run the workflow to see any errors</p>
    </div>
  );
};

/**
 * Grouped error display component
 */
const GroupedErrorItem = ({ 
  groupKey, 
  errors, 
  onGoToNode, 
  onRetryNode,
  isExpanded, 
  onToggle,
  searchHighlight 
}) => {
  const [expandedIndex, setExpandedIndex] = useState(null);
  const firstError = errors[0];
  const errorType = categorizeError(firstError);
  const typeConfig = ERROR_TYPE_CONFIG[errorType];
  const TypeIcon = typeConfig.icon;

  return (
    <div className={`border rounded-lg bg-white overflow-hidden mb-3 ${typeConfig.borderColor}`}>
      {/* Group header */}
      <div
        onClick={onToggle}
        className={`flex items-start gap-3 p-4 cursor-pointer hover:bg-opacity-50 transition-colors ${typeConfig.bgColor}`}
      >
        <div className="mt-0.5 text-gray-400">
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </div>
        
        <div className={`mt-0.5 ${typeConfig.color}`}>
          <TypeIcon size={18} />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-800">
              {firstError.message?.substring(0, 60) || 'Unknown error'}
              {(firstError.message?.length || 0) > 60 && '...'}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 font-medium">
              {errors.length} occurrences
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Affected nodes: {[...new Set(errors.map(e => e.nodeName || e.nodeId))].join(', ')}
          </p>
        </div>
      </div>
      
      {/* Expanded: show individual errors */}
      {isExpanded && (
        <div className="border-t border-gray-100 p-2">
          {errors.map((error, index) => (
            <ErrorItem
              key={error.id || `${error.nodeId}-${index}`}
              error={error}
              onGoToNode={onGoToNode}
              onRetryNode={onRetryNode}
              isExpanded={expandedIndex === index}
              onToggle={() => setExpandedIndex(expandedIndex === index ? null : index)}
              searchHighlight={searchHighlight}
            />
          ))}
        </div>
      )}
    </div>
  );
};


/**
 * Main ErrorsTab component - Enhanced version
 * 
 * @param {Object} props
 * @param {Array} props.errors - Array of ExecutionError objects
 * @param {Function} props.onGoToNode - Callback to scroll canvas to node and select it
 * @param {Function} props.onRetryNode - Callback to retry a specific node
 * @param {string} props.searchQuery - Optional search query to filter errors
 * @param {boolean} props.hasExecutionData - Whether any execution has occurred
 */
const ErrorsTab = ({
  errors = [],
  onGoToNode,
  onRetryNode,
  searchQuery = '',
  hasExecutionData = true
}) => {
  const [expandedErrorIndex, setExpandedErrorIndex] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [groupSimilar, setGroupSimilar] = useState(false);

  // Filter errors based on search query and type filter
  const filteredErrors = useMemo(() => {
    let result = errors;
    
    // Apply type filter
    if (typeFilter !== 'all') {
      result = result.filter(error => categorizeError(error) === typeFilter);
    }
    
    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(error =>
        error.nodeName?.toLowerCase().includes(query) ||
        error.nodeId?.toLowerCase().includes(query) ||
        error.message?.toLowerCase().includes(query) ||
        error.stack?.toLowerCase().includes(query)
      );
    }
    
    return result;
  }, [errors, typeFilter, searchQuery]);

  // Group similar errors by message
  const groupedErrors = useMemo(() => {
    if (!groupSimilar) return null;
    
    const groups = new Map();
    filteredErrors.forEach(error => {
      // Create a key based on error message (first 100 chars)
      const key = (error.message || 'unknown').substring(0, 100);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(error);
    });
    
    return groups;
  }, [filteredErrors, groupSimilar]);

  const handleToggleExpand = useCallback((index) => {
    setExpandedErrorIndex(prev => prev === index ? null : index);
  }, []);

  // Export errors functionality
  const handleExportErrors = useCallback(() => {
    const exportData = {
      exportedAt: new Date().toISOString(),
      totalErrors: errors.length,
      filteredErrors: filteredErrors.length,
      errors: filteredErrors.map(error => ({
        nodeId: error.nodeId,
        nodeName: error.nodeName,
        type: categorizeError(error),
        severity: determineSeverity(error),
        message: error.message,
        stack: error.stack,
        inputData: error.inputData,
        timestamp: error.timestamp,
        retryCount: error.retryCount,
        code: error.code,
        statusCode: error.statusCode
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `errors-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [errors, filteredErrors]);

  // Show empty state if no execution has occurred
  if (!hasExecutionData) {
    return <EmptyState />;
  }

  // Show success state when no errors
  if (errors.length === 0) {
    return <SuccessState />;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Statistics summary */}
      <ErrorStatistics errors={errors} />
      
      {/* Header with controls */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <XCircle size={16} className="text-red-500" />
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              Errors ({filteredErrors.length}
              {filteredErrors.length !== errors.length ? ` of ${errors.length}` : ''})
            </span>
          </div>
          
          <ErrorTypeFilter 
            filter={typeFilter} 
            onFilterChange={setTypeFilter}
            errors={errors}
          />
        </div>
        
        <div className="flex items-center gap-2">
          <GroupToggle 
            grouped={groupSimilar} 
            onToggle={() => setGroupSimilar(!groupSimilar)} 
          />
          
          {filteredErrors.length > 0 && (
            <button
              onClick={handleExportErrors}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors"
              title="Export errors as JSON"
            >
              <Download size={14} />
              Export
            </button>
          )}
        </div>
      </div>

      {/* Error list */}
      <div className="flex-1 overflow-y-auto p-4">
        {filteredErrors.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Info size={32} className="mb-2 text-gray-300" />
            <p className="text-sm">
              {searchQuery 
                ? `No errors match "${searchQuery}"`
                : `No ${typeFilter} errors`}
            </p>
          </div>
        ) : groupSimilar && groupedErrors ? (
          // Grouped view
          Array.from(groupedErrors.entries()).map(([key, groupErrors], index) => (
            <GroupedErrorItem
              key={key}
              groupKey={key}
              errors={groupErrors}
              onGoToNode={onGoToNode}
              onRetryNode={onRetryNode}
              isExpanded={expandedErrorIndex === index}
              onToggle={() => handleToggleExpand(index)}
              searchHighlight={searchQuery}
            />
          ))
        ) : (
          // Individual view
          filteredErrors.map((error, index) => (
            <ErrorItem
              key={error.id || `${error.nodeId}-${index}`}
              error={error}
              onGoToNode={onGoToNode}
              onRetryNode={onRetryNode}
              isExpanded={expandedErrorIndex === index}
              onToggle={() => handleToggleExpand(index)}
              searchHighlight={searchQuery}
            />
          ))
        )}
      </div>
    </div>
  );
};

// Export utility functions for testing
export { 
  categorizeError, 
  determineSeverity, 
  formatTimestamp,
  ERROR_TYPE_CONFIG,
  SEVERITY_CONFIG
};

export default ErrorsTab;
