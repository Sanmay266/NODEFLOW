/**
 * DataTreeView Component
 * 
 * Renders a hierarchical tree view of data objects with expand/collapse functionality.
 * Used by the Variable Picker to display upstream node data in a navigable tree structure.
 * 
 * Features:
 * - Recursive rendering for nested objects and arrays
 * - Expand/collapse functionality for objects and arrays
 * - Type icons (string, number, boolean, array, object) next to each field
 * - Click-to-insert functionality for field paths
 * - Search term highlighting
 * 
 * @module DataTreeView
 */

import React, { useCallback, useMemo } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Type,
  Hash,
  ToggleLeft,
  List,
  Braces,
  Variable,
  CircleSlash
} from 'lucide-react';

/**
 * Get the type of a value with special handling for arrays and null
 * @param {any} value - The value to check
 * @returns {string} The type name: 'string', 'number', 'boolean', 'array', 'object', or 'null'
 */
export const getValueType = (value) => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

/**
 * Get the icon component and color for a given value type
 * @param {any} value - The value to get icon for
 * @returns {{ icon: React.Component, color: string }} Icon component and CSS color class
 */
export const getTypeIcon = (value) => {
  const type = getValueType(value);
  
  switch (type) {
    case 'string':
      return { icon: Type, color: 'text-pink-500' };
    case 'number':
      return { icon: Hash, color: 'text-cyan-500' };
    case 'boolean':
      return { icon: ToggleLeft, color: 'text-purple-500' };
    case 'array':
      return { icon: List, color: 'text-orange-500' };
    case 'object':
      return { icon: Braces, color: 'text-emerald-500' };
    case 'null':
    case 'undefined':
      return { icon: CircleSlash, color: 'text-gray-400' };
    default:
      return { icon: Variable, color: 'text-slate-400' };
  }
};

/**
 * Check if a value is expandable (object or array with children)
 * @param {any} value - The value to check
 * @returns {boolean} True if the value can be expanded
 */
export const isExpandable = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.length > 0;
  return Object.keys(value).length > 0;
};

/**
 * Build a field path expression for insertion
 * @param {string|null} nodeName - The node name (null for current node)
 * @param {string[]} fieldPath - Array of field names forming the path
 * @returns {string} The expression string
 */
export const buildFieldPath = (nodeName, fieldPath) => {
  if (!fieldPath || fieldPath.length === 0) {
    return nodeName ? `{{ $node["${nodeName}"].json }}` : '{{ $json }}';
  }
  
  const pathStr = fieldPath.join('.');
  if (nodeName) {
    return `{{ $node["${nodeName}"].json.${pathStr} }}`;
  }
  return `{{ $json.${pathStr} }}`;
};

/**
 * Check if any children of an object match the search term
 * @param {any} obj - The object to search
 * @param {string} searchTerm - The search term
 * @returns {boolean} True if any child matches
 */
export const checkChildrenMatch = (obj, searchTerm) => {
  if (!obj || typeof obj !== 'object' || !searchTerm) return false;
  
  const lowerSearch = searchTerm.toLowerCase();
  
  const entries = Array.isArray(obj) 
    ? obj.map((v, i) => [String(i), v])
    : Object.entries(obj);
  
  for (const [key, value] of entries) {
    if (key.toLowerCase().includes(lowerSearch)) {
      return true;
    }
    if (typeof value === 'object' && value !== null && checkChildrenMatch(value, searchTerm)) {
      return true;
    }
  }
  return false;
};

/**
 * Highlighted Text Component - Highlights search matches in text
 * @param {{ text: string, searchTerm: string }} props
 */
export const HighlightedText = ({ text, searchTerm }) => {
  if (!searchTerm) {
    return <span>{text}</span>;
  }

  const lowerText = text.toLowerCase();
  const lowerSearch = searchTerm.toLowerCase();
  const index = lowerText.indexOf(lowerSearch);

  if (index === -1) {
    return <span>{text}</span>;
  }

  return (
    <span>
      {text.slice(0, index)}
      <mark className="variable-picker-highlight">
        {text.slice(index, index + searchTerm.length)}
      </mark>
      {text.slice(index + searchTerm.length)}
    </span>
  );
};

/**
 * Single Tree Node Component
 * Renders a single node in the tree with expand/collapse and click-to-insert
 */
