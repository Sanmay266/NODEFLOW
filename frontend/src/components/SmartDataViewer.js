/**
 * SmartDataViewer Component
 * n8n-style data viewer with multiple view modes:
 * - Table View: Spreadsheet-like display for arrays of objects
 * - Schema View: Shows data structure/shape
 * - JSON View: Raw JSON with syntax highlighting and collapsible nodes
 * 
 * Key improvements over basic display:
 * - Nested objects are expandable inline (not just "[Object]")
 * - Click to copy any value
 * - Schema view shows data types
 * - Proper handling of all data types
 */

import { useState, useCallback } from 'react';
import { 
  Table, 
  FileJson, 
  Braces, 
  Copy, 
  Check, 
  ChevronRight, 
  ChevronDown,
  Hash,
  Type,
  ToggleLeft,
  List,
  Calendar,
  Link,
  Mail,
  Image
} from 'lucide-react';
import JsonViewer from './JsonViewer';

const ViewMode = {
  TABLE: 'table',
  SCHEMA: 'schema',
  JSON: 'json'
};

/**
 * Detect data type for schema view
 */
const getDataType = (value) => {
  if (value === null) return { type: 'null', icon: Type };
  if (value === undefined) return { type: 'undefined', icon: Type };
  if (Array.isArray(value)) return { type: `array[${value.length}]`, icon: List };
  if (typeof value === 'boolean') return { type: 'boolean', icon: ToggleLeft };
  if (typeof value === 'number') return { type: Number.isInteger(value) ? 'integer' : 'number', icon: Hash };
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return { type: 'date', icon: Calendar };
    if (/^https?:\/\//.test(value)) return { type: 'url', icon: Link };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { type: 'email', icon: Mail };
    if (/\.(jpg|jpeg|png|gif|webp|svg)$/i.test(value)) return { type: 'image', icon: Image };
    return { type: 'string', icon: Type };
  }
  if (typeof value === 'object') return { type: 'object', icon: Braces };
  return { type: typeof value, icon: Type };
};

/**
 * Expandable cell for nested objects/arrays in table view
 */
const ExpandableCell = ({ value, depth = 0 }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async (e) => {
    e.stopPropagation();
    try {
      const text = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, [value]);

  if (value === null) return <span className="text-gray-400 italic">null</span>;
  if (value === undefined) return <span className="text-gray-400 italic">undefined</span>;

  if (typeof value === 'boolean') {
    return (
      <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${value ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
        {value.toString()}
      </span>
    );
  }

  if (typeof value === 'number') {
    return <span className="text-blue-600 font-mono">{value}</span>;
  }

  if (typeof value === 'string') {
    if (/^https?:\/\//.test(value)) {
      return (
        <a href={value} target="_blank" rel="noopener noreferrer"
          className="text-blue-600 hover:underline truncate block max-w-xs" title={value}>
          {value.length > 50 ? value.substring(0, 50) + '...' : value}
        </a>
      );
    }
    if (value.length > 100) {
      return <span className="text-gray-900 cursor-help" title={value}>{value.substring(0, 100)}...</span>;
    }
    return <span className="text-gray-900">{value}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-gray-400 italic">[ ]</span>;
    return (
      <div className="relative group">
        <button onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-purple-600 hover:text-purple-800 font-mono text-xs">
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <span>Array[{value.length}]</span>
        </button>
        {isExpanded && (
          <div className="mt-1 ml-3 pl-2 border-l-2 border-purple-200 space-y-1">
            {value.slice(0, 20).map((item, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="text-gray-400 text-xs font-mono">{idx}:</span>
                <ExpandableCell value={item} depth={depth + 1} />
              </div>
            ))}
            {value.length > 20 && <div className="text-gray-400 text-xs italic">... and {value.length - 20} more</div>}
          </div>
        )}
        <button onClick={handleCopy}
          className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded transition-opacity" title="Copy">
          {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} className="text-gray-400" />}
        </button>
      </div>
    );
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 0) return <span className="text-gray-400 italic">{ }</span>;
    return (
      <div className="relative group">
        <button onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-1 text-orange-600 hover:text-orange-800 font-mono text-xs">
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <span>Object{`{${keys.length}}`}</span>
        </button>
        {isExpanded && (
          <div className="mt-1 ml-3 pl-2 border-l-2 border-orange-200 space-y-1">
            {keys.slice(0, 15).map(key => (
              <div key={key} className="flex items-start gap-2">
                <span className="text-gray-600 text-xs font-medium">{key}:</span>
                <ExpandableCell value={value[key]} depth={depth + 1} />
              </div>
            ))}
            {keys.length > 15 && <div className="text-gray-400 text-xs italic">... and {keys.length - 15} more</div>}
          </div>
        )}
        <button onClick={handleCopy}
          className="absolute right-0 top-0 opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded transition-opacity" title="Copy">
          {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} className="text-gray-400" />}
        </button>
      </div>
    );
  }

  return <span>{String(value)}</span>;
};


