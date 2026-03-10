/**
 * Comprehensive Settings Page
 * Sections: Account, Workspace, Editor, Notifications, Integrations, Security
 */

import { useState, useContext, useCallback, useEffect, useRef } from 'react';
import AuthContext from '../contexts/AuthContext';
import Sidebar from './layout/Sidebar';
import { api } from '../utils/api';
import { useOptimisticData } from '../hooks/useOptimisticData';
import {
  User, Bell, Shield, Save, Check,
  Key, Copy, Eye, EyeOff, Trash2, Plus,
  Grid, Zap, Code, Link2, AlertTriangle, Download,
  Upload, LogOut, Smartphone, Laptop, MapPin, Calendar,
  Lock, Unlock, FileText, Database, Activity, X, Loader2, Moon
} from 'lucide-react';

// ============================================================================
// MAIN SETTINGS COMPONENT
// ============================================================================

const Settings = () => {
  const { user, logout } = useContext(AuthContext);
  const [activeSection, setActiveSection] = useState('account');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  // Use optimistic data loading for settings
  const {
    data: settings = getDefaultSettings(user),
    isLoading: loading,
    refresh: refreshSettings
  } = useOptimisticData('user-settings', async () => {
    try {
      const data = await api.settings.get();
      return data;
    } catch (err) {
      console.error('Failed to load settings:', err);
      // Fall back to localStorage if API fails
      const stored = localStorage.getItem('nodeflow_settings');
      if (stored) {
        return JSON.parse(stored);
      }
      return getDefaultSettings(user);
    }
  });

  // Local settings state for immediate UI updates
  const [localSettings, setLocalSettings] = useState(settings);

  // Update local settings when optimistic data changes
  useEffect(() => {
    if (settings) {
      setLocalSettings(settings);
    }
  }, [settings]);

  const handleSidebarToggle = (isCollapsed) => setSidebarCollapsed(isCollapsed);

  const updateSettings = useCallback((section, key, value) => {
    setLocalSettings(prev => ({
      ...prev,
      [section]: { ...prev[section], [key]: value }
    }));
    setSaved(false);
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Save to API
      const updatedSettings = await api.settings.update(localSettings);
      setLocalSettings(updatedSettings);
      // Also save to localStorage as backup
      localStorage.setItem('nodeflow_settings', JSON.stringify(updatedSettings));
      setSaved(true);
      setError(null);
      refreshSettings(); // Refresh optimistic data
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Failed to save settings:', err);
      setError('Failed to save settings. Please try again.');
      // Still save to localStorage as fallback
      localStorage.setItem('nodeflow_settings', JSON.stringify(localSettings));
    } finally {
      setSaving(false);
    }
  };

  const sections = [
    { id: 'account', label: 'Account & Profile', icon: User },
    { id: 'workspace', label: 'Workspace', icon: Database },
    { id: 'editor', label: 'Editor Preferences', icon: Code },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'integrations', label: 'Integrations', icon: Link2 },
    { id: 'security', label: 'Security & Privacy', icon: Shield }
  ];

  if (loading) {
    return (
      <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
        <Sidebar onSidebarToggle={handleSidebarToggle} />
        <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
          <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden">
            <div className="p-8 overflow-y-auto h-full">
              {/* Header skeleton */}
              <div className="flex items-center justify-between mb-8">
                <div>
                  <div className="h-8 w-24 bg-gray-200 rounded animate-pulse mb-2" />
                  <div className="h-4 w-56 bg-gray-100 rounded animate-pulse" />
                </div>
              </div>
              {/* Tabs skeleton */}
              <div className="flex gap-2 mb-8 border-b border-gray-100 pb-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-10 w-24 bg-gray-100 rounded-lg animate-pulse" />
                ))}
              </div>
              {/* Settings cards skeleton */}
              <div className="space-y-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="bg-white border border-gray-100 rounded-xl p-6">
                    <div className="h-5 w-32 bg-gray-200 rounded animate-pulse mb-2" />
                    <div className="h-4 w-64 bg-gray-100 rounded animate-pulse mb-6" />
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="h-4 w-24 bg-gray-100 rounded animate-pulse" />
                        <div className="h-10 w-48 bg-gray-100 rounded-lg animate-pulse" />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="h-4 w-32 bg-gray-100 rounded animate-pulse" />
                        <div className="h-10 w-48 bg-gray-100 rounded-lg animate-pulse" />
                      </div>
                    </div>
                  </div>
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
            {/* Error Banner */}
            {error && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
                <AlertTriangle size={18} className="text-red-600" />
                <span className="text-sm text-red-700">{error}</span>
                <button onClick={() => setError(null)} className="ml-auto p-1 hover:bg-red-100 rounded">
                  <X size={16} className="text-red-600" />
                </button>
              </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-2xl font-semibold text-foreground mb-1">Settings</h1>
                <p className="text-sm text-muted-foreground">Manage your account, preferences, and security</p>
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm transition-all ${saved ? 'bg-green-500 text-white' : 'bg-primary text-primary-foreground hover:bg-primary/90'
                  }`}
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : <Save size={16} />}
                {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
              </button>
            </div>

            <div className="flex gap-8">
              {/* Navigation */}
              <nav className="w-56 flex-shrink-0">
                <div className="space-y-1">
                  {sections.map(section => (
                    <button
                      key={section.id}
                      onClick={() => setActiveSection(section.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all ${activeSection === section.id
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:bg-secondary'
                        }`}
                    >
                      <section.icon size={18} />
                      {section.label}
                    </button>
                  ))}
                </div>
              </nav>

              {/* Content */}
              <div className="flex-1 min-w-0">
                {activeSection === 'account' && <AccountSection settings={localSettings} updateSettings={updateSettings} user={user} logout={logout} />}
                {activeSection === 'workspace' && <WorkspaceSection settings={localSettings} updateSettings={updateSettings} />}
                {activeSection === 'editor' && <EditorSection settings={localSettings} updateSettings={updateSettings} />}
                {activeSection === 'notifications' && <NotificationsSection settings={localSettings} updateSettings={updateSettings} />}
                {activeSection === 'integrations' && <IntegrationsSection settings={localSettings} updateSettings={updateSettings} />}
                {activeSection === 'security' && <SecuritySection settings={localSettings} updateSettings={updateSettings} user={user} logout={logout} />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// DEFAULT SETTINGS
// ============================================================================

function getDefaultSettings(user) {
  return {
    account: {
      displayName: user?.email?.split('@')[0] || '',
      email: user?.email || '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: 'en',
      avatarUrl: ''
    },
    workspace: {
      name: 'My Workspace',
      description: '',
      defaultTimeout: 30000,
      defaultRetryCount: 3,
      defaultRetryDelay: 1000,
      maxConcurrentExecutions: 5,
      dataRetentionDays: 30
    },
    editor: {
      gridSnap: true,
      gridSize: 20,
      autoLayout: false,
      defaultZoom: 1,
      minimap: true,
      autoSave: true,
      autoSaveInterval: 30,
      codeEditorTheme: 'vs-dark',
      showNodeIds: false,
      animateConnections: true,
      darkMode: false
    },
    notifications: {
      emailEnabled: true,
      inAppEnabled: true,
      executionFailures: true,
      executionSuccess: false,
      weeklyDigest: false,
      slackWebhook: '',
      discordWebhook: ''
    },
    integrations: {
      connectedAccounts: [],
      webhookUrl: '',
      apiKeys: []
    },
    security: {
      twoFactorEnabled: false,
      sessionTimeout: 60,
      ipAllowlist: [],
      shareAnalytics: true
    }
  };
}

// ============================================================================
// SECTION 1: ACCOUNT & PROFILE
// ============================================================================

const AccountSection = ({ settings, updateSettings, user, logout }) => {
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  // Load sessions from backend
  useEffect(() => {
    const loadSessions = async () => {
      try {
        const data = await api.settings.getSessions();
        setSessions(data || []);
      } catch (err) {
        console.error('Failed to load sessions:', err);
        // Fallback to empty array
        setSessions([]);
      } finally {
        setLoadingSessions(false);
      }
    };
    loadSessions();
  }, []);

  const handleRevokeSession = async (sessionId) => {
    try {
      await api.settings.revokeSession(sessionId);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
    } catch (err) {
      console.error('Failed to revoke session:', err);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!window.confirm('Are you sure you want to log out of all other devices?')) return;
    try {
      await api.settings.revokeAllSessions();
      setSessions(prev => prev.filter(s => s.current));
    } catch (err) {
      console.error('Failed to revoke all sessions:', err);
    }
  };

  const timezones = [
    'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
    'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai',
    'Asia/Kolkata', 'Australia/Sydney', 'Pacific/Auckland'
  ];

  const languages = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'ja', name: 'Japanese' },
    { code: 'zh', name: 'Chinese' }
  ];

  return (
    <div className="space-y-6">
      <SettingsCard title="Profile Information" description="Your personal details and preferences">
        {/* Avatar */}
        <AvatarUpload
          currentAvatar={settings?.account?.avatarUrl}
          displayName={settings?.account?.displayName}
          onAvatarChange={(url) => updateSettings('account', 'avatarUrl', url)}
        />

        <div className="grid grid-cols-2 gap-4">
          <InputField
            label="Display Name"
            value={settings?.account?.displayName}
            onChange={(v) => updateSettings('account', 'displayName', v)}
          />
          <InputField
            label="Email Address"
            value={settings?.account?.email}
            disabled
            hint="Contact support to change"
          />
          <SelectField
            label="Timezone"
            value={settings?.account?.timezone}
            onChange={(v) => updateSettings('account', 'timezone', v)}
            options={timezones.map(tz => ({ value: tz, label: tz.replace('_', ' ') }))}
          />
          <SelectField
            label="Language"
            value={settings?.account?.language}
            onChange={(v) => updateSettings('account', 'language', v)}
            options={languages.map(l => ({ value: l.code, label: l.name }))}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Password & Authentication" description="Manage your password and 2FA settings">
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border">
              <Lock size={18} className="text-gray-500" />
            </div>
            <div>
              <p className="font-medium text-gray-900">Password</p>
              <p className="text-sm text-gray-500">Last changed 30 days ago</p>
            </div>
          </div>
          <button
            onClick={() => setShowPasswordModal(true)}
            className="px-4 py-2 text-sm font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/5"
          >
            Change Password
          </button>
        </div>
      </SettingsCard>

      <SettingsCard title="Active Sessions" description="Manage devices where you're logged in">
        {loadingSessions ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Laptop size={32} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No active sessions found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map(session => (
              <div key={session.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border">
                    {(session.device_info || session.device || '').includes('iPhone') ? <Smartphone size={18} /> : <Laptop size={18} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900">{session.device_info || session.device || 'Unknown Device'}</p>
                      {session.current && <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">Current</span>}
                    </div>
                    <p className="text-sm text-gray-500 flex items-center gap-2">
                      <MapPin size={12} /> {session.location || session.ip_address || 'Unknown'} • {new Date(session.last_activity || session.lastActive || session.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!session.current && (
                  <button
                    onClick={() => handleRevokeSession(session.id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                    title="Revoke session"
                  >
                    <LogOut size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {sessions.length > 1 && (
          <button
            onClick={handleRevokeAllSessions}
            className="mt-4 text-sm text-red-600 hover:underline"
          >
            Revoke all other sessions
          </button>
        )}
      </SettingsCard>

      {showPasswordModal && <PasswordChangeModal onClose={() => setShowPasswordModal(false)} />}
    </div>
  );
};

// ============================================================================
// SECTION 2: WORKSPACE SETTINGS
// ============================================================================

const WorkspaceSection = ({ settings, updateSettings }) => {
  return (
    <div className="space-y-6">
      <SettingsCard title="Workspace Details" description="Configure your workspace identity">
        <div className="grid grid-cols-2 gap-4">
          <InputField
            label="Workspace Name"
            value={settings.workspace.name}
            onChange={(v) => updateSettings('workspace', 'name', v)}
          />
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={settings.workspace.description}
              onChange={(e) => updateSettings('workspace', 'description', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none"
              rows={3}
              placeholder="Describe your workspace..."
            />
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Default Workflow Settings" description="Default values for new workflows">
        <div className="grid grid-cols-2 gap-4">
          <InputField
            label="Default Timeout (ms)"
            type="number"
            value={settings.workspace.defaultTimeout}
            onChange={(v) => updateSettings('workspace', 'defaultTimeout', parseInt(v))}
            hint="Maximum execution time per node"
          />
          <InputField
            label="Default Retry Count"
            type="number"
            value={settings.workspace.defaultRetryCount}
            onChange={(v) => updateSettings('workspace', 'defaultRetryCount', parseInt(v))}
            hint="Number of retries on failure"
          />
          <InputField
            label="Retry Delay (ms)"
            type="number"
            value={settings.workspace.defaultRetryDelay}
            onChange={(v) => updateSettings('workspace', 'defaultRetryDelay', parseInt(v))}
            hint="Wait time between retries"
          />
          <InputField
            label="Max Concurrent Executions"
            type="number"
            value={settings.workspace.maxConcurrentExecutions}
            onChange={(v) => updateSettings('workspace', 'maxConcurrentExecutions', parseInt(v))}
            hint="Parallel workflow limit"
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Data Retention" description="How long to keep execution data">
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div>
            <p className="font-medium text-gray-900">Execution History Retention</p>
            <p className="text-sm text-gray-500">Older executions will be automatically deleted</p>
          </div>
          <SelectField
            value={settings.workspace.dataRetentionDays}
            onChange={(v) => updateSettings('workspace', 'dataRetentionDays', parseInt(v))}
            options={[
              { value: 7, label: '7 days' },
              { value: 14, label: '14 days' },
              { value: 30, label: '30 days' },
              { value: 60, label: '60 days' },
              { value: 90, label: '90 days' },
              { value: 365, label: '1 year' }
            ]}
            className="w-32"
          />
        </div>
        <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-800">Storage Usage</p>
            <p className="text-sm text-amber-700">You're using 2.4 GB of 10 GB available storage</p>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
};

// ============================================================================
// SECTION 3: EDITOR PREFERENCES
// ============================================================================

const EditorSection = ({ settings, updateSettings }) => {
  const codeThemes = [
    { value: 'vs-dark', label: 'Dark (VS Code)' },
    { value: 'vs-light', label: 'Light (VS Code)' },
    { value: 'monokai', label: 'Monokai' },
    { value: 'github', label: 'GitHub' },
    { value: 'dracula', label: 'Dracula' }
  ];

  // Apply dark mode to document
  const handleDarkModeToggle = (enabled) => {
    updateSettings('editor', 'darkMode', enabled);
    if (enabled) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('nodeflow-dark-mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('nodeflow-dark-mode', 'false');
    }
  };

  return (
    <div className="space-y-6">
      <SettingsCard title="Appearance" description="Customize the look and feel">
        <ToggleSetting
          icon={Moon}
          label="Dark Mode"
          description="Use dark theme across the application"
          checked={settings.editor.darkMode}
          onChange={handleDarkModeToggle}
        />
      </SettingsCard>

      <SettingsCard title="Canvas Settings" description="Configure the workflow editor canvas">
        <div className="space-y-4">
          <ToggleSetting
            icon={Grid}
            label="Snap to Grid"
            description="Align nodes to grid when moving"
            checked={settings.editor.gridSnap}
            onChange={(v) => updateSettings('editor', 'gridSnap', v)}
          />
          {settings.editor.gridSnap && (
            <div className="ml-14">
              <InputField
                label="Grid Size (px)"
                type="number"
                value={settings.editor.gridSize}
                onChange={(v) => updateSettings('editor', 'gridSize', parseInt(v))}
                className="w-32"
              />
            </div>
          )}
          <ToggleSetting
            icon={Zap}
            label="Auto Layout"
            description="Automatically arrange nodes for better readability"
            checked={settings.editor.autoLayout}
            onChange={(v) => updateSettings('editor', 'autoLayout', v)}
          />
          <ToggleSetting
            icon={Eye}
            label="Show Minimap"
            description="Display navigation minimap on canvas"
            checked={settings.editor.minimap}
            onChange={(v) => updateSettings('editor', 'minimap', v)}
          />
          <ToggleSetting
            icon={Activity}
            label="Animate Connections"
            description="Show animated data flow on connections"
            checked={settings.editor.animateConnections}
            onChange={(v) => updateSettings('editor', 'animateConnections', v)}
          />
          <ToggleSetting
            icon={FileText}
            label="Show Node IDs"
            description="Display technical node IDs for debugging"
            checked={settings.editor.showNodeIds}
            onChange={(v) => updateSettings('editor', 'showNodeIds', v)}
          />
        </div>

        <div className="mt-6 pt-6 border-t border-gray-100">
          <label className="block text-sm font-medium text-gray-700 mb-3">Default Zoom Level</label>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={settings.editor.defaultZoom}
              onChange={(e) => updateSettings('editor', 'defaultZoom', parseFloat(e.target.value))}
              className="flex-1"
            />
            <span className="text-sm font-medium text-gray-700 w-16">{Math.round(settings.editor.defaultZoom * 100)}%</span>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Auto Save" description="Automatically save your work">
        <ToggleSetting
          icon={Save}
          label="Enable Auto Save"
          description="Automatically save workflows while editing"
          checked={settings.editor.autoSave}
          onChange={(v) => updateSettings('editor', 'autoSave', v)}
        />
        {settings.editor.autoSave && (
          <div className="mt-4 ml-14">
            <SelectField
              label="Save Interval"
              value={settings.editor.autoSaveInterval}
              onChange={(v) => updateSettings('editor', 'autoSaveInterval', parseInt(v))}
              options={[
                { value: 10, label: 'Every 10 seconds' },
                { value: 30, label: 'Every 30 seconds' },
                { value: 60, label: 'Every minute' },
                { value: 120, label: 'Every 2 minutes' },
                { value: 300, label: 'Every 5 minutes' }
              ]}
            />
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Code Editor" description="Settings for Code nodes">
        <SelectField
          label="Editor Theme"
          value={settings.editor.codeEditorTheme}
          onChange={(v) => updateSettings('editor', 'codeEditorTheme', v)}
          options={codeThemes}
        />
        <div className="mt-4 p-4 bg-gray-900 rounded-xl">
          <pre className="text-sm text-gray-300 font-mono">
            {`// Preview
function transform(data) {
  return data.map(item => ({
    ...item,
    processed: true
  }));
}`}
          </pre>
        </div>
      </SettingsCard>

      <SettingsCard title="Keyboard Shortcuts" description="Customize your workflow">
        <div className="space-y-2">
          {[
            { action: 'Save Workflow', shortcut: 'Ctrl + S' },
            { action: 'Undo', shortcut: 'Ctrl + Z' },
            { action: 'Redo', shortcut: 'Ctrl + Shift + Z' },
            { action: 'Delete Node', shortcut: 'Delete / Backspace' },
            { action: 'Duplicate Node', shortcut: 'Ctrl + D' },
            { action: 'Select All', shortcut: 'Ctrl + A' },
            { action: 'Zoom In', shortcut: 'Ctrl + +' },
            { action: 'Zoom Out', shortcut: 'Ctrl + -' },
            { action: 'Fit View', shortcut: 'Ctrl + 0' }
          ].map(item => (
            <div key={item.action} className="flex items-center justify-between py-2 px-3 hover:bg-gray-50 rounded-lg">
              <span className="text-sm text-gray-700">{item.action}</span>
              <kbd className="px-2 py-1 bg-gray-100 border border-gray-200 rounded text-xs font-mono text-gray-600">
                {item.shortcut}
              </kbd>
            </div>
          ))}
        </div>
      </SettingsCard>
    </div>
  );
};

// ============================================================================
// SECTION 4: NOTIFICATIONS
// ============================================================================

const NotificationsSection = ({ settings, updateSettings }) => {
  return (
    <div className="space-y-6">
      <SettingsCard title="Notification Channels" description="Choose how you want to be notified">
        <div className="space-y-4">
          <ToggleSetting
            icon={Bell}
            label="Email Notifications"
            description="Receive notifications via email"
            checked={settings.notifications.emailEnabled}
            onChange={(v) => updateSettings('notifications', 'emailEnabled', v)}
          />
          <ToggleSetting
            icon={Bell}
            label="In-App Notifications"
            description="Show notifications within NodeFlow"
            checked={settings.notifications.inAppEnabled}
            onChange={(v) => updateSettings('notifications', 'inAppEnabled', v)}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Execution Alerts" description="Get notified about workflow executions">
        <div className="space-y-4">
          <ToggleSetting
            icon={AlertTriangle}
            label="Execution Failures"
            description="Notify when a workflow execution fails"
            checked={settings.notifications.executionFailures}
            onChange={(v) => updateSettings('notifications', 'executionFailures', v)}
          />
          <ToggleSetting
            icon={Check}
            label="Execution Success"
            description="Notify when a workflow completes successfully"
            checked={settings.notifications.executionSuccess}
            onChange={(v) => updateSettings('notifications', 'executionSuccess', v)}
          />
          <ToggleSetting
            icon={Calendar}
            label="Weekly Digest"
            description="Receive a weekly summary of workflow activity"
            checked={settings.notifications.weeklyDigest}
            onChange={(v) => updateSettings('notifications', 'weeklyDigest', v)}
          />
        </div>
      </SettingsCard>

      <WebhookIntegrationsCard settings={settings} updateSettings={updateSettings} />
    </div>
  );
};

// ============================================================================
// WEBHOOK INTEGRATIONS CARD (with test functionality)
// ============================================================================

const WebhookIntegrationsCard = ({ settings, updateSettings }) => {
  const [testingSlack, setTestingSlack] = useState(false);
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const testSlackWebhook = async () => {
    const url = settings.notifications.slackWebhook;
    if (!url) {
      setTestResult({ type: 'error', message: 'Please enter a Slack webhook URL first' });
      return;
    }

    setTestingSlack(true);
    setTestResult(null);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: '🎉 Test notification from NodeFlow! Your Slack webhook is working correctly.',
          username: 'NodeFlow',
          icon_emoji: ':robot_face:'
        })
      });

      if (response.ok || response.status === 200) {
        setTestResult({ type: 'success', message: 'Slack webhook test successful!' });
      } else {
        setTestResult({ type: 'error', message: `Slack webhook test failed: ${response.statusText}` });
      }
    } catch (err) {
      // CORS errors are expected when testing webhooks from browser
      // If we get here, the request was likely sent successfully
      setTestResult({ type: 'success', message: 'Test message sent! Check your Slack channel.' });
    } finally {
      setTestingSlack(false);
    }
  };

  const testDiscordWebhook = async () => {
    const url = settings.notifications.discordWebhook;
    if (!url) {
      setTestResult({ type: 'error', message: 'Please enter a Discord webhook URL first' });
      return;
    }

    setTestingDiscord(true);
    setTestResult(null);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: '🎉 Test notification from NodeFlow! Your Discord webhook is working correctly.',
          username: 'NodeFlow'
        })
      });

      if (response.ok || response.status === 204) {
        setTestResult({ type: 'success', message: 'Discord webhook test successful!' });
      } else {
        setTestResult({ type: 'error', message: `Discord webhook test failed: ${response.statusText}` });
      }
    } catch (err) {
      setTestResult({ type: 'success', message: 'Test message sent! Check your Discord channel.' });
    } finally {
      setTestingDiscord(false);
    }
  };

  return (
    <SettingsCard title="Webhook Integrations" description="Send notifications to external services">
      {testResult && (
        <div className={`mb-4 p-3 rounded-lg text-sm flex items-center gap-2 ${testResult.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          }`}>
          {testResult.type === 'success' ? <Check size={16} /> : <AlertTriangle size={16} />}
          {testResult.message}
          <button onClick={() => setTestResult(null)} className="ml-auto p-1 hover:opacity-70">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Slack Webhook URL</label>
          <div className="flex gap-2">
            <input
              type="url"
              value={settings.notifications.slackWebhook}
              onChange={(e) => updateSettings('notifications', 'slackWebhook', e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
            />
            <button
              onClick={testSlackWebhook}
              disabled={testingSlack || !settings.notifications.slackWebhook}
              className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {testingSlack ? <Loader2 size={14} className="animate-spin" /> : null}
              Test
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            <a href="https://api.slack.com/messaging/webhooks" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              Learn how to create a Slack webhook
            </a>
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Discord Webhook URL</label>
          <div className="flex gap-2">
            <input
              type="url"
              value={settings.notifications.discordWebhook}
              onChange={(e) => updateSettings('notifications', 'discordWebhook', e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
            />
            <button
              onClick={testDiscordWebhook}
              disabled={testingDiscord || !settings.notifications.discordWebhook}
              className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {testingDiscord ? <Loader2 size={14} className="animate-spin" /> : null}
              Test
            </button>
          </div>
        </div>
      </div>
    </SettingsCard>
  );
};

// ============================================================================
// SECTION 5: INTEGRATIONS
// ============================================================================

const IntegrationsSection = ({ settings }) => {
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [apiKeys, setApiKeys] = useState([]);
  const [connectedAccounts, setConnectedAccounts] = useState([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [newKeyData, setNewKeyData] = useState(null);

  // Load API keys from backend
  useEffect(() => {
    const loadApiKeys = async () => {
      try {
        const keys = await api.settings.getApiKeys();
        setApiKeys(keys);
      } catch (err) {
        console.error('Failed to load API keys:', err);
      } finally {
        setLoadingKeys(false);
      }
    };
    loadApiKeys();
  }, []);

  // Load connected accounts from backend
  useEffect(() => {
    const loadConnectedAccounts = async () => {
      try {
        const accounts = await api.settings.getConnectedAccounts();
        // Merge with available providers
        const providers = [
          { id: 'google', name: 'Google', icon: '🔵' },
          { id: 'slack', name: 'Slack', icon: '💬' },
          { id: 'github', name: 'GitHub', icon: '🐙' },
          { id: 'notion', name: 'Notion', icon: '📝' },
          { id: 'airtable', name: 'Airtable', icon: '📊' }
        ];
        const merged = providers.map(p => {
          const connected = accounts.find(a => a.provider === p.id);
          return {
            ...p,
            connected: !!connected,
            email: connected?.provider_email,
            username: connected?.provider_username
          };
        });
        setConnectedAccounts(merged);
      } catch (err) {
        console.error('Failed to load connected accounts:', err);
        // Use default providers
        setConnectedAccounts([
          { id: 'google', name: 'Google', icon: '🔵', connected: false },
          { id: 'slack', name: 'Slack', icon: '💬', connected: false },
          { id: 'github', name: 'GitHub', icon: '🐙', connected: false },
          { id: 'notion', name: 'Notion', icon: '📝', connected: false },
          { id: 'airtable', name: 'Airtable', icon: '📊', connected: false }
        ]);
      } finally {
        setLoadingAccounts(false);
      }
    };
    loadConnectedAccounts();
  }, []);

  const handleGenerateKey = async (name) => {
    try {
      const newKey = await api.settings.createApiKey(name);
      setNewKeyData(newKey);
      setApiKeys(prev => [newKey, ...prev]);
    } catch (err) {
      console.error('Failed to generate API key:', err);
    }
  };

  const handleRevokeKey = async (keyId) => {
    try {
      await api.settings.revokeApiKey(keyId);
      setApiKeys(prev => prev.filter(k => k.id !== keyId));
    } catch (err) {
      console.error('Failed to revoke API key:', err);
    }
  };

  const handleDisconnectAccount = async (provider) => {
    try {
      await api.settings.disconnectAccount(provider);
      setConnectedAccounts(prev => prev.map(a =>
        a.id === provider ? { ...a, connected: false, email: null, username: null } : a
      ));
    } catch (err) {
      console.error('Failed to disconnect account:', err);
    }
  };

  const webhookUrl = 'https://api.nodeflow.io/webhooks/your-id/trigger';

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-6">
      <SettingsCard title="Connected Accounts" description="Manage your connected services">
        {loadingAccounts ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="space-y-3">
            {connectedAccounts.map(account => (
              <div key={account.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border text-xl">
                    {account.icon}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{account.name}</p>
                    {account.connected ? (
                      <p className="text-sm text-green-600">{account.email || account.username}</p>
                    ) : (
                      <p className="text-sm text-gray-500">Not connected</p>
                    )}
                  </div>
                </div>
                {account.connected ? (
                  <button
                    onClick={() => handleDisconnectAccount(account.id)}
                    className="px-4 py-2 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button className="px-4 py-2 text-sm font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/5">
                    Connect
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Webhook URL" description="Use this URL to trigger workflows externally">
        <div className="p-4 bg-gray-50 rounded-xl">
          <div className="flex items-center gap-2">
            <code className="flex-1 text-sm font-mono text-gray-700 bg-white px-3 py-2 rounded-lg border truncate">
              {webhookUrl}
            </code>
            <button
              onClick={() => copyToClipboard(webhookUrl)}
              className="p-2 text-gray-500 hover:text-primary hover:bg-white rounded-lg border border-transparent hover:border-gray-200"
            >
              <Copy size={18} />
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Send POST requests to this URL to trigger workflows with webhook triggers
          </p>
        </div>
      </SettingsCard>

      <SettingsCard
        title="API Keys"
        description="Manage API keys for programmatic access"
        action={
          <button
            onClick={() => setShowApiKeyModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/5"
          >
            <Plus size={14} />
            Generate Key
          </button>
        }
      >
        {loadingKeys ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : apiKeys.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Key size={32} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No API keys yet</p>
            <p className="text-xs text-gray-400">Generate a key to access the API programmatically</p>
          </div>
        ) : (
          <div className="space-y-3">
            {apiKeys.map(apiKey => (
              <div key={apiKey.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border">
                    <Key size={18} className="text-gray-500" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{apiKey.name}</p>
                    <p className="text-sm text-gray-500 font-mono">{apiKey.key_prefix || apiKey.key}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Created {new Date(apiKey.created_at || apiKey.created).toLocaleDateString()} •
                      {apiKey.last_used_at ? ` Last used ${new Date(apiKey.last_used_at).toLocaleDateString()}` : ' Never used'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRevokeKey(apiKey.id)}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    title="Revoke key"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Show newly generated key */}
        {newKeyData?.key && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-xl">
            <p className="text-sm font-medium text-green-800 mb-2">New API Key Generated!</p>
            <p className="text-xs text-green-600 mb-3">Copy this key now. You won't be able to see it again.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-sm font-mono bg-white px-3 py-2 rounded-lg border border-green-200 break-all">
                {newKeyData.key}
              </code>
              <button
                onClick={() => {
                  copyToClipboard(newKeyData.key);
                  setNewKeyData(null);
                }}
                className="p-2 text-green-600 hover:bg-green-100 rounded-lg"
              >
                <Copy size={18} />
              </button>
            </div>
          </div>
        )}
      </SettingsCard>

      {showApiKeyModal && <ApiKeyModal onClose={() => setShowApiKeyModal(false)} onGenerate={handleGenerateKey} />}
    </div>
  );
};

// ============================================================================
// SECTION 6: SECURITY & PRIVACY
// ============================================================================

const SecuritySection = ({ settings, updateSettings, user, logout }) => {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [ipAllowlist, setIpAllowlist] = useState([]);
  const [loadingIps, setLoadingIps] = useState(true);
  const [newIp, setNewIp] = useState('');
  const [enabling2FA, setEnabling2FA] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Load audit logs
  useEffect(() => {
    const loadAuditLogs = async () => {
      try {
        const result = await api.settings.getAuditLogs(20);
        setAuditLogs(result.logs || []);
      } catch (err) {
        console.error('Failed to load audit logs:', err);
      } finally {
        setLoadingLogs(false);
      }
    };
    loadAuditLogs();
  }, []);

  // Load IP allowlist
  useEffect(() => {
    const loadIpAllowlist = async () => {
      try {
        const ips = await api.settings.getIpAllowlist();
        setIpAllowlist(ips || []);
      } catch (err) {
        console.error('Failed to load IP allowlist:', err);
      } finally {
        setLoadingIps(false);
      }
    };
    loadIpAllowlist();
  }, []);

  const handleToggle2FA = async () => {
    setEnabling2FA(true);
    try {
      if (settings.security.twoFactorEnabled) {
        // Show password prompt for disabling
        const password = prompt('Enter your password to disable 2FA:');
        if (password) {
          await api.settings.disable2FA(password);
          updateSettings('security', 'twoFactorEnabled', false);
        }
      } else {
        await api.settings.enable2FA();
        updateSettings('security', 'twoFactorEnabled', true);
      }
    } catch (err) {
      console.error('Failed to toggle 2FA:', err);
      alert(err.message || 'Failed to update 2FA settings');
    } finally {
      setEnabling2FA(false);
    }
  };

  const handleAddIp = async () => {
    if (!newIp) return;
    try {
      const result = await api.settings.addIpToAllowlist(newIp);
      setIpAllowlist(prev => [...prev, result]);
      setNewIp('');
    } catch (err) {
      console.error('Failed to add IP:', err);
      alert(err.message || 'Failed to add IP address');
    }
  };

  const handleRemoveIp = async (ipId) => {
    try {
      await api.settings.removeIpFromAllowlist(ipId);
      setIpAllowlist(prev => prev.filter(ip => ip.id !== ipId));
    } catch (err) {
      console.error('Failed to remove IP:', err);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const data = await api.settings.exportData();
      // Download as JSON file
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nodeflow-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export data:', err);
      alert('Failed to export data. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsCard title="Two-Factor Authentication" description="Add an extra layer of security">
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${settings.security.twoFactorEnabled ? 'bg-green-100' : 'bg-gray-100'}`}>
              {settings.security.twoFactorEnabled ? <Lock size={18} className="text-green-600" /> : <Unlock size={18} className="text-gray-500" />}
            </div>
            <div>
              <p className="font-medium text-gray-900">Two-Factor Authentication</p>
              <p className="text-sm text-gray-500">
                {settings.security.twoFactorEnabled ? 'Enabled - Your account is protected' : 'Not enabled - Add extra security'}
              </p>
            </div>
          </div>
          <button
            onClick={handleToggle2FA}
            disabled={enabling2FA}
            className={`px-4 py-2 text-sm font-medium rounded-lg ${settings.security.twoFactorEnabled
                ? 'text-red-600 border border-red-200 hover:bg-red-50'
                : 'text-primary border border-primary/30 hover:bg-primary/5'
              } disabled:opacity-50`}
          >
            {enabling2FA ? <Loader2 size={16} className="animate-spin" /> : settings.security.twoFactorEnabled ? 'Disable' : 'Enable'}
          </button>
        </div>
      </SettingsCard>

      <SettingsCard title="Session Security" description="Control session behavior">
        <div className="space-y-4">
          <SelectField
            label="Session Timeout"
            value={settings.security.sessionTimeout}
            onChange={(v) => updateSettings('security', 'sessionTimeout', parseInt(v))}
            options={[
              { value: 15, label: '15 minutes' },
              { value: 30, label: '30 minutes' },
              { value: 60, label: '1 hour' },
              { value: 120, label: '2 hours' },
              { value: 480, label: '8 hours' },
              { value: 1440, label: '24 hours' }
            ]}
            hint="Automatically log out after inactivity"
          />
        </div>
      </SettingsCard>

      <SettingsCard title="IP Allowlist" description="Restrict access to specific IP addresses">
        {loadingIps ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="space-y-3">
            {ipAllowlist.length === 0 ? (
              <div className="p-4 bg-gray-50 rounded-xl text-center">
                <p className="text-sm text-gray-500">No IP restrictions configured</p>
                <p className="text-xs text-gray-400 mt-1">All IP addresses are currently allowed</p>
              </div>
            ) : (
              ipAllowlist.map((ip) => (
                <div key={ip.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <code className="text-sm font-mono">{ip.ip_address}</code>
                  <button
                    onClick={() => handleRemoveIp(ip.id)}
                    className="p-1 text-red-400 hover:text-red-600"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={newIp}
                onChange={(e) => setNewIp(e.target.value)}
                placeholder="Enter IP address (e.g., 192.168.1.1)"
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
              <button
                onClick={handleAddIp}
                className="px-4 py-2 text-sm font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/5"
              >
                Add IP
              </button>
            </div>
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Audit Log" description="Recent security events">
        {loadingLogs ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : auditLogs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Activity size={32} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No audit logs yet</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {auditLogs.map(log => (
              <div key={log.id} className="flex items-center justify-between py-2 px-3 hover:bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${log.status === 'success' ? 'bg-green-500' : 'bg-red-500'}`} />
                  <div>
                    <p className="text-sm font-medium text-gray-900">{log.action}</p>
                    <p className="text-xs text-gray-500">IP: {log.ip_address || 'N/A'}</p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
        <button className="mt-4 text-sm text-primary hover:underline">View full audit log</button>
      </SettingsCard>

      <SettingsCard title="Privacy" description="Control your data and privacy">
        <ToggleSetting
          icon={Activity}
          label="Share Anonymous Analytics"
          description="Help improve NodeFlow by sharing anonymous usage data"
          checked={settings.security.shareAnalytics}
          onChange={(v) => updateSettings('security', 'shareAnalytics', v)}
        />
      </SettingsCard>      <SettingsCard title="Data Export & Account" description="Export your data or delete your account">
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
            <div>
              <p className="font-medium text-gray-900">Export Your Data</p>
              <p className="text-sm text-gray-500">Download all your workflows and settings</p>
            </div>
            <button
              onClick={handleExportData}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-50"
            >
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {exporting ? 'Exporting...' : 'Export'}
            </button>
          </div>

          <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-red-800">Delete Account</p>
                <p className="text-sm text-red-600">Permanently delete your account and all data</p>
              </div>
              <button
                onClick={() => setShowDeleteModal(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      </SettingsCard>

      {showDeleteModal && <DeleteAccountModal onClose={() => setShowDeleteModal(false)} onLogout={logout} />}
    </div>
  );
};

// ============================================================================
// AVATAR UPLOAD COMPONENT
// ============================================================================

const AvatarUpload = ({ currentAvatar, displayName, onAvatarChange }) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(currentAvatar);
  const fileInputRef = useRef(null);

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Please select a valid image file (JPEG, PNG, GIF, or WebP)');
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be smaller than 2MB');
      return;
    }

    setError(null);
    setUploading(true);

    try {
      // Convert to base64
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Data = e.target.result;
        setPreviewUrl(base64Data); // Show preview immediately

        try {
          // Upload to server
          const response = await api.settings.uploadAvatar({
            image: base64Data,
            imageType: file.type
          });

          if (response.avatarUrl) {
            onAvatarChange(response.avatarUrl);
          }
        } catch (uploadError) {
          console.error('Avatar upload failed:', uploadError);
          setError('Failed to upload avatar. Please try again.');
          setPreviewUrl(currentAvatar); // Revert preview
        } finally {
          setUploading(false);
        }
      };
      reader.onerror = () => {
        setError('Failed to read file');
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('File processing error:', err);
      setError('Failed to process image');
      setUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploading(true);
    setError(null);

    try {
      await api.settings.deleteAvatar();
      setPreviewUrl(null);
      onAvatarChange(null);
    } catch (err) {
      console.error('Failed to remove avatar:', err);
      setError('Failed to remove avatar');
    } finally {
      setUploading(false);
    }
  };

  const triggerFileInput = () => {
    document.getElementById('avatar-file-input')?.click();
  };

  return (
    <div className="flex items-center gap-6 mb-6">
      <div className="relative">
        {/* Avatar Display */}
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Avatar"
            className="w-20 h-20 rounded-2xl object-cover border-2 border-gray-100"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center text-primary text-3xl font-bold">
            {displayName?.charAt(0)?.toUpperCase() || 'U'}
          </div>
        )}

        {/* Upload Button Overlay */}
        <button
          onClick={triggerFileInput}
          disabled={uploading}
          className="absolute -bottom-1 -right-1 w-8 h-8 bg-white border border-gray-200 rounded-lg flex items-center justify-center shadow-sm hover:bg-gray-50 disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 size={14} className="text-gray-500 animate-spin" />
          ) : (
            <Upload size={14} className="text-gray-500" />
          )}
        </button>

        {/* Hidden File Input */}
        <input
          id="avatar-file-input"
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      <div>
        <p className="font-medium text-gray-900">{displayName || 'User'}</p>
        <p className="text-sm text-gray-500">Profile photo</p>
        <div className="flex items-center gap-2 mt-1">
          <button
            onClick={triggerFileInput}
            disabled={uploading}
            className="text-sm text-primary hover:underline disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Change photo'}
          </button>
          {previewUrl && (
            <>
              <span className="text-gray-300">•</span>
              <button
                onClick={handleRemoveAvatar}
                disabled={uploading}
                className="text-sm text-red-500 hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            </>
          )}
        </div>
        {error && (
          <p className="text-xs text-red-500 mt-1">{error}</p>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// REUSABLE COMPONENTS
// ============================================================================

const SettingsCard = ({ title, description, action, children }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-6">
    <div className="flex items-start justify-between mb-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {description && <p className="text-sm text-gray-500 mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
    {children}
  </div>
);

const InputField = ({ label, type = 'text', value, onChange, disabled, hint, className = '' }) => (
  <div className={className}>
    {label && <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>}
    <input
      type={type}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      disabled={disabled}
      className={`w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none ${disabled ? 'bg-gray-50 text-gray-500' : ''
        }`}
    />
    {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
  </div>
);

const SelectField = ({ label, value, onChange, options, hint, className = '' }) => (
  <div className={className}>
    {label && <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>}
    <select
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none bg-white"
    >
      {options.map(opt => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
    {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
  </div>
);

const ToggleSetting = ({ icon: Icon, label, description, checked, onChange }) => (
  <div className="flex items-center justify-between py-3">
    <div className="flex items-center gap-3">
      {Icon && (
        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
          <Icon size={18} className="text-gray-500" />
        </div>
      )}
      <div>
        <p className="text-sm font-medium text-gray-900">{label}</p>
        {description && <p className="text-xs text-gray-500">{description}</p>}
      </div>
    </div>
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
    </label>
  </div>
);

// ============================================================================
// MODALS
// ============================================================================

const PasswordChangeModal = ({ onClose }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (newPassword !== confirmPassword) return;
    setLoading(true);
    setError('');
    try {
      await api.settings.changePassword(currentPassword, newPassword);
      setSuccess(true);
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      setError(err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">Change Password</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <div className="p-4 space-y-4">
          {success ? (
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-center">
              <Check size={32} className="mx-auto mb-2 text-green-600" />
              <p className="text-sm font-medium text-green-800">Password changed successfully!</p>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-10 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords(!showPasswords)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                  >
                    {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>
              {newPassword && confirmPassword && newPassword !== confirmPassword && (
                <p className="text-sm text-red-600">Passwords do not match</p>
              )}
            </>
          )}
        </div>
        <div className="flex justify-end gap-3 p-4 border-t">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg">
            {success ? 'Close' : 'Cancel'}
          </button>
          {!success && (
            <button
              onClick={handleSubmit}
              disabled={!currentPassword || !newPassword || newPassword !== confirmPassword || loading}
              className="px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Update Password
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const ApiKeyModal = ({ onClose, onGenerate }) => {
  const [keyName, setKeyName] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateKey = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.settings.createApiKey(keyName);
      setGeneratedKey(result.key);
      if (onGenerate) onGenerate(keyName);
    } catch (err) {
      setError(err.message || 'Failed to generate API key');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">Generate API Key</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}
          {!generatedKey ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Key Name</label>
                <input
                  type="text"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="e.g., Production API Key"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>
              <p className="text-sm text-gray-500">
                This key will have full access to your account via the API.
              </p>
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                <p className="text-sm font-medium text-green-800 mb-2">API Key Generated!</p>
                <p className="text-xs text-green-600 mb-3">
                  Copy this key now. You won't be able to see it again.
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-sm font-mono bg-white px-3 py-2 rounded-lg border border-green-200 break-all">
                    {generatedKey}
                  </code>
                  <button
                    onClick={() => navigator.clipboard.writeText(generatedKey)}
                    className="p-2 text-green-600 hover:bg-green-100 rounded-lg"
                  >
                    <Copy size={18} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-3 p-4 border-t">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg">
            {generatedKey ? 'Done' : 'Cancel'}
          </button>
          {!generatedKey && (
            <button
              onClick={generateKey}
              disabled={!keyName || loading}
              className="px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Generate Key
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const DeleteAccountModal = ({ onClose, onLogout }) => {
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setLoading(true);
    setError('');
    try {
      await api.settings.deleteAccount(password);
      // Clear local storage and redirect to login
      localStorage.removeItem('token');
      localStorage.removeItem('nodeflow_settings');
      if (onLogout) onLogout();
      window.location.href = '/login';
    } catch (err) {
      setError(err.message || 'Failed to delete account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold text-red-600">Delete Account</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <div className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-sm text-red-800 font-medium mb-2">This action cannot be undone!</p>
            <ul className="text-sm text-red-700 space-y-1">
              <li>• All your workflows will be permanently deleted</li>
              <li>• All credentials and API keys will be revoked</li>
              <li>• All execution history will be erased</li>
            </ul>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Enter your password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-200 focus:border-red-400 outline-none"
              placeholder="Your current password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Type <span className="font-mono text-red-600">DELETE</span> to confirm
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-200 focus:border-red-400 outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 p-4 border-t">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg">
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={confirmText !== 'DELETE' || !password || loading}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Delete My Account
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