const TreeNode = ({
  fieldKey,
  value,
  path,
  nodeName,
  onSelect,
  searchTerm,
  expandedPaths,
  togglePath,
  focusedItem,
  setFocusedItem,
  depth
}) => {
  const currentPath = useMemo(() => [...path, fieldKey], [path, fieldKey]);
  const pathKey = currentPath.join('.');
  const fullPath = nodeName ? `${nodeName}.${pathKey}` : pathKey;
  
  const expandable = isExpandable(value);
  const isExpanded = expandedPaths.has(fullPath);
  const { icon: TypeIcon, color: typeColor } = getTypeIcon(value);
  const typeName = getValueType(value);
  const isFocused = focusedItem === fullPath;

  // Handle click on the field label to insert expression
  const handleSelect = useCallback(() => {
    const expression = buildFieldPath(nodeName, currentPath);
    onSelect(expression);
  }, [nodeName, currentPath, onSelect]);

  // Handle expand/collapse toggle
  const handleToggle = useCallback((e) => {
    e.stopPropagation();
    togglePath(fullPath);
  }, [togglePath, fullPath]);

  return (
    <div className="variable-picker-tree-node">
      <div
        className={`variable-picker-tree-item ${isFocused ? 'focused' : ''}`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onMouseEnter={() => setFocusedItem(fullPath)}
        onMouseLeave={() => setFocusedItem(null)}
      >
        {/* Expand/Collapse button */}
        {expandable ? (
          <button
            className="variable-picker-tree-toggle"
            onClick={handleToggle}
            aria-label={isExpanded ? 'Collapse' : 'Expand'}
            aria-expanded={isExpanded}
          >
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
        ) : (
          <span className="variable-picker-tree-toggle-placeholder" />
        )}

        {/* Type icon */}
        <span className={`variable-picker-type-icon ${typeColor}`} title={typeName}>
          <TypeIcon className="w-3.5 h-3.5" />
        </span>

        {/* Field name - clickable to insert */}
        <button
          className="variable-picker-tree-label"
          onClick={handleSelect}
          title={`Insert ${fullPath}`}
        >
          <HighlightedText text={fieldKey} searchTerm={searchTerm} />
        </button>

        {/* Type badge */}
        <span className="variable-picker-type-badge">
          {typeName}
          {typeName === 'array' && ` [${value.length}]`}
          {typeName === 'object' && ` {${Object.keys(value).length}}`}
        </span>
      </div>

      {/* Render children if expanded */}
      {expandable && isExpanded && (
        <DataTreeView
          data={value}
          path={currentPath}
          nodeName={nodeName}
          onSelect={onSelect}
          searchTerm={searchTerm}
          expandedPaths={expandedPaths}
          togglePath={togglePath}
          focusedItem={focusedItem}
          setFocusedItem={setFocusedItem}
          depth={depth + 1}
        />
      )}
    </div>
  );
};

/**
 * DataTreeView Component
 * 
 * Renders a hierarchical tree view of data objects with expand/collapse functionality.
 * 
 * @param {Object} props
 * @param {any} props.data - The data object to render
 * @param {string[]} props.path - Current path in the tree (for nested rendering)
 * @param {string|null} props.nodeName - Node name for expression building (null for current node)
 * @param {function} props.onSelect - Callback when a field is selected (receives expression string)
 * @param {string} props.searchTerm - Current search term for filtering/highlighting
 * @param {Set<string>} props.expandedPaths - Set of expanded path strings
 * @param {function} props.togglePath - Callback to toggle path expansion
 * @param {string|null} props.focusedItem - Currently focused item path
 * @param {function} props.setFocusedItem - Callback to set focused item
 * @param {number} props.depth - Current depth in the tree (for indentation)
 */
const DataTreeView = ({
  data,
  path = [],
  nodeName = null,
  onSelect,
  searchTerm = '',
  expandedPaths = new Set(),
  togglePath,
  focusedItem = null,
  setFocusedItem,
  depth = 0
}) => {
  // Handle null/undefined data
  if (data === null || data === undefined) {
    return (
      <div className="variable-picker-empty">
        No data available
      </div>
    );
  }

  // Handle non-object data at root level
  if (typeof data !== 'object') {
    return (
      <div className="variable-picker-empty">
        Value is not an object
      </div>
    );
  }

  // Get entries (handle both objects and arrays)
  const entries = Array.isArray(data)
    ? data.map((value, index) => [String(index), value])
    : Object.entries(data);

  // Handle empty objects/arrays
  if (entries.length === 0) {
    return (
      <div className="variable-picker-empty">
        {Array.isArray(data) ? 'Empty array' : 'Empty object'}
      </div>
    );
  }

  // Filter entries based on search term
  const filteredEntries = entries.filter(([key, value]) => {
    if (!searchTerm) return true;
    
    const lowerSearch = searchTerm.toLowerCase();
    const currentPath = [...path, key];
    const fullPath = nodeName ? `${nodeName}.${currentPath.join('.')}` : currentPath.join('.');
    
    // Check if key matches
    if (key.toLowerCase().includes(lowerSearch)) return true;
    
    // Check if full path matches
    if (fullPath.toLowerCase().includes(lowerSearch)) return true;
    
    // Check if any children match (for expandable items)
    if (typeof value === 'object' && value !== null) {
      return checkChildrenMatch(value, searchTerm);
    }
    
    return false;
  });

  // If no entries match search, return null (parent will handle empty state)
  if (filteredEntries.length === 0 && searchTerm) {
    return null;
  }

  return (
    <div className="variable-picker-tree" role="tree">
      {filteredEntries.map(([key, value]) => (
        <TreeNode
          key={key}
          fieldKey={key}
          value={value}
          path={path}
          nodeName={nodeName}
          onSelect={onSelect}
          searchTerm={searchTerm}
          expandedPaths={expandedPaths}
          togglePath={togglePath}
          focusedItem={focusedItem}
          setFocusedItem={setFocusedItem}
          depth={depth}
        />
      ))}
    </div>
  );
};

export default DataTreeView;
