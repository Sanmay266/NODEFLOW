/**
 * Function Browser Component
 * 
 * Displays available expression functions organized by category with descriptions,
 * signatures, and click-to-insert functionality.
 * 
 * Features:
 * - Functions grouped by type: String, Array, Math, Date, Object, JSON, Utility
 * - Hover tooltips with function signature and description
 * - Click to insert function template with placeholder parameters
 * - Search filtering support
 * - Keyboard navigation support
 */

import { useState, useCallback } from 'react';
import { Zap } from 'lucide-react';
import { EXPRESSION_FUNCTIONS } from '../../utils/expressionUtils';
import { HighlightedText } from './DataTreeView';

/**
 * FunctionBrowser Component
 * 
 * @param {Function} onSelect - Callback when a function is selected
 * @param {string} searchTerm - Current search term for filtering
 * @param {string|null} focusedItem - Currently focused item ID
 * @param {Function} setFocusedItem - Callback to update focused item
 */
const FunctionBrowser = ({
  onSelect,
  searchTerm = '',
  focusedItem = null,
  setFocusedItem = () => {}
}) => {
  const [hoveredFunction, setHoveredFunction] = useState(null);

  /**
   * Build expression for function insertion
   */
  const buildFunctionExpression = useCallback((funcName, funcInfo) => {
    if (funcInfo.isProperty) {
      return `.${funcName}`;
    }
    return `.${funcName}()`;
  }, []);

  /**
   * Handle function selection
   */
  const handleFunctionSelect = useCallback((funcName, funcInfo) => {
    const expression = buildFunctionExpression(funcName, funcInfo);
    onSelect(expression);
  }, [buildFunctionExpression, onSelect]);

  /**
   * Check if function matches search term
   */
  const matchesSearch = useCallback((funcName, categoryName) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return funcName.toLowerCase().includes(term) || 
           categoryName.toLowerCase().includes(term);
  }, [searchTerm]);

  /**
   * Get filtered function categories
   */
  const filteredCategories = Object.entries(EXPRESSION_FUNCTIONS)
    .map(([categoryName, functions]) => {
      const filteredFunctions = Object.entries(functions).filter(([funcName]) =>
        matchesSearch(funcName, categoryName)
      );
      return { categoryName, functions: filteredFunctions };
    })
    .filter(({ functions }) => functions.length > 0);

  // Show empty state if no results
  if (filteredCategories.length === 0) {
    return (
      <div className="variable-picker-empty">
        No functions found
      </div>
    );
  }

  return (
    <div className="variable-picker-functions">
      {filteredCategories.map(({ categoryName, functions }) => (
        <FunctionCategory
          key={categoryName}
          categoryName={categoryName}
          functions={functions}
          onSelect={handleFunctionSelect}
          searchTerm={searchTerm}
          focusedItem={focusedItem}
          setFocusedItem={setFocusedItem}
          hoveredFunction={hoveredFunction}
          setHoveredFunction={setHoveredFunction}
        />
      ))}
    </div>
  );
};

/**
 * Function Category Component
 * 
 * Displays a category of functions with a header and list of function items
 */
const FunctionCategory = ({
  categoryName,
  functions,
  onSelect,
  searchTerm,
  focusedItem,
  setFocusedItem,
  hoveredFunction,
  setHoveredFunction
}) => {
  return (
    <div className="variable-picker-function-category">
      <div className="variable-picker-function-category-header">
        {categoryName}
      </div>
      <div className="variable-picker-function-list">
        {functions.map(([funcName, funcInfo]) => (
          <FunctionItem
            key={funcName}
            funcName={funcName}
            funcInfo={funcInfo}
            categoryName={categoryName}
            onSelect={onSelect}
            searchTerm={searchTerm}
            focusedItem={focusedItem}
            setFocusedItem={setFocusedItem}
            hoveredFunction={hoveredFunction}
            setHoveredFunction={setHoveredFunction}
          />
        ))}
      </div>
    </div>
  );
};

/**
 * Function Item Component
 * 
 * Displays a single function with icon, name, signature, and return type
 * Shows tooltip on hover with full signature and description
 */
const FunctionItem = ({
  funcName,
  funcInfo,
  categoryName,
  onSelect,
  searchTerm,
  focusedItem,
  setFocusedItem,
  hoveredFunction,
  setHoveredFunction
}) => {
  const itemId = `func:${categoryName}:${funcName}`;
  const isFocused = focusedItem === itemId;
  const isHovered = hoveredFunction === itemId;

  /**
   * Build full function signature for display
   */
  const signature = funcInfo.isProperty 
    ? `.${funcName}` 
    : `.${funcName}${funcInfo.params}`;

  /**
   * Handle mouse enter for tooltip
   */
  const handleMouseEnter = useCallback(() => {
    setFocusedItem(itemId);
    setHoveredFunction(itemId);
  }, [itemId, setFocusedItem, setHoveredFunction]);

  /**
   * Handle mouse leave for tooltip
   */
  const handleMouseLeave = useCallback(() => {
    setFocusedItem(null);
    setHoveredFunction(null);
  }, [setFocusedItem, setHoveredFunction]);

  /**
   * Handle function click
   */
  const handleClick = useCallback(() => {
    onSelect(funcName, funcInfo);
  }, [funcName, funcInfo, onSelect]);

  return (
    <div className="variable-picker-function-item-wrapper">
      <button
        className={`variable-picker-function-item ${isFocused ? 'focused' : ''}`}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        title={funcInfo.description}
        aria-label={`Insert ${funcName} function`}
      >
        <Zap className="w-3.5 h-3.5 text-violet-500" />
        <span className="variable-picker-function-name">
          <HighlightedText text={funcName} searchTerm={searchTerm} />
        </span>
        <span className="variable-picker-function-signature">
          {funcInfo.params}
        </span>
        <span className="variable-picker-function-return">
          → {funcInfo.returnType}
        </span>
      </button>

      {/* Tooltip on hover */}
      {isHovered && (
        <FunctionTooltip
          funcName={funcName}
          funcInfo={funcInfo}
          signature={signature}
        />
      )}
    </div>
  );
};

/**
 * Function Tooltip Component
 * 
 * Displays detailed information about a function on hover
 * Shows signature and description
 */
const FunctionTooltip = ({ funcName, funcInfo, signature }) => {
  return (
    <div className="variable-picker-function-tooltip">
      <div className="variable-picker-function-tooltip-signature">
        {signature}
      </div>
      <div className="variable-picker-function-tooltip-description">
        {funcInfo.description}
      </div>
      <div className="variable-picker-function-tooltip-return">
        Returns: <span className="variable-picker-function-tooltip-return-type">
          {funcInfo.returnType}
        </span>
      </div>
    </div>
  );
};

export default FunctionBrowser;
