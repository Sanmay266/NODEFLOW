/**
 * MockDataEditor Component
 * Modal for editing mock input data for testing nodes without executing the workflow.
 * 
 * Features:
 * - JSON editor with syntax validation
 * - Parse error display inline
 * - Save/Cancel actions
 * - Mock data indicator badge
 * - Clear mock data functionality
 * 
 * Requirements: 3.1, 3.3, 3.4
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  X,
  Save,
  AlertCircle,
  CheckCircle,
  Database,
  Code
} from 'lucide-react';

/**
 * Validates JSON string and returns parse result
 * @param {string} jsonString - The JSON string to validate
 * @returns {{ valid: boolean, data?: any, error?: string, line?: number }}
 */
export const validateJson = (jsonString) => {
  if (!jsonString || !jsonString.trim()) {
    return { valid: false, error: 'JSON cannot be empty' };
  }

  try {
    const data = JSON.parse(jsonString);
    return { valid: true, data };
  } catch (err) {
    // Try to extract line number from error message
    const lineMatch = err.message.match(/position (\d+)/);
    let line = null;
    
    if (lineMatch) {
      const position = parseInt(lineMatch[1], 10);
      // Count newlines up to the error position
      const beforeError = jsonString.substring(0, position);
      line = (beforeError.match(/\n/g) || []).length + 1;
    }

    return {
      valid: false,
      error: err.message,
      line
    };
  }
};

/**
 * Formats JSON with proper indentation
 * @param {any} data - The data to format
 * @returns {string} - Formatted JSON string
 */
export const formatJson = (data) => {
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return '';
  }
};

/**
 * MockDataIndicator - Badge showing mock data is active
 */
export const MockDataIndicator = ({ onClear }) => {
  return (
    <div className="flex items-center gap-2 px-2.5 py-1 bg-purple-50 border border-purple-200 rounded-lg">
      <Database size={12} className="text-purple-500" />
      <span className="text-xs font-medium text-purple-700">Mock Data Active</span>
      {onClear && (
        <button
          onClick={onClear}
          className="ml-1 p-0.5 hover:bg-purple-100 rounded transition-colors"
          title="Clear mock data"
        >
          <X size={12} className="text-purple-500" />
        </button>
      )}
    </div>
  );
};

/**
 * Main MockDataEditor modal component
 */
const MockDataEditor = ({
  initialData = null,
  onSave,
  onCancel,
  isOpen,
  nodeName = 'Node'
}) => {
  const [jsonText, setJsonText] = useState('');
  const [parseError, setParseError] = useState(null);
  const [isValid, setIsValid] = useState(false);

  // Initialize editor with formatted JSON when opened
  useEffect(() => {
    if (isOpen) {
      if (initialData !== null && initialData !== undefined) {
        setJsonText(formatJson(initialData));
        setIsValid(true);
        setParseError(null);
      } else {
        // Default template
        setJsonText('{\n  \n}');
        setIsValid(true);
        setParseError(null);
      }
    }
  }, [isOpen, initialData]);

  // Validate JSON on change
  const handleTextChange = useCallback((e) => {
    const text = e.target.value;
    setJsonText(text);

    const result = validateJson(text);
    setIsValid(result.valid);
    setParseError(result.valid ? null : result);
  }, []);

  // Handle save
  const handleSave = useCallback(() => {
    const result = validateJson(jsonText);
    
    if (result.valid) {
      onSave(result.data);
    } else {
      setParseError(result);
    }
  }, [jsonText, onSave]);

  // Handle keyboard shortcuts
  const handleKeyDown = useCallback((e) => {
    // Ctrl/Cmd + S to save
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (isValid) {
        handleSave();
      }
    }
    // Escape to cancel
    if (e.key === 'Escape') {
      onCancel();
    }
  }, [isValid, handleSave, onCancel]);

  // Format JSON button
  const handleFormat = useCallback(() => {
    const result = validateJson(jsonText);
    if (result.valid) {
      setJsonText(formatJson(result.data));
    }
  }, [jsonText]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
      <div 
        className="relative w-[600px] max-w-[90vw] max-h-[80vh] bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col"
        onKeyDown={handleKeyDown}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-white to-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-violet-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/25">
              <Code size={20} className="text-white" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">Set Mock Data</h2>
              <p className="text-xs text-slate-400">for {nodeName}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <X size={20} className="text-slate-500" />
          </button>
        </div>

        {/* Editor Area */}
        <div className="flex-1 flex flex-col min-h-0 p-4">
          {/* Toolbar */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                JSON Editor
              </span>
              {isValid && (
                <span className="flex items-center gap-1 text-xs text-emerald-600">
                  <CheckCircle size={12} />
                  Valid
                </span>
              )}
            </div>
            <button
              onClick={handleFormat}
              disabled={!isValid}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Format
            </button>
          </div>

          {/* Textarea */}
          <div className="flex-1 relative min-h-[300px]">
            <textarea
              value={jsonText}
              onChange={handleTextChange}
              spellCheck={false}
              className={`w-full h-full p-4 font-mono text-sm rounded-xl border-2 resize-none outline-none transition-all ${
                parseError
                  ? 'bg-red-50 border-red-300 focus:border-red-400'
                  : 'bg-slate-50 border-slate-200 focus:border-indigo-400'
              }`}
              placeholder='{\n  "key": "value"\n}'
            />
          </div>

          {/* Error Display */}
          {parseError && (
            <div className="mt-3 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl">
              <AlertCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-red-700">Invalid JSON</p>
                <p className="text-xs text-red-600 mt-0.5 break-words">
                  {parseError.error}
                  {parseError.line && (
                    <span className="ml-1 text-red-500">(line {parseError.line})</span>
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-400">
            Press <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-slate-600">Ctrl+S</kbd> to save
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!isValid}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-violet-500 hover:from-purple-600 hover:to-violet-600 rounded-xl shadow-lg shadow-purple-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={16} />
              Save Mock Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MockDataEditor;
