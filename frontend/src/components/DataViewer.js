/**
 * DataViewer Component
 * A robust, unified data viewer with dynamic formatting for Input/Output tabs
 * 
 * Features:
 * - Multiple view modes: Table, JSON Tree, Schema, Raw
 * - Data type detection and validation
 * - Dynamic formatting based on data structure
 * - Search and filter capabilities
 * - Copy functionality with path expressions
 * - Expandable/collapsible nested data
 * - Data size indicators and truncation
 * - Real-time validation feedback
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  Table,
  FileJson,
  Braces,
  Code,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  Search,
  AlertCircle,
  Hash,
  Type,
  ToggleLeft,
  List,
  Calendar,
  Link,
  X,
  Maximize2,
  Download
} from 'lucide-react';
import './DataViewer.css';

// Constants
const MAX_DISPLAY_SIZE = 100 * 1024; // 100KB
const MAX_ARRAY_ITEMS = 100;
const MAX_OBJECT_KEYS = 50;
const MAX_STRING_LENGTH = 500;

// View modes
export const ViewMode = {
  AUTO: 'auto',
  TABLE: 'table',
  JSON: 'json',
  SCHEMA: 'schema',
  RAW: 'raw'
};

// Data type configurations
const typeConfig = {
  string: { color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200', label: 'string', icon: Type },
  number: { color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', label: 'number', icon: Hash },
  boolean: { color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200', label: 'boolean', icon: ToggleLeft },
  array: { color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200', label: 'array', icon: List },
  object: { color: 'text-cyan-600', bg: 'bg-cyan-50', border: 'border-cyan-200', label: 'object', icon: Braces },
  null: { color: 'text-gray-400', bg: 'bg-gray-50', border: 'border-gray-200', label: 'null', icon: X },
  date: { color: 'text-pink-600', bg: 'bg-pink-50', border: 'border-pink-200', label: 'date', icon: Calendar },
  url: { color: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-200', label: 'url', icon: Link },
  image: { color: 'text-teal-600', bg: 'bg-teal-50', border: 'border-teal-200', label: 'image', icon: Download }
};

// Detect if a string is a base64-encoded image
const isBase64Image = (value) => {
  if (typeof value !== 'string') return false;
  // data URI format
  if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/.test(value)) return true;
  // Raw base64 PNG (starts with iVBORw0)
  if (value.startsWith('iVBORw0') && value.length > 100) return true;
  // Raw base64 JPEG (starts with /9j/)
  if (value.startsWith('/9j/') && value.length > 100) return true;
  return false;
};

// Get the full data URI from a base64 string
const getImageSrc = (value) => {
  if (value.startsWith('data:image')) return value;
  if (value.startsWith('iVBORw0')) return `data:image/png;base64,${value}`;
  if (value.startsWith('/9j/')) return `data:image/jpeg;base64,${value}`;
  return `data:image/png;base64,${value}`;
};

// Base64 Image Preview Component
const Base64ImagePreview = ({ value }) => {
  const src = getImageSrc(value);
  const handleDownload = (e) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = src;
    link.download = 'image.png';
    link.click();
  };
  return (
    <div className="flex flex-col items-start gap-2 py-1">
      <img
        src={src}
        alt="Base64 preview"
        className="max-w-[180px] max-h-[180px] rounded border border-teal-200 shadow-sm cursor-pointer object-contain bg-gray-50"
        onClick={(e) => { e.stopPropagation(); window.open(src, '_blank'); }}
        title="Click to view full size"
      />
      <button
        onClick={handleDownload}
        className="flex items-center gap-1 text-xs text-teal-600 hover:text-teal-800 hover:underline"
      >
        <Download size={11} />
        Download image
      </button>
    </div>
  );
};


/**
 * Utility Functions
 */

// Get the type of a value with enhanced detection
export const getValueType = (value) => {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}(T|\s)/.test(value)) return 'date';
    if (/^https?:\/\//.test(value)) return 'url';
    return 'string';
  }
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'object') return 'object';
  return 'string';
};

// Calculate JSON size in bytes
export const getJsonSize = (data) => {
  try {
    return new Blob([JSON.stringify(data)]).size;
  } catch {
    return 0;
  }
};

