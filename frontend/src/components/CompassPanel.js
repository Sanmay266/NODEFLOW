/**
 * Workflow Compass Panel - Robust AI-Powered Workflow Analysis
 * 
 * Features:
 * - Health score with visual indicator
 * - Real-time issue detection with categories
 * - LLM provider configuration
 * - Node suggestions
 * - Risk assessment
 * - Workflow statistics
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import apiClient from '../utils/api';
import {
  Compass,
  AlertTriangle,
  Info,
  Lightbulb,
  Shield,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  Settings,
  Key,
  Check,
  Eye,
  EyeOff,
  Plus,
  ArrowRight,
  Activity,
  GitBranch,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Layers
} from 'lucide-react';

// LLM Provider configurations
const LLM_PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    models: ['gpt-4o', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo'],
    placeholder: 'sk-...',
    description: 'Best quality, recommended'
  },
  {
    id: 'anthropic',
    name: 'Anthropic (Claude)',
    models: ['claude-3-5-sonnet-20241022', 'claude-3-opus-20240229', 'claude-3-sonnet-20240229', 'claude-3-haiku-20240307'],
    placeholder: 'sk-ant-...',
    description: 'Great reasoning'
  },
  {
    id: 'google',
    name: 'Google (Gemini)',
    models: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'],
    placeholder: 'AIza...',
    description: 'Fast responses'
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    models: ['llama3.2', 'llama3.1', 'mistral', 'codellama', 'mixtral'],
    placeholder: 'http://localhost:11434',
    description: 'Free, local'
  },
  {
    id: 'groq',
    name: 'Groq',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemma2-9b-it'],
    placeholder: 'gsk_...',
    description: 'Ultra-fast inference'
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    models: ['mistral-tiny', 'mistral-small', 'mistral-medium', 'mistral-large-latest'],
    placeholder: 'Use your API key',
    description: 'High-performance models'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    placeholder: 'sk-...',
    description: 'Cost-effective, powerful'
  }
];

// Health score colors
const getHealthColor = (score) => {
  if (score >= 90) return { bg: 'bg-green-500', text: 'text-green-600', light: 'bg-green-50' };
  if (score >= 70) return { bg: 'bg-yellow-500', text: 'text-yellow-600', light: 'bg-yellow-50' };
  if (score >= 50) return { bg: 'bg-orange-500', text: 'text-orange-600', light: 'bg-orange-50' };
  return { bg: 'bg-red-500', text: 'text-red-600', light: 'bg-red-50' };
};

// Issue type icons and colors
const ISSUE_CONFIG = {
  error: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', border: 'border-red-200' },
  warning: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50', border: 'border-amber-200' },
  info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50', border: 'border-blue-200' }
};

// Category icons
const CATEGORY_ICONS = {
  connectivity: GitBranch,
  configuration: Settings,
  credentials: Key,
  structure: Layers,
  reliability: Shield,
  performance: TrendingUp,
  security: Shield,
  logic: GitBranch,
  'data-flow': Activity,
  other: Info
};

// Generate node suggestions based on workflow context
const generateNodeSuggestions = (workflow, analysisData) => {
  const suggestions = [];
  const nodes = workflow?.nodes || [];
  const nodeTypes = nodes.map(n => n.type || n.data?.type);

  // Suggest error handling if missing and has external calls
  const hasExternalCalls = nodeTypes.some(t =>
    ['http-request', 'google-sheets', 'gmail', 'google-drive', 'google-calendar', 'telegram', 'whatsapp'].includes(t)
  );
  if (hasExternalCalls && !nodeTypes.includes('error-trigger')) {
    suggestions.push({
      type: 'error-trigger',
      name: 'Error Handler',
      reason: 'Handle failures from external API calls'
    });
  }

  // Suggest notification if workflow has actions but no notification
  if (nodes.length > 1 && !nodeTypes.some(t => ['slack', 'email', 'discord', 'telegram'].includes(t))) {
    suggestions.push({
      type: 'telegram',
      name: 'Notification',
      reason: 'Notify when workflow completes or fails'
    });
  }

  // Suggest data transformation if HTTP requests exist without transform
  if (nodeTypes.includes('http-request') && !nodeTypes.includes('code') && !nodeTypes.includes('set')) {
    suggestions.push({
      type: 'code',
      name: 'Code Transform',
      reason: 'Transform API response data'
    });
  }

  // Suggest conditional logic if workflow is linear
  const hasConditional = nodeTypes.some(t => ['if-else', 'switch'].includes(t));
  if (!hasConditional && nodes.length > 2) {
    suggestions.push({
      type: 'if-else',
      name: 'IF Condition',
      reason: 'Add conditional logic for different scenarios'
    });
  }

  // Suggest loop if processing multiple items
  if (!nodeTypes.includes('loop') && nodeTypes.includes('http-request')) {
    suggestions.push({
      type: 'loop',
      name: 'Loop',
      reason: 'Process multiple items from API response'
    });
  }

  return suggestions.slice(0, 4); // Limit to 4 suggestions
};

const CompassPanel = ({
  workflow,
  workflowId,
  onClose,
  onNodeHighlight,
  onAddNode,
  isOpen = true,
  onIssueCountChange,
  onHealthChange,
  onConfigChange
}) => {
  // Compass state
  const [isEnabled, setIsEnabled] = useState(() => {
    return localStorage.getItem('compass_enabled') !== 'false';
  });
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState('issues');

  // LLM configuration
  const [provider, setProvider] = useState(() => localStorage.getItem('compass_provider') || 'openai');
  const [model, setModel] = useState(() => {
    const saved = localStorage.getItem('compass_model');
    // Migrate deprecated model names to current ones
    if (saved === 'gemini-1.5-flash' || saved === 'gemini-1.5-flash-002') return 'gemini-2.0-flash';
    if (saved === 'gemini-1.5-pro-002') return 'gemini-2.0-flash';
    if (saved === 'llama3-70b-8192') return 'llama-3.3-70b-versatile';
    if (saved === 'llama3-8b-8192') return 'llama-3.1-8b-instant';
    if (saved === 'mixtral-8x7b-32768') return 'llama-3.3-70b-versatile';
    if (saved === 'gemma-7b-it') return 'gemma2-9b-it';
    return saved || 'gpt-3.5-turbo';
  });
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('compass_api_key') || '');
  const [showApiKey, setShowApiKey] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

  // Auto Analyze state
  const [autoAnalyze, setAutoAnalyze] = useState(() => localStorage.getItem('compass_auto_analyze') === 'true');

  // Analysis state
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expandedCategories, setExpandedCategories] = useState({});

  // Get current provider config
  const currentProvider = LLM_PROVIDERS.find(p => p.id === provider) || LLM_PROVIDERS[0];

  // Memoized issue counts
  const issueCounts = useMemo(() => {
    if (!analysis?.issues) return { total: 0, errors: 0, warnings: 0, info: 0 };
    return {
      total: analysis.issues.length,
      errors: analysis.issues.filter(i => i.type === 'error').length,
      warnings: analysis.issues.filter(i => i.type === 'warning').length,
      info: analysis.issues.filter(i => i.type === 'info').length
    };
  }, [analysis?.issues]);

  // Notify parent of issue count changes
  useEffect(() => {
    if (onIssueCountChange) {
      onIssueCountChange(issueCounts.errors + issueCounts.warnings);
    }
  }, [issueCounts, onIssueCountChange]);

  // Notify parent of health score changes
  useEffect(() => {
    if (onHealthChange && analysis?.healthScore) {
      onHealthChange(analysis.healthScore);
    }
  }, [analysis?.healthScore, onHealthChange]);

  // Group issues by category
  const groupedIssues = useMemo(() => {
    if (!analysis?.issues) return {};
    const grouped = {};
    analysis.issues.forEach(issue => {
      const category = issue.category || 'other';
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(issue);
    });
    return grouped;
  }, [analysis?.issues]);

  // Save configuration
  const saveConfig = useCallback(() => {
    localStorage.setItem('compass_enabled', isEnabled.toString());
    localStorage.setItem('compass_provider', provider);
    localStorage.setItem('compass_model', model);
    localStorage.setItem('compass_api_key', apiKey);
    localStorage.setItem('compass_auto_analyze', autoAnalyze.toString());
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2000);
    // Notify parent so AIChatPanel picks up the new config immediately
    if (onConfigChange) onConfigChange();
  }, [isEnabled, provider, model, apiKey, autoAnalyze, onConfigChange]);

  // Handle provider change
  const handleProviderChange = (newProvider) => {
    setProvider(newProvider);
    const providerConfig = LLM_PROVIDERS.find(p => p.id === newProvider);
    if (providerConfig) {
      setModel(providerConfig.models[0]);
    }
  };

  // Run analysis
  const runAnalysis = useCallback(async (useAI = false) => {
    if (!workflow) return;

    if (!workflow.nodes?.length) {
      setAnalysis({
        explanation: 'Add nodes to your workflow to get analysis.',
        issues: [],
        suggestions: [],
        risks: [],
        healthScore: { score: 0, grade: 'N/A', label: 'Empty workflow' },
        stats: { totalNodes: 0, totalConnections: 0 }
      });
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const endpoint = useAI ? '/api/compass/analyze' : '/api/compass/quick';
      const response = await apiClient.client.post(endpoint, {
        workflow,
        config: useAI ? { provider, model, apiKey: apiKey || undefined } : undefined
      });

      // Add node suggestions based on workflow context
      const nodeSuggestions = generateNodeSuggestions(workflow, response.data);

      setAnalysis({
        ...response.data,
        nodeSuggestions
      });
    } catch (err) {
      console.error('Compass analysis failed:', err);
      setError(err.response?.data?.error || err.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  }, [workflow, provider, model, apiKey]);

  // Run quick analysis when workflow changes
  // NOTE: Auto-analyze only runs STATIC analysis (no LLM call) to avoid
  // burning through Gemini/OpenAI rate limits. Full AI analysis is triggered
  // manually via the Sparkle/Refresh button, preserving API quota for Chat.
  useEffect(() => {
    if (!isEnabled || !isOpen) return;

    const debounce = setTimeout(() => {
      // Always use static-only analysis on auto-triggers to preserve LLM quota
      runAnalysis(false);
    }, 3000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => clearTimeout(debounce);
  }, [workflow?.nodes, workflow?.connections, isEnabled, isOpen]);

  const toggleCategory = (category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="bg-gradient-to-br from-slate-50/95 to-white/95 backdrop-blur-xl border-r border-gray-200/50 w-80 flex flex-col h-full overflow-hidden shadow-2xl z-10">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-200/50 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 flex-shrink-0 relative overflow-hidden shadow-sm">
        <div className="absolute inset-0 bg-white/5 backdrop-blur-[2px] pointer-events-none"></div>
        <div className="flex items-center gap-2.5 relative z-10">
          <div className="p-1.5 bg-white/20 rounded-lg backdrop-blur-sm">
            <Compass className="text-white" size={18} />
          </div>
          <span className="font-semibold text-white tracking-wide">Workflow Compass</span>
        </div>
        <div className="flex items-center gap-1 relative z-10">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-1.5 rounded-lg transition-all ${showSettings ? 'bg-white/30 text-white shadow-sm' : 'hover:bg-white/20 text-white/90'}`}
            title="Settings"
          >
            <Settings size={16} />
          </button>
          {isEnabled && (
            <button
              onClick={() => runAnalysis(!!apiKey)}
              disabled={loading}
              className="p-1.5 hover:bg-white/20 rounded-lg transition-all disabled:opacity-50"
              title={apiKey ? "Run AI Analysis" : "Refresh Analysis"}
            >
              {apiKey ? (
                <Sparkles size={16} className={loading ? 'animate-pulse text-yellow-300' : 'text-white'} />
              ) : (
                <RefreshCw size={16} className={loading ? 'animate-spin text-white/70' : 'text-white/90'} />
              )}
            </button>
          )}
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-lg transition-all">
            <X size={16} className="text-white/90" />
          </button>
        </div>
      </div>

      {/* Health Score */}
      {isEnabled && analysis?.healthScore && (
        <div className="px-4 py-4 border-b border-gray-200 flex-shrink-0 bg-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className={`w-14 h-14 rounded-2xl ${getHealthColor(analysis.healthScore.score).light} flex items-center justify-center shadow-sm border-2 ${getHealthColor(analysis.healthScore.score).bg.replace('bg-', 'border-')}`}>
                <span className={`text-2xl font-bold ${getHealthColor(analysis.healthScore.score).text}`}>
                  {analysis.healthScore.grade}
                </span>
              </div>
              <div>
                <div className="text-sm font-semibold text-gray-800">{analysis.healthScore.label}</div>
                <div className="text-xs text-gray-500 font-medium mt-0.5">Score: {analysis.healthScore.score}/100</div>
              </div>
            </div>
          </div>

          {/* Health bar with gradient */}
          <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden shadow-inner">
            <div
              className={`h-full ${getHealthColor(analysis.healthScore.score).bg} transition-all duration-700 ease-out rounded-full`}
              style={{
                width: `${analysis.healthScore.score}%`,
                boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.3)'
              }}
            />
          </div>

          {/* Issue badges */}
          {(issueCounts.errors > 0 || issueCounts.warnings > 0 || issueCounts.info > 0) && (
            <div className="flex gap-2 mt-3">
              {issueCounts.errors > 0 && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-red-700 bg-red-50 px-2.5 py-1.5 rounded-lg border border-red-100 shadow-sm">
                  <XCircle size={13} /> {issueCounts.errors} Error{issueCounts.errors > 1 ? 's' : ''}
                </span>
              )}
              {issueCounts.warnings > 0 && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-100 shadow-sm">
                  <AlertTriangle size={13} /> {issueCounts.warnings} Warning{issueCounts.warnings > 1 ? 's' : ''}
                </span>
              )}
              {issueCounts.info > 0 && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-100 shadow-sm">
                  <Info size={13} /> {issueCounts.info}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Settings Panel */}
      {showSettings && (
        <div className="px-4 py-4 border-b border-gray-200 bg-gradient-to-br from-gray-50 to-slate-50 space-y-3 flex-shrink-0 shadow-inner">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-700">Enable Compass</span>
            <button
              onClick={() => {
                setIsEnabled(!isEnabled);
                localStorage.setItem('compass_enabled', (!isEnabled).toString());
              }}
              className={`relative w-11 h-6 rounded-full transition-all duration-300 shadow-inner ${isEnabled ? 'bg-gradient-to-r from-blue-500 to-blue-600' : 'bg-gray-300'}`}
            >
              <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all duration-300 shadow-md ${isEnabled ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>

          <div className="pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between mb-3 shadow-sm bg-white p-2 border border-gray-100 rounded-lg">
              <span className="text-xs font-semibold text-gray-700">Auto-Analyze Workflow</span>
              <button
                onClick={() => {
                  const newVal = !autoAnalyze;
                  setAutoAnalyze(newVal);
                  localStorage.setItem('compass_auto_analyze', newVal.toString());
                  if (newVal) runAnalysis(!!apiKey);
                }}
                className={`relative w-9 h-5 rounded-full transition-all duration-300 shadow-inner ${autoAnalyze ? 'bg-gradient-to-r from-blue-500 to-blue-600' : 'bg-gray-300'}`}
                title="Automatically run AI analysis when workflow changes"
              >
                <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all duration-300 shadow-md ${autoAnalyze ? 'left-[18px]' : 'left-0.5'}`} />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-gray-700 mb-3 pt-2 border-t border-gray-100">
              <div className="p-1 bg-blue-100 rounded">
                <Key size={12} className="text-blue-600" />
              </div>
              <span>AI Configuration</span>
              <span className="text-[10px] text-gray-500 font-normal">(Optional)</span>
            </div>

            <div className="space-y-2">
              <div>
                <label className="text-[10px] font-medium text-gray-600 mb-1 block">Provider</label>
                <select
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm transition-all"
                >
                  {LLM_PROVIDERS.map(p => (
                    <option key={p.id} value={p.id}>{p.name} - {p.description}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-medium text-gray-600 mb-1 block">Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm transition-all"
                >
                  {currentProvider.models.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-medium text-gray-600 mb-1 block">API Key</label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={currentProvider.placeholder}
                    className="w-full px-3 py-2 pr-9 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm transition-all"
                  />
                  <button
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <button
                onClick={saveConfig}
                className={`w-full mt-3 py-2.5 px-4 rounded-lg text-xs font-semibold transition-all duration-300 flex items-center justify-center gap-2 shadow-sm ${configSaved
                  ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-green-200'
                  : 'bg-gradient-to-r from-blue-600 to-blue-500 text-white hover:shadow-md hover:from-blue-700 hover:to-blue-600'
                  }`}
              >
                {configSaved ? <><Check size={14} /> Configuration Saved!</> : 'Save Configuration'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      {isEnabled && (
        <div className="flex border-b border-gray-200 bg-white flex-shrink-0">
          {[
            { id: 'issues', label: 'Issues', count: issueCounts.total },
            { id: 'suggestions', label: 'Tips', count: analysis?.suggestions?.length || 0 },
            { id: 'risks', label: 'Risks', count: analysis?.risks?.length || 0 }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 px-3 py-3 text-xs font-semibold transition-all relative ${activeTab === tab.id
                ? 'text-blue-600 bg-blue-50/50'
                : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
                }`}
            >
              <div className="flex items-center justify-center gap-1.5">
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${activeTab === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-200 text-gray-700'
                    }`}>
                    {tab.count}
                  </span>
                )}
              </div>
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 to-blue-600" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-hidden bg-gradient-to-b from-white to-gray-50">
        {!isEnabled ? (
          <div className="p-8 text-center">
            <div className="inline-flex p-4 bg-gradient-to-br from-blue-100 to-blue-200 rounded-2xl mb-4 shadow-sm">
              <Compass className="text-blue-600" size={48} />
            </div>
            <h3 className="text-base font-semibold text-gray-800 mb-2">Compass Disabled</h3>
            <p className="text-xs text-gray-600 mb-5 leading-relaxed max-w-xs mx-auto">
              Enable Compass for intelligent workflow analysis, real-time issue detection, and AI-powered optimization suggestions.
            </p>
            <button
              onClick={() => {
                setIsEnabled(true);
                localStorage.setItem('compass_enabled', 'true');
              }}
              className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-500 text-white text-sm font-semibold rounded-lg hover:shadow-lg hover:from-blue-700 hover:to-blue-600 transition-all duration-300"
            >
              Enable Compass
            </button>
          </div>
        ) : loading && !analysis ? (
          <div className="flex flex-col items-center justify-center py-16">
            <RefreshCw className="animate-spin text-indigo-500 mb-3" size={32} />
            <p className="text-xs text-gray-500 font-medium">Analyzing workflow...</p>
          </div>
        ) : error ? (
          <div className="p-4">
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs shadow-sm">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold mb-1">Analysis Error</div>
                  <div>{error}</div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-3 overflow-y-auto h-full"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: '#cbd5e1 transparent'
            }}
          >
            {/* Issues Tab */}
            {activeTab === 'issues' && (
              <>
                {Object.keys(groupedIssues).length === 0 ? (
                  <div className="text-center py-12">
                    <div className="inline-flex p-4 bg-gradient-to-br from-green-100 to-emerald-100 rounded-2xl mb-3 shadow-sm">
                      <CheckCircle2 className="text-green-600" size={40} />
                    </div>
                    <p className="text-sm text-green-700 font-semibold mb-1">No Issues Detected!</p>
                    <p className="text-xs text-gray-600">Your workflow is looking great.</p>
                  </div>
                ) : (
                  Object.entries(groupedIssues).map(([category, issues]) => {
                    const CategoryIcon = CATEGORY_ICONS[category] || Info;
                    const isExpanded = expandedCategories[category] !== false;

                    return (
                      <div key={category} className="border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white">
                        <button
                          onClick={() => toggleCategory(category)}
                          className="w-full flex items-center justify-between px-4 py-3 bg-gradient-to-r from-gray-50 to-slate-50 hover:from-gray-100 hover:to-slate-100 transition-all"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 bg-white rounded-lg shadow-sm">
                              <CategoryIcon size={14} className="text-gray-600" />
                            </div>
                            <span className="text-xs font-semibold text-gray-800 capitalize">{category.replace('-', ' ')}</span>
                            <span className="text-[10px] font-bold px-2 py-1 bg-gray-200 text-gray-700 rounded-full shadow-sm">
                              {issues.length}
                            </span>
                          </div>
                          <div className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                            <ChevronDown size={16} className="text-gray-500" />
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="divide-y divide-gray-100">
                            {issues.map((issue, idx) => {
                              const config = ISSUE_CONFIG[issue.type] || ISSUE_CONFIG.info;
                              const IssueIcon = config.icon;

                              return (
                                <div
                                  key={idx}
                                  className={`p-3 ${config.bg} cursor-pointer hover:brightness-95 transition-all border-l-[3px] ${config.border}`}
                                  onClick={() => issue.nodeId && onNodeHighlight?.(issue.nodeId)}
                                >
                                  <div className="flex items-start gap-2.5">
                                    <div className={`p-1 rounded-lg ${config.bg} flex-shrink-0 mt-0.5`}>
                                      <IssueIcon size={14} className={config.color} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-medium text-gray-800 leading-relaxed">{issue.message}</p>
                                      {issue.suggestion && (
                                        <div className="flex items-start gap-1.5 mt-2 p-2 bg-white/60 rounded-lg">
                                          <Lightbulb size={11} className="text-amber-500 flex-shrink-0 mt-0.5" />
                                          <p className="text-[10px] text-gray-600 leading-relaxed">{issue.suggestion}</p>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* Suggestions Tab */}
            {activeTab === 'suggestions' && (
              <>
                {analysis?.suggestions?.length > 0 ? (
                  analysis.suggestions.map((suggestion, idx) => (
                    <div key={idx} className="p-3 bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-xl shadow-sm hover:shadow-md transition-all">
                      <div className="flex items-start gap-3">
                        <div className="p-1.5 bg-amber-100 rounded-lg flex-shrink-0">
                          <Lightbulb size={16} className="text-amber-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-medium text-gray-800 leading-relaxed mb-2">{suggestion.message}</p>
                          <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full inline-block shadow-sm ${suggestion.impact === 'high' ? 'bg-red-100 text-red-700 border border-red-200' :
                            suggestion.impact === 'medium' ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                              'bg-blue-100 text-blue-700 border border-blue-200'
                            }`}>
                            {suggestion.impact.toUpperCase()} IMPACT
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12">
                    <div className="inline-flex p-4 bg-gradient-to-br from-gray-100 to-slate-100 rounded-2xl mb-3">
                      <Lightbulb className="text-gray-400" size={40} />
                    </div>
                    <p className="text-xs text-gray-500 font-medium">No suggestions at this time.</p>
                  </div>
                )}

                {/* Node Suggestions */}
                {analysis?.nodeSuggestions?.length > 0 && (
                  <div className="mt-4 pt-4 border-t-2 border-dashed border-gray-200">
                    <div className="text-xs font-semibold text-gray-700 mb-3 flex items-center gap-2">
                      <div className="p-1 bg-green-100 rounded">
                        <Plus size={12} className="text-green-600" />
                      </div>
                      Suggested Nodes to Add
                    </div>
                    {analysis.nodeSuggestions.map((node, idx) => (
                      <div
                        key={idx}
                        onClick={() => onAddNode?.(node.type)}
                        className="p-3 bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl cursor-pointer hover:shadow-md hover:border-green-300 transition-all mb-2 group"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-gray-800 mb-1">{node.name}</p>
                            <p className="text-[10px] text-gray-600 leading-relaxed">{node.reason}</p>
                          </div>
                          <div className="ml-3 p-1.5 bg-green-100 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                            <ArrowRight size={14} className="text-green-600" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Risks Tab */}
            {activeTab === 'risks' && (
              <>
                {analysis?.risks?.length > 0 ? (
                  analysis.risks.map((risk, idx) => (
                    <div key={idx} className={`p-3 rounded-xl border-2 shadow-sm hover:shadow-md transition-all ${risk.severity === 'high' ? 'bg-gradient-to-br from-red-50 to-rose-50 border-red-300' :
                      risk.severity === 'medium' ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-300' :
                        'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-300'
                      }`}>
                      <div className="flex items-start gap-3">
                        <div className={`p-1.5 rounded-lg flex-shrink-0 ${risk.severity === 'high' ? 'bg-red-100' :
                          risk.severity === 'medium' ? 'bg-amber-100' :
                            'bg-blue-100'
                          }`}>
                          <Shield size={16} className={
                            risk.severity === 'high' ? 'text-red-600' :
                              risk.severity === 'medium' ? 'text-amber-600' :
                                'text-blue-600'
                          } />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[10px] uppercase font-bold text-gray-600 tracking-wide">{risk.type}</span>
                            <span className={`text-[10px] font-bold px-2 py-1 rounded-full shadow-sm ${risk.severity === 'high' ? 'bg-red-200 text-red-800' :
                              risk.severity === 'medium' ? 'bg-amber-200 text-amber-800' :
                                'bg-blue-200 text-blue-800'
                              }`}>
                              {risk.severity.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-gray-800 leading-relaxed mb-2">{risk.message}</p>
                          {risk.suggestion && (
                            <div className="flex items-start gap-1.5 p-2 bg-white/70 rounded-lg">
                              <ArrowRight size={11} className="text-gray-500 flex-shrink-0 mt-0.5" />
                              <p className="text-[10px] text-gray-600 leading-relaxed">{risk.suggestion}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12">
                    <div className="inline-flex p-4 bg-gradient-to-br from-green-100 to-emerald-100 rounded-2xl mb-3 shadow-sm">
                      <Shield className="text-green-600" size={40} />
                    </div>
                    <p className="text-sm text-green-700 font-semibold mb-1">No Risks Identified</p>
                    <p className="text-xs text-gray-600">Your workflow security looks solid.</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Footer with stats */}
      {isEnabled && analysis?.stats && (
        <div className="px-4 py-3 border-t border-gray-200/50 bg-white/60 backdrop-blur-md flex-shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
          <div className="flex flex-col gap-2 text-[10px] text-gray-600">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-indigo-50 px-1.5 py-0.5 rounded-md border border-indigo-100 text-indigo-700">
                  <Activity size={10} />
                  <span className="font-semibold">{analysis.stats.totalNodes} nodes</span>
                </div>
                <div className="flex items-center gap-1 bg-purple-50 px-1.5 py-0.5 rounded-md border border-purple-100 text-purple-700">
                  <GitBranch size={10} />
                  <span className="font-semibold">{analysis.stats.totalConnections} conns</span>
                </div>
                <span className={`px-1.5 py-0.5 border rounded-md font-semibold capitalize ${analysis.stats.complexity === 'high' ? 'bg-red-50 text-red-700 border-red-200' :
                  analysis.stats.complexity === 'medium' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                    'bg-green-50 text-green-700 border-green-200'
                  }`}>
                  {analysis.stats.complexity}
                </span>
              </div>
              {analysis.timestamp && (
                <span className="text-gray-400 font-medium whitespace-nowrap ml-2">
                  {new Date(analysis.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 justify-start pt-1.5 border-t border-gray-100/50">
              {analysis.stats.estimatedCostPerRun && (
                <div className="flex items-center gap-1" title="Estimated cost per execution">
                  <span className="text-emerald-500 font-bold">$</span>
                  <span className="font-medium">{analysis.stats.estimatedCostPerRun} / run</span>
                </div>
              )}
              {analysis.stats.memoryUsage && (
                <div className="flex items-center gap-1" title="Estimated memory usage">
                  <Layers size={10} className="text-blue-500" />
                  <span className="font-medium">{analysis.stats.memoryUsage}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompassPanel;
