/**
 * Variable Picker Component
 * 
 * A visual panel component that displays available variables organized by category,
 * allowing users to browse and click to insert variables into expressions.
 * 
 * Features:
 * - Browse upstream node data in a tree structure
 * - Search and filter variables
 * - View environment variables
 * - Browse built-in functions
 * - Keyboard navigation support
 * - Variable preview on hover
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Search,
  ChevronRight,
  ChevronDown,
  Download,
  GitBranch,
  Globe,
  Zap,
  Variable,
  X
} from 'lucide-react';
import { EXPRESSION_FUNCTIONS, EXPRESSION_VARIABLES } from '../../utils/expressionUtils';
import DataTreeView, { 
  checkChildrenMatch, 
  HighlightedText,
  buildFieldPath,
  isExpandable
} from './DataTreeView';
import FunctionBrowser from './FunctionBrowser';
import './VariablePicker.css';

/**
 * Category configuration for the Variable Picker
 */
const CATEGORY_CONFIG = [
  { id: 'input-data', label: 'Input Data', icon: Download, defaultExpanded: true },
  { id: 'previous-nodes', label: 'Previous Nodes', icon: GitBranch, defaultExpanded: true },
  { id: 'environment', label: 'Environment', icon: Globe, defaultExpanded: false },
  { id: 'functions', label: 'Functions', icon: Zap, defaultExpanded: false },
  { id: 'built-in', label: 'Built-in Variables', icon: Variable, defaultExpanded: false }
];

/**
 * Main Variable Picker Component
 */
