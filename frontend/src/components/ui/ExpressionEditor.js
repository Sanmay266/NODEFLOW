/**
 * Expression Editor with Autocomplete
 * 
 * A powerful expression editor that supports:
 * - Autocomplete for node references ($node, $json, $input, etc.)
 * - Function suggestions (String, Math, Date, Array methods)
 * - Field path suggestions from upstream node data
 * - Syntax highlighting for expressions
 * - Real-time expression preview/evaluation
 * - Keyboard navigation for suggestions
 */

import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { 
  Code, 
  ChevronRight, 
  Zap, 
  Hash, 
  Type, 
  Calendar,
  List,
  Braces,
  X,
  AlertCircle,
  CheckCircle,
  Eye,
  EyeOff,
  Maximize2,
  MessageSquare,
  Sparkles,
  Variable
} from 'lucide-react';
import { 
  evaluateExpression, 
  getExpressionSuggestions
} from '../../utils/expressionUtils';
import {
  parseNaturalLanguage,
  getNaturalLanguageSuggestions,
  isNaturalLanguage
} from '../../utils/naturalLanguageParser';
import VariablePicker from './VariablePicker';
import './ExpressionEditor.css';

// Lazy load the modal for better performance
const ExpressionEditorModal = lazy(() => import('./ExpressionEditorModal'));

