/**
 * JsonTreeViewer Component
 * Displays JSON data as a collapsible tree with type indicators,
 * field path copying, search filtering, and data truncation.
 * 
 * Features:
 * - Collapsible tree structure for nested objects/arrays
 * - Type indicators (string, number, boolean, array, object, null)
 * - Array length and object key count display
 * - Click to copy field path expression
 * - Search filtering with auto-expand and highlighting
 * - Data truncation for large data (>100KB)
 * 
 * Requirements: 1.4, 1.5, 4.1, 4.3, 4.4, 5.1, 5.2, 5.3
 */

import React, { useState, useMemo, useCallback } from 'react';
import { 
  ChevronRight, 
  ChevronDown, 
  Copy, 
  Check,
  Maximize2
} from 'lucide-react';

// Size threshold for truncation (100KB)
const TRUNCATION_THRESHOLD = 100 * 1024;

/**
 * Gets the JavaScript type of a value as a string
 * @param {any} value - The value to check
 * @returns {string} - Type string: 'string', 'number', 'boolean', 'array', 'object', 'null'
 */
export const getValueType = (value) => {
  if (value === null) return 'null';
  if (value === undefined) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

/**
 * Calculates the byte size of a JSON string
 * @param {any} data - The data to measure
 * @returns {number} - Size in bytes
 */
export const getJsonSize = (data) => {
  try {
    const str = JSON.stringify(data);
    return new Blob([str]).size;
  } catch {
    return 0;
  }
};

/**
 * Checks if data exceeds the truncation threshold
 * @param {any} data - The data to check
 * @returns {boolean} - True if data is large
 */
export const isLargeData = (data) => {
  return getJsonSize(data) > TRUNCATION_THRESHOLD;
};


/**
 * Type indicator colors and labels
 */
const typeConfig = {
  string: { color: 'text-green-600', bg: 'bg-green-100', label: 'str' },
  number: { color: 'text-blue-600', bg: 'bg-blue-100', label: 'num' },
  boolean: { color: 'text-purple-600', bg: 'bg-purple-100', label: 'bool' },
  array: { color: 'text-orange-600', bg: 'bg-orange-100', label: 'arr' },
  object: { color: 'text-cyan-600', bg: 'bg-cyan-100', label: 'obj' },
  null: { color: 'text-gray-400', bg: 'bg-gray-100', label: 'null' }
};

/**
 * Generates an expression path for a field in the JSON data
 * @param {Array} path - Array of keys representing the path
 * @returns {string} Expression string like {{ $json.field.nested }}
 */
export const generateFieldPath = (path) => {
  if (!Array.isArray(path) || path.length === 0) {
    return '{{ $json }}';
  }

  const pathStr = path.map(key => {
    // Use bracket notation for array indices or keys with special characters
    if (/^\d+$/.test(String(key)) || /[^a-zA-Z0-9_]/.test(String(key))) {
      return `[${/^\d+$/.test(String(key)) ? key : `"${key}"`}]`;
    }
    return `.${key}`;
  }).join('');

  return `{{ $json${pathStr} }}`;
};

/**
 * Checks if a value or its nested children match the search query
 * @param {any} value - The value to check
 * @param {string} query - The search query
 * @param {string} key - The current key name
 * @returns {boolean} - True if matches
 */
const matchesSearch = (value, query, key = '') => {
  if (!query) return true;
  
  const lowerQuery = query.toLowerCase();
  
  // Check key name
  if (key && String(key).toLowerCase().includes(lowerQuery)) {
    return true;
  }
  
  // Check primitive values
  if (value === null || value === undefined) {
    return 'null'.includes(lowerQuery);
  }
  
  if (typeof value === 'string') {
    return value.toLowerCase().includes(lowerQuery);
  }
  
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(lowerQuery);
  }
  
  // Check nested objects/arrays
  if (Array.isArray(value)) {
    return value.some((item, idx) => matchesSearch(item, query, String(idx)));
  }
  
  if (typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => matchesSearch(v, query, k));
  }
  
  return false;
};

/**
 * Highlights matching text in a string
 * @param {string} text - The text to highlight
 * @param {string} query - The search query
 * @returns {React.ReactNode} - Text with highlighted matches
 */
