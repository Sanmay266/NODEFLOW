/**
 * Compass Chat Component
 * 
 * Interactive chat interface for workflow assistance:
 * - Ask questions about workflows
 * - Get debugging help
 * - Receive node suggestions
 * - Understand workflow logic
 * - Get performance tips
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import apiClient from '../utils/api';
import CompassChatMessage from './CompassChatMessage';
import {
  Send,
  Loader2,
  MessageSquare,
  Trash2,
  AlertCircle,
  Sparkles,
  HelpCircle,
  Clock,
  ChevronDown,
  Plus
} from 'lucide-react';

const getGroqRateLimitBadge = (rateLimitInfo) => {
  if (!rateLimitInfo) return null;

  const hasRetryAfter = rateLimitInfo.retryAfter !== null && rateLimitInfo.retryAfter !== undefined;
  const remainingRequests = rateLimitInfo.remainingRequests;
  const limitRequests = rateLimitInfo.limitRequests;
  const remainingTokens = rateLimitInfo.remainingTokens;

  if (hasRetryAfter) {
    const cooldown = rateLimitInfo.retryAfter > 60
      ? `${Math.ceil(rateLimitInfo.retryAfter / 60)}m`
      : `${rateLimitInfo.retryAfter}s`;

    return {
      label: `Groq cooldown ${cooldown}`,
      tone: 'bg-red-50 text-red-700 border-red-200'
    };
  }

  if (typeof remainingRequests === 'number') {
    const isLow = remainingRequests <= 3;
    const total = typeof limitRequests === 'number' ? `/${limitRequests}` : '';
    return {
      label: `Groq tries left ${remainingRequests}${total}`,
      tone: isLow ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }

  if (typeof remainingTokens === 'number') {
    return {
      label: `Groq tokens left ${remainingTokens}`,
      tone: remainingTokens <= 2000
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }

  return {
    label: 'Groq quota unknown',
    tone: 'bg-gray-50 text-gray-600 border-gray-200'
  };
};

const WELCOME_MESSAGE = {
  role: 'assistant',
  content: `👋 Hi! I'm your workflow assistant. I can help you:

- 📖 **Explain** what your workflow does
- 🔍 **Debug** errors and issues
- 💡 **Suggest** improvements and optimizations
- 🎯 **Recommend** nodes to add
- ⚡ **Optimize** performance

Ask me anything about your workflow!`,
  timestamp: new Date().toISOString()
};

const SUGGESTED_QUESTIONS = [
  "What does this workflow do?",
  "How can I improve this workflow?",
  "What issues do I need to fix?",
  "What nodes should I add?",
  "How can I make this faster?",
  "Explain the data flow"
];

const CompassChat = ({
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
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const inputRef = useRef(null);
  const isOllamaProvider = llmConfig?.provider === 'ollama';
  const hasConfiguredProvider = Boolean(llmConfig?.provider) && (isOllamaProvider || Boolean(llmConfig?.apiKey));

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 150;
      if (isAtBottom || messages[messages.length - 1]?.role === 'user') {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Fetch history
  const fetchHistory = useCallback(async () => {
    if (!workflowId) return;
    try {
      const { data } = await apiClient.client.get(`/api/compass/chat/${workflowId}/history`);
      setHistory(data.conversations || []);
    } catch (err) {
      console.error('Failed to fetch history', err);
    }
  }, [workflowId]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory, conversationId]);

  const loadConversation = async (id) => {
    try {
      setLoading(true);
      const { data } = await apiClient.client.get(`/api/compass/chat/conversation/${id}`);
      setMessages(data.messages || [WELCOME_MESSAGE]);
      setConversationId(id);
      setShowHistory(false);
      setFollowUpQuestions([]);
      setRateLimitInfo(null);
    } catch (err) {
      setError('Failed to load conversation');
    } finally {
      setLoading(false);
    }
  };

  const startNewConversation = () => {
    setMessages([WELCOME_MESSAGE]);
    setConversationId(null);
    setShowHistory(false);
    setFollowUpQuestions([]);
    setRateLimitInfo(null);
    setError(null);
  };

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Send message
  const sendMessage = useCallback(async (messageText) => {
    if (!messageText.trim() || loading) return;

    const userMessage = {
      role: 'user',
      content: messageText.trim(),
      timestamp: new Date().toISOString()
    };

    // Add user message immediately
    setMessages(prev => [...prev, userMessage]);

    // Create placeholder for assistant message
    const assistantMessage = {
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      referencedNodes: [],
      isStreaming: true
    };

    setMessages(prev => [...prev, assistantMessage]);
    setInputMessage('');
    setError(null);
    setLoading(true);
    setFollowUpQuestions([]);
    setRateLimitInfo(null);

    try {
      // Determine endpoint based on whether workflow is saved
      const endpoint = workflowId
        ? `${apiClient.client.defaults.baseURL}/api/compass/chat/${workflowId}`
        : `${apiClient.client.defaults.baseURL}/api/compass/chat`;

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

      // Add workflow data for unsaved workflows
      if (!workflowId) {
        payload.workflow = workflow;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}` // Ensure auth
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
          // Only flush content to the UI if buffer doesn't look like it could
          // be the start of the metadata marker (avoid splitting it across chunks)
          const markerPrefix = METADATA_MARKER.slice(0, -1); // '\n---METADATA---'
          const potentialMarkerStart = buffer.lastIndexOf('\n---');

          if (potentialMarkerStart === -1) {
            // No potential marker start in buffer - safe to flush all
            fullReply += buffer;
            buffer = '';
          } else {
            // Flush everything before the potential marker start, keep the rest buffered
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

      // Flush any remaining buffer content (no metadata marker found)
      if (buffer && !buffer.includes(METADATA_MARKER)) {
        fullReply += buffer;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1] = {
            ...newMessages[newMessages.length - 1],
            content: fullReply,
            isStreaming: false
          };
          return newMessages;
        });
      }

    } catch (err) {
      console.error('Chat error:', err);
      setError(err.message || 'Failed to send message');

      setMessages(prev => {
        const newMessages = prev.slice(0, -1);
        return [...newMessages, {
          role: 'assistant',
          content: `❌ Sorry, I encountered an error: ${err.message}
          
${!hasConfiguredProvider ? '\n💡 **Tip**: Configure an AI provider in Compass settings for more detailed assistance!' : ''}`,
          timestamp: new Date().toISOString()
        }];
      });
    } finally {
      setLoading(false);
    }
  }, [workflow, workflowId, conversationId, llmConfig, loading, hasConfiguredProvider]);

  // Handle form submit
  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(inputMessage);
  };

  // Handle suggested question click
  const handleSuggestedQuestion = (question) => {
    setInputMessage(question);
    inputRef.current?.focus();
  };

  // Handle follow-up question click
  const handleFollowUpQuestion = (question) => {
    sendMessage(question);
  };

  // Clear conversation
  const handleClearConversation = () => {
    if (window.confirm('Clear this conversation?')) {
      setMessages([WELCOME_MESSAGE]);
      setConversationId(null);
      setFollowUpQuestions([]);
      setError(null);
    }
  };

  // Handle node click from message
  const handleNodeClick = (nodeId) => {
    if (onNodeHighlight) {
      onNodeHighlight(nodeId);
    }
  };

  const hasMessages = messages.length > 1; // More than just welcome message
  const showSuggestions = !hasMessages && !loading;
  const groqBadge = llmConfig?.provider === 'groq' ? getGroqRateLimitBadge(rateLimitInfo) : null;

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-gray-100/50 bg-white/60 backdrop-blur-md flex-shrink-0 relative z-20 shadow-sm">
        <div className="flex items-center gap-2">
          <MessageSquare size={16} className="text-indigo-600" />
          <div className="relative">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-indigo-600 transition-colors"
            >
              <span>{conversationId ? 'Chat Session' : 'New Chat'}</span>
              <ChevronDown size={14} className={`text-gray-400 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
            </button>

            {/* History Dropdown */}
            {showHistory && (
              <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] border border-gray-100 py-2 z-50 max-h-80 overflow-y-auto filter drop-shadow-sm">
                <button
                  onClick={startNewConversation}
                  className="w-full text-left px-4 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 flex items-center gap-2"
                >
                  <Plus size={14} /> New Conversation
                </button>
                <div className="px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">Recent</div>
                {history.length > 0 ? (
                  history.map(conv => (
                    <button
                      key={conv.id}
                      onClick={() => loadConversation(conv.id)}
                      className={`w-full text-left px-4 py-2 text-xs hover:bg-gray-50 flex flex-col gap-1 ${conversationId === conv.id ? 'bg-indigo-50/50 text-indigo-700 font-medium' : 'text-gray-600'}`}
                    >
                      <span className="truncate w-full block">{conv.title}</span>
                      <span className="text-[10px] flex items-center gap-1 opacity-70">
                        <Clock size={10} /> {new Date(conv.updatedAt).toLocaleDateString()}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="px-4 py-3 text-xs text-gray-500 italic bg-gray-50/50 text-center rounded m-2">No previous chats.</div>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {llmConfig.apiKey && (
              <Sparkles size={12} className="text-indigo-500" title="AI-powered" />
            )}
            {groqBadge && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${groqBadge.tone}`}
                title={rateLimitInfo?.observedAt ? `Observed at ${new Date(rateLimitInfo.observedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Latest Groq rate-limit snapshot'}
              >
                {groqBadge.label}
              </span>
            )}
          </div>
        </div>
        {hasMessages && (
          <button
            onClick={handleClearConversation}
            className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-md transition-all active:scale-95"
            title="Clear and delete conversation"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Messages Area */}
      <div
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-gradient-to-b from-white to-gray-50/30"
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
          <div className="flex gap-2 items-center">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Loader2 size={14} className="text-white animate-spin" />
            </div>
            <div className="bg-gray-100 rounded-lg px-3 py-2">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        {/* Follow-up questions */}
        {followUpQuestions.length > 0 && !loading && (
          <div className="pt-2">
            <div className="text-[10px] text-gray-500 mb-2 flex items-center gap-1">
              <HelpCircle size={10} />
              <span>Suggested questions:</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {followUpQuestions.map((question, idx) => (
                <button
                  key={idx}
                  onClick={() => handleFollowUpQuestion(question)}
                  className="text-[10px] px-2 py-1 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 transition-colors"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Suggested questions (shown when no messages) */}
        {showSuggestions && (
          <div className="pt-2">
            <div className="text-xs text-gray-600 mb-2 font-medium">Try asking:</div>
            <div className="space-y-1">
              {SUGGESTED_QUESTIONS.map((question, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSuggestedQuestion(question)}
                  className="w-full text-left text-xs px-3 py-2 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-gray-700 flex items-center gap-2"
                >
                  <span className="text-indigo-500">→</span>
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error display */}
        {error && (
          <div className="flex items-start gap-2 p-2 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-red-700">{error}</div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 flex-shrink-0 bg-white/80 backdrop-blur-md border-t border-gray-100 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.05)] relative z-10 transition-all">
        <form onSubmit={handleSubmit} className="relative">
          <textarea
            ref={inputRef}
            value={inputMessage}
            onChange={(e) => {
              setInputMessage(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask about your workflow... (Shift+Enter for new line)"
            disabled={loading}
            rows={1}
            className="w-full pl-4 pr-12 py-3.5 text-xs font-medium border-2 border-gray-100 rounded-2xl focus:outline-none focus:border-indigo-300 focus:ring-4 focus:ring-indigo-500/10 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed resize-none overflow-y-auto min-h-[48px] bg-white transition-all shadow-inner block leading-relaxed"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || loading}
            className={`absolute right-2 bottom-2 p-2.5 rounded-xl transition-all duration-300 flex items-center justify-center shadow-sm ${!inputMessage.trim() || loading ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white hover:shadow-md hover:from-indigo-700 hover:to-indigo-600 transform hover:-translate-y-0.5 active:translate-y-0 active:scale-95'}`}
            title="Send message"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} className="ml-0.5" />
            )}
          </button>
        </form>

        {/* Hint */}
        {!llmConfig.apiKey && (
          <div className="mt-3 text-[10px] text-gray-500 font-medium flex items-center justify-center gap-1.5 bg-amber-50/50 py-1.5 rounded-lg border border-amber-100/50">
            <AlertCircle size={12} className="text-amber-500" />
            <span>Configure AI in settings for detailed assistance</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompassChat;
