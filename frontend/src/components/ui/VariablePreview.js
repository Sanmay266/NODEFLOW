/**
 * VariablePreview Component
 * 
 * Shows a preview tooltip when hovering over variables with available data.
 * Formats different data types appropriately:
 * - Arrays: show length and first few items
 * - Objects: show keys
 * - Strings: truncate if over 100 characters
 * - Other types: show value
 * 
 * @module VariablePreview
 */

import React, { useState, useEffect, useRef } from 'react';
import './VariablePreview.css';

/**
 * Format a value for preview display
 * @param {any} value - The value to format
 * @returns {string} Formatted preview string
 */
export const formatPreviewValue = (value) => {
  if (value === null) {
    return 'null';
  }
  
  if (value === undefined) {
    return 'undefined';
  }
  
  if (typeof value === 'string') {
    if (value.length > 100) {
      const maxChars = 100;
      const ellipsis = '...';
      const sliceLength = Math.max(0, maxChars - ellipsis.length);
      return `"${value.slice(0, sliceLength)}${ellipsis}"`;
    }
    return `"${value}"`;
  }
  
  if (typeof value === 'number') {
    return String(value);
  }
  
  if (typeof value === 'boolean') {
    return String(value);
  }
  
  if (Array.isArray(value)) {
    // Show array length and first few items
    const length = value.length;
    if (length === 0) {
      return '[]';
    }
    
    const preview = value.slice(0, 3).map(item => {
      if (typeof item === 'string') {
        return item.length > 20 ? `"${item.slice(0, 20)}..."` : `"${item}"`;
      }
      if (typeof item === 'object' && item !== null) {
        return Array.isArray(item) ? '[...]' : '{...}';
      }
      return String(item);
    });
    
    const previewStr = preview.join(', ');
    const more = length > 3 ? `, ... +${length - 3} more` : '';
    
    return `[${length}] ${previewStr}${more}`;
  }
  
  if (typeof value === 'object') {
    // Show object keys
    const keys = Object.keys(value);
    if (keys.length === 0) {
      return '{}';
    }
    
    const keyPreview = keys.slice(0, 5).join(', ');
    const more = keys.length > 5 ? `, ... +${keys.length - 5} more` : '';
    
    return `{ ${keyPreview}${more} }`;
  }
  
  return String(value);
};

/**
 * Get the type name for a value
 * @param {any} value - The value to check
 * @returns {string} Type name
 */
export const getTypeName = (value) => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

/**
 * VariablePreview Component
 * 
 * Displays a tooltip with preview of variable value when hovering over variables.
 * 
 * @param {Object} props
 * @param {any} props.value - The value to preview
 * @param {string} props.type - The type of the value
 * @param {string} props.path - The variable path
 * @param {HTMLElement|null} props.anchorElement - Element to position tooltip relative to
 * @param {boolean} props.isVisible - Whether tooltip should be visible
 */
const VariablePreview = ({
  value,
  type,
  path,
  anchorElement,
  isVisible = false
}) => {
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const tooltipRef = useRef(null);

  /**
   * Calculate tooltip position relative to anchor element
   */
  useEffect(() => {
    if (!isVisible || !anchorElement || !tooltipRef.current) return;

    const calculatePosition = () => {
      const anchorRect = anchorElement.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Default: position to the right of anchor
      let top = anchorRect.top;
      let left = anchorRect.right + 8;

      // Check if tooltip would overflow right edge
      if (left + tooltipRect.width > viewportWidth - 8) {
        // Position to the left instead
        left = anchorRect.left - tooltipRect.width - 8;
        
        // If still doesn't fit, position above or below
        if (left < 8) {
          left = anchorRect.left;
          
          // Try below first
          if (anchorRect.bottom + tooltipRect.height + 8 <= viewportHeight) {
            top = anchorRect.bottom + 8;
          } else {
            // Position above
            top = anchorRect.top - tooltipRect.height - 8;
          }
        }
      }

      // Ensure tooltip doesn't overflow top
      if (top < 8) {
        top = 8;
      }

      // Ensure tooltip doesn't overflow bottom
      if (top + tooltipRect.height > viewportHeight - 8) {
        top = viewportHeight - tooltipRect.height - 8;
      }

      // Ensure tooltip doesn't overflow left
      if (left < 8) {
        left = 8;
      }

      setPosition({ top, left });
    };

    // Calculate position after a small delay to ensure tooltip is rendered
    const timeoutId = setTimeout(calculatePosition, 10);

    return () => clearTimeout(timeoutId);
  }, [isVisible, anchorElement]);

  if (!isVisible) {
    return null;
  }

  // Check if preview data is available
  const hasData = value !== undefined;
  const typeName = getTypeName(value);
  const formattedValue = hasData ? formatPreviewValue(value) : null;

  return (
    <div
      ref={tooltipRef}
      className="variable-preview-tooltip"
      style={{
        position: 'fixed',
        top: position.top,
        left: position.left
      }}
      role="tooltip"
      aria-label="Variable preview"
    >
      <div className="variable-preview-header">
        <span className="variable-preview-path">{path}</span>
        <span className="variable-preview-type">{typeName}</span>
      </div>
      
      <div className="variable-preview-content">
        {hasData ? (
          <div className="variable-preview-value">
            {formattedValue}
          </div>
        ) : (
          <div className="variable-preview-no-data">
            No data available
          </div>
        )}
      </div>
    </div>
  );
};

export default VariablePreview;
