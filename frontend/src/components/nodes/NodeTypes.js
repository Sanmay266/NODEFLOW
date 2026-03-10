/**
 * Node Type Definitions for ReactFlow
 * Maps backend node metadata to React components
 * Performance optimized with React.memo
 * 
 * IMPORTANT: Node action handlers (run, edit, duplicate, delete) are now provided
 * via NodeActionsContext to avoid issues with handlers being lost when ReactFlow
 * updates nodes internally.
 */

import React, { useState } from 'react';
import { Handle, Position } from 'reactflow';
import {
  Webhook,
  Play,
  Clock,
  Mail,
  Globe,
  MessageCircle,
  Phone,
  Merge,
  GitBranch,
  Shuffle,
  RotateCw,
  Pause,
  Zap,
  CheckCircle2,
  Loader2,
  Pencil,
  Trash2,
  Copy,
  XCircle,
  Table2,
  HardDrive,
  Calendar,
  Code,
  Settings,
  Scissors,
  ClipboardList,
  XOctagon,
  RefreshCcw,
  FileText,
  Type,
  Camera,
  Database,
  Cloud
} from 'lucide-react';
import { getNodeLogo } from './NodeLogos';
import { getPortConfig, getPortStyle, PORT_TYPES } from './NodePortConfig';
import { useNodeActions } from '../../contexts/NodeActionsContext';

// Icon mapping for different node types (Lucide icons as fallback)
const NODE_ICONS = {
  'webhook-trigger': Webhook,
  'manual-trigger': Play,
  'schedule-trigger': Clock,
  'email-trigger': Mail,
  'http-request': Globe,
  'telegram': MessageCircle,
  'whatsapp': Phone,
  'merge': Merge,
  'if-else': GitBranch,
  'switch': Shuffle,
  'loop': RotateCw,
  'wait': Pause,
  // Google Apps (will use logos if available)
  'google-sheets': Table2,
  'gmail': Mail,
  'google-drive': HardDrive,
  'google-calendar': Calendar,
  // Other integrations
  'slack': MessageCircle,
  'discord': MessageCircle,
  'github': GitBranch,
  'gitlab': GitBranch,
  'linear': ClipboardList,
  'airtable': Table2,
  'notion': Globe,
  'database': HardDrive,
  // Processors
  'json-transform': RotateCw,
  'code': Code,
  'set': Settings,
  'split': Scissors,
  'aggregate': Merge,
  // New Nodes
  'jira': ClipboardList,
  'stop': XOctagon,
  'retry': RefreshCcw,
  'csv-parser': FileText,
  'date-time': Clock,
  'text-transform': Type,
  'instagram': Camera,
  'postgres': Database,
  'postgres': Database,
  'aws-s3': Cloud
};

// Category configurations with Tailwind classes
const CATEGORY_STYLES = {
  triggers: {
    accent: 'bg-emerald-500',
    text: 'text-emerald-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200'
  },
  actions: {
    accent: 'bg-blue-500',
    text: 'text-blue-600',
    bg: 'bg-blue-50',
    border: 'border-blue-200'
  },
  processors: {
    accent: 'bg-amber-500',
    text: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-200'
  },
  'flow-control': {
    accent: 'bg-violet-500',
    text: 'text-violet-600',
    bg: 'bg-violet-50',
    border: 'border-violet-200'
  },
  messaging: {
    accent: 'bg-orange-500',
    text: 'text-orange-600',
    bg: 'bg-orange-50',
    border: 'border-orange-200'
  },
  integrations: {
    accent: 'bg-green-500',
    text: 'text-green-600',
    bg: 'bg-green-50',
    border: 'border-green-200'
  },
  utilities: {
    accent: 'bg-slate-500',
    text: 'text-slate-600',
    bg: 'bg-slate-50',
    border: 'border-slate-200'
  }
};