// Format bytes to human readable
export const formatBytes = (bytes) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

// Generate expression path for field
export const generateFieldPath = (path, rootPrefix = '$json') => {
  if (!Array.isArray(path) || path.length === 0) return `{{ ${rootPrefix} }}`;
  const pathStr = path.map(key => {
    if (/^\d+$/.test(String(key))) return `[${key}]`;
    if (/[^a-zA-Z0-9_]/.test(String(key))) return `["${key}"]`;
    return `.${key}`;
  }).join('');
  return `{{ ${rootPrefix}${pathStr} }}`;
};

// Check if data matches search query
const matchesSearch = (value, query, key = '') => {
  if (!query) return true;
  const lowerQuery = query.toLowerCase();
  if (key && String(key).toLowerCase().includes(lowerQuery)) return true;
  if (value === null || value === undefined) return 'null'.includes(lowerQuery);
  if (typeof value === 'string') return value.toLowerCase().includes(lowerQuery);
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(lowerQuery);
  }
  if (Array.isArray(value)) {
    return value.some((item, idx) => matchesSearch(item, query, String(idx)));
  }
  if (typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => matchesSearch(v, query, k));
  }
  return false;
};

// Highlight matching text
const highlightText = (text, query) => {
  if (!query || !text) return String(text);
  const str = String(text);
  const lowerStr = str.toLowerCase();
  const lowerQuery = query.toLowerCase();
  if (!lowerStr.includes(lowerQuery)) return str;

  const parts = [];
  let lastIndex = 0;
  let index = lowerStr.indexOf(lowerQuery);

  while (index !== -1) {
    if (index > lastIndex) parts.push(str.slice(lastIndex, index));
    parts.push(
      <mark key={index} className="bg-yellow-200 rounded px-0.5">
        {str.slice(index, index + query.length)}
      </mark>
    );
    lastIndex = index + query.length;
    index = lowerStr.indexOf(lowerQuery, lastIndex);
  }
  if (lastIndex < str.length) parts.push(str.slice(lastIndex));
  return parts;
};

// Determine best view mode for data
export const determineBestViewMode = (data) => {
  if (data === null || data === undefined) return ViewMode.JSON;
  if (Array.isArray(data)) {
    if (data.length > 0 && data.every(item => typeof item === 'object' && item !== null && !Array.isArray(item))) {
      return ViewMode.TABLE;
    }
  }
  if (typeof data === 'object') return ViewMode.JSON;
  return ViewMode.RAW;
};

// Validate data structure
export const validateData = (data) => {
  const issues = [];
  const size = getJsonSize(data);

  if (size > MAX_DISPLAY_SIZE) {
    issues.push({ type: 'warning', message: `Large data (${formatBytes(size)}) - display may be truncated` });
  }

  if (data === undefined) {
    issues.push({ type: 'info', message: 'Data is undefined' });
  }

  return { valid: issues.length === 0, issues, size };
};


/**
 * Type Badge Component
 */
