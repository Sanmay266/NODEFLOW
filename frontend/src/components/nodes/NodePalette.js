/**
 * Node Palette Component
 * Minimalist design with improved search and filtering
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  X,
  ChevronDown,
  Plus,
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
  Table2,
  HardDrive,
  Calendar,
  Code,
  Filter,
  Settings,
  Scissors,
  Zap,
  Database,
  Send,
  ClipboardList,
  XOctagon,
  RefreshCcw,
  Camera
} from 'lucide-react';
import { getNodeLogo } from './NodeLogos';
import { SkeletonNodePalette } from '../ui/Skeleton';

// Icon mapping
const NODE_ICONS = {
  'webhook-trigger': Webhook,
  'manual-trigger': Play,
  'schedule-trigger': Clock,
  'email-trigger': Mail,
  'http-request': Globe,
  'telegram': Send,
  'whatsapp': Phone,
  'merge': Merge,
  'if-else': GitBranch,
  'switch': Shuffle,
  'loop': RotateCw,
  'wait': Pause,
  'google-sheets': Table2,
  'gmail': Mail,
  'google-drive': HardDrive,
  'google-calendar': Calendar,
  'google-search': Search,
  'linkedin': Globe,
  'hubspot': Database,
  'stripe': Database,
  'slack': MessageCircle,
  'discord': MessageCircle,
  'github': GitBranch,
  'gitlab': GitBranch,
  'linear': ClipboardList,
  'airtable': Table2,
  'notion': Database,
  'database': Database,
  'instagram': Camera,
  'json-transform': RotateCw,
  'code': Code,
  'set': Settings,
  'filter': Filter,
  'split': Scissors,
  'aggregate': Merge,
  'jira': ClipboardList,
  'stop': XOctagon,
  'retry': RefreshCcw
};

// Simplified category config - minimalist colors, enforcing display order
const CATEGORY_CONFIG = {
  triggers: { name: 'Triggers', icon: Zap },
  actions: { name: 'Actions', icon: Globe },
  integrations: { name: 'Integrations', icon: Database },
  messaging: { name: 'Messaging', icon: Send },
  processors: { name: 'Data', icon: Code },
  'flow-control': { name: 'Flow', icon: GitBranch },
  utilities: { name: 'Utilities', icon: Settings }
};

const NodePalette = ({ onNodeAdd, onClose, style = {} }) => {
  const [nodeCategories, setNodeCategories] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNodeMetadata();
    // Expand all categories by default
    setExpandedCategories({
      triggers: true,
      integrations: true,
      actions: true,
      processors: true,
      'flow-control': true,
      messaging: true,
      utilities: true
    });
  }, []);

  const fetchNodeMetadata = async () => {
    try {
      setLoading(true);
      const { default: NodeService } = await import('../../services/nodeService');
      const categories = await NodeService.getNodesByCategory();
      console.log('[NodePalette] Loaded categories:', Object.keys(categories), 'Total nodes:', Object.values(categories).reduce((sum, nodes) => sum + nodes.length, 0));
      setNodeCategories(categories);
    } catch (error) {
      console.error('Failed to fetch node metadata:', error);
      setNodeCategories({});
    } finally {
      setLoading(false);
    }
  };

  // Memoized filtered nodes
  const filteredNodes = useMemo(() => {
    const result = {};
    const searchLower = searchTerm.toLowerCase().trim();

    Object.entries(nodeCategories).forEach(([category, nodes]) => {
      // Apply search filter
      const matchingNodes = searchLower
        ? nodes.filter(node =>
          node.name.toLowerCase().includes(searchLower) ||
          node.type.toLowerCase().includes(searchLower) ||
          node.description?.toLowerCase().includes(searchLower)
        )
        : nodes;

      if (matchingNodes.length > 0) {
        result[category] = matchingNodes;
      }
    });

    return result;
  }, [nodeCategories, searchTerm]);

  // Total count for display
  const totalNodes = useMemo(() => {
    return Object.values(filteredNodes).reduce((sum, nodes) => sum + nodes.length, 0);
  }, [filteredNodes]);

  const handleNodeDragStart = useCallback((event, nodeType, nodeData) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify({
      type: nodeType,
      data: nodeData
    }));
    event.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleNodeClick = useCallback((nodeType, nodeData) => {
    console.log('[NodePalette] Node clicked:', nodeType, nodeData);
    if (onNodeAdd) {
      console.log('[NodePalette] Calling onNodeAdd');
      onNodeAdd(nodeType, nodeData);
    } else {
      console.warn('[NodePalette] onNodeAdd is not defined!');
    }
  }, [onNodeAdd]);

  const toggleCategory = useCallback((category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  }, []);

  const clearSearch = useCallback(() => {
    setSearchTerm('');
  }, []);

  return (
    <div style={{
      backgroundColor: '#fff',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      ...style
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 16px 12px',
        borderBottom: '1px solid #eee'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px'
        }}>
          <h3 style={{
            fontSize: '14px',
            fontWeight: '600',
            color: '#000',
            margin: 0,
            letterSpacing: '-0.01em'
          }}>
            Add Node
          </h3>
          {onClose && (
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#666',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#000'}
              onMouseLeave={(e) => e.currentTarget.style.color = '#666'}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative', marginBottom: '12px' }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#999'
            }}
          />
          <input
            type="text"
            placeholder="Search nodes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 32px 8px 32px',
              border: '1px solid #ddd',
              borderRadius: '6px',
              fontSize: '13px',
              color: '#000',
              outline: 'none',
              transition: 'border-color 0.15s',
              boxSizing: 'border-box'
            }}
            onFocus={(e) => e.target.style.borderColor = '#000'}
            onBlur={(e) => e.target.style.borderColor = '#ddd'}
          />
          {searchTerm && (
            <button
              onClick={clearSearch}
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#999',
                padding: '2px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Results Count */}
      <div style={{
        padding: '8px 16px',
        fontSize: '11px',
        color: '#666',
        borderBottom: '1px solid #f0f0f0'
      }}>
        {loading ? 'Loading nodes...' : `${totalNodes} node${totalNodes !== 1 ? 's' : ''} available`}
      </div>

      {/* Node List */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        overflowX: 'hidden'
      }}>
        {loading ? (
          <div style={{ padding: '0' }}>
            <SkeletonNodePalette />
          </div>
        ) : Object.keys(CATEGORY_CONFIG).filter(cat => filteredNodes[cat]).map((category) => {
          const nodes = filteredNodes[category];
          const config = CATEGORY_CONFIG[category];
          const isExpanded = expandedCategories[category];
          const CategoryIcon = config.icon;

          return (
            <div key={category}>
              {/* Category Header */}
              <button
                onClick={() => toggleCategory(category)}
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#fafafa',
                  border: 'none',
                  borderBottom: '1px solid #f0f0f0',
                  cursor: 'pointer',
                  transition: 'background 0.15s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#f5f5f5'}
                onMouseLeave={(e) => e.currentTarget.style.background = '#fafafa'}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CategoryIcon size={14} style={{ color: '#666' }} />
                  <span style={{
                    fontSize: '12px',
                    fontWeight: '500',
                    color: '#000',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em'
                  }}>
                    {config.name}
                  </span>
                  <span style={{
                    fontSize: '11px',
                    color: '#999',
                    fontWeight: '400'
                  }}>
                    {nodes.length}
                  </span>
                </div>
                <ChevronDown
                  size={14}
                  style={{
                    color: '#999',
                    transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
                    transition: 'transform 0.15s'
                  }}
                />
              </button>

              {/* Nodes */}
              {isExpanded && (
                <div>
                  {nodes.map((node) => {
                    const IconComponent = NODE_ICONS[node.type] || Plus;
                    const logo = getNodeLogo(node.type, 18, IconComponent);

                    return (
                      <div
                        key={node.type}
                        draggable
                        onDragStart={(e) => handleNodeDragStart(e, node.type, node)}
                        onClick={() => handleNodeClick(node.type, node)}
                        style={{
                          padding: '10px 16px 10px 40px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          cursor: 'pointer',
                          borderBottom: '1px solid #f8f8f8',
                          transition: 'background 0.1s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#f9f9f9'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <div style={{
                          width: '28px',
                          height: '28px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: '#f5f5f5',
                          borderRadius: '6px',
                          flexShrink: 0
                        }}>
                          {logo || <IconComponent size={16} style={{ color: '#555' }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: '13px',
                            fontWeight: '500',
                            color: '#000',
                            marginBottom: '2px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}>
                            {node.name}
                          </div>
                          <div style={{
                            fontSize: '11px',
                            color: '#888',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}>
                            {node.description}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Empty State */}
        {!loading && Object.keys(filteredNodes).length === 0 && (
          <div style={{
            padding: '40px 20px',
            textAlign: 'center'
          }}>
            <Search size={32} style={{ color: '#ddd', marginBottom: '12px' }} />
            <p style={{
              fontSize: '13px',
              color: '#666',
              margin: 0
            }}>
              No nodes found
            </p>
            {searchTerm && (
              <button
                onClick={clearSearch}
                style={{
                  marginTop: '8px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  color: '#000',
                  backgroundColor: '#f5f5f5',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
              >
                Clear search
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{
        padding: '10px 16px',
        borderTop: '1px solid #eee',
        backgroundColor: '#fafafa',
        textAlign: 'center'
      }}>
        <span style={{ fontSize: '11px', color: '#888' }}>
          Drag or click to add
        </span>
      </div>
    </div>
  );
};

export default NodePalette;
