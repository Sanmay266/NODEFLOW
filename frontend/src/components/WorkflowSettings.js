import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { useNotifications } from './NotificationProvider';
import Sidebar from './layout/Sidebar';
import Card from './ui/Card';
import Badge from './ui/Badge';
import {
  ArrowLeft,
  Save,
  Trash2,
  Settings,
  Clock,
  Shield,
  AlertTriangle,
  Loader2
} from 'lucide-react';

const WorkflowSettings = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const notifications = useNotifications();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [workflow, setWorkflow] = useState(null);
  const [settings, setSettings] = useState({
    name: '',
    description: '',
    tags: [],
    is_active: false,
    timeout: 300,
    retry_on_failure: false,
    max_retries: 3,
    retry_delay: 5,
    error_workflow_id: null,
    on_error: 'stop'
  });

  useEffect(() => {
    loadWorkflow();
  }, [id]);

  const loadWorkflow = async () => {
    try {
      setLoading(true);
      const data = await api.workflows.get(id);
      setWorkflow(data);
      setSettings({
        name: data.name || '',
        description: data.description || '',
        tags: data.tags || [],
        is_active: data.is_active || false,
        timeout: data.timeout || 300,
        retry_on_failure: data.retry_on_failure || false,
        max_retries: data.max_retries || 3,
        retry_delay: data.retry_delay || 5,
        error_workflow_id: data.error_workflow_id || null,
        on_error: data.on_error || 'stop'
      });
    } catch (error) {
      console.error('Error loading workflow:', error);
      notifications.error('Failed to load workflow settings', {
        details: error.message
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.workflows.update(id, settings);
      notifications.success('Workflow settings saved successfully');
      navigate(`/workflows/${id}/designer`);
    } catch (error) {
      console.error('Error saving settings:', error);
      notifications.error('Failed to save workflow settings', {
        details: error.message
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this workflow? This action cannot be undone.')) {
      return;
    }

    try {
      await api.workflows.delete(id);
      notifications.success('Workflow deleted successfully');
      navigate('/dashboard');
    } catch (error) {
      console.error('Error deleting workflow:', error);
      notifications.error('Failed to delete workflow', {
        details: error.message
      });
    }
  };

  const handleSidebarToggle = (isCollapsed) => {
    setSidebarCollapsed(isCollapsed);
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
        <Sidebar onSidebarToggle={handleSidebarToggle} />
        <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
      <Sidebar onSidebarToggle={handleSidebarToggle} />

      <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
        <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden">
          <div className="p-8 overflow-y-auto h-full">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate(`/workflows/${id}/designer`)}
                  className="p-2 hover:bg-secondary rounded-lg transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Workflow Settings</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    {workflow?.name || 'Untitled Workflow'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save Changes
                  </>
                )}
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-1 border-b border-border/50 mb-6">
              <button
                className={`pb-3 px-4 text-sm font-medium transition-all relative ${
                  activeTab === 'general'
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('general')}
              >
                <div className="flex items-center gap-2">
                  <Settings size={16} />
                  General
                </div>
                {activeTab === 'general' && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary"></div>
                )}
              </button>
              <button
                className={`pb-3 px-4 text-sm font-medium transition-all relative ${
                  activeTab === 'execution'
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('execution')}
              >
                <div className="flex items-center gap-2">
                  <Clock size={16} />
                  Execution
                </div>
                {activeTab === 'execution' && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary"></div>
                )}
              </button>
              <button
                className={`pb-3 px-4 text-sm font-medium transition-all relative ${
                  activeTab === 'danger'
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('danger')}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} />
                  Danger Zone
                </div>
                {activeTab === 'danger' && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary"></div>
                )}
              </button>
            </div>

            {/* Tab Content */}
            {activeTab === 'general' && (
              <div className="space-y-6 max-w-2xl">
                <Card className="p-6 border border-border/50">
                  <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        Workflow Name
                      </label>
                      <input
                        type="text"
                        value={settings.name}
                        onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                        className="w-full px-3 py-2 border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="Enter workflow name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        Description
                      </label>
                      <textarea
                        value={settings.description}
                        onChange={(e) => setSettings({ ...settings, description: e.target.value })}
                        className="w-full px-3 py-2 border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px]"
                        placeholder="Describe what this workflow does"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.is_active}
                          onChange={(e) => setSettings({ ...settings, is_active: e.target.checked })}
                          className="w-4 h-4 text-primary border-border/50 rounded focus:ring-2 focus:ring-primary/20"
                        />
                        <span className="text-sm font-medium text-foreground">
                          Active
                        </span>
                      </label>
                      <p className="text-xs text-muted-foreground mt-1 ml-6">
                        Enable this workflow to run on triggers
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            )}

            {activeTab === 'execution' && (
              <div className="space-y-6 max-w-2xl">
                <Card className="p-6 border border-border/50">
                  <h3 className="text-lg font-semibold mb-4">Execution Settings</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        Timeout (seconds)
                      </label>
                      <input
                        type="number"
                        value={settings.timeout}
                        onChange={(e) => setSettings({ ...settings, timeout: parseInt(e.target.value) || 300 })}
                        className="w-full px-3 py-2 border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                        min="1"
                        max="3600"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Maximum time allowed for workflow execution
                      </p>
                    </div>

                    <div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.retry_on_failure}
                          onChange={(e) => setSettings({ ...settings, retry_on_failure: e.target.checked })}
                          className="w-4 h-4 text-primary border-border/50 rounded focus:ring-2 focus:ring-primary/20"
                        />
                        <span className="text-sm font-medium text-foreground">
                          Retry on Failure
                        </span>
                      </label>
                      <p className="text-xs text-muted-foreground mt-1 ml-6">
                        Automatically retry failed executions
                      </p>
                    </div>

                    {settings.retry_on_failure && (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-foreground mb-2">
                            Max Retries
                          </label>
                          <input
                            type="number"
                            value={settings.max_retries}
                            onChange={(e) => setSettings({ ...settings, max_retries: parseInt(e.target.value) || 3 })}
                            className="w-full px-3 py-2 border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                            min="1"
                            max="10"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-foreground mb-2">
                            Retry Delay (seconds)
                          </label>
                          <input
                            type="number"
                            value={settings.retry_delay}
                            onChange={(e) => setSettings({ ...settings, retry_delay: parseInt(e.target.value) || 5 })}
                            className="w-full px-3 py-2 border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                            min="1"
                            max="300"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        On Error
                      </label>
                      <select
                        value={settings.on_error}
                        onChange={(e) => setSettings({ ...settings, on_error: e.target.value })}
                        className="w-full px-3 py-2 border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        <option value="stop">Stop Execution</option>
                        <option value="continue">Continue with Next Node</option>
                        <option value="trigger_workflow">Trigger Error Workflow</option>
                      </select>
                      <p className="text-xs text-muted-foreground mt-1">
                        What to do when a node fails
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            )}

            {activeTab === 'danger' && (
              <div className="space-y-6 max-w-2xl">
                <Card className="p-6 border border-red-200 bg-red-50">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-red-900 mb-2">Delete Workflow</h3>
                      <p className="text-sm text-red-700 mb-4">
                        Once you delete a workflow, there is no going back. This will permanently delete the workflow, 
                        all its execution history, and any associated data.
                      </p>
                      <button
                        onClick={handleDelete}
                        className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg font-medium text-sm hover:bg-red-700 transition-all"
                      >
                        <Trash2 size={16} />
                        Delete This Workflow
                      </button>
                    </div>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkflowSettings;
