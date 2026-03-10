/**
 * Expression Editor Modal
 * 
 * A full-featured modal for editing complex expressions with:
 * - Larger editing area
 * - Function reference panel
 * - Variable browser
 * - Live preview with sample data
 * - Expression history
 * - Natural language input support
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  X, 
  Code, 
  Zap, 
  Braces,
  Search,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  AlertCircle,
  CheckCircle,
  BookOpen,
  History,
  Sparkles
} from 'lucide-react';
import { 
  evaluateExpression, 
  EXPRESSION_FUNCTIONS,
  EXPRESSION_VARIABLES 
} from '../../utils/expressionUtils';
import {
  parseNaturalLanguage
} from '../../utils/naturalLanguageParser';

const ExpressionEditorModal = ({
  isOpen,
  onClose,
  value = '',
  onChange,
  upstreamData = {},
  nodeNames = [],
  title = 'Expression Editor'
}) => {
  const [expression, setExpression] = useState(value);
  const [previewResult, setPreviewResult] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [activeTab, setActiveTab] = useState('variables');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});
  const [copied, setCopied] = useState(null);
  const [expressionHistory, setExpressionHistory] = useState([]);
  const [nlInput, setNlInput] = useState('');
  const [nlSuggestion, setNlSuggestion] = useState(null);

  // Load expression history from localStorage
  useEffect(() => {
    try {
      const history = JSON.parse(localStorage.getItem('expressionHistory') || '[]');
      setExpressionHistory(history.slice(0, 10));
    } catch {
      setExpressionHistory([]);
    }
  }, []);

  // Update expression when value prop changes
  useEffect(() => {
    setExpression(value);
  }, [value]);

  // Parse natural language input
  useEffect(() => {
    if (nlInput.length > 2) {
      const result = parseNaturalLanguage(nlInput, { upstreamData, nodeNames });
      if (result.expression && result.confidence > 0.5) {
        setNlSuggestion(result);
      } else {
        setNlSuggestion(null);
      }
    } else {
      setNlSuggestion(null);
    }
  }, [nlInput, upstreamData, nodeNames]);

  // Evaluate expression for preview
  useEffect(() => {
    if (!expression) {
      setPreviewResult(null);
      setPreviewError(null);
      return;
    }

    try {
      const result = evaluateExpression(expression, upstreamData);
      setPreviewResult(result);
      setPreviewError(null);
    } catch (err) {
      setPreviewResult(null);
      setPreviewError(err.message);
    }
  }, [expression, upstreamData]);

  // Save to history
  const saveToHistory = useCallback((expr) => {
    if (!expr || expr.length < 5) return;
    
    const newHistory = [
      expr,
      ...expressionHistory.filter(h => h !== expr)
    ].slice(0, 10);
    
    setExpressionHistory(newHistory);
    localStorage.setItem('expressionHistory', JSON.stringify(newHistory));
  }, [expressionHistory]);

  // Handle save
  const handleSave = useCallback(() => {
    saveToHistory(expression);
    onChange?.(expression);
    onClose();
  }, [expression, onChange, onClose, saveToHistory]);

  // Insert text at cursor
  const insertText = useCallback((text) => {
    const textarea = document.getElementById('expression-textarea');
    if (!textarea) {
      setExpression(prev => prev + text);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newValue = expression.slice(0, start) + text + expression.slice(end);
    setExpression(newValue);

    // Set cursor position after inserted text
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + text.length, start + text.length);
    }, 0);
  }, [expression]);

  // Copy to clipboard
  const copyToClipboard = useCallback((text, id) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  // Toggle category expansion
  const toggleCategory = useCallback((category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  }, []);

  // Filter functions by search
  const filteredFunctions = useMemo(() => {
    if (!searchQuery) return EXPRESSION_FUNCTIONS;
    
    const query = searchQuery.toLowerCase();
    const filtered = {};
    
    for (const [category, funcs] of Object.entries(EXPRESSION_FUNCTIONS)) {
      const matchingFuncs = {};
      for (const [name, info] of Object.entries(funcs)) {
        if (
          name.toLowerCase().includes(query) ||
          info.description.toLowerCase().includes(query)
        ) {
          matchingFuncs[name] = info;
        }
      }
      if (Object.keys(matchingFuncs).length > 0) {
        filtered[category] = matchingFuncs;
      }
    }
    
    return filtered;
  }, [searchQuery]);

  // Get upstream data fields
  const upstreamFields = useMemo(() => {
    const fields = [];
    
    const extractFields = (obj, path = '', nodeName = '') => {
      if (!obj || typeof obj !== 'object') return;
      
      for (const [key, value] of Object.entries(obj)) {
        const currentPath = path ? `${path}.${key}` : key;
        const fullPath = nodeName 
          ? `$node["${nodeName}"].json.${currentPath}`
          : `$json.${currentPath}`;
        
        fields.push({
          key,
          path: currentPath,
          fullPath,
          value,
          type: Array.isArray(value) ? 'array' : typeof value,
          nodeName
        });
        
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          extractFields(value, currentPath, nodeName);
        }
      }
    };

    // Extract from $json
    if (upstreamData.$json) {
      extractFields(upstreamData.$json);
    }

    // Extract from named nodes
    for (const [name, data] of Object.entries(upstreamData)) {
      if (name.startsWith('$') || name === '_mock') continue;
      if (data?.data) {
        extractFields(data.data, '', name);
      }
    }

    return fields;
  }, [upstreamData]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
      <div className="relative w-[900px] max-w-[95vw] h-[700px] max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-amber-50 to-orange-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/25">
              <Code className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">{title}</h2>
              <p className="text-xs text-slate-500">Build dynamic expressions with autocomplete</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/80 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Reference */}
          <div className="w-[280px] border-r border-slate-200 flex flex-col bg-slate-50">
            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-white">
              <button
                onClick={() => setActiveTab('variables')}
                className={`flex-1 px-4 py-2.5 text-xs font-medium transition-colors ${
                  activeTab === 'variables'
                    ? 'text-amber-600 border-b-2 border-amber-500'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Zap className="w-3.5 h-3.5 inline mr-1.5" />
                Variables
              </button>
              <button
                onClick={() => setActiveTab('functions')}
                className={`flex-1 px-4 py-2.5 text-xs font-medium transition-colors ${
                  activeTab === 'functions'
                    ? 'text-amber-600 border-b-2 border-amber-500'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 inline mr-1.5" />
                Functions
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`flex-1 px-4 py-2.5 text-xs font-medium transition-colors ${
                  activeTab === 'history'
                    ? 'text-amber-600 border-b-2 border-amber-500'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <History className="w-3.5 h-3.5 inline mr-1.5" />
                History
              </button>
            </div>

            {/* Search */}
            {activeTab !== 'history' && (
              <div className="p-3 border-b border-slate-200 bg-white">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                  />
                </div>
              </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-3">
              {/* Variables Tab */}
              {activeTab === 'variables' && (
                <div className="space-y-3">
                  {/* Built-in Variables */}
                  <div>
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Built-in Variables
                    </h4>
                    <div className="space-y-1">
                      {Object.entries(EXPRESSION_VARIABLES)
                        .filter(([name]) => 
                          !searchQuery || name.toLowerCase().includes(searchQuery.toLowerCase())
                        )
                        .map(([name, info]) => (
                          <button
                            key={name}
                            onClick={() => insertText(name)}
                            className="w-full flex items-center gap-2 px-2.5 py-2 bg-white rounded-lg border border-slate-200 hover:border-amber-300 hover:bg-amber-50 transition-colors text-left"
                          >
                            <Zap className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-slate-700 font-mono">{name}</div>
                              <div className="text-xs text-slate-400 truncate">{info.description}</div>
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Upstream Data Fields */}
                  {upstreamFields.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        Available Fields
                      </h4>
                      <div className="space-y-1">
                        {upstreamFields
                          .filter(f => 
                            !searchQuery || 
                            f.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            f.path.toLowerCase().includes(searchQuery.toLowerCase())
                          )
                          .slice(0, 20)
                          .map((field, idx) => (
                            <button
                              key={`${field.fullPath}-${idx}`}
                              onClick={() => insertText(`{{ ${field.fullPath} }}`)}
                              className="w-full flex items-center gap-2 px-2.5 py-2 bg-white rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 transition-colors text-left"
                            >
                              <Braces className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-slate-700 font-mono truncate">
                                  {field.path}
                                </div>
                                <div className="text-xs text-slate-400 truncate">
                                  {field.type}: {formatPreview(field.value)}
                                </div>
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Functions Tab */}
              {activeTab === 'functions' && (
                <div className="space-y-2">
                  {Object.entries(filteredFunctions).map(([category, funcs]) => (
                    <div key={category} className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                      <button
                        onClick={() => toggleCategory(category)}
                        className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-50 transition-colors"
                      >
                        <span className="text-sm font-medium text-slate-700">{category}</span>
                        {expandedCategories[category] ? (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      {expandedCategories[category] && (
                        <div className="border-t border-slate-100 p-2 space-y-1">
                          {Object.entries(funcs).map(([name, info]) => (
                            <button
                              key={name}
                              onClick={() => insertText(`.${name}${info.isProperty ? '' : '()'}`)}
                              className="w-full flex items-start gap-2 px-2 py-1.5 rounded hover:bg-slate-50 transition-colors text-left"
                            >
                              <Code className="w-3.5 h-3.5 text-violet-500 mt-0.5 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-medium text-slate-700 font-mono">
                                  .{name}{info.params}
                                </div>
                                <div className="text-xs text-slate-400">{info.description}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* History Tab */}
              {activeTab === 'history' && (
                <div className="space-y-2">
                  {expressionHistory.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-sm">
                      No expression history yet
                    </div>
                  ) : (
                    expressionHistory.map((expr, idx) => (
                      <button
                        key={idx}
                        onClick={() => setExpression(expr)}
                        className="w-full flex items-start gap-2 px-3 py-2 bg-white rounded-lg border border-slate-200 hover:border-amber-300 hover:bg-amber-50 transition-colors text-left"
                      >
                        <History className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
                        <code className="text-xs text-slate-600 font-mono break-all">
                          {expr.length > 80 ? expr.slice(0, 80) + '...' : expr}
                        </code>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Editor */}
          <div className="flex-1 flex flex-col">
            {/* Natural Language Input */}
            <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-indigo-50 to-violet-50">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <label className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                  Describe in Plain English
                </label>
              </div>
              <input
                type="text"
                value={nlInput}
                onChange={(e) => setNlInput(e.target.value)}
                placeholder='e.g., "get the email uppercase" or "first 5 items from results"'
                className="w-full px-4 py-2.5 bg-white border border-indigo-200 rounded-lg text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 placeholder:text-indigo-300"
              />
              {nlSuggestion && nlSuggestion.expression && (
                <div className="mt-3 flex items-center justify-between gap-3 p-3 bg-white rounded-lg border border-indigo-200">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-indigo-500 font-medium mb-1">Generated expression:</div>
                    <code className="text-sm font-mono text-indigo-700 break-all">{nlSuggestion.expression}</code>
                  </div>
                  <button
                    onClick={() => {
                      setExpression(nlSuggestion.expression);
                      setNlInput('');
                      setNlSuggestion(null);
                    }}
                    className="flex-shrink-0 px-4 py-2 bg-gradient-to-r from-indigo-500 to-violet-500 text-white text-sm font-medium rounded-lg hover:from-indigo-600 hover:to-violet-600 transition-all shadow-md"
                  >
                    Use This
                  </button>
                </div>
              )}
            </div>

            {/* Expression Input */}
            <div className="flex-1 p-4">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Expression
              </label>
              <textarea
                id="expression-textarea"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                placeholder="Enter your expression here... e.g., {{ $json.name.toUpperCase() }}"
                className="w-full h-[200px] px-4 py-3 bg-slate-900 text-amber-300 font-mono text-sm rounded-xl border-2 border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none resize-none"
                spellCheck={false}
              />

              {/* Quick Insert Buttons */}
              <div className="flex flex-wrap gap-2 mt-3">
                <button
                  onClick={() => insertText('{{ $json }}')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium text-slate-600 transition-colors"
                >
                  {'{{ $json }}'}
                </button>
                <button
                  onClick={() => insertText('{{ $input }}')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium text-slate-600 transition-colors"
                >
                  {'{{ $input }}'}
                </button>
                <button
                  onClick={() => insertText('{{ $now }}')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium text-slate-600 transition-colors"
                >
                  {'{{ $now }}'}
                </button>
                <button
                  onClick={() => insertText('{{ $node[""].json }}')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium text-slate-600 transition-colors"
                >
                  {'{{ $node[""].json }}'}
                </button>
              </div>
            </div>

            {/* Preview Panel */}
            <div className="border-t border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Preview Result
                </label>
                {previewResult !== null && !previewError && (
                  <button
                    onClick={() => copyToClipboard(
                      typeof previewResult === 'object' 
                        ? JSON.stringify(previewResult) 
                        : String(previewResult),
                      'preview'
                    )}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {copied === 'preview' ? (
                      <Check className="w-3.5 h-3.5 text-green-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy
                  </button>
                )}
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-3 min-h-[100px] max-h-[150px] overflow-auto">
                {previewError ? (
                  <div className="flex items-start gap-2 text-red-600">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">{previewError}</span>
                  </div>
                ) : previewResult !== null ? (
                  <pre className="text-sm font-mono text-slate-700 whitespace-pre-wrap break-all">
                    {typeof previewResult === 'object' 
                      ? JSON.stringify(previewResult, null, 2)
                      : String(previewResult)
                    }
                  </pre>
                ) : (
                  <span className="text-sm text-slate-400 italic">
                    Enter an expression to see the preview
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="px-2 py-1 bg-slate-200 rounded font-mono">Tab</span>
            <span>to autocomplete</span>
            <span className="px-2 py-1 bg-slate-200 rounded font-mono ml-2">Esc</span>
            <span>to close</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-sm font-medium rounded-lg shadow-lg shadow-amber-500/25 transition-all"
            >
              <CheckCircle className="w-4 h-4" />
              Apply Expression
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Helper function to format preview values
function formatPreview(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') {
    return value.length > 25 ? `"${value.slice(0, 25)}..."` : `"${value}"`;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.length} items]`;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    return `{${keys.slice(0, 2).join(', ')}${keys.length > 2 ? '...' : ''}}`;
  }
  return String(value);
}

export default ExpressionEditorModal;