const highlightText = (text, query) => {
  if (!query || !text) return text;
  
  const lowerText = String(text).toLowerCase();
  const lowerQuery = query.toLowerCase();
  
  if (!lowerText.includes(lowerQuery)) return text;
  
  const parts = [];
  let lastIndex = 0;
  let index = lowerText.indexOf(lowerQuery);
  
  while (index !== -1) {
    if (index > lastIndex) {
      parts.push(String(text).slice(lastIndex, index));
    }
    parts.push(
      <mark key={index} className="bg-yellow-200 rounded px-0.5">
        {String(text).slice(index, index + query.length)}
      </mark>
    );
    lastIndex = index + query.length;
    index = lowerText.indexOf(lowerQuery, lastIndex);
  }
  
  if (lastIndex < String(text).length) {
    parts.push(String(text).slice(lastIndex));
  }
  
  return parts;
};


/**
 * Type indicator badge component
 */
const TypeBadge = ({ type }) => {
  const config = typeConfig[type] || typeConfig.null;
  return (
    <span className={`text-[10px] px-1 py-0.5 rounded ${config.bg} ${config.color} font-mono`}>
      {config.label}
    </span>
  );
};

/**
 * Renders a JSON value with syntax highlighting
 */
const JsonValue = ({ value, searchQuery }) => {
  const type = getValueType(value);
  const config = typeConfig[type] || typeConfig.null;
  
  if (value === null || value === undefined) {
    return (
      <span className="flex items-center gap-1.5">
        <TypeBadge type="null" />
        <span className={config.color}>null</span>
      </span>
    );
  }
  
  if (typeof value === 'boolean') {
    return (
      <span className="flex items-center gap-1.5">
        <TypeBadge type="boolean" />
        <span className={config.color}>{value.toString()}</span>
      </span>
    );
  }
  
  if (typeof value === 'number') {
    return (
      <span className="flex items-center gap-1.5">
        <TypeBadge type="number" />
        <span className={config.color}>{highlightText(String(value), searchQuery)}</span>
      </span>
    );
  }
  
  if (typeof value === 'string') {
    // Truncate long strings
    const displayValue = value.length > 100 ? value.slice(0, 100) + '...' : value;
    return (
      <span className="flex items-center gap-1.5">
        <TypeBadge type="string" />
        <span className={config.color} title={value.length > 100 ? value : undefined}>
          "{highlightText(displayValue, searchQuery)}"
        </span>
      </span>
    );
  }
  
  return <span>{String(value)}</span>;
};

/**
 * Tree node component for rendering nested JSON
 */