const TypeBadge = ({ type, size }) => {
  const config = typeConfig[type] || typeConfig.null;
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium ${config.bg} ${config.color} ${config.border} border`}>
      <Icon size={10} />
      {config.label}
      {size !== undefined && <span className="opacity-70">[{size}]</span>}
    </span>
  );
};

/**
 * Copyable Value Component
 */
const CopyableValue = ({ value, path, onCopy }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async (e) => {
    e.stopPropagation();
    try {
      const textToCopy = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      if (onCopy) onCopy(path);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, [value, path, onCopy]);

  return (
    <button
      onClick={handleCopy}
      className="p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-100 rounded transition-all"
      title={copied ? 'Copied!' : 'Copy value'}
    >
      {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} className="text-gray-400" />}
    </button>
  );
};

/**
 * JSON Value Renderer
 */
const JsonValue = ({ value, searchQuery, truncate = true }) => {
  const type = getValueType(value);
  const config = typeConfig[type] || typeConfig.null;

  if (value === null || value === undefined) {
    return <span className={config.color}>null</span>;
  }

  if (typeof value === 'boolean') {
    return (
      <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${value ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
        {value.toString()}
      </span>
    );
  }

  if (typeof value === 'number') {
    return <span className={`${config.color} font-mono`}>{highlightText(String(value), searchQuery)}</span>;
  }

  if (typeof value === 'string') {
    // Render base64 images inline
    if (isBase64Image(value)) {
      return <Base64ImagePreview value={value} />;
    }

    const displayValue = truncate && value.length > MAX_STRING_LENGTH
      ? value.slice(0, MAX_STRING_LENGTH) + '...'
      : value;

    if (type === 'url') {
      return (
        <a href={value} target="_blank" rel="noopener noreferrer"
          className="text-indigo-600 hover:underline truncate max-w-xs inline-block" title={value}>
          {highlightText(displayValue, searchQuery)}
        </a>
      );
    }

    return (
      <span className={config.color} title={value.length > MAX_STRING_LENGTH ? value : undefined}>
        "{highlightText(displayValue, searchQuery)}"
      </span>
    );
  }

  return <span>{String(value)}</span>;
};


/**
 * JSON Tree Node Component
 */
const TreeNode = ({
  keyName,
  value,
  path = [],
  depth = 0,
  searchQuery,
  onFieldClick,
  maxDepth = 15,
  defaultExpanded = true,
  rootPrefix = '$json'
}) => {
  const type = getValueType(value);
  const isExpandable = type === 'object' || type === 'array';
  const hasSearchMatch = searchQuery && matchesSearch(value, searchQuery, keyName);

  const [isExpanded, setIsExpanded] = useState(() => {
    if (searchQuery && hasSearchMatch) return true;
    return defaultExpanded && depth < 2;
  });

  React.useEffect(() => {
    if (searchQuery && hasSearchMatch) setIsExpanded(true);
  }, [searchQuery, hasSearchMatch]);

  const currentPath = useMemo(() =>
    keyName !== undefined ? [...path, keyName] : path,
    [keyName, path]
  );

  const handleCopyPath = useCallback((e) => {
    e.stopPropagation();
    const pathExpr = generateFieldPath(currentPath, rootPrefix);
    navigator.clipboard.writeText(pathExpr);
    if (onFieldClick) onFieldClick(pathExpr);
  }, [currentPath, onFieldClick, rootPrefix]);

  if (searchQuery && !hasSearchMatch) return null;
  if (depth >= maxDepth) {
    return (
      <div style={{ marginLeft: depth * 16 }} className="py-0.5 text-gray-400 text-sm italic">
        [Max depth reached]
      </div>
    );
  }

  const indent = depth * 16;

  // Render primitive values
  if (!isExpandable) {
    return (
      <div
        style={{ marginLeft: indent }}
        className="py-1 flex items-center gap-2 group hover:bg-gray-50 rounded px-2 -mx-2 cursor-pointer transition-colors"
        onClick={handleCopyPath}
        title="Click to copy path"
      >
        <span className="w-4" />
        {keyName !== undefined && (
          <span className="text-rose-600 font-medium text-sm">
            {highlightText(String(keyName), searchQuery)}:
          </span>
        )}
        <TypeBadge type={type} />
        <JsonValue value={value} searchQuery={searchQuery} />
        <CopyableValue value={value} path={currentPath} onCopy={onFieldClick} />
      </div>
    );
  }

  // Render objects and arrays
  const isEmpty = type === 'array' ? value.length === 0 : Object.keys(value).length === 0;
  const count = type === 'array' ? value.length : Object.keys(value).length;
  const config = typeConfig[type];

  return (
    <div style={{ marginLeft: indent }}>
      <div
        className="flex items-center gap-2 py-1 group hover:bg-gray-50 rounded px-2 -mx-2 cursor-pointer transition-colors"
        onClick={(e) => {
          if (e.target.closest('.copy-btn')) return;
          setIsExpanded(!isExpanded);
        }}
      >
        {!isEmpty ? (
          isExpanded
            ? <ChevronDown size={14} className="text-gray-500 flex-shrink-0" />
            : <ChevronRight size={14} className="text-gray-500 flex-shrink-0" />
        ) : <span className="w-3.5" />}

        {keyName !== undefined && (
          <span className="text-rose-600 font-medium text-sm">
            {highlightText(String(keyName), searchQuery)}:
          </span>
        )}

        <TypeBadge type={type} size={count} />

        {isEmpty && (
          <span className="text-gray-400 text-sm">
            {type === 'array' ? '[]' : '{}'}
          </span>
        )}

        <button
          className="copy-btn p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded transition-all"
          onClick={handleCopyPath}
          title="Copy path"
        >
          <Copy size={12} className="text-gray-400" />
        </button>
      </div>

      {isExpanded && !isEmpty && (
        <div className={`border-l-2 ${config.border} ml-2`}>
          {type === 'array'
            ? value.slice(0, MAX_ARRAY_ITEMS).map((item, idx) => (
              <TreeNode
                key={idx}
                keyName={idx}
                value={item}
                path={currentPath}
                depth={depth + 1}
                searchQuery={searchQuery}
                onFieldClick={onFieldClick}
                maxDepth={maxDepth}
                defaultExpanded={defaultExpanded}
                rootPrefix={rootPrefix}
              />
            ))
            : Object.entries(value).slice(0, MAX_OBJECT_KEYS).map(([k, v]) => (
              <TreeNode
                key={k}
                keyName={k}
                value={v}
                path={currentPath}
                depth={depth + 1}
                searchQuery={searchQuery}
                onFieldClick={onFieldClick}
                maxDepth={maxDepth}
                defaultExpanded={defaultExpanded}
                rootPrefix={rootPrefix}
              />
            ))
          }
          {type === 'array' && value.length > MAX_ARRAY_ITEMS && (
            <div className="py-1 px-2 text-gray-400 text-xs italic" style={{ marginLeft: (depth + 1) * 16 }}>
              ... and {value.length - MAX_ARRAY_ITEMS} more items
            </div>
          )}
          {type === 'object' && Object.keys(value).length > MAX_OBJECT_KEYS && (
            <div className="py-1 px-2 text-gray-400 text-xs italic" style={{ marginLeft: (depth + 1) * 16 }}>
              ... and {Object.keys(value).length - MAX_OBJECT_KEYS} more keys
            </div>
          )}
        </div>
      )}
    </div>
  );
};


/**
 * Table View Component - For arrays of objects
 */
const TableView = ({ data, searchQuery, onFieldClick }) => {
  const [copiedCell, setCopiedCell] = useState(null);

  if (!data || (Array.isArray(data) && data.length === 0)) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <Braces size={32} className="mb-2 opacity-50" />
        <p className="text-sm">No data to display</p>
      </div>
    );
  }

  const items = Array.isArray(data) ? data : [data];
  const allKeys = [...new Set(items.flatMap(item =>
    typeof item === 'object' && item !== null ? Object.keys(item) : []
  ))];

  // Filter keys based on search
  const filteredKeys = searchQuery
    ? allKeys.filter(key => key.toLowerCase().includes(searchQuery.toLowerCase()))
    : allKeys;

  if (filteredKeys.length === 0 && !searchQuery) {
    return (
      <div className="p-4 space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2 py-1 px-2 hover:bg-gray-50 rounded">
            <span className="text-gray-400 text-xs font-mono w-8">{idx}</span>
            <JsonValue value={item} searchQuery={searchQuery} />
          </div>
        ))}
      </div>
    );
  }

  const handleCopyCell = async (value, rowIdx, key) => {
    try {
      const text = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '');
      await navigator.clipboard.writeText(text);
      setCopiedCell(`${rowIdx}-${key}`);
      setTimeout(() => setCopiedCell(null), 1500);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 sticky top-0 z-10">
          <tr>
            <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider w-12 border-r border-gray-200 bg-gray-100">
              #
            </th>
            {(searchQuery ? filteredKeys : allKeys).map(key => (
              <th key={key} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200 last:border-r-0 bg-gray-50">
                {highlightText(key, searchQuery)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-100">
          {items.slice(0, MAX_ARRAY_ITEMS).map((item, rowIdx) => (
            <tr key={rowIdx} className="hover:bg-blue-50/50 transition-colors">
              <td className="px-3 py-2 text-xs text-gray-400 font-mono border-r border-gray-100 bg-gray-50/50">
                {rowIdx}
              </td>
              {(searchQuery ? filteredKeys : allKeys).map(key => {
                const value = typeof item === 'object' && item !== null ? item[key] : undefined;
                const cellId = `${rowIdx}-${key}`;
                return (
                  <td key={key} className="px-3 py-2 text-sm border-r border-gray-100 last:border-r-0 group">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <ExpandableCell value={value} searchQuery={searchQuery} />
                      </div>
                      <button
                        onClick={() => handleCopyCell(value, rowIdx, key)}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-200 rounded transition-opacity flex-shrink-0"
                        title="Copy value"
                      >
                        {copiedCell === cellId
                          ? <Check size={12} className="text-green-500" />
                          : <Copy size={12} className="text-gray-400" />}
                      </button>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {items.length > MAX_ARRAY_ITEMS && (
        <div className="text-xs text-gray-400 p-3 text-center bg-gray-50 border-t">
          Showing first {MAX_ARRAY_ITEMS} of {items.length} items
        </div>
      )}
    </div>
  );
};

/**
 * Expandable Cell for nested data in table view
 */
const ExpandableCell = ({ value, searchQuery, depth = 0 }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (value === null) return <span className="text-gray-400 italic">null</span>;
  if (value === undefined) return <span className="text-gray-300 italic">—</span>;

  if (typeof value === 'boolean') {
    return (
      <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${value ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
        {value.toString()}
      </span>
    );
  }

  if (typeof value === 'number') {
    return <span className="text-blue-600 font-mono">{highlightText(String(value), searchQuery)}</span>;
  }

  if (typeof value === 'string') {
    if (isBase64Image(value)) {
      return <Base64ImagePreview value={value} />;
    }
    if (/^https?:\/\//.test(value)) {
      return (
        <a href={value} target="_blank" rel="noopener noreferrer"
          className="text-indigo-600 hover:underline truncate block max-w-xs" title={value}>
          {value.length > 50 ? value.substring(0, 50) + '...' : value}
        </a>
      );
    }
    const displayValue = value.length > 100 ? value.substring(0, 100) + '...' : value;
    return <span className="text-gray-900" title={value.length > 100 ? value : undefined}>{highlightText(displayValue, searchQuery)}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-gray-400 italic">[ ]</span>;
    return (
      <div className="relative">
        <button onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-orange-600 hover:text-orange-800 font-mono text-xs">
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <span>Array[{value.length}]</span>
        </button>
        {isExpanded && depth < 3 && (
          <div className="mt-1 ml-3 pl-2 border-l-2 border-orange-200 space-y-1">
            {value.slice(0, 10).map((item, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="text-gray-400 text-xs font-mono">{idx}:</span>
                <ExpandableCell value={item} searchQuery={searchQuery} depth={depth + 1} />
              </div>
            ))}
            {value.length > 10 && <div className="text-gray-400 text-xs italic">... {value.length - 10} more</div>}
          </div>
        )}
      </div>
    );
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 0) return <span className="text-gray-400 italic">{ }</span>;
    return (
      <div className="relative">
        <button onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-cyan-600 hover:text-cyan-800 font-mono text-xs">
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <span>Object{`{${keys.length}}`}</span>
        </button>
        {isExpanded && depth < 3 && (
          <div className="mt-1 ml-3 pl-2 border-l-2 border-cyan-200 space-y-1">
            {keys.slice(0, 10).map(key => (
              <div key={key} className="flex items-start gap-2">
                <span className="text-gray-600 text-xs font-medium">{key}:</span>
                <ExpandableCell value={value[key]} searchQuery={searchQuery} depth={depth + 1} />
              </div>
            ))}
            {keys.length > 10 && <div className="text-gray-400 text-xs italic">... {keys.length - 10} more</div>}
          </div>
        )}
      </div>
    );
  }

  return <span>{String(value)}</span>;
};


/**
 * Schema View Component - Shows data structure with types
 */
const SchemaView = ({ data, searchQuery }) => {
  const [expandedPaths, setExpandedPaths] = useState(new Set(['']));

  const togglePath = (p) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const renderSchema = (value, currentPath = '', depth = 0) => {
    const type = getValueType(value);
    const config = typeConfig[type] || typeConfig.null;
    const Icon = config.icon;
    const isExpanded = expandedPaths.has(currentPath);
    const indent = depth * 20;

    if (value === null || value === undefined || (typeof value !== 'object')) {
      return (
        <div className="flex items-center gap-2 py-1.5 px-2 hover:bg-gray-50 rounded transition-colors" style={{ marginLeft: indent }}>
          <Icon size={14} className={config.color} />
          <TypeBadge type={type} />
          {typeof value === 'string' && value.length < 50 && (
            <span className="text-xs text-gray-400 truncate max-w-xs">= "{value}"</span>
          )}
          {typeof value === 'number' && <span className="text-xs text-gray-400">= {value}</span>}
          {typeof value === 'boolean' && <span className="text-xs text-gray-400">= {value.toString()}</span>}
        </div>
      );
    }

    if (Array.isArray(value)) {
      const hasItems = value.length > 0;
      return (
        <div>
          <div
            className={`flex items-center gap-2 py-1.5 px-2 rounded transition-colors ${hasItems ? 'cursor-pointer hover:bg-gray-50' : ''}`}
            style={{ marginLeft: indent }}
            onClick={() => hasItems && togglePath(currentPath)}
          >
            {hasItems && (isExpanded
              ? <ChevronDown size={14} className="text-gray-400" />
              : <ChevronRight size={14} className="text-gray-400" />
            )}
            <Icon size={14} className={config.color} />
            <TypeBadge type="array" size={value.length} />
          </div>
          {isExpanded && hasItems && (
            <div className={`border-l-2 ${config.border} ml-4`}>
              {renderSchema(value[0], `${currentPath}[0]`, depth + 1)}
              {value.length > 1 && (
                <div className="text-xs text-gray-400 italic py-1 px-2" style={{ marginLeft: (depth + 1) * 20 }}>
                  ... {value.length - 1} more items with same structure
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    const keys = Object.keys(value);
    const hasKeys = keys.length > 0;
    return (
      <div>
        <div
          className={`flex items-center gap-2 py-1.5 px-2 rounded transition-colors ${hasKeys ? 'cursor-pointer hover:bg-gray-50' : ''}`}
          style={{ marginLeft: indent }}
          onClick={() => hasKeys && togglePath(currentPath)}
        >
          {hasKeys && (isExpanded
            ? <ChevronDown size={14} className="text-gray-400" />
            : <ChevronRight size={14} className="text-gray-400" />
          )}
          <Icon size={14} className={config.color} />
          <TypeBadge type="object" size={keys.length} />
        </div>
        {isExpanded && hasKeys && (
          <div className={`border-l-2 ${config.border} ml-4`}>
            {keys.map(key => (
              <div key={key}>
                <div className="flex items-center gap-2 py-1 px-2" style={{ marginLeft: (depth + 1) * 20 }}>
                  <span className="text-sm font-medium text-gray-700">{highlightText(key, searchQuery)}</span>
                </div>
                {renderSchema(value[key], `${currentPath}.${key}`, depth + 2)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <Braces size={32} className="mb-2 opacity-50" />
        <p className="text-sm">No data to display</p>
      </div>
    );
  }

  return <div className="p-3 font-mono text-sm">{renderSchema(data)}</div>;
};

/**
 * Raw View Component - Plain JSON text
 */
const RawView = ({ data, searchQuery }) => {
  const [copied, setCopied] = useState(false);

  const jsonString = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return String(data);
    }
  }, [data]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleCopy}
        className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 text-xs bg-white border border-gray-200 rounded hover:bg-gray-50 transition-colors z-10"
      >
        {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
        {copied ? 'Copied!' : 'Copy'}
      </button>
      <pre className="p-4 bg-gray-900 text-gray-100 rounded-lg overflow-auto text-xs font-mono max-h-[500px]">
        <code>{searchQuery ? highlightText(jsonString, searchQuery) : jsonString}</code>
      </pre>
    </div>
  );
};


/**
 * Main DataViewer Component
 */
const DataViewer = ({
  data,
  title,
  viewMode: initialViewMode = ViewMode.AUTO,
  maxHeight = 400,
  searchable = true,
  showHeader = true,
  showStats = true,
  onFieldClick,
  rootPrefix = '$json',
  emptyMessage = 'No data available',
  className = ''
}) => {
  const [viewMode, setViewMode] = useState(initialViewMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  // Determine actual view mode
  const actualViewMode = useMemo(() => {
    if (viewMode === ViewMode.AUTO) return determineBestViewMode(data);
    return viewMode;
  }, [viewMode, data]);

  // Validate and analyze data
  const validation = useMemo(() => validateData(data), [data]);

  // Handle copy all
  const handleCopyAll = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, [data]);

  // Handle export
  const handleExport = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [data]);

  // Calculate stats
  const stats = useMemo(() => {
    if (data === null || data === undefined) return null;
    const size = validation.size;
    let itemCount = 0;
    let keyCount = 0;

    if (Array.isArray(data)) {
      itemCount = data.length;
    } else if (typeof data === 'object') {
      keyCount = Object.keys(data).length;
    }

    return { size, itemCount, keyCount };
  }, [data, validation.size]);

  // Empty state
  if (data === null || data === undefined) {
    return (
      <div className={`border border-gray-200 rounded-lg bg-white ${className}`}>
        {showHeader && title && (
          <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
          </div>
        )}
        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
          <Braces size={40} className="mb-3 opacity-40" />
          <p className="text-sm">{emptyMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`border border-gray-200 rounded-lg bg-white overflow-hidden ${className}`}>
      {/* Header */}
      {showHeader && (
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200">
          <div className="flex items-center gap-3">
            {/* View mode tabs */}
            <div className="flex items-center bg-white rounded-lg border border-gray-200 p-0.5">
              <button
                onClick={() => setViewMode(ViewMode.TABLE)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${actualViewMode === ViewMode.TABLE
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                title="Table View"
              >
                <Table size={14} />
                Table
              </button>
              <button
                onClick={() => setViewMode(ViewMode.JSON)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${actualViewMode === ViewMode.JSON
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                title="JSON Tree View"
              >
                <FileJson size={14} />
                JSON
              </button>
              <button
                onClick={() => setViewMode(ViewMode.SCHEMA)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${actualViewMode === ViewMode.SCHEMA
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                title="Schema View"
              >
                <Braces size={14} />
                Schema
              </button>
              <button
                onClick={() => setViewMode(ViewMode.RAW)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${actualViewMode === ViewMode.RAW
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                title="Raw JSON"
              >
                <Code size={14} />
                Raw
              </button>
            </div>

            {/* Stats */}
            {showStats && stats && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                {stats.itemCount > 0 && <span>{stats.itemCount} items</span>}
                {stats.keyCount > 0 && <span>{stats.keyCount} keys</span>}
                <span className="text-gray-300">•</span>
                <span>{formatBytes(stats.size)}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {/* Search */}
            {searchable && (
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-lg w-40 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Expand/Collapse */}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              <Maximize2 size={14} />
            </button>

            {/* Export */}
            <button
              onClick={handleExport}
              className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
              title="Export JSON"
            >
              <Download size={14} />
            </button>

            {/* Copy All */}
            <button
              onClick={handleCopyAll}
              className="flex items-center gap-1 px-2 py-1.5 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
              title="Copy all data"
            >
              {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {/* Validation warnings */}
      {validation.issues.length > 0 && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200">
          {validation.issues.map((issue, idx) => (
            <div key={idx} className="flex items-center gap-2 text-xs text-amber-700">
              <AlertCircle size={12} />
              {issue.message}
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      <div
        className="overflow-auto"
        style={{ maxHeight: isExpanded ? 'none' : maxHeight }}
      >
        {actualViewMode === ViewMode.TABLE && (
          <TableView data={data} searchQuery={searchQuery} onFieldClick={onFieldClick} />
        )}
        {actualViewMode === ViewMode.JSON && (
          <div className="p-3">
            <TreeNode
              value={data}
              searchQuery={searchQuery}
              onFieldClick={onFieldClick}
              rootPrefix={rootPrefix}
            />
          </div>
        )}
        {actualViewMode === ViewMode.SCHEMA && (
          <SchemaView data={data} searchQuery={searchQuery} />
        )}
        {actualViewMode === ViewMode.RAW && (
          <div className="p-3">
            <RawView data={data} searchQuery={searchQuery} />
          </div>
        )}
      </div>
    </div>
  );
};

export default DataViewer;
