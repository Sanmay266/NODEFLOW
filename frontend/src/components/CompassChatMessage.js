/**
 * Compass Chat Message Component
 * 
 * Displays individual chat messages with:
 * - User/Assistant styling
 * - Markdown rendering
 * - Code block highlighting
 * - Clickable node references
 * - Timestamps
 */

import { useState } from 'react';
import { User, Sparkles, Copy, Check, ThumbsUp, ThumbsDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const CompassChatMessage = ({
  message,
  onNodeClick,
  referencedNodes = []
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const isUser = message.role === 'user';

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyMessage = (content) => {
    navigator.clipboard.writeText(content);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2000);
  };

  // Parse node references and make them clickable
  const renderContent = (content) => {
    if (!content) return null;
    // Preprocess: convert standalone [NodeName] to markdown links [NodeName](#node-NodeName)
    // so ReactMarkdown will parse them as 'a' tags.
    // Negative lookahead (?!\() ensures we don't break existing [Text](url) links.
    const processedContent = content.replace(/\[([^\]]+)\](?!\()/g, '[$1](#node-$1)');
    return (
      <ReactMarkdown
        components={{

          // Custom code block rendering
          code({ node, inline, className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            const codeString = String(children).replace(/\n$/, '');

            return !inline && match ? (
              <div className="relative group my-3">
                <button
                  onClick={() => handleCopyCode(codeString)}
                  className="absolute right-3 top-3 p-2 bg-gray-700 hover:bg-gray-600 rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-md z-10"
                  title="Copy code"
                >
                  {copiedCode ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-gray-300" />}
                </button>
                <SyntaxHighlighter
                  style={vscDarkPlus}
                  language={match[1]}
                  PreTag="div"
                  className="text-xs rounded-xl shadow-inner"
                  {...props}
                >
                  {codeString}
                </SyntaxHighlighter>
              </div>
            ) : (
              <code className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md text-xs font-mono font-semibold border border-blue-200" {...props}>
                {children}
              </code>
            );
          },
          // Custom link rendering for node references
          a({ node, children, href, ...props }) {
            // Check if this is a node reference (format: #node-)
            const isNodeRef = href?.startsWith('#node-');

            if (isNodeRef && onNodeClick) {
              const nodeName = String(children);
              return (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    // Prefer actual node ID from metadata if available
                    const nodeId = referencedNodes && referencedNodes.length > 0 ? referencedNodes[0] : href.replace('#node-', '');
                    if (nodeId) onNodeClick(nodeId);
                  }}
                  className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer inline-flex items-center gap-1 bg-indigo-50/80 px-2 py-0.5 rounded-md border border-indigo-200 transition-all hover:bg-indigo-100 hover:shadow-sm hover:-translate-y-0.5"
                  title="Click to highlight node on canvas"
                >
                  {nodeName}
                </button>
              );
            }

            return (
              <a href={href} className="text-blue-600 hover:text-blue-800 hover:underline font-medium" target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            );
          },
          // Custom paragraph rendering
          p({ children }) {
            return <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>;
          },
          // Custom list rendering
          ul({ children }) {
            return <ul className="list-disc list-outside mb-3 ml-4 space-y-1">{children}</ul>;
          },
          ol({ children }) {
            return <ol className="list-decimal list-outside mb-3 ml-4 space-y-1">{children}</ol>;
          },
          li({ children }) {
            return <li className="pl-1 text-gray-700">{children}</li>;
          },
          // Custom table rendering
          table({ children }) {
            return <div className="overflow-x-auto my-3 scrollbar-thin"><table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">{children}</table></div>;
          },
          thead({ children }) {
            return <thead className="bg-gray-50">{children}</thead>;
          },
          tbody({ children }) {
            return <tbody className="bg-white divide-y divide-gray-200">{children}</tbody>;
          },
          tr({ children }) {
            return <tr className="hover:bg-gray-50 transition-colors">{children}</tr>;
          },
          th({ children }) {
            return <th className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">{children}</th>;
          },
          td({ children }) {
            return <td className="px-3 py-2 text-sm text-gray-600 border-t border-gray-100 whitespace-nowrap">{children}</td>;
          },
          // Custom heading rendering
          h1({ children }) {
            return <h1 className="text-base font-bold mb-3 text-gray-900">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="text-sm font-bold mb-2.5 text-gray-900">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="text-sm font-semibold mb-2 text-gray-800">{children}</h3>;
          },
          // Custom blockquote rendering
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-blue-400 bg-blue-50 pl-4 py-2 my-3 text-gray-700 italic rounded-r-lg">
                {children}
              </blockquote>
            );
          },
          // Custom strong/bold rendering
          strong({ children }) {
            return <strong className="font-bold text-gray-900">{children}</strong>;
          }
        }}
      >
        {processedContent}
      </ReactMarkdown>
    );
  };

  return (
    <div className={`flex gap-4 mb-6 animate-message-in ${isUser ? 'justify-end' : 'justify-start'} w-full`}>
      {/* Avatar */}
      {!isUser && (
        <div className="flex-shrink-0 w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-sm border border-blue-400 relative overflow-hidden mt-1">
          <Sparkles size={20} className="text-white relative z-10" />
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-transparent animate-shimmer" />
        </div>
      )}

      {/* Message Content */}
      <div className={`max-w-[85%] ${isUser ? 'order-first' : ''} group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`px-5 py-4 shadow-sm ${isUser
            ? 'bg-blue-600 text-white rounded-2xl rounded-tr-md'
            : 'bg-white text-gray-800 border border-gray-100 rounded-2xl rounded-tl-md'
            }`}
        >
          <div className={`text-[15px] leading-[1.7] ${isUser ? 'text-white' : 'text-gray-800'}`}>
            {isUser ? (
              <p className="font-medium whitespace-pre-wrap">{message.content}</p>
            ) : (
              <div className="relative">
                {renderContent(message.content || '')}
                {message.isStreaming && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 bg-indigo-400 animate-pulse align-middle rounded-sm"></span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions & Timestamp */}
        <div className={`flex items-center gap-3 mt-1.5 px-1 ${isUser ? 'justify-end' : 'justify-start'}`}>
          {message.timestamp && (
            <span className="text-[10px] text-gray-400 font-medium">
              {new Date(message.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          )}

          {/* Feedback & Actions (only for assistant messages) */}
          {!isUser && !message.isStreaming && (
            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-green-600 transition-colors" title="Helpful" onClick={() => { }}>
                <ThumbsUp size={12} />
              </button>
              <button className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-red-500 transition-colors" title="Not helpful" onClick={() => { }}>
                <ThumbsDown size={12} />
              </button>
              <div className="w-px h-3 bg-gray-200 mx-0.5"></div>
              <button
                className="p-1 hover:bg-gray-100 rounded text-gray-400 transition-colors flex items-center gap-1"
                title="Copy entire message"
                onClick={() => handleCopyMessage(message.content)}
              >
                {copiedMessage ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* User Avatar */}
      {isUser && (
        <div className="flex-shrink-0 w-10 h-10 rounded-2xl bg-gray-100 flex items-center justify-center shadow-sm border border-gray-200 mt-1">
          <User size={20} className="text-gray-600" />
        </div>
      )}
    </div>
  );
};

export default CompassChatMessage;