const TreeNode = ({ 
  keyName, 
  value, 
  path = [],
  depth = 0,
  searchQuery,
  onFieldClick,
  maxDepth = 20,
  defaultExpanded = true
}) => {
  const type = getValueType(value);
  const isExpandable = type === 'object' || type === 'array';
  const hasSearchMatch = searchQuery && matchesSearch(value, searchQuery, keyName);
  
  // Auto-expand if search matches children
  const [isExpanded, setIsExpanded] = useState(() => {
    if (searchQuery && hasSearchMatch) return true;
    return defaultExpanded && depth < 2;
  });
  
  // Update expansion when search query changes
  React.useEffect(() => {
    if (searchQuery && hasSearchMatch) {
      setIsExpanded(true);
    }
  }, [searchQuery, hasSearchMatch]);
  
  const currentPath = useMemo(() => 
    keyName !== undefined ? [...path, keyName] : path,
    [keyName, path]
  );
  const indent = depth * 16;
  
  const handleCopyPath = useCallback((e) => {
    e.stopPropagation();
    const pathExpr = generateFieldPath(currentPath);
    navigator.clipboard.writeText(pathExpr).then(() => {
      if (onFieldClick) {
        onFieldClick(pathExpr);
      }
    }).catch(console.error);
  }, [currentPath, onFieldClick]);
  
  // Filter out non-matching children when searching
  if (searchQuery && !hasSearchMatch) {
    return null;
  }
  
  // Prevent infinite depth
  if (depth >= maxDepth) {
    return (
      <div style={{ marginLeft: indent }} className="py-0.5 text-gray-400 text-sm">
        [Max depth reached]
      </div>
    );
  }
  
  // Render primitive values
  if (!isExpandable) {
    return (
      <div 
        style={{ marginLeft: indent }} 
        className="py-0.5 flex items-center gap-2 group hover:bg-gray-50 rounded px-1 -ml-1 cursor-pointer"
        onClick={handleCopyPath}
        title="Click to copy path"
      >
        <span className="w-4" /> {/* Spacer for alignment */}
        {keyName !== undefined && (
          <span className="text-red-600 font-medium">
            {highlightText(String(keyName), searchQuery)}:
          </span>
        )}
        <JsonValue value={value} searchQuery={searchQuery} />
        <Copy size={12} className="text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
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
        className="flex items-center gap-1.5 py-0.5 group hover:bg-gray-50 rounded px-1 -ml-1 cursor-pointer"
        onClick={(e) => {
          if (e.target.closest('.copy-btn')) return;
          setIsExpanded(!isExpanded);
        }}
      >
        {!isEmpty ? (
          isExpanded ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />
        ) : (
          <span className="w-3.5" />
        )}
        
        {keyName !== undefined && (
          <span className="text-red-600 font-medium">
            {highlightText(String(keyName), searchQuery)}:
          </span>
        )}
        
        <TypeBadge type={type} />
        
        <span className={`${config.color} text-sm`}>
          {type === 'array' ? `[${count}]` : `{${count} keys}`}
        </span>
        
        <button
          className="copy-btn text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity ml-1"
          onClick={handleCopyPath}
          title="Copy path"
        >
          <Copy size={12} />
        </button>
      </div>
      
      {isExpanded && !isEmpty && (
        <div>
          {type === 'array' 
            ? value.map((item, idx) => (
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
                />
              ))
            : Object.entries(value).map(([k, v]) => (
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
                />
              ))
          }
        </div>
      )}
    </div>
  );
};


/**
 * Main JsonTreeViewer component
 */
const JsonTreeViewer = ({ 
  data, 
  searchQuery = '',
  onFieldClick,
  maxHeight = 400,
  truncateAt = TRUNCATION_THRESHOLD,
  highlightUpdated = []
}) => {
  const [showAll, setShowAll] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const dataSize = useMemo(() => getJsonSize(data), [data]);
  const isLarge = dataSize > truncateAt;
  
  // For large data, we show a truncated view unless showAll is true
  const displayData = useMemo(() => {
    if (!isLarge || showAll) return data;
    
    // Truncate large data by limiting depth and array/object sizes
    const truncate = (val, depth = 0) => {
      if (depth > 5) return '[...]';
      if (val === null || val === undefined) return val;
      
      if (Array.isArray(val)) {
        if (val.length > 50) {
          return [...val.slice(0, 50).map(v => truncate(v, depth + 1)), `... ${val.length - 50} more items`];
        }
        return val.map(v => truncate(v, depth + 1));
      }
      
      if (typeof val === 'object') {
        const keys = Object.keys(val);
        if (keys.length > 50) {
          const truncated = {};
          keys.slice(0, 50).forEach(k => {
            truncated[k] = truncate(val[k], depth + 1);
          });
          truncated['__truncated__'] = `... ${keys.length - 50} more keys`;
          return truncated;
        }
        const result = {};
        keys.forEach(k => {
          result[k] = truncate(val[k], depth + 1);
        });
        return result;
      }
      
      if (typeof val === 'string' && val.length > 1000) {
        return val.slice(0, 1000) + '... [truncated]';
      }
      
      return val;
    };
    
    return truncate(data);
  }, [data, isLarge, showAll]);
  
  const handleFieldClick = useCallback((pathExpr) => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    if (onFieldClick) {
      onFieldClick(pathExpr);
    }
  }, [onFieldClick]);
  
  // Handle null/undefined data
  if (data === null || data === undefined) {
    return (
      <div className="bg-gray-50 rounded-lg p-3 text-sm">
        <span className="text-gray-400">null</span>
      </div>
    );
  }
  
  // Handle non-object data
  if (typeof data !== 'object') {
    return (
      <div className="bg-gray-50 rounded-lg p-3 text-sm">
        <JsonValue value={data} searchQuery={searchQuery} />
      </div>
    );
  }
  
  // Check if search has no results
  const hasSearchResults = !searchQuery || matchesSearch(displayData, searchQuery);
  
  return (
    <div className="bg-gray-50 rounded-lg overflow-hidden border border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-100 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 font-mono">JSON</span>
          {isLarge && !showAll && (
            <span className="text-xs text-amber-600">
              Large data ({(dataSize / 1024).toFixed(1)}KB) - truncated
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isLarge && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-200 rounded"
            >
              <Maximize2 size={12} />
              {showAll ? 'Truncate' : 'Expand'}
            </button>
          )}
          {copied && (
            <span className="flex items-center gap-1 text-xs text-green-600">
              <Check size={12} />
              Copied!
            </span>
          )}
        </div>
      </div>
      
      {/* Tree content */}
      <div 
        className="p-3 overflow-auto font-mono text-sm"
        style={{ maxHeight }}
      >
        {hasSearchResults ? (
          <TreeNode
            value={displayData}
            searchQuery={searchQuery}
            onFieldClick={handleFieldClick}
          />
        ) : (
          <div className="text-gray-400 text-center py-4">
            No matching fields found
          </div>
        )}
      </div>
    </div>
  );
};

export default JsonTreeViewer;