// Helper to get dynamic description based on config
const getDynamicDescription = (type, config) => {
  if (!config) return null;

  switch (type) {
    case 'webhook-trigger':
      return config.method ? `${config.method} ${config.path || '/'}` : null;
    case 'schedule-trigger':
      return config.cronExpression || null;
    case 'email-trigger':
    case 'email-action':
      return config.to ? `To: ${config.to}` : null;
    case 'http-request':
      return config.url ? `${config.method || 'GET'} ${config.url}` : null;
    case 'telegram':
      return config.chatId ? `Chat: ${config.chatId}` : null;
    case 'if-else':
      return config.condition ? `If ${config.condition}` : null;
    case 'wait':
      return config.duration ? `${config.duration} ${config.unit || 'ms'}` : null;
    // Google Apps
    case 'google-sheets':
      return config.operation ? `${config.operation}: ${config.sheetName || 'Sheet1'}` : null;
    case 'gmail':
      return config.operation === 'send' && config.to ? `Send to: ${config.to}` :
        config.operation ? config.operation : null;
    case 'google-drive':
      return config.operation || null;
    case 'google-calendar':
      return config.operation === 'create' && config.summary ? `Create: ${config.summary}` :
        config.operation || null;
    default:
      return null;
  }
};

// Helper to get node IO using smart port configuration
const getNodeIO = (nodeType) => {
  return getPortConfig(nodeType);
};

// Export DEFAULT_NODE_IO for backward compatibility
// This is now generated from NodePortConfig
export { DEFAULT_NODE_IO } from './NodePortConfig';

// Status configuration for visual feedback
const STATUS_CONFIG = {
  idle: {
    border: '',
    bg: '',
    glow: '',
    icon: null,
    iconBg: '',
    iconColor: ''
  },
  running: {
    border: 'border-blue-400',
    bg: 'bg-blue-50/30',
    glow: 'shadow-lg shadow-blue-500/20 ring-2 ring-blue-400/50',
    icon: Loader2,
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
    animate: 'animate-spin'
  },
  success: {
    border: 'border-green-400',
    bg: 'bg-green-50/30',
    glow: 'shadow-lg shadow-green-500/20',
    icon: CheckCircle2,
    iconBg: 'bg-green-100',
    iconColor: 'text-green-600',
    animate: ''
  },
  error: {
    border: 'border-red-400',
    bg: 'bg-red-50/30',
    glow: 'shadow-lg shadow-red-500/20',
    icon: XCircle,
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
    animate: ''
  },
  warning: {
    border: 'border-amber-400',
    bg: 'bg-amber-50/30',
    glow: 'shadow-lg shadow-amber-500/20',
    icon: XCircle,
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-600',
    animate: ''
  }
};

