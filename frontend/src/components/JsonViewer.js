/**
 * JsonViewer Component
 * Displays JSON data with syntax highlighting and collapsible sections
 * 
 * Features:
 * - Syntax highlighting for JSON
 * - Collapsible sections for nested objects/arrays
 * - Truncation for large data (>100KB)
 * - Copy JSON button
 * - Search highlighting
 * 
 * Requirements: 3.2, 3.3, 3.4, 7.1, 7.2
 */

import React, { useState, useMemo, useCallback } from 'react';
import { 
  ChevronRight, 
  ChevronDown, 
  Copy, 
  Check,
  AlertCircle,
  Maximize2
} from 'lucide-react';

// Size threshold for truncation (100KB)
const TRUNCATION_THRESHOLD = 100 * 1024;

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
 * Truncates large data for display
 * @param {any} data - The data to truncate
 * @param {number} maxItems - Maximum items to show in arrays/objects
 * @returns {any} - Truncated data
 */
export const truncateData = (data, maxItems = 50) => {
  if (data === null || data === undefined) return data;
  
  if (Array.isArray(data)) {
    if (data.length <= maxItems) {
      return data.map(item => truncateData(item, maxItems));
    }
    return {
      __truncated: true,
      __type: 'array',
      __totalItems: data.length,
      __shownItems: maxItems,
      items: data.slice(0, maxItems).map(item => truncateData(item, maxItems))
    };
  }
  
  if (typeof data === 'object') {
    const keys = Object.keys(data);
    if (keys.length <= maxItems) {
      const result = {};
      for (const key of keys) {
        result[key] = truncateData(data[key], maxItems);
      }
      return result;
    }
    return {
      __truncated: true,
      __type: 'object',
      __totalKeys: keys.length,
      __shownKeys: maxItems,
      data: keys.slice(0, maxItems).reduce((acc, key) => {
        acc[key] = truncateData(data[key], maxItems);
        return acc;
      }, {})
    };
  }
  
  // Truncate long strings
  if (typeof data === 'string' && data.length > 1000) {
    return data.slice(0, 1000) + '... [truncated]';
  }
  
  return data;
};

/**
 * Syntax highlighting colors
 */
const syntaxColors = {
  string: 'text-green-600',
  number: 'text-blue-600',
  boolean: 'text-purple-600',
  null: 'text-gray-400',
  key: 'text-red-600',
  bracket: 'text-gray-600',
  punctuation: 'text-gray-500'
};

/**
 * Renders a JSON value with syntax highlighting
 */
const JsonValue = ({ value, searchHighlight }) => {
  if (value === null) {
    return <span className={syntaxColors.null}>null</span>;
  }
  
  if (value === undefined) {
    return <span className={syntaxColors.null}>undefined</span>;
  }
  
  if (typeof value === 'boolean') {
    return <span className={syntaxColors.boolean}>{value.toString()}</span>;
  }
  
  if (typeof value === 'number') {
    return <span className={syntaxColors.number}>{value}</span>;
  }
  
  if (typeof value === 'string') {
    let displayValue = `"${value}"`;
    
    // Highlight search matches
    if (searchHighlight && value.toLowerCase().includes(searchHighlight.toLowerCase())) {
      const regex = new RegExp(`(${searchHighlight})`, 'gi');
      const parts = value.split(regex);
      return (
        <span className={syntaxColors.string}>
          "
          {parts.map((part, i) => 
            part.toLowerCase() === searchHighlight.toLowerCase() 
              ? <mark key={i} className="bg-yellow-200">{part}</mark>
              : part
          )}
          "
        </span>
      );
    }
    
    return <span className={syntaxColors.string}>{displayValue}</span>;
  }
  
  return <span>{String(value)}</span>;
};

/**
 * Collapsible JSON node component
 */