/**
 * Table view for array of objects (n8n style)
 */
const TableView = ({ data }) => {
  const [copiedCell, setCopiedCell] = useState(null);

  if (!data || (Array.isArray(data) && data.length === 0)) {
    return (
      <div className="text-gray-400 text-sm p-8 text-center">
        <Braces size={32} className="mx-auto mb-2 opacity-50" />
        No data to display
      </div>
    );
  }

  const items = Array.isArray(data) ? data : [data];
  const allKeys = [...new Set(items.flatMap(item => 
    typeof item === 'object' && item !== null ? Object.keys(item) : []
  ))];

  if (allKeys.length === 0) {
    return (
      <div className="p-4">
        <div className="space-y-1">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2 py-1 px-2 hover:bg-gray-50 rounded">
              <span className="text-gray-400 text-xs font-mono w-8">{idx}</span>
              <ExpandableCell value={item} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const handleCopyCell = async (value, rowIdx, key) => {
    try {
      const text = typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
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
        <thead className="bg-gray-50 sticky top-0">
          <tr>
            <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider w-12 border-r border-gray-200">
              #
            </th>
            {allKeys.map(key => (
              <th key={key}
                className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-r border-gray-200 last:border-r-0">
                {key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-100">
          {items.slice(0, 100).map((item, rowIdx) => (
            <tr key={rowIdx} className="hover:bg-blue-50/50 transition-colors">
              <td className="px-3 py-2 text-xs text-gray-400 font-mono border-r border-gray-100 bg-gray-50/50">
                {rowIdx}
              </td>
              {allKeys.map(key => {
                const value = typeof item === 'object' && item !== null ? item[key] : undefined;
                const cellId = `${rowIdx}-${key}`;
                return (
                  <td key={key} className="px-3 py-2 text-sm border-r border-gray-100 last:border-r-0 relative group">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <ExpandableCell value={value} />
                      </div>
                      <button onClick={() => handleCopyCell(value, rowIdx, key)}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-200 rounded transition-opacity flex-shrink-0"
                        title="Copy value">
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
      {items.length > 100 && (
        <div className="text-xs text-gray-400 p-3 text-center bg-gray-50 border-t">
          Showing first 100 of {items.length} items
        </div>
      )}
    </div>
  );
};

/**
 * Schema view - shows data structure with types (n8n style)
 */
const SchemaView = ({ data }) => {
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
    const { type, icon: Icon } = getDataType(value);
    const isExpanded = expandedPaths.has(currentPath);
    const indent = depth * 16;

    if (value === null || value === undefined || typeof value !== 'object') {
      return (
        <div className="flex items-center gap-2 py-1 px-2 hover:bg-gray-50 rounded" style={{ marginLeft: indent }}>
          <Icon size={14} className="text-gray-400 flex-shrink-0" />
          <span className="text-xs font-mono text-gray-500">{type}</span>
          {typeof value === 'string' && value.length < 50 && (
            <span className="text-xs text-gray-400 truncate">= "{value}"</span>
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
          <div className={`flex items-center gap-2 py-1 px-2 rounded ${hasItems ? 'cursor-pointer hover:bg-gray-50' : ''}`}
            style={{ marginLeft: indent }} onClick={() => hasItems && togglePath(currentPath)}>
            {hasItems && (isExpanded ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />)}
            <List size={14} className="text-purple-500 flex-shrink-0" />
            <span className="text-xs font-mono text-purple-600">array[{value.length}]</span>
          </div>
          {isExpanded && hasItems && (
            <div className="border-l-2 border-purple-100 ml-4">
              {renderSchema(value[0], `${currentPath}[0]`, depth + 1)}
            </div>
          )}
        </div>
      );
    }

    const keys = Object.keys(value);
    const hasKeys = keys.length > 0;
    return (
      <div>
        <div className={`flex items-center gap-2 py-1 px-2 rounded ${hasKeys ? 'cursor-pointer hover:bg-gray-50' : ''}`}
          style={{ marginLeft: indent }} onClick={() => hasKeys && togglePath(currentPath)}>
          {hasKeys && (isExpanded ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />)}
          <Braces size={14} className="text-orange-500 flex-shrink-0" />
          <span className="text-xs font-mono text-orange-600">object{`{${keys.length}}`}</span>
        </div>
        {isExpanded && hasKeys && (
          <div className="border-l-2 border-orange-100 ml-4">
            {keys.map(key => (
              <div key={key}>
                <div className="flex items-center gap-2 py-1 px-2 hover:bg-gray-50 rounded" style={{ marginLeft: indent + 16 }}>
                  <span className="text-xs font-medium text-gray-700">{key}</span>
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
      <div className="text-gray-400 text-sm p-8 text-center">
        <Braces size={32} className="mx-auto mb-2 opacity-50" />
        No data to display
      </div>
    );
  }

  return <div className="p-2 font-mono text-sm">{renderSchema(data)}</div>;
};


/**
 * Main SmartDataViewer component
 */
const SmartDataViewer = ({ 
  data, 
  maxHeight = 400,
  collapsible = true,
  searchHighlight = ''
}) => {
  const [viewMode, setViewMode] = useState(ViewMode.TABLE);
  const [copied, setCopied] = useState(false);

  const handleCopyAll = useCallback(async () => {
    try {
      const text = JSON.stringify(data, null, 2);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, [data]);

  const itemCount = Array.isArray(data) ? data.length : (data && typeof data === 'object' ? Object.keys(data).length : 0);

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
      {/* Header with view mode selector */}
      <div className="flex items-center justify-between bg-gray-50 border-b border-gray-200 px-3 py-2">
        <div className="flex items-center gap-3">
          {/* View mode tabs */}
          <div className="flex items-center bg-white rounded-md border border-gray-200 p-0.5">
            <button onClick={() => setViewMode(ViewMode.TABLE)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === ViewMode.TABLE ? 'bg-blue-100 text-blue-700' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`} title="Table View">
              <Table size={14} />
              Table
            </button>
            <button onClick={() => setViewMode(ViewMode.SCHEMA)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === ViewMode.SCHEMA ? 'bg-blue-100 text-blue-700' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`} title="Schema View">
              <Braces size={14} />
              Schema
            </button>
            <button onClick={() => setViewMode(ViewMode.JSON)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === ViewMode.JSON ? 'bg-blue-100 text-blue-700' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`} title="JSON View">
              <FileJson size={14} />
              JSON
            </button>
          </div>

          {itemCount > 0 && (
            <span className="text-xs text-gray-400">
              {Array.isArray(data) ? `${itemCount} items` : `${itemCount} keys`}
            </span>
          )}
        </div>

        {/* Copy all button */}
        <button onClick={handleCopyAll}
          className="flex items-center gap-1.5 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
          title="Copy all data">
          {copied ? (
            <>
              <Check size={14} className="text-green-500" />
              <span className="text-green-600">Copied!</span>
            </>
          ) : (
            <>
              <Copy size={14} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Data display */}
      <div style={{ maxHeight: `${maxHeight}px` }} className="overflow-auto">
        {viewMode === ViewMode.TABLE && <TableView data={data} />}
        {viewMode === ViewMode.SCHEMA && <SchemaView data={data} />}
        {viewMode === ViewMode.JSON && (
          <JsonViewer 
            data={data} 
            maxHeight={maxHeight}
            collapsible={collapsible}
            searchHighlight={searchHighlight}
          />
        )}
      </div>
    </div>
  );
};

export default SmartDataViewer;
