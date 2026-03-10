import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { useNotifications } from './NotificationProvider';
import { useOptimisticData } from '../hooks/useOptimisticData';
import Sidebar from './layout/Sidebar';
import { SkeletonWorkflowCard } from './ui/Skeleton';
import {
  Workflow,
  Plus,
  Play,
  Settings,
  Trash2,
  Search,
  Calendar,
  Loader2
} from 'lucide-react';

const WorkflowList = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navigate = useNavigate();
  const notifications = useNotifications();

  const handleSidebarToggle = (isCollapsed) => setSidebarCollapsed(isCollapsed);

  // Use optimistic data loading for instant navigation
  const {
    data: workflows = [],
    isLoading,
    refresh: refreshWorkflows
  } = useOptimisticData('workflows-list', async () => {
    try {
      const response = await api.workflows.list();
      const workflowsData = response.workflows || response || [];
      return Array.isArray(workflowsData) ? workflowsData : [];
    } catch (error) {
      console.warn('Backend not available, using mock data');
      const mockWorkflows = [
        {
          id: '1',
          name: 'Data Processing Pipeline',
          description: 'Automated data processing and validation workflow',
          nodes: [{}, {}, {}],
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          name: 'Email Notification System',
          description: 'Send automated email notifications based on triggers',
          nodes: [{}, {}],
          updated_at: new Date(Date.now() - 86400000).toISOString()
        }
      ];
      notifications.info('Using mock data (Backend unavailable)');
      return mockWorkflows;
    }
  });

  // Filter workflows based on search term
  const filteredWorkflows = workflows.filter(workflow =>
    workflow.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    workflow.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Show loading only on initial load, not on refreshes
  const loading = isLoading && workflows.length === 0;

  const createNewWorkflow = async () => {
    try {
      const newWorkflow = {
        name: 'New Workflow',
        description: 'A new workflow',
        nodes: [],
        connections: []
      };

      const result = await api.workflows.create(newWorkflow);
      notifications.success('New workflow created successfully');
      navigate(`/workflows/${result.id}/designer`);
    } catch (error) {
      console.error('Error creating workflow:', error);
      notifications.error('Failed to create workflow', {
        details: error.message
      });
    }
  };

  const executeWorkflow = async (workflowId, e) => {
    e.stopPropagation();
    try {
      notifications.info('Starting workflow execution...');
      await api.workflows.execute(workflowId);
      notifications.success('Workflow execution started successfully');
    } catch (error) {
      console.error('Error executing workflow:', error);
      notifications.error('Failed to execute workflow', {
        details: error.message
      });
    }
  };

  const deleteWorkflow = async (workflowId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this workflow?')) {
      return;
    }

    try {
      await api.workflows.delete(workflowId);
      refreshWorkflows(); // Refresh the optimistic data
      notifications.success('Workflow deleted successfully');
    } catch (error) {
      console.error('Error deleting workflow:', error);
      notifications.error('Failed to delete workflow', {
        details: error.message
      });
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
        <Sidebar onSidebarToggle={handleSidebarToggle} />
        <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
          <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden">
            <div className="p-8 overflow-y-auto h-full">
              {/* Header skeleton */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <div className="h-8 w-32 bg-gray-200 rounded animate-pulse mb-2" />
                  <div className="h-4 w-64 bg-gray-100 rounded animate-pulse" />
                </div>
                <div className="h-10 w-36 bg-gray-200 rounded-lg animate-pulse" />
              </div>
              {/* Search skeleton */}
              <div className="h-10 w-full bg-gray-100 rounded-lg animate-pulse mb-6" />
              {/* List skeleton */}
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <SkeletonWorkflowCard key={i} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
      <Sidebar onSidebarToggle={handleSidebarToggle} />
      
      <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
        <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden relative">
          <div className="p-8 overflow-y-auto h-full">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-semibold text-foreground mb-1">Workflows</h1>
                <p className="text-sm text-muted-foreground">
                  Manage and organize your automation workflows
                </p>
              </div>
              <button
                onClick={createNewWorkflow}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all"
              >
                <Plus size={16} />
                New Workflow
              </button>
            </div>

            {/* Search */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <input
                type="text"
                placeholder="Search workflows..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            {/* Workflows List */}
            {filteredWorkflows.length === 0 ? (
              <div className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent rounded-lg">
                <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
                  <Workflow size={32} />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {searchTerm ? 'No workflows found' : 'No workflows yet'}
                </h3>
                <p className="text-muted-foreground mb-6 max-w-xs mx-auto">
                  {searchTerm
                    ? 'Try adjusting your search terms'
                    : 'Create your first workflow to get started with automation'
                  }
                </p>
                {!searchTerm && (
                  <button
                    onClick={createNewWorkflow}
                    className="inline-flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm"
                  >
                    <Plus size={16} />
                    Create Your First Workflow
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredWorkflows.map((workflow) => (
                  <div
                    key={workflow.id}
                    className="flex items-center justify-between p-4 border border-border/50 rounded-lg hover:bg-secondary/30 transition-all group cursor-pointer"
                    onClick={() => navigate(`/workflows/${workflow.id}/designer`)}
                  >
                    <div className="flex items-center gap-4 flex-1">
                      <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
                        <Workflow size={18} className="text-muted-foreground" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                          {workflow.name}
                        </h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {workflow.description || 'No description'} • {workflow.nodes ? workflow.nodes.length : 0} nodes
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar size={12} />
                        {new Date(workflow.updated_at).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => executeWorkflow(workflow.id, e)}
                          className="p-2 hover:bg-green-50 text-muted-foreground hover:text-green-600 rounded-lg transition-colors"
                          title="Execute workflow"
                        >
                          <Play size={16} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/workflows/${workflow.id}/designer`);
                          }}
                          className="p-2 hover:bg-secondary text-muted-foreground hover:text-foreground rounded-lg transition-colors"
                          title="Edit workflow"
                        >
                          <Settings size={16} />
                        </button>
                        <button
                          onClick={(e) => deleteWorkflow(workflow.id, e)}
                          className="p-2 hover:bg-red-50 text-muted-foreground hover:text-red-600 rounded-lg transition-colors"
                          title="Delete workflow"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Summary */}
            {filteredWorkflows.length > 0 && (
              <div className="text-center mt-6 text-sm text-muted-foreground">
                Showing {filteredWorkflows.length} of {workflows.length} workflows
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkflowList;
