/**
 * AI Chat Panel - Standalone Workflow Assistant
 * 
 * A modern, intuitive chat interface for workflow assistance:
 * - Floating panel with smooth animations
 * - Clean, modern UI design
 * - Quick action suggestions
 * - Node highlighting integration
 * - Markdown support with code highlighting
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import apiClient from '../utils/api';
import CompassChatMessage from './CompassChatMessage';
import {
  Send,
  Loader2,
  X,
  Trash2,
  AlertCircle,
  Sparkles,
  Zap,
  Lightbulb,
  Bug,
  TrendingUp,
  HelpCircle,
  Maximize2,
  Minimize2
} from 'lucide-react';

const WELCOME_MESSAGE = {
  role: 'assistant',
  content: `Hey! 👋 I'm your workflow assistant. I can help you build, debug, and optimize your workflows.

**What can I do?**
- Explain what your workflow does
- Debug errors and issues  
- Suggest improvements
- Recommend nodes to add
- Optimize performance

Just ask me anything!`,
  timestamp: new Date().toISOString()
};

const QUICK_ACTIONS = [
  { icon: HelpCircle, label: 'Explain workflow', prompt: 'What does this workflow do?' },
  { icon: Bug, label: 'Find issues', prompt: 'What issues do I need to fix?' },
  { icon: Lightbulb, label: 'Suggest improvements', prompt: 'How can I improve this workflow?' },
  { icon: Zap, label: 'Add nodes', prompt: 'What nodes should I add?' },
  { icon: TrendingUp, label: 'Optimize', prompt: 'How can I make this faster?' },
];

const AIChatPanel = ({
  isOpen,
  onClose,
  workflow,
  workflowId,
  llmConfig = {},
  onNodeHighlight
}) => {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const [followUpQuestions, setFollowUpQuestions] = useState([]);
  const [rateLimitInfo, setRateLimitInfo] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);

  const isOllamaProvider = llmConfig?.provider === 'ollama';
  const hasConfiguredProvider = Boolean(llmConfig?.provider) && (isOllamaProvider || Boolean(llmConfig?.apiKey));

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Hide quick actions after first message
  useEffect(() => {
    if (messages.length > 1) {
      setShowQuickActions(false);
    }
  }, [messages.length]);

  // Send message
  const sendMessage = useCallback(async (messageText) => {
    if (!messageText.trim() || loading) return;

    const userMessage = {
      role: 'user',
      content: messageText.trim(),
      timestamp: new Date().toISOString()
    };

    // Add user message and a streaming placeholder for the assistant reply
    const assistantPlaceholder = {
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      referencedNodes: [],
      isStreaming: true
    };

    setMessages(prev => [...prev, userMessage, assistantPlaceholder]);
    setInputMessage('');
    setError(null);
    setLoading(true);
    setFollowUpQuestions([]);
    setRateLimitInfo(null);

    try {
      const baseURL = apiClient.client.defaults.baseURL || '';
      const endpoint = workflowId
        ? `${baseURL}/api/compass/chat/${workflowId}`
        : `${baseURL}/api/compass/chat`;

      const payload = {
        message: messageText.trim(),
        conversationId,
        config: hasConfiguredProvider
          ? {
              provider: llmConfig.provider,
              model: llmConfig.model,
              apiKey: llmConfig.apiKey || undefined
            }
          : undefined
      };

      if (!workflowId) {
        payload.workflow = workflow;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send message');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullReply = '';
      let buffer = '';
      const METADATA_MARKER = '\n---METADATA---\n';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        buffer += text;

        if (buffer.includes(METADATA_MARKER)) {
          const parts = buffer.split(METADATA_MARKER);
          const contentChunk = parts[0];
          const metadataJson = parts[1];

          if (contentChunk) {
            fullReply += contentChunk;
            setMessages(prev => {
              const newMessages = [...prev];
              newMessages[newMessages.length - 1] = {
                ...newMessages[newMessages.length - 1],
                content: fullReply
              };
              return newMessages;
            });
          }

          if (metadataJson) {
            try {
              const metadata = JSON.parse(metadataJson);

              if (metadata.conversationId) {
                setConversationId(metadata.conversationId);
              }

              if (metadata.followUpQuestions?.length > 0) {
                setFollowUpQuestions(metadata.followUpQuestions);
              }

              setRateLimitInfo(metadata.rateLimitInfo || null);

              setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1] = {
                  ...newMessages[newMessages.length - 1],
                  referencedNodes: metadata.referencedNodes || [],
                  timestamp: metadata.timestamp,
                  isStreaming: false
                };
                return newMessages;
              });
            } catch (e) {
              console.error('Failed to parse metadata', e);
            }
          }
          break;
        } else {
          // Buffer safely to handle metadata marker split across chunks
          const potentialMarkerStart = buffer.lastIndexOf('\n---');

          if (potentialMarkerStart === -1) {
            fullReply += buffer;
            buffer = '';
          } else {
            const safeContent = buffer.slice(0, potentialMarkerStart);
            buffer = buffer.slice(potentialMarkerStart);
            if (safeContent) {
              fullReply += safeContent;
            }
          }

          setMessages(prev => {
            const newMessages = [...prev];
            newMessages[newMessages.length - 1] = {
              ...newMessages[newMessages.length - 1],
              content: fullReply
            };
            return newMessages;
          });
        }
      }

      // Flush remaining buffer and ensure streaming state is finalized
      if (buffer && !buffer.includes(METADATA_MARKER)) {
        fullReply += buffer;
      }
      // Always ensure isStreaming is set to false when stream is done
      setMessages(prev => {
        const newMessages = [...prev];
        const lastMsg = newMessages[newMessages.length - 1];
        if (lastMsg && lastMsg.role === 'assistant') {
          newMessages[newMessages.length - 1] = {
            ...lastMsg,
            content: fullReply || lastMsg.content || 'No response received. Please check your AI provider settings.',
            isStreaming: false
          };
        }
        return newMessages;
      });
    } catch (err) {
      console.error('Chat error:', err);
      setError(err.message || 'Failed to send message');

      setMessages(prev => {
        const newMessages = prev.slice(0, -1);
        return [...newMessages, {
          role: 'assistant',
          content: `Sorry, I ran into an issue: ${err.message || 'Failed to send message'}

${!hasConfiguredProvider ? '💡 **Tip**: Configure an AI provider in Compass settings for better responses!' : ''}`,
          timestamp: new Date().toISOString()
        }];
      });
    } finally {
      setLoading(false);
    }
  }, [workflow, workflowId, conversationId, llmConfig, loading, hasConfiguredProvider]);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(inputMessage);
  };

  const handleQuickAction = (prompt) => {
    setInputMessage(prompt);
    inputRef.current?.focus();
  };

  const handleFollowUpQuestion = (question) => {
    sendMessage(question);
  };

  const handleClearConversation = () => {
    setMessages([WELCOME_MESSAGE]);
    setConversationId(null);
    setFollowUpQuestions([]);
    setError(null);
    setShowQuickActions(true);
  };

  const handleNodeClick = (nodeId) => {
    if (onNodeHighlight) {
      onNodeHighlight(nodeId);
    }
  };

  const toggleExpanded = () => {
    setIsExpanded(prev => !prev);
  };

  if (!isOpen) return null;

  const hasMessages = messages.length > 1;

  // Groq rate-limit badge
  const groqBadge = (() => {
    if (llmConfig?.provider !== 'groq' || !rateLimitInfo) return null;
    const { retryAfter, remainingRequests, limitRequests, remainingTokens } = rateLimitInfo;
    if (retryAfter != null) {
      const cooldown = retryAfter > 60 ? `${Math.ceil(retryAfter / 60)}m` : `${retryAfter}s`;
      return { label: `Cooldown ${cooldown}`, tone: 'bg-red-100 text-red-700 border-red-300' };
    }
    if (typeof remainingRequests === 'number') {
      const total = typeof limitRequests === 'number' ? `/${limitRequests}` : '';
      const isLow = remainingRequests <= 3;
      return { label: `Tries left ${remainingRequests}${total}`, tone: isLow ? 'bg-amber-100 text-amber-700 border-amber-300' : 'bg-emerald-100 text-emerald-700 border-emerald-300' };
    }
    if (typeof remainingTokens === 'number') {
      return { label: `Tokens left ${remainingTokens}`, tone: remainingTokens <= 2000 ? 'bg-amber-100 text-amber-700 border-amber-300' : 'bg-emerald-100 text-emerald-700 border-emerald-300' };
    }
    return null;
  })();

  return (
    <div
      ref={panelRef}
      className={`
        fixed z-50 bg-white rounded-2xl border-2 border-gray-200 
        flex flex-col overflow-hidden animate-slide-up
        ${isExpanded
          ? 'bottom-4 right-4 w-[500px] h-[700px]'
          : 'bottom-4 right-4 w-[380px] h-[550px]'
        }
      `}
      style={{
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        transition: 'width 0.3s ease, height 0.3s ease'
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 bg-gradient-to-r from-blue-600 to-blue-500 border-b-2 border-blue-700">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center relative overflow-hidden shadow-lg">
            <Sparkles size={22} className="text-white relative z-10" />
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-transparent animate-shimmer" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white tracking-wide">AI Assistant</h3>
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-blue-100 font-medium">
                {hasConfiguredProvider ? (
                  <span className="flex items-center gap-1">
                    <Sparkles size={10} className="animate-pulse" /> AI-Powered
                  </span>
                ) : (
                  'Basic Mode'
                )}
              </p>
              {groqBadge && (
                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide ${groqBadge.tone}`}>
                  {groqBadge.label}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {hasMessages && (
            <button
              onClick={handleClearConversation}
              className="p-2 hover:bg-white/20 rounded-lg transition-all text-white/90 hover:text-white backdrop-blur-sm"
              title="Clear conversation"
            >
              <Trash2 size={16} />
            </button>
          )}
          <button
            onClick={toggleExpanded}
            className="p-2 hover:bg-white/20 rounded-lg transition-all text-white/90 hover:text-white backdrop-blur-sm"
            title={isExpanded ? 'Minimize' : 'Expand'}
          >
            {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-all text-white/90 hover:text-white backdrop-blur-sm"
            title="Close"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div
        className="flex-1 overflow-y-auto px-5 py-6 space-y-2 bg-gradient-to-b from-gray-50 to-white"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: '#cbd5e1 transparent'
        }}
      >
        {messages.map((message, index) => (
          <CompassChatMessage
            key={index}
            message={message}
            onNodeClick={handleNodeClick}
            referencedNodes={message.referencedNodes}
          />
        ))}

        {/* Loading indicator */}
        {loading && (
          <div className="flex gap-4 items-start animate-fade-in mt-4">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center flex-shrink-0 relative overflow-hidden shadow-md border border-blue-400">
              <Sparkles size={18} className="text-white animate-pulse relative z-10" />
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-transparent animate-shimmer" />
            </div>
            <div className="bg-white rounded-2xl px-5 py-4 shadow-sm border border-gray-100 flex items-center h-10">
              <div className="flex gap-1.5 items-center justify-center">
                <span className="w-2.5 h-2.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        {/* Follow-up questions */}
        {followUpQuestions.length > 0 && !loading && (
          <div className="pt-3 animate-fade-in">
            <div className="text-[11px] text-gray-600 mb-2.5 font-semibold flex items-center gap-1.5">
              <Lightbulb size={12} className="text-amber-500" />
              Suggested follow-ups
            </div>
            <div className="flex flex-wrap gap-2">
              {followUpQuestions.map((question, idx) => (
                <button
                  key={idx}
                  onClick={() => handleFollowUpQuestion(question)}
                  type="button"
                  className="text-xs px-3 py-2 bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 rounded-lg border border-blue-200 hover:from-blue-100 hover:to-blue-200 hover:border-blue-300 hover:shadow-md transition-all font-medium"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Actions (shown when no messages) */}
        {showQuickActions && !loading && (
          <div className="pt-6 pb-2 animate-fade-in">
            <div className="text-sm text-gray-800 mb-4 font-bold flex items-center gap-2">
              <div className="p-1.5 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-xl shadow-sm border border-blue-200/50">
                <Zap size={16} className="text-blue-600" />
              </div>
              What would you like to do?
            </div>
            <div className="grid grid-cols-2 gap-3">
              {QUICK_ACTIONS.map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => handleQuickAction(action.prompt)}
                  type="button"
                  className="flex items-start gap-3 px-4 py-4 bg-white hover:bg-gradient-to-br hover:from-blue-50/50 hover:to-blue-50 rounded-2xl border border-gray-200 hover:border-blue-300 transition-all text-left group shadow-sm hover:shadow-md h-full"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 group-hover:bg-blue-100 flex items-center justify-center transition-colors flex-shrink-0">
                    <action.icon size={18} className="text-blue-600" />
                  </div>
                  <span className="text-sm font-semibold text-gray-700 group-hover:text-blue-800 leading-snug mt-1">
                    {action.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error display */}
        {error && (
          <div className="flex items-start gap-2.5 p-3.5 bg-gradient-to-br from-red-50 to-rose-50 border-2 border-red-200 rounded-xl shadow-sm animate-fade-in">
            <div className="p-1 bg-red-100 rounded-lg flex-shrink-0">
              <AlertCircle size={16} className="text-red-600" />
            </div>
            <div className="text-xs text-red-700 font-medium leading-relaxed">{error}</div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-100 p-5 bg-white shadow-[0_-10px_30px_-15px_rgba(0,0,0,0.05)] relative z-10">
        <form onSubmit={handleSubmit} className="flex gap-3">
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask me anything about your workflow..."
              disabled={loading}
              className="w-full px-5 py-4 text-[15px] bg-gray-50/50 border border-gray-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 focus:bg-white disabled:bg-gray-100 disabled:cursor-not-allowed transition-all placeholder:text-gray-400 font-medium text-gray-800"
            />
          </div>
          <button
            type="submit"
            disabled={!inputMessage.trim() || loading}
            className="w-14 h-14 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-all flex items-center justify-center shadow-sm hover:shadow-md disabled:shadow-none focus:outline-none focus:ring-4 focus:ring-blue-500/20 active:scale-95 flex-shrink-0"
            title="Send message"
          >
            {loading ? (
              <Loader2 size={24} className="animate-spin" />
            ) : (
              <Send size={22} className="ml-1" />
            )}
          </button>
        </form>

        {/* Hint */}
        {!hasConfiguredProvider && (
          <div className="mt-3 text-[10px] text-gray-500 flex items-center gap-1.5 justify-center bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <AlertCircle size={11} className="text-amber-600" />
            <span className="font-medium">Configure AI in Compass settings for enhanced responses</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default AIChatPanel;