// Format execution time
const formatExecutionTime = (ms) => {
  if (!ms) return null;
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

// Base Node Component (memoized for performance)
const BaseNodeComponent = React.memo(({ data, selected, type, id }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [hoveredHandle, setHoveredHandle] = useState(null);

  // Debounce hover state to prevent rapid re-renders
  const hoverTimeoutRef = React.useRef(null);
  const handleMouseEnter = React.useCallback(() => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsHovered(true);
  }, []);
  const handleMouseLeave = React.useCallback(() => {
    // Small delay before hiding to prevent flickering
    hoverTimeoutRef.current = setTimeout(() => setIsHovered(false), 50);
  }, []);

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  // Get action handlers from context (more reliable than data props)
  const nodeActions = useNodeActions();

  // Try to get logo first, fallback to Lucide icon
  const Icon = NODE_ICONS[type] || Zap;
  const logo = getNodeLogo(type, 20, Icon);

  const category = data?.category || 'utilities';
  const styles = CATEGORY_STYLES[category] || CATEGORY_STYLES.utilities;
  const status = data?.status || 'idle';
  const executionTime = data?.executionTime;
  const errorMessage = data?.error;
  const outputCount = data?.outputCount;

  // Action handlers - prefer context, fallback to data props for backward compatibility
  const onRunNode = nodeActions?.onRunNode || data?.onRunNode;
  const onEditNode = nodeActions?.onEditNode || data?.onEditNode;
  const onDuplicateNode = nodeActions?.onDuplicateNode || data?.onDuplicateNode;
  const onDeleteNode = nodeActions?.onDeleteNode || data?.onDeleteNode;
  const onAddNodeFromHandle = nodeActions?.onAddNodeFromHandle || data?.onAddNodeFromHandle;

  // Track which output handles have connections
  const connectedOutputs = data?.connectedOutputs || [];

  // Handle run node click
  const handleRunNode = async (e) => {
    e.stopPropagation();
    e.preventDefault();

    console.log('[NodeTypes] Run button clicked for node:', id, 'Handler available:', !!onRunNode);

    if (onRunNode && !isRunning) {
      setIsRunning(true);
      try {
        await onRunNode(id);
      } catch (err) {
        console.error('Run node error:', err);
      } finally {
        setIsRunning(false);
      }
    } else if (!onRunNode) {
      console.warn('No onRunNode handler available for node:', id);
    }
  };

  // Handle edit node click
  const handleEditNode = (e) => {
    e.stopPropagation();
    e.preventDefault();

    console.log('[NodeTypes] Edit button clicked for node:', id, 'Handler available:', !!onEditNode);

    if (onEditNode) {
      onEditNode(id);
    } else {
      console.warn('No onEditNode handler available for node:', id);
    }
  };

  // Handle duplicate node click
  const handleDuplicateNode = (e) => {
    e.stopPropagation();
    e.preventDefault();

    console.log('[NodeTypes] Duplicate button clicked for node:', id, 'Handler available:', !!onDuplicateNode);

    if (onDuplicateNode) {
      onDuplicateNode(id);
    } else {
      console.warn('No onDuplicateNode handler available for node:', id);
    }
  };

  // Handle delete node click
  const handleDeleteNode = (e) => {
    e.stopPropagation();
    e.preventDefault();

    console.log('[NodeTypes] Delete button clicked for node:', id, 'Handler available:', !!onDeleteNode);

    if (onDeleteNode) {
      onDeleteNode(id);
    } else {
      console.warn('No onDeleteNode handler available for node:', id);
    }
  };

  // Get status configuration
  const statusConfig = STATUS_CONFIG[status] || STATUS_CONFIG.idle;
  const StatusIcon = statusConfig.icon;

  // Get default IO for this node type, fallback to default
  const defaultIO = getNodeIO(type);
  const inputs = data?.inputs?.length > 0 ? data.inputs : defaultIO.inputs;
  const outputs = data?.outputs?.length > 0 ? data.outputs : defaultIO.outputs;
  const hasInputs = inputs.length > 0;
  const hasOutputs = outputs.length > 0;

  // Dynamic description logic
  const dynamicDesc = getDynamicDescription(type, data.config);
  const displayDescription = dynamicDesc || data.description;

  return (
    <div
      className={`
        relative group w-[200px]
        rounded-xl bg-white border-2
        ${selected
          ? 'border-blue-500 shadow-lg shadow-blue-500/20'
          : statusConfig.border || 'border-gray-200'
        }
        ${!selected && 'hover:shadow-md'}
        ${statusConfig.bg} ${statusConfig.glow}
      `}
      style={{
        borderRadius: '12px',
        outline: 'none',
        transition: 'none', // Disable transitions to prevent glitching
        transform: 'translateZ(0)', // Force GPU layer to prevent twitching
        willChange: 'auto' // Let browser optimize
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Running indicator - animated border */}
      {status === 'running' && (
        <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-400 via-indigo-500 to-blue-400 opacity-20 animate-shimmer"
            style={{ backgroundSize: '200% 100%' }} />
        </div>
      )}

      {/* Top Accent Line - changes color based on status */}
      <div className={`absolute top-0 left-3 right-3 h-0.5 rounded-b-full transition-colors duration-300 ${status === 'running' ? 'bg-blue-500' :
        status === 'success' ? 'bg-green-500' :
          status === 'error' ? 'bg-red-500' :
            styles.accent
        } opacity-80`} />

      {/* Input Handles */}
      {hasInputs && inputs.map((input, index) => {
        const portStyle = getPortStyle(input.type || PORT_TYPES.MAIN);
        return (
          <div key={`input-wrapper-${index}`} className="absolute -left-2" style={{ top: inputs.length === 1 ? '50%' : `${((index + 1) / (inputs.length + 1)) * 100}%` }}>
            <Handle
              type="target"
              position={Position.Left}
              id={input.id || `input-${index}`}
              style={{
                background: portStyle.background,
                borderColor: portStyle.border,
                borderWidth: '2px'
              }}
              className={`
                !w-2.5 !h-2.5 transition-all
                !relative !transform-none !left-0 !top-0
              `}
            />
            {/* Handle Label on Hover */}
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[9px] font-medium text-gray-700 bg-white px-1.5 py-0.5 rounded border border-gray-200 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-sm z-10">
              {input.name}
            </span>
          </div>
        );
      })}

      <div className="p-3">
        {/* Header - Compact */}
        <div className="flex items-center gap-2 mb-2">
          <div className={`p-1.5 rounded-lg ${styles.bg} ${styles.text} flex items-center justify-center`}>
            {logo ? (
              <div className="flex items-center justify-center">
                {logo}
              </div>
            ) : (
              <Icon size={16} strokeWidth={2} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 text-xs leading-tight truncate">
              {data.name || type}
            </h3>
          </div>

          {/* Status Indicator */}
          {status !== 'idle' && StatusIcon && (
            <div className={`
              flex items-center justify-center w-5 h-5 rounded-md transition-all duration-300
              ${statusConfig.iconBg} ${statusConfig.iconColor}
            `}>
              <StatusIcon size={12} className={statusConfig.animate} />
            </div>
          )}
        </div>

        {/* Body / Content - Compact */}
        {displayDescription && (
          <div className={`rounded-md p-1.5 transition-colors duration-300 ${status === 'error' ? 'bg-red-50' :
            status === 'success' ? 'bg-green-50' :
              'bg-gray-50/80'
            }`}>
            <p className={`text-[10px] font-medium line-clamp-1 leading-tight ${status === 'error' ? 'text-red-600' :
              status === 'success' ? 'text-green-600' :
                'text-gray-500'
              }`}>
              {displayDescription}
            </p>
          </div>
        )}

        {/* Execution Info Bar - Compact */}
        {(status === 'success' || status === 'error' || status === 'running') && (
          <div className={`flex items-center justify-between px-2 py-1 rounded-md text-[9px] font-medium mt-1.5 ${status === 'running' ? 'bg-blue-100/50 text-blue-700' :
            status === 'success' ? 'bg-green-100/50 text-green-700' :
              'bg-red-100/50 text-red-700'
            }`}>
            <div className="flex items-center gap-1">
              {status === 'running' && (
                <>
                  <div className="w-1 h-1 bg-blue-500 rounded-full animate-pulse" />
                  <span>Running</span>
                </>
              )}
              {status === 'success' && (
                <>
                  <CheckCircle2 size={10} />
                  <span>Success</span>
                </>
              )}
              {status === 'error' && (
                <>
                  <XCircle size={10} />
                  <span>Failed</span>
                </>
              )}
            </div>

            {/* Execution time */}
            {executionTime && (
              <span className="opacity-75">{formatExecutionTime(executionTime)}</span>
            )}

            {/* Output count for success */}
            {status === 'success' && outputCount !== undefined && (
              <span className="opacity-75">{outputCount} item{outputCount !== 1 ? 's' : ''}</span>
            )}
          </div>
        )}

        {/* Error Message Tooltip */}
        {status === 'error' && errorMessage && (
          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-[10px] text-red-600 line-clamp-2" title={errorMessage}>
              {errorMessage}
            </p>
          </div>
        )}
      </div>

      {/* Output Handles */}
      {hasOutputs && outputs.map((output, index) => {
        const portStyle = getPortStyle(output.type || PORT_TYPES.MAIN);
        const isErrorPort = output.type === PORT_TYPES.ERROR;
        const isConditionalPort = output.type === PORT_TYPES.CONDITIONAL;
        const handleId = output.id || `output-${index}`;
        const hasConnection = connectedOutputs.includes(handleId);
        const isHandleHovered = hoveredHandle === handleId;

        return (
          <div
            key={`output-wrapper-${index}`}
            className="absolute -right-2"
            style={{ top: outputs.length === 1 ? '50%' : `${((index + 1) / (outputs.length + 1)) * 100}%` }}
            onMouseEnter={() => setHoveredHandle(handleId)}
            onMouseLeave={() => setHoveredHandle(null)}
          >
            <Handle
              type="source"
              position={Position.Right}
              id={handleId}
              style={{
                background: portStyle.background,
                borderColor: portStyle.border,
                borderWidth: '2px'
              }}
              className={`
                !w-2.5 !h-2.5 transition-all
                !relative !transform-none !left-0 !top-0
              `}
            />

            {/* Handle Label - Always show for error/conditional ports */}
            <span className={`
              absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-medium 
              ${isErrorPort ? 'text-red-700 bg-red-50 border-red-200' :
                isConditionalPort ? 'text-blue-700 bg-blue-50 border-blue-200' :
                  'text-gray-700 bg-white border-gray-200'}
              px-1.5 py-0.5 rounded border
              ${isErrorPort || isConditionalPort ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}
              transition-opacity whitespace-nowrap pointer-events-none shadow-sm z-10
            `}>
              {output.name}
            </span>

            {/* n8n-style + Button for unconnected outputs */}
            {!hasConnection && onAddNodeFromHandle && (isHandleHovered || isHovered) && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onAddNodeFromHandle(id, handleId);
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center z-20 hover:scale-110"
                title="Add connected node"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M6 2V10M2 6H10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
        );
      })}

      {/* Hover extension area - invisible area above node to keep toolbar visible */}
      <div
        className="absolute -top-10 left-0 right-0 h-10 pointer-events-auto nodrag"
        onMouseEnter={handleMouseEnter}
      />

      {/* Action Bar (Visible on Hover/Selected) */}
      <div
        className={`
          absolute -top-8 left-1/2 -translate-x-1/2 
          flex items-center gap-0.5 p-0.5 rounded-full bg-white shadow-md border border-gray-100
          transition-opacity duration-150 origin-bottom nodrag nopan
          ${(isHovered || selected) ? 'opacity-100' : 'opacity-0 pointer-events-none'}
        `}
        style={{
          zIndex: 9999,
          pointerEvents: (isHovered || selected) ? 'auto' : 'none', // Only allow clicks when visible
          transform: 'translateX(-50%) translateZ(0)' // GPU acceleration
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          type="button"
          className={`p-1 rounded-full transition-colors nodrag nopan ${isRunning
            ? 'bg-blue-100 text-blue-600 cursor-wait'
            : 'hover:bg-blue-50 text-gray-400 hover:text-blue-600 cursor-pointer'
            }`}
          title={isRunning ? 'Running...' : 'Run Node'}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={handleRunNode}
          disabled={isRunning}
          style={{ pointerEvents: 'auto' }}
        >
          {isRunning ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
        </button>
        <button
          type="button"
          className="p-1 rounded-full transition-colors hover:bg-blue-50 text-gray-400 hover:text-blue-600 cursor-pointer nodrag nopan"
          title="Edit Node"
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={handleEditNode}
          style={{ pointerEvents: 'auto' }}
        >
          <Pencil size={12} />
        </button>
        <button
          type="button"
          className="p-1 rounded-full transition-colors hover:bg-blue-50 text-gray-400 hover:text-blue-600 cursor-pointer nodrag nopan"
          title="Duplicate Node"
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={handleDuplicateNode}
          style={{ pointerEvents: 'auto' }}
        >
          <Copy size={12} />
        </button>
        <div className="w-px h-2.5 bg-gray-200" />
        <button
          type="button"
          className="p-1 rounded-full transition-colors hover:bg-red-50 text-gray-400 hover:text-red-600 cursor-pointer nodrag nopan"
          title="Delete Node"
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={handleDeleteNode}
          style={{ pointerEvents: 'auto' }}
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison for memo - return false to re-render, true to skip
  // CRITICAL: Always re-render when 'selected' changes - this is what happens on click!
  if (prevProps.selected !== nextProps.selected) {
    return false; // Re-render - selection state changed
  }

  // Re-render if id changes (different node)
  if (prevProps.id !== nextProps.id) {
    return false;
  }

  // Re-render if type changes
  if (prevProps.type !== nextProps.type) {
    return false;
  }

  // Re-render if any important data props change
  if (
    prevProps.data?.status !== nextProps.data?.status ||
    prevProps.data?.name !== nextProps.data?.name ||
    prevProps.data?.executionTime !== nextProps.data?.executionTime ||
    prevProps.data?.outputCount !== nextProps.data?.outputCount ||
    prevProps.data?.error !== nextProps.data?.error ||
    prevProps.data?.category !== nextProps.data?.category
  ) {
    return false;
  }

  // FIXED: Deep compare config object instead of reference comparison
  // This prevents unnecessary re-renders when config object is recreated with same values
  const prevConfig = prevProps.data?.config;
  const nextConfig = nextProps.data?.config;
  if (prevConfig !== nextConfig) {
    // If both are objects, do a shallow comparison of their keys/values
    if (prevConfig && nextConfig && typeof prevConfig === 'object' && typeof nextConfig === 'object') {
      const prevKeys = Object.keys(prevConfig);
      const nextKeys = Object.keys(nextConfig);
      if (prevKeys.length !== nextKeys.length) {
        return false;
      }
      for (const key of prevKeys) {
        if (prevConfig[key] !== nextConfig[key]) {
          return false;
        }
      }
    } else if (prevConfig !== nextConfig) {
      return false;
    }
  }

  // Re-render if connectedOutputs changed
  const prevConnected = prevProps.data?.connectedOutputs || [];
  const nextConnected = nextProps.data?.connectedOutputs || [];
  if (prevConnected.length !== nextConnected.length ||
    prevConnected.some((v, i) => v !== nextConnected[i])) {
    return false;
  }

  // Skip re-render - props are equal
  return true;
});

// Specific Node Components
const WebhookTriggerNode = (props) => (
  <BaseNodeComponent {...props} type="webhook-trigger" />
);

const ManualTriggerNode = (props) => (
  <BaseNodeComponent {...props} type="manual-trigger" />
);

const ScheduleTriggerNode = (props) => (
  <BaseNodeComponent {...props} type="schedule-trigger" />
);

const EmailTriggerNode = (props) => (
  <BaseNodeComponent {...props} type="email-trigger" />
);

const HttpRequestNode = (props) => (
  <BaseNodeComponent {...props} type="http-request" />
);

const TelegramNode = (props) => (
  <BaseNodeComponent {...props} type="telegram" />
);

const WhatsAppNode = (props) => (
  <BaseNodeComponent {...props} type="whatsapp" />
);

const MergeNode = (props) => (
  <BaseNodeComponent {...props} type="merge" />
);

const IfElseNode = (props) => (
  <BaseNodeComponent {...props} type="if-else" />
);

const SwitchNode = (props) => (
  <BaseNodeComponent {...props} type="switch" />
);

const LoopNode = (props) => (
  <BaseNodeComponent {...props} type="loop" />
);

const WaitNode = (props) => (
  <BaseNodeComponent {...props} type="wait" />
);

// Google Apps Nodes
const GoogleSheetsNode = (props) => (
  <BaseNodeComponent {...props} type="google-sheets" />
);

const GmailNode = (props) => (
  <BaseNodeComponent {...props} type="gmail" />
);

const GoogleDriveNode = (props) => (
  <BaseNodeComponent {...props} type="google-drive" />
);

const GoogleCalendarNode = (props) => (
  <BaseNodeComponent {...props} type="google-calendar" />
);

// Messaging Nodes
const SlackNode = (props) => (
  <BaseNodeComponent {...props} type="slack" />
);

const DiscordNode = (props) => (
  <BaseNodeComponent {...props} type="discord" />
);

// Integration Nodes
const AirtableNode = (props) => (
  <BaseNodeComponent {...props} type="airtable" />
);

const NotionNode = (props) => (
  <BaseNodeComponent {...props} type="notion" />
);

const GitHubNode = (props) => (
  <BaseNodeComponent {...props} type="github" />
);

// Processor Nodes
const JsonTransformNode = (props) => (
  <BaseNodeComponent {...props} type="json-transform" />
);

const CodeNode = (props) => (
  <BaseNodeComponent {...props} type="code" />
);

const SetNode = (props) => (
  <BaseNodeComponent {...props} type="set" />
);

const FilterNode = (props) => (
  <BaseNodeComponent {...props} type="filter" />
);

const SplitNode = (props) => (
  <BaseNodeComponent {...props} type="split" />
);

const AggregateNode = (props) => (
  <BaseNodeComponent {...props} type="aggregate" />
);

// New Nodes
const JiraNode = (props) => (
  <BaseNodeComponent {...props} type="jira" />
);

const StopNode = (props) => (
  <BaseNodeComponent {...props} type="stop" />
);

const RetryNode = (props) => (
  <BaseNodeComponent {...props} type="retry" />
);

const CsvParserNode = (props) => (
  <BaseNodeComponent {...props} type="csv-parser" />
);

const DateTimeNode = (props) => (
  <BaseNodeComponent {...props} type="date-time" />
);

const TextTransformNode = (props) => (
  <BaseNodeComponent {...props} type="text-transform" />
);

const InstagramNode = (props) => (
  <BaseNodeComponent {...props} type="instagram" />
);

const PostgresNode = (props) => (
  <BaseNodeComponent {...props} type="postgres" />
);

const S3Node = (props) => (
  <BaseNodeComponent {...props} type="aws-s3" />
);

// Generic node component factory for dynamic node types
const createGenericNode = (nodeType) => (props) => (
  <BaseNodeComponent {...props} type={nodeType} />
);

// Pre-defined node types for ReactFlow
const predefinedNodeTypes = {
  'webhook-trigger': WebhookTriggerNode,
  'manual-trigger': ManualTriggerNode,
  'schedule-trigger': ScheduleTriggerNode,
  'email-trigger': EmailTriggerNode,
  'http-request': HttpRequestNode,
  'telegram': TelegramNode,
  'whatsapp': WhatsAppNode,
  'merge': MergeNode,
  'if-else': IfElseNode,
  'switch': SwitchNode,
  'loop': LoopNode,
  'wait': WaitNode,
  // Google Apps
  'google-sheets': GoogleSheetsNode,
  'gmail': GmailNode,
  'google-drive': GoogleDriveNode,
  'google-calendar': GoogleCalendarNode,
  // Messaging
  'slack': SlackNode,
  'discord': DiscordNode,
  // Integrations
  'airtable': AirtableNode,
  'notion': NotionNode,
  'github': GitHubNode,
  // Processors
  'json-transform': JsonTransformNode,
  'code': CodeNode,
  'set': SetNode,
  'filter': FilterNode,
  'split': SplitNode,
  'aggregate': AggregateNode,
  // New Nodes
  'jira': JiraNode,
  'stop': StopNode,
  'retry': RetryNode,
  'csv-parser': CsvParserNode,
  'date-time': DateTimeNode,
  'text-transform': TextTransformNode,
  'instagram': InstagramNode,
  'postgres': PostgresNode,
  'aws-s3': S3Node
};

// Dynamic node types proxy - automatically creates components for unknown node types
const IGNORED_PROPS = new Set([
  'then', 'catch', 'finally',
  '$$typeof', 'prototype', 'isReactComponent', 'current',
  'toJSON', 'toString', 'valueOf', 'constructor', '__esModule',
  'name', 'length', 'call', 'apply', 'bind',
  'map', 'filter', 'reduce', 'forEach', 'keys', 'values', 'entries'
]);

export const nodeTypes = new Proxy(predefinedNodeTypes, {
  get(target, prop) {
    if (prop in target) {
      return target[prop];
    }
    // For any unknown node type, create a generic component on-the-fly
    if (typeof prop === 'string' && !IGNORED_PROPS.has(prop)) {
      const GenericNode = createGenericNode(prop);
      target[prop] = GenericNode; // Cache it for future use
      return GenericNode;
    }
    return undefined;
  }
});

// Export utilities
export { NODE_ICONS, CATEGORY_STYLES, getNodeIO, createGenericNode };
