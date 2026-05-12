/**
 * Templates Page - Workflow Templates Gallery
 * Browse and use pre-built workflow templates
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './layout/Sidebar';
import { SkeletonTemplatesList } from './ui/Skeleton';
import {
  Layout,
  Globe,
  Clock,
  Webhook,
  Search,
  Zap,
  ShoppingCart
} from 'lucide-react';
import { api } from '../utils/api';

// Icon mapping
const ICON_MAP = {
  globe: Globe,
  clock: Clock,
  webhook: Webhook,
  layout: Layout,
  zap: Zap,
  'shopping-cart': ShoppingCart
};

// Difficulty badge colors
const DIFFICULTY_COLORS = {
  beginner: 'bg-green-100 text-green-700',
  intermediate: 'bg-amber-100 text-amber-700',
  advanced: 'bg-red-100 text-red-700'
};

const TemplateRow = ({ template, onUse }) => {
  const Icon = ICON_MAP[template.icon] || Zap;
  const tags = template.tags || template.workflow?.tags || [];
  const nodes = template.workflow?.nodes || template.nodes || [];

  return (
    <div
      className="flex items-center justify-between p-4 border border-border/50 rounded-lg hover:bg-secondary/30 transition-all cursor-pointer group"
      onClick={() => onUse(template)}
    >
      {/* Left: Icon + Name */}
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
          <Icon size={18} className="text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-foreground truncate">
            {template.name}
          </h3>
          <p className="text-xs text-muted-foreground truncate">
            {template.description || `${nodes.length} nodes`}
          </p>
        </div>
      </div>

      {/* Right: Stats + Actions */}
      <div className="flex items-center gap-4">
        {/* Tags */}
        <div className="hidden md:flex items-center gap-1.5">
          {tags.slice(0, 2).map(tag => (
            <span key={tag} className="px-2 py-0.5 bg-secondary text-muted-foreground rounded text-xs">
              {tag}
            </span>
          ))}
          {tags.length > 2 && (
            <span className="text-xs text-muted-foreground">+{tags.length - 2}</span>
          )}
        </div>

        {/* Difficulty badge */}
        {template.difficulty && (
          <span className={`hidden sm:block px-2 py-1 rounded text-xs font-medium ${DIFFICULTY_COLORS[template.difficulty]}`}>
            {template.difficulty}
          </span>
        )}

        {/* Use button */}
        <button
          className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-all"
          onClick={(e) => {
            e.stopPropagation();
            onUse(template);
          }}
        >
          Use
        </button>
      </div>
    </div>
  );
};

const Templates = () => {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Handle sidebar state changes
  const handleSidebarToggle = (isCollapsed) => {
    setSidebarCollapsed(isCollapsed);
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/templates');
      const raw = response.data?.templates || response.templates || response || [];
      // Deduplicate by name (keep the first occurrence)
      const seen = new Set();
      const unique = raw.filter(t => {
        if (seen.has(t.name)) return false;
        seen.add(t.name);
        return true;
      });
      setTemplates(unique);
    } catch (err) {
      console.error('Failed to load templates:', err);
      setError('Failed to load templates. Please try again.');
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  };

  const handleUseTemplate = async (template) => {
    try {
      setCreating(true);

      // Ensure connections have proper format with unique IDs
      const rawConnections = template.workflow?.connections || template.connections || [];
      const formattedConnections = rawConnections.map((conn, index) => ({
        id: conn.id || `edge-${conn.source}-${conn.target}-${index}`,
        source: conn.source,
        target: conn.target,
        sourceHandle: conn.sourceHandle || 'output',
        targetHandle: conn.targetHandle || 'input',
        type: 'custom'
      }));

      // Ensure nodes have proper format
      const rawNodes = template.workflow?.nodes || template.nodes || [];
      const formattedNodes = rawNodes.map(node => ({
        ...node,
        id: node.id,
        type: node.type,
        position: node.position || { x: 0, y: 0 },
        data: {
          ...node.data,
          name: node.data?.name || node.type,
          description: node.data?.description || '',
          config: node.data?.config || {},
          category: node.data?.category || 'actions',
          status: 'idle'
        }
      }));

      const response = await api.workflows.create({
        name: `${template.name} (Copy)`,
        description: template.description,
        nodes: formattedNodes,
        connections: formattedConnections
      });

      navigate(`/workflows/${response.id}/designer`);
    } catch (error) {
      console.error('Failed to create workflow from template:', error);
      alert('Failed to create workflow. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const categories = ['all', ...new Set(templates.map(t => t.category || 'uncategorized'))];

  const filteredTemplates = templates.filter(template => {
    const tags = template.tags || [];
    const matchesSearch =
      template.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = selectedCategory === 'all' || template.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return null; // Return empty state during load as per user feedback
  }

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
      <Sidebar onSidebarToggle={handleSidebarToggle} />

      <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
        <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden relative">
          <div className="p-8 overflow-y-auto h-full">
            {/* Header */}
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-foreground mb-1">Templates</h1>
              <p className="text-sm text-muted-foreground">
                Pre-built workflow templates to help you get started quickly
              </p>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <input
                  type="text"
                  placeholder="Search templates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                />
              </div>

              {/* Category Filter */}
              <div className="flex items-center gap-2">
                {categories.map(category => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${selectedCategory === category
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-white text-foreground hover:bg-secondary border border-border/50'
                      }`}
                  >
                    {category === 'all' ? 'All' : category.charAt(0).toUpperCase() + category.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Error State */}
            {error && !loading && (
              <div className="p-12 text-center border-dashed border-2 border-red-200 bg-red-50/50 rounded-lg">
                <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center text-red-400 mx-auto mb-4">
                  <Zap size={32} />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">Failed to load templates</h3>
                <p className="text-muted-foreground mb-4">Could not connect to the server. Please check your connection and try again.</p>
                <button
                  onClick={loadTemplates}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-all"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Templates List */}
            {!error && filteredTemplates.length > 0 ? (
              <div className="space-y-2">
                {filteredTemplates.map(template => (
                  <TemplateRow
                    key={template.id}
                    template={template}
                    onUse={handleUseTemplate}
                  />
                ))}
              </div>
            ) : !error && (
              <div className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent rounded-lg">
                <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
                  <Search size={32} />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">No templates found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery
                    ? `No templates match "${searchQuery}"`
                    : 'No templates available in this category'}
                </p>
                <button
                  onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
                  className="text-primary font-medium hover:text-primary/80"
                >
                  Clear filters
                </button>
              </div>
            )}

            {/* Creating Overlay */}
            {creating && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl p-8 flex flex-col items-center gap-4">
                  <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-foreground font-medium">Creating workflow...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Templates;
