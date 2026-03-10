import { useState, useContext, useCallback, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthContext from '../contexts/AuthContext';
import { api } from '../utils/api';
import { useNotifications } from './NotificationProvider';
import { useOptimisticData } from '../hooks/useOptimisticData';
import websocketService from '../services/websocketService';
import Sidebar from './layout/Sidebar';
import Card from './ui/Card';
import Badge from './ui/Badge';
import {
  SkeletonDashboard,
  SkeletonCredentialsList,
  SkeletonExecutionsList
} from './ui/Skeleton';
import {
  Plus,
  Settings as SettingsIcon,
  Activity,
  GitBranch,
  Key,
  Clock,
  CheckCircle2,
  XCircle,
  Play,
  ExternalLink,
  RefreshCw,
  Loader2,
  AlertCircle,
  RotateCcw,
  Eye,
  ChevronDown,
  ChevronUp,
  Copy,
  Download
} from 'lucide-react';


// Dashboard component - with proper skeleton loaders

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState('workflows');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('updated');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedExecution, setExpandedExecution] = useState(null);
  const [executionFilter, setExecutionFilter] = useState('all'); // all, success, error, running
  const [rerunningWorkflow, setRerunningWorkflow] = useState(null);
  const [activeSettingsMenu, setActiveSettingsMenu] = useState(null);
  const wsConnectedRef = useRef(false);
  const isMountedRef = useRef(true); // Track component lifecycle
  useContext(AuthContext); // Auth context available if needed
  const notifications = useNotifications();
  const navigate = useNavigate();

  // Cleanup on unmount - prevent memory leaks
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Use optimistic data loading for instant navigation
  const {
    data: workflows = [],
    isLoading: workflowsLoading,
    isInitialLoading: workflowsInitialLoading,
    setData: setWorkflows
  } = useOptimisticData('dashboard-workflows', async () => {
    const response = await api.workflows.list({ page: 1, limit: 100 });
    let workflowsData = [];
    if (Array.isArray(response)) {
      workflowsData = response;
    } else if (response && Array.isArray(response.workflows)) {
      workflowsData = response.workflows;
    } else if (response && typeof response === 'object') {
      workflowsData = Object.values(response).find(v => Array.isArray(v)) || [];
    }
    return Array.isArray(workflowsData) ? workflowsData : [];
  }, { staleTime: 10000 }); // 10 seconds - show cached data almost always

  const {
    data: credentials = []
  } = useOptimisticData('dashboard-credentials', async () => {
    const token = localStorage.getItem('token');
    const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';
    const response = await fetch(`${apiBaseUrl}/api/credentials`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (response.ok) {
      const data = await response.json();
      const result = data.credentials || data || [];
      return Array.isArray(result) ? result : [];
    }
    return [];
  }, { enabled: activeTab === 'credentials', staleTime: 10000 });

  // Get recent executions with optimistic caching and auto-polling
  const {
    data: executions = [],
    isRefreshing: executionsRefreshing,
    refresh: refreshExecutions,
    setData: setExecutions
  } = useOptimisticData(
    'dashboard-executions',
    async () => {
      try {
        const response = await api.executions.list({ limit: 10, page: 1 });
        const data = response?.executions || response;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        throw new Error('Failed to fetch executions');
      }
    },
    {
      staleTime: 5000,
      refreshInterval: 15000, // Poll every 15 seconds to catch scheduled backgrounds
      revalidateOnFocus: true
    }
  );

  // WebSocket connection for real-time execution updates
  useEffect(() => {
    if (activeTab !== 'executions' || wsConnectedRef.current) return;

    const handleExecutionUpdate = (data) => {
      // Skip if component unmounted
      if (!isMountedRef.current) return;

      if (data.type === 'execution_started' || data.type === 'execution_completed' ||
        data.type === 'execution_failed' || data.type === 'execution_progress') {
        // Update the executions list with real-time data
        setExecutions(prev => {
          if (!Array.isArray(prev)) return prev;

          const existingIndex = prev.findIndex(e => e.id === data.executionId);
          const updatedExecution = {
            id: data.executionId,
            workflow_id: data.workflowId,
            workflow_name: data.workflowName || `Workflow ${data.workflowId?.slice(0, 8)}`,
            status: data.status || (data.type === 'execution_started' ? 'running' :
              (data.type === 'execution_completed' || data.status === 'completed') ? 'success' :
                (data.type === 'execution_failed' || data.status === 'failed') ? 'error' : 'running'),
            started_at: data.startedAt || new Date().toISOString(),
            completed_at: data.completedAt || null,
            error: data.error || null,
            nodes_executed: data.nodesExecuted || 0,
            total_nodes: data.totalNodes || 0
          };

          if (existingIndex >= 0) {
            const updated = [...prev];
            updated[existingIndex] = { ...updated[existingIndex], ...updatedExecution };
            return updated;
          } else if (data.type === 'execution_started') {
            return [updatedExecution, ...prev];
          }
          return prev;
        });

        // Trigger stats refresh on completion or failure
        if (data.type === 'execution_completed' || data.type === 'execution_failed') {
          window.dispatchEvent(new CustomEvent('nodeflow:refresh_stats'));
        }
      }
    };

    // Connect to WebSocket with error handling
    const connectWebSocket = async () => {
      try {
        if (!websocketService.isConnected) {
          await websocketService.connect();
        }

        websocketService.on('execution_started', handleExecutionUpdate);
        websocketService.on('execution_completed', handleExecutionUpdate);
        websocketService.on('execution_failed', handleExecutionUpdate);
        websocketService.on('execution_progress', handleExecutionUpdate);
        websocketService.subscribe('executions');
        wsConnectedRef.current = true;
      } catch (error) {
        console.warn('WebSocket connection failed, will retry:', error);
        // Retry after 5 seconds
        setTimeout(() => {
          if (isMountedRef.current && activeTab === 'executions') {
            connectWebSocket();
          }
        }, 5000);
      }
    };

    connectWebSocket();

    return () => {
      websocketService.off('execution_started', handleExecutionUpdate);
      websocketService.off('execution_completed', handleExecutionUpdate);
      websocketService.off('execution_failed', handleExecutionUpdate);
      websocketService.off('execution_progress', handleExecutionUpdate);
      websocketService.unsubscribe('executions');
      wsConnectedRef.current = false;
    };
  }, [activeTab, setExecutions]);

  const {
    data: stats = {
      prodExecutions: 0,
      failedExecutions: 0,
      failureRate: 0,
      timeSaved: 0,
      avgRunTime: 0
    },
    refresh: refreshStats
  } = useOptimisticData('dashboard-stats', async () => {
    try {
      const statsExecutions = await api.executions.list({ limit: 1000 });

      // Ensure executions is an array
      if (!Array.isArray(statsExecutions)) {
        return {
          prodExecutions: 0,
          failedExecutions: 0,
          failureRate: 0,
          timeSaved: 0,
          avgRunTime: 0
        };
      }

      const last7Days = statsExecutions.filter(e => {
        try {
          const date = new Date(e.started_at);
          const now = new Date();
          const diff = now - date;
          return diff < 7 * 24 * 60 * 60 * 1000; // 7 days
        } catch {
          return false;
        }
      });

      const prodExecutions = last7Days.filter(e => e.status === 'success' || e.status === 'completed').length;
      const failedExecutions = last7Days.filter(e => e.status === 'error' || e.status === 'failed').length;
      const totalExecutions = last7Days.length;
      const failureRate = totalExecutions > 0 ? ((failedExecutions / totalExecutions) * 100).toFixed(1) : 0;

      const completedExecutions = last7Days.filter(e => e.completed_at);
      const avgRunTime = completedExecutions.length > 0
        ? completedExecutions.reduce((sum, e) => {
          try {
            const duration = new Date(e.completed_at) - new Date(e.started_at);
            return sum + (isNaN(duration) ? 0 : duration);
          } catch {
            return sum;
          }
        }, 0) / completedExecutions.length / 1000
        : 0;

      const timeSaved = (prodExecutions * 5 / 60).toFixed(1);

      return {
        prodExecutions,
        failedExecutions,
        failureRate,
        timeSaved,
        avgRunTime: avgRunTime.toFixed(1)
      };
    } catch (error) {
      console.warn('Could not fetch execution stats:', error);
      return {
        prodExecutions: 0,
        failedExecutions: 0,
        failureRate: 0,
        timeSaved: 0,
        avgRunTime: 0
      };
    }
  }, { staleTime: 10000 });

  useEffect(() => {
    const handleRefresh = () => {
      // Small delay to allow DB to finish updating
      setTimeout(() => refreshStats && refreshStats(), 500);
    };
    window.addEventListener('nodeflow:refresh_stats', handleRefresh);
    return () => window.removeEventListener('nodeflow:refresh_stats', handleRefresh);
  }, [refreshStats]);

  // Only show loading skeleton on very first visit with no cache
  const loading = workflowsInitialLoading && workflows.length === 0;

  // Handle sidebar state changes
  const handleSidebarToggle = (isCollapsed) => {
    setSidebarCollapsed(isCollapsed);
  };

  // Handle tab change - optimistic data will load automatically
  const handleTabChange = useCallback((tab) => {
    setActiveTab(tab);
  }, []);

  // Re-run a workflow from execution history
  const rerunWorkflow = async (workflowId, workflowName) => {
    if (!workflowId || rerunningWorkflow) return;

    try {
      setRerunningWorkflow(workflowId);
      await api.workflows.execute(workflowId, {});

      // Skip if component unmounted
      if (!isMountedRef.current) return;

      notifications.success(`Workflow "${workflowName}" started successfully`, {
        title: 'Execution Started'
      });
      // Refresh executions to show the new one
      setTimeout(() => {
        if (isMountedRef.current) {
          refreshExecutions();
        }
      }, 500);
    } catch (error) {
      // Skip if component unmounted
      if (!isMountedRef.current) return;

      console.error('Error re-running workflow:', error);
      notifications.error(`Failed to run workflow: ${error.message || 'Unknown error'}`, {
        title: 'Execution Failed'
      });
    } finally {
      // Skip if component unmounted
      if (!isMountedRef.current) return;
      setRerunningWorkflow(null);
    }
  };

  // Filter executions based on status
  // Backend uses 'completed'/'failed', UI tabs use 'success'/'error'
  const filteredExecutions = executions.filter(exec => {
    if (executionFilter === 'all') return true;
    if (executionFilter === 'success') return exec.status === 'success' || exec.status === 'completed';
    if (executionFilter === 'error') return exec.status === 'error' || exec.status === 'failed';
    return exec.status === executionFilter;
  });

  const createNewWorkflow = async () => {
    try {
      const newWorkflow = {
        name: 'New Workflow',
        description: 'A new workflow created from dashboard',
        nodes: [],
        connections: []
      };

      const result = await api.workflows.create(newWorkflow);
      notifications.success('New workflow created successfully', {
        title: 'Workflow Created'
      });
      navigate(`/workflows/${result.id}/designer`);
    } catch (error) {
      console.error('Error creating workflow:', error);
      notifications.error('Failed to create workflow', {
        details: error.message
      });
    }
  };

  const toggleWorkflowActive = async (workflowId, currentState) => {
    try {
      // Optimistically update the UI immediately
      setWorkflows(prev => prev.map(w =>
        w.id === workflowId ? { ...w, is_active: !currentState } : w
      ));

      // Make the API call
      await api.workflows.update(workflowId, {
        is_active: !currentState
      });

      notifications.success(
        `Workflow ${!currentState ? 'activated' : 'deactivated'} successfully`
      );
    } catch (error) {
      console.error('Error toggling workflow:', error);

      // Revert the optimistic update on error
      setWorkflows(prev => prev.map(w =>
        w.id === workflowId ? { ...w, is_active: currentState } : w
      ));

      notifications.error('Failed to update workflow status', {
        details: error.message
      });
    }
  };

  const handleDuplicate = async (workflow) => {
    try {
      const result = await api.workflows.clone(workflow.id, { name: `${workflow.name} (Copy)` });
      notifications.success('Workflow duplicated successfully');
      // Optimistically add the new workflow to the top of the list
      setWorkflows(prev => [result, ...prev]);
      setActiveSettingsMenu(null);
    } catch (error) {
      console.error('Error duplicating workflow:', error);
      notifications.error('Failed to duplicate workflow', { details: error.message });
    }
  };

  const handleExport = async (workflow) => {
    try {
      // Create a temporary link to download the JSON blob directly
      const token = localStorage.getItem('token');
      const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';
      const url = `${apiBaseUrl}/api/workflows/${workflow.id}/export?format=json`;

      const response = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${workflow.name.replace(/[^a-z0-9]/gi, '_')}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(a);
      setActiveSettingsMenu(null);
      notifications.success('Workflow exported successfully');
    } catch (error) {
      console.error('Error exporting workflow:', error);
      notifications.error('Failed to export workflow', { details: error.message });
    }
  };

  // Close active dropdown if clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setActiveSettingsMenu(null);
    };
    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
        <Sidebar onSidebarToggle={handleSidebarToggle} />
        <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
          <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden">
            <SkeletonDashboard />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        className="hidden md:flex flex-shrink-0"
        onSidebarToggle={handleSidebarToggle}
      />

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
        <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden relative">
          <div className="p-8 overflow-y-auto h-full">
            {/* Dashboard Header */}
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="text-2xl font-semibold text-foreground">Overview</h1>
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-green-50 text-green-700 rounded-full text-xs font-medium">
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                    Live
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  All the workflows, credentials and executions you have access to
                </p>
              </div>
              <button
                onClick={createNewWorkflow}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all"
              >
                Create Workflow
                <Plus size={16} />
              </button>
            </div>

            {/* Stats Cards - Simple & Useful */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <Card className="p-4 border border-border/50 bg-white shadow-sm">
                <div className="flex flex-col">
                  <p className="text-xs text-muted-foreground mb-2">Total Workflows</p>
                  <h3 className="text-2xl font-semibold text-foreground">{workflows?.length || 0}</h3>
                </div>
              </Card>

              <Card className="p-4 border border-border/50 bg-white shadow-sm">
                <div className="flex flex-col">
                  <p className="text-xs text-muted-foreground mb-2">Executions (7 days)</p>
                  <h3 className="text-2xl font-semibold text-foreground">{(stats?.prodExecutions || 0) + (stats?.failedExecutions || 0)}</h3>
                </div>
              </Card>

              <Card className="p-4 border border-border/50 bg-white shadow-sm">
                <div className="flex flex-col">
                  <p className="text-xs text-muted-foreground mb-2">Success Rate</p>
                  <h3 className="text-2xl font-semibold text-foreground">{stats?.failureRate > 0 ? (100 - parseFloat(stats.failureRate)).toFixed(0) : 100}%</h3>
                </div>
              </Card>

              <Card className="p-4 border border-border/50 bg-white shadow-sm">
                <div className="flex flex-col">
                  <p className="text-xs text-muted-foreground mb-2">Avg. Run Time</p>
                  <div className="flex items-center gap-1">
                    <h3 className="text-2xl font-semibold text-foreground">{stats?.avgRunTime || 0}</h3>
                    <span className="text-xs text-muted-foreground">s</span>
                  </div>
                </div>
              </Card>
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-1 border-b border-border/50 mb-6">
              <button
                className={`pb-3 px-4 text-sm font-medium transition-all relative ${activeTab === 'workflows'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
                onClick={() => handleTabChange('workflows')}
              >
                Workflows
                {activeTab === 'workflows' && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary"></div>
                )}
              </button>
              <button
                className={`pb-3 px-4 text-sm font-medium transition-all relative ${activeTab === 'credentials'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
                onClick={() => handleTabChange('credentials')}
              >
                Credentials
                {activeTab === 'credentials' && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary"></div>
                )}
              </button>
              <button
                className={`pb-3 px-4 text-sm font-medium transition-all relative ${activeTab === 'executions'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
                onClick={() => handleTabChange('executions')}
              >
                Executions
                {activeTab === 'executions' && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary"></div>
                )}
              </button>
            </div>

            {/* Tab Content */}
            {activeTab === 'workflows' && (
              <div>
                {/* Search and filters */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex-1 max-w-md">
                    <input
                      type="text"
                      placeholder="Search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="updated">Sort by last updated</option>
                      <option value="name">Sort by name</option>
                      <option value="created">Sort by created</option>
                    </select>
                    <button className="p-2 border border-border/50 rounded-lg hover:bg-secondary transition-colors">
                      <SettingsIcon size={16} />
                    </button>
                    <button className="p-2 border border-border/50 rounded-lg hover:bg-secondary transition-colors">
                      <Activity size={16} />
                    </button>
                  </div>
                </div>

                {/* Workflows list */}
                <div className="space-y-2">
                  {!workflows || workflows.length === 0 ? (
                    <Card className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent shadow-none">
                      <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
                        <GitBranch size={32} />
                      </div>
                      <h3 className="text-lg font-semibold text-foreground mb-2">No workflows yet</h3>
                      <p className="text-muted-foreground mb-6 max-w-xs mx-auto">
                        Create your first workflow to get started with automation
                      </p>
                      <button
                        className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm"
                        onClick={createNewWorkflow}
                      >
                        Create First Workflow
                      </button>
                    </Card>
                  ) : (
                    workflows
                      ?.filter(w => w.name.toLowerCase().includes(searchTerm.toLowerCase()))
                      .map((workflow) => (
                        <div
                          key={workflow.id}
                          className="flex items-center justify-between p-4 border border-border/50 rounded-lg hover:bg-secondary/30 transition-all group cursor-pointer"
                          onClick={() => navigate(`/workflows/${workflow.id}/designer`)}
                        >
                          <div className="flex items-center gap-4 flex-1">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                  {workflow.name}
                                </h4>
                                {workflow.is_active && (
                                  <Badge variant="success" className="text-xs">
                                    Active
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Last updated {new Date(workflow.updated_at).toLocaleDateString()}
                                {workflow.description && ` • ${workflow.description}`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">Nodes</span>
                              <Badge variant="secondary" className="text-xs">
                                {workflow.nodes?.length || 0}
                              </Badge>
                            </div>
                            <label
                              className="relative inline-flex items-center cursor-pointer"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={workflow.is_active || false}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  toggleWorkflowActive(workflow.id, workflow.is_active);
                                }}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                              <span className="ml-2 text-xs text-muted-foreground">
                                {workflow.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </label>
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveSettingsMenu(activeSettingsMenu === workflow.id ? null : workflow.id);
                                }}
                                className="p-1 hover:bg-secondary rounded transition-colors relative"
                                title="Workflow Options"
                              >
                                <SettingsIcon size={16} />
                              </button>

                              {activeSettingsMenu === workflow.id && (
                                <div
                                  className="absolute right-0 top-8 w-48 bg-white rounded-lg shadow-lg border border-border/50 py-1 z-50 overflow-hidden"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    onClick={() => navigate(`/workflows/${workflow.id}/settings`)}
                                    className="w-full text-left px-4 py-2 text-sm text-foreground hover:bg-secondary transition-colors flex items-center gap-2"
                                  >
                                    <SettingsIcon size={14} />
                                    Settings
                                  </button>
                                  <button
                                    onClick={() => handleDuplicate(workflow)}
                                    className="w-full text-left px-4 py-2 text-sm text-foreground hover:bg-secondary transition-colors flex items-center gap-2"
                                  >
                                    <Copy size={14} />
                                    Duplicate
                                  </button>
                                  <button
                                    onClick={() => handleExport(workflow)}
                                    className="w-full text-left px-4 py-2 text-sm text-foreground hover:bg-secondary transition-colors flex items-center gap-2"
                                  >
                                    <Download size={14} />
                                    Export
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'credentials' && (
              <div>
                {/* Header with action */}
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-muted-foreground">
                    Manage your API keys and service credentials
                  </p>
                  <Link
                    to="/credentials"
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all"
                  >
                    <Plus size={16} />
                    Add Credential
                  </Link>
                </div>

                {/* Credentials list */}
                {!credentials ? (
                  <SkeletonCredentialsList />
                ) : credentials.length === 0 ? (
                  <Card className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent shadow-none">
                    <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
                      <Key size={32} />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">No credentials yet</h3>
                    <p className="text-muted-foreground mb-6 max-w-xs mx-auto">
                      Add credentials to connect your workflows to external services
                    </p>
                    <Link
                      to="/credentials"
                      className="inline-flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm"
                    >
                      <Plus size={16} />
                      Add First Credential
                    </Link>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {credentials.map((cred) => (
                      <div
                        key={cred.id}
                        className="flex items-center justify-between p-4 border border-border/50 rounded-lg hover:bg-secondary/30 transition-all group"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
                            <Key size={18} className="text-muted-foreground" />
                          </div>
                          <div>
                            <h4 className="text-sm font-medium text-foreground">{cred.name}</h4>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {cred.provider || cred.type} • Created {new Date(cred.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant={cred.is_valid !== false ? 'success' : 'destructive'} className="text-xs">
                            {cred.is_valid !== false ? 'Valid' : 'Invalid'}
                          </Badge>
                          <Link
                            to="/credentials"
                            className="p-2 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink size={16} />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'executions' && (
              <div>
                {/* Header with filters and refresh */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <p className="text-sm text-muted-foreground">
                      Recent workflow executions
                    </p>
                    {/* Status filter */}
                    <div className="flex items-center gap-1 bg-secondary/50 rounded-lg p-1">
                        {['all', 'success', 'error', 'running'].map((filter) => {
                        const count = filter === 'all' ? executions.length
                          : filter === 'success' ? executions.filter(e => e.status === 'success' || e.status === 'completed').length
                          : filter === 'error' ? executions.filter(e => e.status === 'error' || e.status === 'failed').length
                          : executions.filter(e => e.status === filter).length;
                        return (
                        <button
                          key={filter}
                          onClick={() => setExecutionFilter(filter)}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${executionFilter === filter
                            ? 'bg-white text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                          {filter.charAt(0).toUpperCase() + filter.slice(1)}
                          {filter !== 'all' && (
                            <span className="ml-1 text-muted-foreground">
                              ({count})
                            </span>
                          )}
                        </button>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    onClick={refreshExecutions}
                    disabled={executionsRefreshing}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground border border-border/50 rounded-lg hover:bg-secondary transition-all"
                  >
                    <RefreshCw size={14} className={executionsRefreshing ? 'animate-spin' : ''} />
                    Refresh
                  </button>
                </div>

                {/* Live indicator */}
                {websocketService.isConnected && (
                  <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    Live updates enabled
                  </div>
                )}

                {/* Executions list */}
                {!executions ? (
                  <SkeletonExecutionsList />
                ) : filteredExecutions.length === 0 ? (
                  <Card className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent shadow-none">
                    <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
                      <Activity size={32} />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      {executionFilter === 'all' ? 'No executions yet' : `No ${executionFilter} executions`}
                    </h3>
                    <p className="text-muted-foreground mb-6 max-w-xs mx-auto">
                      {executionFilter === 'all'
                        ? 'Run a workflow to see execution history here'
                        : `No executions with status "${executionFilter}" found`}
                    </p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {filteredExecutions.slice(0, 20).map((exec) => {
                      const duration = exec.completed_at && exec.started_at
                        ? ((new Date(exec.completed_at) - new Date(exec.started_at)) / 1000).toFixed(1)
                        : null;
                      const isExpanded = expandedExecution === exec.id;

                      return (
                        <div key={exec.id} className="border border-border/50 rounded-lg overflow-hidden">
                          {/* Main execution row */}
                          <div
                            className="flex items-center justify-between p-4 hover:bg-secondary/30 transition-all group cursor-pointer"
                            onClick={() => setExpandedExecution(isExpanded ? null : exec.id)}
                          >
                            <div className="flex items-center gap-4">
                              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${(exec.status === 'success' || exec.status === 'completed') ? 'bg-green-100' :
                                (exec.status === 'error' || exec.status === 'failed') ? 'bg-red-100' :
                                  exec.status === 'running' ? 'bg-blue-100' :
                                    'bg-secondary'
                                }`}>
                                {(exec.status === 'success' || exec.status === 'completed') ? (
                                  <CheckCircle2 size={18} className="text-green-600" />
                                ) : (exec.status === 'error' || exec.status === 'failed') ? (
                                  <XCircle size={18} className="text-red-600" />
                                ) : exec.status === 'running' ? (
                                  <Loader2 size={18} className="text-blue-600 animate-spin" />
                                ) : (
                                  <Play size={18} className="text-muted-foreground" />
                                )}
                              </div>
                              <div>
                                <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                  {exec.workflow_name || `Workflow ${exec.workflow_id?.slice(0, 8) || 'Unknown'}`}
                                </h4>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {new Date(exec.started_at).toLocaleString()}
                                  {exec.nodes_executed !== undefined && exec.total_nodes !== undefined && (
                                    <span className="ml-2">
                                      • {exec.nodes_executed}/{exec.total_nodes} nodes
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              {duration && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Clock size={12} />
                                  {duration}s
                                </div>
                              )}
                              <Badge
                                variant={
                                  (exec.status === 'success' || exec.status === 'completed') ? 'success' :
                                    (exec.status === 'error' || exec.status === 'failed') ? 'destructive' :
                                      exec.status === 'running' ? 'default' :
                                        'secondary'
                                }
                                className="text-xs capitalize"
                              >
                                {exec.status}
                              </Badge>
                              {/* Action buttons */}
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    exec.workflow_id && navigate(`/workflows/${exec.workflow_id}/designer?executionId=${exec.id}`);
                                  }}
                                  className="p-1.5 hover:bg-secondary rounded transition-colors"
                                  title="View Workflow"
                                >
                                  <Eye size={14} />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    rerunWorkflow(exec.workflow_id, exec.workflow_name);
                                  }}
                                  disabled={rerunningWorkflow === exec.workflow_id || exec.status === 'running'}
                                  className="p-1.5 hover:bg-secondary rounded transition-colors disabled:opacity-50"
                                  title="Re-run Workflow"
                                >
                                  {rerunningWorkflow === exec.workflow_id ? (
                                    <Loader2 size={14} className="animate-spin" />
                                  ) : (
                                    <RotateCcw size={14} />
                                  )}
                                </button>
                              </div>
                              {/* Expand indicator */}
                              {isExpanded ? (
                                <ChevronUp size={16} className="text-muted-foreground" />
                              ) : (
                                <ChevronDown size={16} className="text-muted-foreground" />
                              )}
                            </div>
                          </div>

                          {/* Expanded details */}
                          {isExpanded && (
                            <div className="px-4 pb-4 pt-0 border-t border-border/30 bg-secondary/20">
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-3">
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">Execution ID</p>
                                  <p className="text-xs font-mono text-foreground">{exec.id?.slice(0, 12)}...</p>
                                </div>
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">Started</p>
                                  <p className="text-xs text-foreground">{new Date(exec.started_at).toLocaleString()}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">Completed</p>
                                  <p className="text-xs text-foreground">
                                    {exec.completed_at ? new Date(exec.completed_at).toLocaleString() : 'In progress...'}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">Duration</p>
                                  <p className="text-xs text-foreground">{duration ? `${duration}s` : 'Running...'}</p>
                                </div>
                              </div>

                              {/* Error message if failed */}
                              {(exec.status === 'error' || exec.status === 'failed') && exec.error && (
                                <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                                  <div className="flex items-start gap-2">
                                    <AlertCircle size={14} className="text-red-600 mt-0.5 flex-shrink-0" />
                                    <div>
                                      <p className="text-xs font-medium text-red-800">Error Details</p>
                                      <p className="text-xs text-red-700 mt-1 font-mono">
                                        {typeof exec.error === 'string' ? exec.error : exec.error.message || JSON.stringify(exec.error)}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Action buttons */}
                              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/30">
                                <button
                                  onClick={() => exec.workflow_id && navigate(`/workflows/${exec.workflow_id}/designer?executionId=${exec.id}`)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                                >
                                  <Eye size={12} />
                                  View Workflow
                                </button>
                                <button
                                  onClick={() => rerunWorkflow(exec.workflow_id, exec.workflow_name)}
                                  disabled={rerunningWorkflow === exec.workflow_id || exec.status === 'running'}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border/50 rounded-md hover:bg-secondary transition-colors disabled:opacity-50"
                                >
                                  {rerunningWorkflow === exec.workflow_id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <RotateCcw size={12} />
                                  )}
                                  Re-run
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
                }
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;