const JsonNode = ({ 
  keyName, 
  value, 
  depth = 0, 
  defaultExpanded = true,
  searchHighlight,
  maxDepth = 10
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded && depth < 3);
  
  const isObject = value !== null && typeof value === 'object';
  const isArray = Array.isArray(value);
  const isTruncated = isObject && value.__truncated;
  
  const indent = depth * 16;
  
  // Handle truncated data display
  if (isTruncated) {
    const actualData = value.__type === 'array' ? value.items : value.data;
    const totalCount = value.__type === 'array' ? value.__totalItems : value.__totalKeys;
    const shownCount = value.__type === 'array' ? value.__shownItems : value.__shownKeys;
    
    return (
      <div style={{ marginLeft: indent }}>
        <div 
          className="flex items-center gap-1 cursor-pointer hover:bg-gray-100 rounded px-1 -ml-1"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {keyName && (
            <>
              <span className={syntaxColors.key}>"{keyName}"</span>
              <span className={syntaxColors.punctuation}>: </span>
            </>
          )}
          <span className={syntaxColors.bracket}>
            {value.__type === 'array' ? '[' : '{'}
          </span>
          {!isExpanded && (
            <span className="text-gray-400 text-xs ml-1">
              {shownCount} of {totalCount} items shown
            </span>
          )}
        </div>
        
        {isExpanded && (
          <>
            {value.__type === 'array' 
              ? actualData.map((item, i) => (
                  <JsonNode 
                    key={i}
                    keyName={String(i)}
                    value={item}
                    depth={depth + 1}
                    searchHighlight={searchHighlight}
                    maxDepth={maxDepth}
                  />
                ))
              : Object.entries(actualData).map(([k, v]) => (
                  <JsonNode 
                    key={k}
                    keyName={k}
                    value={v}
                    depth={depth + 1}
                    searchHighlight={searchHighlight}
                    maxDepth={maxDepth}
                  />
                ))
            }
            <div style={{ marginLeft: indent + 16 }} className="text-gray-400 text-xs py-1">
              ... and {totalCount - shownCount} more items
            </div>
            <div style={{ marginLeft: indent }}>
              <span className={syntaxColors.bracket}>
                {value.__type === 'array' ? ']' : '}'}
              </span>
            </div>
          </>
        )}
      </div>
    );
  }
  
  // Primitive values
  if (!isObject) {
    return (
      <div style={{ marginLeft: indent }} className="py-0.5">
        {keyName && (
          <>
            <span className={syntaxColors.key}>"{keyName}"</span>
            <span className={syntaxColors.punctuation}>: </span>
          </>
        )}
        <JsonValue value={value} searchHighlight={searchHighlight} />
      </div>
    );
  }
  
  // Prevent infinite depth
  if (depth >= maxDepth) {
    return (
      <div style={{ marginLeft: indent }} className="py-0.5">
        {keyName && (
          <>
            <span className={syntaxColors.key}>"{keyName}"</span>
            <span className={syntaxColors.punctuation}>: </span>
          </>
        )}
        <span className="text-gray-400">[Max depth reached]</span>
      </div>
    );
  }
  
  const isEmpty = isArray ? value.length === 0 : Object.keys(value).length === 0;
  
  return (
    <div style={{ marginLeft: indent }}>
      <div 
        className="flex items-center gap-1 cursor-pointer hover:bg-gray-100 rounded px-1 -ml-1"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {!isEmpty && (isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
        {isEmpty && <span className="w-3.5" />}
        {keyName && (
          <>
            <span className={syntaxColors.key}>"{keyName}"</span>
            <span className={syntaxColors.punctuation}>: </span>
          </>
        )}
        <span className={syntaxColors.bracket}>{isArray ? '[' : '{'}</span>
        {!isExpanded && !isEmpty && (
          <span className="text-gray-400 text-xs ml-1">
            {isArray ? `${value.length} items` : `${Object.keys(value).length} keys`}
          </span>
        )}
        {isEmpty && (
          <span className={syntaxColors.bracket}>{isArray ? ']' : '}'}</span>
        )}
      </div>
      
      {isExpanded && !isEmpty && (
        <>
          {isArray 
            ? value.map((item, i) => (
                <JsonNode 
                  key={i}
                  keyName={String(i)}
                  value={item}
                  depth={depth + 1}
                  searchHighlight={searchHighlight}
                  maxDepth={maxDepth}
                />
              ))
            : Object.entries(value).map(([k, v]) => (
                <JsonNode 
                  key={k}
                  keyName={k}
                  value={v}
                  depth={depth + 1}
                  searchHighlight={searchHighlight}
                  maxDepth={maxDepth}
                />
              ))
          }
          <div style={{ marginLeft: indent }}>
            <span className={syntaxColors.bracket}>{isArray ? ']' : '}'}</span>
          </div>
        </>
      )}
    </div>
  );
};

/**
 * Main JsonViewer component
 */
const JsonViewer = ({ 
  data, 
  maxHeight = 400,
  collapsible = true,
  searchHighlight,
  onCopy
}) => {
  const [copied, setCopied] = useState(false);
  const [showAll, setShowAll] = useState(false);
  
  const isLarge = useMemo(() => isLargeData(data), [data]);
  const displayData = useMemo(() => {
    if (!isLarge || showAll) return data;
    return truncateData(data);
  }, [data, isLarge, showAll]);
  
  const handleCopy = useCallback(async () => {
    try {
      const jsonString = JSON.stringify(data, null, 2);
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (onCopy) onCopy();
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }, [data, onCopy]);
  
  // Handle null/undefined data
  if (data === null || data === undefined) {
    return (
      <div className="bg-gray-50 rounded-lg p-3 text-sm">
        <span className={syntaxColors.null}>{data === null ? 'null' : 'undefined'}</span>
      </div>
    );
  }
  
  // Handle parse errors
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return (
        <JsonViewer 
          data={parsed}
          maxHeight={maxHeight}
          collapsible={collapsible}
          searchHighlight={searchHighlight}
          onCopy={onCopy}
        />
      );
    } catch {
      // Display as raw string
      return (
        <div className="bg-gray-50 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-500">Raw text</span>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-200 rounded"
            >
              {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className="text-sm whitespace-pre-wrap break-words font-mono">
            {data}
          </pre>
        </div>
      );
    }
  }
  
  return (
    <div className="bg-gray-50 rounded-lg overflow-hidden">
      {/* Header with copy button */}
      <div className="flex items-center justify-between px-3 py-2 bg-gray-100 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 font-mono">JSON</span>
          {isLarge && !showAll && (
            <span className="flex items-center gap-1 text-xs text-amber-600">
              <AlertCircle size={12} />
              Large data truncated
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
              {showAll ? 'Truncate' : 'Show All'}
            </button>
          )}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-200 rounded"
          >
            {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'Copy JSON'}
          </button>
        </div>
      </div>
      
      {/* JSON content */}
      <div 
        className="p-3 overflow-auto font-mono text-sm"
        style={{ maxHeight }}
      >
        {collapsible ? (
          <JsonNode 
            value={displayData}
            searchHighlight={searchHighlight}
          />
        ) : (
          <pre className="whitespace-pre-wrap break-words">
            {JSON.stringify(displayData, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
};

export default JsonViewer;