const ExpressionEditor = ({
  value = '',
  onChange,
  onBlur,
  placeholder = 'Enter value or expression...',
  upstreamData = {},
  nodeNames = [],
  multiline = false,
  disabled = false,
  showPreview = true,
  className = '',
  allowExpressionToggle = true
}) => {
  const [isExpression, setIsExpression] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursorPosition, setCursorPosition] = useState(0);
  const [previewValue, setPreviewValue] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [showPreviewPanel, setShowPreviewPanel] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [nlMode, setNlMode] = useState(false);
  const [nlSuggestion, setNlSuggestion] = useState(null);
  const [showVariablePicker, setShowVariablePicker] = useState(false);
  
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);
  const containerRef = useRef(null);

  // Detect if value contains expression syntax
  useEffect(() => {
    const hasExpression = value && (
      value.includes('{{') || 
      value.includes('$json') || 
      value.includes('$node') ||
      value.includes('$input') ||
      value.includes('$env')
    );
    setIsExpression(hasExpression);
  }, [value]);

  // Evaluate expression for preview
  useEffect(() => {
    if (!showPreview || !isExpression) {
      setPreviewValue(null);
      setPreviewError(null);
      return;
    }

    try {
      const result = evaluateExpression(value, upstreamData);
      setPreviewValue(result);
      setPreviewError(null);
    } catch (err) {
      setPreviewValue(null);
      setPreviewError(err.message);
    }
  }, [value, upstreamData, isExpression, showPreview]);

  // Generate suggestions based on cursor position and context
  const updateSuggestions = useCallback((text, position) => {
    // Check if input looks like natural language
    if (nlMode || isNaturalLanguage(text)) {
      // Try to parse natural language
      const nlResult = parseNaturalLanguage(text, { upstreamData, nodeNames });
      if (nlResult.expression && nlResult.confidence > 0.5) {
        setNlSuggestion(nlResult);
      } else {
        setNlSuggestion(null);
      }
      
      // Get natural language suggestions
      const nlSuggestions = getNaturalLanguageSuggestions(text).map(s => ({
        ...s,
        type: 'nl-template',
        insertText: s.label,
        replaceFrom: 0,
        replaceTo: text.length
      }));
      
      if (nlSuggestions.length > 0) {
        setSuggestions(nlSuggestions);
        setSelectedIndex(0);
        setShowSuggestions(true);
        return;
      }
    } else {
      setNlSuggestion(null);
    }
    
    // Fall back to expression suggestions
    const newSuggestions = getExpressionSuggestions(
      text, 
      position, 
      upstreamData, 
      nodeNames
    );
    setSuggestions(newSuggestions);
    setSelectedIndex(0);
    setShowSuggestions(newSuggestions.length > 0);
  }, [upstreamData, nodeNames, nlMode]);

  // Handle input change
  const handleChange = useCallback((e) => {
    const newValue = e.target.value;
    const position = e.target.selectionStart;
    
    onChange?.(newValue);
    setCursorPosition(position);
    updateSuggestions(newValue, position);
  }, [onChange, updateSuggestions]);

  // Handle cursor position change
  const handleSelect = useCallback((e) => {
    const position = e.target.selectionStart;
    setCursorPosition(position);
    updateSuggestions(value, position);
  }, [value, updateSuggestions]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e) => {
    if (!showSuggestions || suggestions.length === 0) {
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case 'Tab':
      case 'Enter':
        if (suggestions[selectedIndex]) {
          e.preventDefault();
          insertSuggestion(suggestions[selectedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setShowSuggestions(false);
        break;
      default:
        break;
    }
  }, [showSuggestions, suggestions, selectedIndex]);

  // Insert selected suggestion
  const insertSuggestion = useCallback((suggestion) => {
    if (!inputRef.current) return;

    const { insertText, replaceFrom, replaceTo } = suggestion;
    const before = value.slice(0, replaceFrom);
    const after = value.slice(replaceTo);
    const newValue = before + insertText + after;
    
    onChange?.(newValue);
    setShowSuggestions(false);

    // Set cursor position after inserted text
    setTimeout(() => {
      if (inputRef.current) {
        const newPosition = replaceFrom + insertText.length;
        inputRef.current.setSelectionRange(newPosition, newPosition);
        inputRef.current.focus();
      }
    }, 0);
  }, [value, onChange]);

  // Toggle expression mode
  const toggleExpressionMode = useCallback(() => {
    if (isExpression) {
      // Remove expression syntax
      const cleanValue = value
        .replace(/\{\{|\}\}/g, '')
        .trim();
      onChange?.(cleanValue);
    } else {
      // Wrap in expression syntax
      onChange?.(`{{ ${value || '$json'} }}`);
    }
  }, [isExpression, value, onChange]);

  // Toggle natural language mode
  const toggleNlMode = useCallback(() => {
    setNlMode(prev => !prev);
    if (!nlMode) {
      // Entering NL mode - clear current value to start fresh
      setNlSuggestion(null);
    }
  }, [nlMode]);

  // Apply natural language suggestion
  const applyNlSuggestion = useCallback(() => {
    if (nlSuggestion?.expression) {
      onChange?.(nlSuggestion.expression);
      setNlSuggestion(null);
      setNlMode(false);
    }
  }, [nlSuggestion, onChange]);

  // Handle variable picker selection
  const handleVariableSelect = useCallback((expression) => {
    if (!inputRef.current) return;

    const currentValue = value || '';
    const position = cursorPosition;
    
    // Insert expression at cursor position
    const before = currentValue.slice(0, position);
    const after = currentValue.slice(position);
    const newValue = before + expression + after;
    
    onChange?.(newValue);
    setShowVariablePicker(false);

    // Set cursor position after inserted expression
    setTimeout(() => {
      if (inputRef.current) {
        const newPosition = position + expression.length;
        inputRef.current.setSelectionRange(newPosition, newPosition);
        inputRef.current.focus();
      }
    }, 0);
  }, [value, cursorPosition, onChange]);

  // Toggle variable picker
  const toggleVariablePicker = useCallback(() => {
    setShowVariablePicker(prev => !prev);
  }, []);

  // Handle click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Scroll selected suggestion into view
  useEffect(() => {
    if (suggestionsRef.current && showSuggestions) {
      const selectedEl = suggestionsRef.current.children[selectedIndex];
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex, showSuggestions]);

  // Get icon for suggestion type
  const getSuggestionIcon = (type) => {
    switch (type) {
      case 'variable': return <Zap className="w-3.5 h-3.5 text-amber-500" />;
      case 'function': return <Code className="w-3.5 h-3.5 text-violet-500" />;
      case 'field': return <Braces className="w-3.5 h-3.5 text-emerald-500" />;
      case 'node': return <Hash className="w-3.5 h-3.5 text-blue-500" />;
      case 'string': return <Type className="w-3.5 h-3.5 text-pink-500" />;
      case 'number': return <Hash className="w-3.5 h-3.5 text-cyan-500" />;
      case 'array': return <List className="w-3.5 h-3.5 text-orange-500" />;
      case 'date': return <Calendar className="w-3.5 h-3.5 text-teal-500" />;
      case 'nl-template': return <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />;
      default: return <ChevronRight className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  const InputComponent = multiline ? 'textarea' : 'input';

  return (
    <div 
      ref={containerRef}
      className={`expression-editor ${isExpression ? 'is-expression' : ''} ${nlMode ? 'nl-mode' : ''} ${className}`}
    >
      {/* Input Container */}
      <div className="expression-input-container">
        {/* Natural Language Mode Toggle */}
        <button
          type="button"
          onClick={toggleNlMode}
          className={`nl-toggle ${nlMode ? 'active' : ''}`}
          title={nlMode ? 'Switch to expression mode' : 'Use natural language (AI)'}
        >
          <Sparkles className="w-4 h-4" />
        </button>

        {/* Variable Picker Toggle */}
        <button
          type="button"
          onClick={toggleVariablePicker}
          className={`variable-picker-toggle ${showVariablePicker ? 'active' : ''}`}
          title="Browse variables"
        >
          <Variable className="w-4 h-4" />
        </button>

        {/* Expression Mode Toggle */}
        {allowExpressionToggle && (
          <button
            type="button"
            onClick={toggleExpressionMode}
            className={`expression-toggle ${isExpression ? 'active' : ''}`}
            title={isExpression ? 'Switch to fixed value' : 'Switch to expression'}
          >
            <Code className="w-4 h-4" />
          </button>
        )}

        {/* Main Input */}
        <InputComponent
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleChange}
          onSelect={handleSelect}
          onKeyDown={handleKeyDown}
          onBlur={onBlur}
          onFocus={() => updateSuggestions(value, cursorPosition)}
          placeholder={nlMode ? 'Describe what you want... e.g., "get the email uppercase"' : placeholder}
          disabled={disabled}
          className={`expression-input ${multiline ? 'multiline' : ''}`}
          rows={multiline ? 3 : undefined}
          spellCheck={false}
        />

        {/* Preview Toggle */}
        {showPreview && isExpression && (
          <button
            type="button"
            onClick={() => setShowPreviewPanel(!showPreviewPanel)}
            className={`preview-toggle ${showPreviewPanel ? 'active' : ''}`}
            title={showPreviewPanel ? 'Hide preview' : 'Show preview'}
          >
            {showPreviewPanel ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}

        {/* Status Indicator */}
        {isExpression && (
          <div className="expression-status">
            {previewError ? (
              <AlertCircle className="w-4 h-4 text-red-500" title={previewError} />
            ) : previewValue !== null ? (
              <CheckCircle className="w-4 h-4 text-green-500" title="Valid expression" />
            ) : null}
          </div>
        )}

        {/* Expand to Modal Button */}
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="expand-button"
          title="Open full expression editor"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Autocomplete Suggestions */}
      {showSuggestions && suggestions.length > 0 && (
        <div 
          ref={suggestionsRef}
          className="expression-suggestions"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.label}-${index}`}
              type="button"
              className={`suggestion-item ${index === selectedIndex ? 'selected' : ''}`}
              onClick={() => insertSuggestion(suggestion)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <span className="suggestion-icon">
                {getSuggestionIcon(suggestion.type)}
              </span>
              <span className="suggestion-label">{suggestion.label}</span>
              {suggestion.detail && (
                <span className="suggestion-detail">{suggestion.detail}</span>
              )}
              {suggestion.description && (
                <span className="suggestion-description">{suggestion.description}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Natural Language Suggestion Banner */}
      {nlSuggestion && nlSuggestion.expression && (
        <div className="nl-suggestion-banner">
          <div className="nl-suggestion-content">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <div className="nl-suggestion-text">
              <span className="nl-suggestion-label">Suggested expression:</span>
              <code className="nl-suggestion-code">{nlSuggestion.expression}</code>
            </div>
          </div>
          <button
            type="button"
            onClick={applyNlSuggestion}
            className="nl-suggestion-apply"
          >
            Apply
          </button>
        </div>
      )}

      {/* Expression Preview Panel */}
      {showPreviewPanel && isExpression && (
        <div className="expression-preview">
          <div className="preview-header">
            <span className="preview-title">Preview</span>
            <button
              type="button"
              onClick={() => setShowPreviewPanel(false)}
              className="preview-close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="preview-content">
            {previewError ? (
              <div className="preview-error">
                <AlertCircle className="w-4 h-4" />
                <span>{previewError}</span>
              </div>
            ) : previewValue !== null ? (
              <pre className="preview-value">
                {typeof previewValue === 'object' 
                  ? JSON.stringify(previewValue, null, 2)
                  : String(previewValue)
                }
              </pre>
            ) : (
              <span className="preview-empty">No data available for preview</span>
            )}
          </div>
        </div>
      )}

      {/* Full Expression Editor Modal */}
      {showModal && (
        <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50"><div className="text-white">Loading...</div></div>}>
          <ExpressionEditorModal
            isOpen={showModal}
            onClose={() => setShowModal(false)}
            value={value}
            onChange={onChange}
            upstreamData={upstreamData}
            nodeNames={nodeNames}
          />
        </Suspense>
      )}

      {/* Variable Picker */}
      <VariablePicker
        isOpen={showVariablePicker}
        onClose={() => setShowVariablePicker(false)}
        onSelect={handleVariableSelect}
        upstreamData={upstreamData}
        nodeNames={nodeNames}
        envVariables={process.env || {}}
        anchorElement={inputRef.current}
        cursorPosition={cursorPosition}
      />
    </div>
  );
};

export default ExpressionEditor;