const VariablePicker = ({
  isOpen,
  onClose,
  onSelect,
  upstreamData = {},
  nodeNames = [],
  envVariables = {},
  anchorElement = null,
  cursorPosition = 0
}) => {
  // State management
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedCategories, setExpandedCategories] = useState(() => {
    const initial = {};
    CATEGORY_CONFIG.forEach(cat => {
      initial[cat.id] = cat.defaultExpanded;
    });
    return initial;
  });
  const [expandedPaths, setExpandedPaths] = useState(new Set());
  const [focusedItem, setFocusedItem] = useState(null);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [panelPosition, setPanelPosition] = useState({ top: 0, left: 0 });

  // Refs
  const panelRef = useRef(null);
  const searchInputRef = useRef(null);

  /**
   * Get input data for display
   */
  const inputData = useMemo(() => {
    return upstreamData.$json || upstreamData._mock || null;
  }, [upstreamData]);

  /**
   * Get previous nodes data
   */
  const previousNodesData = useMemo(() => {
    const nodes = {};
    for (const [key, value] of Object.entries(upstreamData)) {
      if (key !== '$json' && key !== '_mock' && key !== '$input' && value?.data) {
        nodes[key] = value.data;
      }
    }
    return nodes;
  }, [upstreamData]);

  /**
   * Toggle category expansion
   */
  const toggleCategory = useCallback((categoryId) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryId]: !prev[categoryId]
    }));
  }, []);

  /**
   * Toggle tree path expansion
   */
  const togglePath = useCallback((path) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  /**
   * Build expression for environment variable
   */
  const buildEnvExpression = useCallback((envName) => {
    return `{{ $env.${envName} }}`;
  }, []);

  /**
   * Build expression for built-in variable
   */
  const buildBuiltInExpression = useCallback((varName) => {
    return `{{ ${varName} }}`;
  }, []);

  /**
   * Build expression for function
   */
  const buildFunctionExpression = useCallback((funcName, funcInfo) => {
    if (funcInfo.isProperty) {
      return `.${funcName}`;
    }
    return `.${funcName}()`;
  }, []);

  /**
   * Handle variable selection
   */
  const handleSelect = useCallback((expression) => {
    onSelect(expression);
    onClose();
  }, [onSelect, onClose]);

  /**
   * Handle item selection based on type
   */
  const handleItemSelect = useCallback((item) => {
    let expression;

    switch (item.type) {
      case 'tree-node':
        expression = buildFieldPath(item.nodeName, item.path);
        break;
      case 'env':
        expression = buildEnvExpression(item.name);
        break;
      case 'function':
        expression = buildFunctionExpression(item.name, item.info);
        break;
      case 'builtin':
        expression = buildBuiltInExpression(item.name);
        break;
      default:
        return;
    }

    handleSelect(expression);
  }, [buildEnvExpression, buildFunctionExpression, buildBuiltInExpression, handleSelect]);

  /**
   * Handle search input change with debounce
   */
  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  /**
   * Filter items based on search term
   */
  const matchesSearch = useCallback((text) => {
    if (!searchTerm) return true;
    return text.toLowerCase().includes(searchTerm.toLowerCase());
  }, [searchTerm]);

  /**
   * Calculate panel position relative to anchor element
   */
  useEffect(() => {
    if (!isOpen || !anchorElement) return;

    const calculatePosition = () => {
      const anchorRect = anchorElement.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      const panelHeight = 400; // Estimated panel height
      const panelWidth = 320; // Estimated panel width

      let top = anchorRect.bottom + 4;
      let left = anchorRect.left;

      // Check if panel would overflow bottom of viewport
      if (top + panelHeight > viewportHeight) {
        // Position above the anchor instead
        top = anchorRect.top - panelHeight - 4;
        if (top < 0) {
          // If still doesn't fit, position at top of viewport
          top = 8;
        }
      }

      // Check if panel would overflow right of viewport
      if (left + panelWidth > viewportWidth) {
        left = viewportWidth - panelWidth - 8;
      }

      // Ensure left is not negative
      if (left < 8) {
        left = 8;
      }

      setPanelPosition({ top, left });
    };

    calculatePosition();
    window.addEventListener('resize', calculatePosition);
    window.addEventListener('scroll', calculatePosition, true);

    return () => {
      window.removeEventListener('resize', calculatePosition);
      window.removeEventListener('scroll', calculatePosition, true);
    };
  }, [isOpen, anchorElement]);

  /**
   * Handle click outside to close panel
   */
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        // Also check if click is on the anchor element
        if (anchorElement && anchorElement.contains(event.target)) {
          return;
        }
        onClose();
      }
    };

    // Use mousedown for immediate response
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose, anchorElement]);

  /**
   * Focus search input when panel opens
   */
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      // Small delay to ensure panel is rendered
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  /**
   * Reset state when panel closes
   */
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
      setFocusedItem(null);
      setFocusedIndex(-1);
    }
  }, [isOpen]);

  /**
   * Build flat list of all navigable items for keyboard navigation
   */
  const navigableItems = useMemo(() => {
    const items = [];

    // Helper to add tree items recursively
    const addTreeItems = (data, path, nodeName, depth = 0) => {
      if (!data || typeof data !== 'object') return;

      const entries = Array.isArray(data)
        ? data.map((value, index) => [String(index), value])
        : Object.entries(data);

      for (const [key, value] of entries) {
        const currentPath = [...path, key];
        const pathKey = currentPath.join('.');
        const fullPath = nodeName ? `${nodeName}.${pathKey}` : pathKey;

        // Check if matches search
        if (searchTerm) {
          const lowerSearch = searchTerm.toLowerCase();
          const keyMatches = key.toLowerCase().includes(lowerSearch);
          const pathMatches = fullPath.toLowerCase().includes(lowerSearch);
          const childrenMatch = typeof value === 'object' && value !== null && 
                                checkChildrenMatch(value, searchTerm);
          
          if (!keyMatches && !pathMatches && !childrenMatch) {
            continue;
          }
        }

        items.push({
          type: 'tree-node',
          id: fullPath,
          path: currentPath,
          nodeName,
          value,
          isExpandable: isExpandable(value),
          isExpanded: expandedPaths.has(fullPath),
          depth
        });

        // Add children if expanded
        if (isExpandable(value) && expandedPaths.has(fullPath)) {
          addTreeItems(value, currentPath, nodeName, depth + 1);
        }
      }
    };

    // Add categories and their items
    for (const category of CATEGORY_CONFIG) {
      if (!expandedCategories[category.id]) continue;

      // Input Data
      if (category.id === 'input-data' && inputData) {
        addTreeItems(inputData, [], null, 0);
      }

      // Previous Nodes
      if (category.id === 'previous-nodes') {
        for (const [nodeName, nodeData] of Object.entries(previousNodesData)) {
          // Check if node matches search
          if (searchTerm) {
            const nodeMatches = nodeName.toLowerCase().includes(searchTerm.toLowerCase());
            const dataMatches = checkChildrenMatch(nodeData, searchTerm);
            if (!nodeMatches && !dataMatches) continue;
          }

          // Add node items if expanded
          if (expandedPaths.has(`node:${nodeName}`)) {
            addTreeItems(nodeData, [], nodeName, 0);
          }
        }
      }

      // Environment Variables
      if (category.id === 'environment') {
        const envEntries = Object.keys(envVariables);
        for (const envName of envEntries) {
          if (searchTerm && !envName.toLowerCase().includes(searchTerm.toLowerCase())) {
            continue;
          }
          items.push({
            type: 'env',
            id: `env:${envName}`,
            name: envName
          });
        }
      }

      // Functions
      if (category.id === 'functions') {
        for (const [categoryName, functions] of Object.entries(EXPRESSION_FUNCTIONS)) {
          for (const [funcName, funcInfo] of Object.entries(functions)) {
            if (searchTerm) {
              const term = searchTerm.toLowerCase();
              const matches = funcName.toLowerCase().includes(term) || 
                            categoryName.toLowerCase().includes(term);
              if (!matches) continue;
            }
            items.push({
              type: 'function',
              id: `func:${categoryName}:${funcName}`,
              name: funcName,
              category: categoryName,
              info: funcInfo
            });
          }
        }
      }

      // Built-in Variables
      if (category.id === 'built-in') {
        for (const [varName, varInfo] of Object.entries(EXPRESSION_VARIABLES)) {
          if (searchTerm && !varName.toLowerCase().includes(searchTerm.toLowerCase())) {
            continue;
          }
          items.push({
            type: 'builtin',
            id: `builtin:${varName}`,
            name: varName,
            info: varInfo
          });
        }
      }
    }

    return items;
  }, [searchTerm, expandedCategories, expandedPaths, inputData, previousNodesData, 
      envVariables]);

  /**
   * Handle keyboard navigation
   */
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      // Handle Escape to close
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      // Don't handle if user is typing in search
      if (document.activeElement === searchInputRef.current) {
        // Allow arrow keys to work in search input
        if (!['ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)) {
          return;
        }
        // If arrow keys, blur search to enable navigation
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          searchInputRef.current?.blur();
        }
      }

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          setFocusedIndex(prev => {
            const next = prev + 1;
            if (next >= navigableItems.length) return 0; // Wrap to start
            return next;
          });
          break;

        case 'ArrowUp':
          event.preventDefault();
          setFocusedIndex(prev => {
            const next = prev - 1;
            if (next < 0) return navigableItems.length - 1; // Wrap to end
            return next;
          });
          break;

        case 'Enter':
          event.preventDefault();
          if (focusedIndex >= 0 && focusedIndex < navigableItems.length) {
            const item = navigableItems[focusedIndex];
            handleItemSelect(item);
          }
          break;

        case 'ArrowRight':
          event.preventDefault();
          if (focusedIndex >= 0 && focusedIndex < navigableItems.length) {
            const item = navigableItems[focusedIndex];
            if (item.type === 'tree-node' && item.isExpandable && !item.isExpanded) {
              togglePath(item.id);
            }
          }
          break;

        case 'ArrowLeft':
          event.preventDefault();
          if (focusedIndex >= 0 && focusedIndex < navigableItems.length) {
            const item = navigableItems[focusedIndex];
            if (item.type === 'tree-node' && item.isExpandable && item.isExpanded) {
              togglePath(item.id);
            }
          }
          break;

        default:
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, focusedIndex, navigableItems, togglePath, onClose]);

  /**
   * Update focusedItem when focusedIndex changes
   */
  useEffect(() => {
    if (focusedIndex >= 0 && focusedIndex < navigableItems.length) {
      const item = navigableItems[focusedIndex];
      setFocusedItem(item.id);
    } else {
      setFocusedItem(null);
    }
  }, [focusedIndex, navigableItems]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      className="variable-picker-panel"
      style={{
        position: 'fixed',
        top: panelPosition.top,
        left: panelPosition.left
      }}
      role="dialog"
      aria-label="Variable Picker"
    >
      {/* Header with search */}
      <div className="variable-picker-header">
        <div className="variable-picker-search">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder="Search variables..."
            className="variable-picker-search-input"
            aria-label="Search variables"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="variable-picker-search-clear"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={onClose}
          className="variable-picker-close"
          aria-label="Close variable picker"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Categories */}
      <div className="variable-picker-content">
        {CATEGORY_CONFIG.map(category => {
          const Icon = category.icon;
          const isExpanded = expandedCategories[category.id];

          return (
            <div key={category.id} className="variable-picker-category">
              <button
                className="variable-picker-category-header"
                onClick={() => toggleCategory(category.id)}
                aria-expanded={isExpanded}
              >
                <span className="variable-picker-category-icon">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="variable-picker-category-label">{category.label}</span>
                <span className="variable-picker-category-chevron">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </span>
              </button>

              {isExpanded && (
                <div className="variable-picker-category-content">
                  {/* Input Data Category */}
                  {category.id === 'input-data' && (
                    <DataTreeView
                      data={inputData}
                      path={[]}
                      nodeName={null}
                      onSelect={handleSelect}
                      searchTerm={searchTerm}
                      expandedPaths={expandedPaths}
                      togglePath={togglePath}
                      focusedItem={focusedItem}
                      setFocusedItem={setFocusedItem}
                    />
                  )}

                  {/* Previous Nodes Category */}
                  {category.id === 'previous-nodes' && (
                    <PreviousNodesView
                      nodesData={previousNodesData}
                      nodeNames={nodeNames}
                      onSelect={handleSelect}
                      searchTerm={searchTerm}
                      expandedPaths={expandedPaths}
                      togglePath={togglePath}
                      focusedItem={focusedItem}
                      setFocusedItem={setFocusedItem}
                    />
                  )}

                  {/* Environment Variables Category */}
                  {category.id === 'environment' && (
                    <EnvVariablesList
                      envVariables={envVariables}
                      onSelect={handleSelect}
                      buildExpression={buildEnvExpression}
                      searchTerm={searchTerm}
                      matchesSearch={matchesSearch}
                      focusedItem={focusedItem}
                      setFocusedItem={setFocusedItem}
                    />
                  )}

                  {/* Functions Category */}
                  {category.id === 'functions' && (
                    <FunctionBrowser
                      onSelect={handleSelect}
                      searchTerm={searchTerm}
                      focusedItem={focusedItem}
                      setFocusedItem={setFocusedItem}
                    />
                  )}

                  {/* Built-in Variables Category */}
                  {category.id === 'built-in' && (
                    <BuiltInVariablesList
                      onSelect={handleSelect}
                      buildExpression={buildBuiltInExpression}
                      searchTerm={searchTerm}
                      matchesSearch={matchesSearch}
                      focusedItem={focusedItem}
                      setFocusedItem={setFocusedItem}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* No results message */}
        {searchTerm && (
          <NoResultsCheck
            searchTerm={searchTerm}
            inputData={inputData}
            previousNodesData={previousNodesData}
            envVariables={envVariables}
          />
        )}
      </div>
    </div>
  );
};



/**
 * Previous Nodes View - Shows data from upstream nodes
 */
const PreviousNodesView = ({
  nodesData,
  nodeNames,
  onSelect,
  searchTerm,
  expandedPaths,
  togglePath,
  focusedItem,
  setFocusedItem
}) => {
  const nodeEntries = Object.entries(nodesData);

  if (nodeEntries.length === 0) {
    return (
      <div className="variable-picker-empty">
        No upstream nodes with data
      </div>
    );
  }

  return (
    <div className="variable-picker-nodes">
      {nodeEntries.map(([nodeName, nodeData]) => {
        const isExpanded = expandedPaths.has(`node:${nodeName}`);
        
        // Check if node name or any of its data matches search
        if (searchTerm) {
          const nodeMatches = nodeName.toLowerCase().includes(searchTerm.toLowerCase());
          const dataMatches = checkChildrenMatch(nodeData, searchTerm);
          if (!nodeMatches && !dataMatches) return null;
        }

        return (
          <div key={nodeName} className="variable-picker-node-section">
            <button
              className="variable-picker-node-header"
              onClick={() => togglePath(`node:${nodeName}`)}
              aria-expanded={isExpanded}
            >
              <span className="variable-picker-node-toggle">
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </span>
              <span className="variable-picker-node-name">
                <HighlightedText text={nodeName} searchTerm={searchTerm} />
              </span>
            </button>

            {isExpanded && (
              <DataTreeView
                data={nodeData}
                path={[]}
                nodeName={nodeName}
                onSelect={onSelect}
                searchTerm={searchTerm}
                expandedPaths={expandedPaths}
                togglePath={togglePath}
                focusedItem={focusedItem}
                setFocusedItem={setFocusedItem}
                depth={1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Environment Variables List
 */
const EnvVariablesList = ({
  envVariables,
  onSelect,
  buildExpression,
  searchTerm,
  matchesSearch,
  focusedItem,
  setFocusedItem
}) => {
  const envEntries = Object.keys(envVariables);

  if (envEntries.length === 0) {
    return (
      <div className="variable-picker-empty">
        No environment variables available
      </div>
    );
  }

  const filteredEntries = envEntries.filter(name => 
    !searchTerm || matchesSearch(name)
  );

  if (filteredEntries.length === 0) {
    return null; // Will show "no results" message
  }

  return (
    <div className="variable-picker-env-list">
      {filteredEntries.map(envName => {
        const isFocused = focusedItem === `env:${envName}`;

        return (
          <button
            key={envName}
            className={`variable-picker-env-item ${isFocused ? 'focused' : ''}`}
            onClick={() => onSelect(buildExpression(envName))}
            onMouseEnter={() => setFocusedItem(`env:${envName}`)}
            onMouseLeave={() => setFocusedItem(null)}
            title={`Insert $env.${envName}`}
          >
            <Globe className="w-3.5 h-3.5 text-emerald-500" />
            <span className="variable-picker-env-name">
              <HighlightedText text={envName} searchTerm={searchTerm} />
            </span>
          </button>
        );
      })}
    </div>
  );
};

/**
 * Built-in Variables List
 */
const BuiltInVariablesList = ({
  onSelect,
  buildExpression,
  searchTerm,
  matchesSearch,
  focusedItem,
  setFocusedItem
}) => {
  const variables = Object.entries(EXPRESSION_VARIABLES);
  const filteredVariables = variables.filter(([name]) =>
    !searchTerm || matchesSearch(name)
  );

  if (filteredVariables.length === 0) {
    return null;
  }

  return (
    <div className="variable-picker-builtin-list">
      {filteredVariables.map(([varName, varInfo]) => {
        const isFocused = focusedItem === `builtin:${varName}`;

        return (
          <button
            key={varName}
            className={`variable-picker-builtin-item ${isFocused ? 'focused' : ''}`}
            onClick={() => onSelect(buildExpression(varName))}
            onMouseEnter={() => setFocusedItem(`builtin:${varName}`)}
            onMouseLeave={() => setFocusedItem(null)}
            title={varInfo.description}
          >
            <Variable className="w-3.5 h-3.5 text-amber-500" />
            <span className="variable-picker-builtin-name">
              <HighlightedText text={varName} searchTerm={searchTerm} />
            </span>
            <span className="variable-picker-builtin-type">
              {varInfo.detail}
            </span>
          </button>
        );
      })}
    </div>
  );
};

/**
 * No Results Check - Shows message when search has no results
 */
const NoResultsCheck = ({ searchTerm, inputData, previousNodesData, envVariables }) => {
  // Check if there are any results
  const hasInputResults = inputData && checkChildrenMatch(inputData, searchTerm);
  const hasNodeResults = Object.values(previousNodesData).some(data => 
    checkChildrenMatch(data, searchTerm)
  );
  const hasEnvResults = Object.keys(envVariables).some(name =>
    name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const hasFunctionResults = Object.entries(EXPRESSION_FUNCTIONS).some(([cat, funcs]) =>
    cat.toLowerCase().includes(searchTerm.toLowerCase()) ||
    Object.keys(funcs).some(name => name.toLowerCase().includes(searchTerm.toLowerCase()))
  );
  const hasBuiltInResults = Object.keys(EXPRESSION_VARIABLES).some(name =>
    name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const hasAnyResults = hasInputResults || hasNodeResults || hasEnvResults || 
                        hasFunctionResults || hasBuiltInResults;

  if (hasAnyResults) {
    return null;
  }

  return (
    <div className="variable-picker-no-results">
      <Search className="w-5 h-5 text-slate-400" />
      <span>No results found for "{searchTerm}"</span>
    </div>
  );
};

export default VariablePicker;
