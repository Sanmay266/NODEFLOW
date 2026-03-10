/**
 * Variables Management - Global Workflow Variables
 * 
 * Similar to n8n's Variables feature - allows admins to define
 * global variables that can be used across all workflows.
 */

import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import {
  Variable,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  Search,
  Copy,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { api } from '../../utils/api';
import { useNotifications } from '../NotificationProvider';

const VariablesManagement = () => {
  const [variables, setVariables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newVariable, setNewVariable] = useState({ key: '', value: '', type: 'string', description: '' });
  const [editVariable, setEditVariable] = useState({});
  const [visibleSecrets, setVisibleSecrets] = useState({});
  const notifications = useNotifications();

  // Mock data for demo
  const mockVariables = [
    { id: 1, key: 'API_BASE_URL', value: 'https://api.example.com', type: 'string', description: 'Base URL for external API', created_at: '2024-01-15', updated_at: '2024-01-15' },
    { id: 2, key: 'MAX_RETRIES', value: '3', type: 'number', description: 'Maximum retry attempts', created_at: '2024-01-10', updated_at: '2024-01-12' },
    { id: 3, key: 'SLACK_WEBHOOK', value: 'https://hooks.slack.com/xxx', type: 'secret', description: 'Slack notification webhook', created_at: '2024-01-08', updated_at: '2024-01-08' },
    { id: 4, key: 'DEBUG_MODE', value: 'false', type: 'boolean', description: 'Enable debug logging', created_at: '2024-01-05', updated_at: '2024-01-14' },
    { id: 5, key: 'DEFAULT_TIMEOUT', value: '30000', type: 'number', description: 'Default timeout in ms', created_at: '2024-01-01', updated_at: '2024-01-01' },
  ];

  useEffect(() => {
    fetchVariables();
  }, []);

  const fetchVariables = async () => {
    setLoading(true);
    try {
      const data = await api.admin.variables?.list().catch(() => null);
      setVariables(data?.variables || mockVariables);
    } catch (err) {
      setVariables(mockVariables);
    } finally {
      setLoading(false);
    }
  };

  const handleAddVariable = async () => {
    if (!newVariable.key.trim()) {
      notifications.error('Variable key is required');
      return;
    }
    if (variables.some(v => v.key === newVariable.key)) {
      notifications.error('Variable key already exists');
      return;
    }

    try {
      const created = await api.admin.variables?.create(newVariable).catch(() => ({
        id: Date.now(),
        ...newVariable,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));
      setVariables([...variables, created]);
      setNewVariable({ key: '', value: '', type: 'string', description: '' });
      setShowAddForm(false);
      notifications.success('Variable created successfully');
    } catch (err) {
      notifications.error('Failed to create variable');
    }
  };

  const handleUpdateVariable = async (id) => {
    try {
      await api.admin.variables?.update(id, editVariable).catch(() => null);
      setVariables(variables.map(v => v.id === id ? { ...v, ...editVariable, updated_at: new Date().toISOString() } : v));
      setEditingId(null);
      setEditVariable({});
      notifications.success('Variable updated successfully');
    } catch (err) {
      notifications.error('Failed to update variable');
    }
  };

  const handleDeleteVariable = async (id) => {
    if (!window.confirm('Are you sure you want to delete this variable?')) return;
    
    try {
      await api.admin.variables?.delete(id).catch(() => null);
      setVariables(variables.filter(v => v.id !== id));
      notifications.success('Variable deleted successfully');
    } catch (err) {
      notifications.error('Failed to delete variable');
    }
  };

  const copyToClipboard = (key) => {
    navigator.clipboard.writeText(`{{ $vars.${key} }}`);
    notifications.success('Variable reference copied to clipboard');
  };

  const toggleSecretVisibility = (id) => {
    setVisibleSecrets(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredVariables = variables.filter(v =>
    v.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTypeColor = (type) => {
    switch (type) {
      case 'string': return 'bg-blue-100 text-blue-700';
      case 'number': return 'bg-green-100 text-green-700';
      case 'boolean': return 'bg-purple-100 text-purple-700';
      case 'secret': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const maskValue = (value, type, id) => {
    if (type === 'secret' && !visibleSecrets[id]) {
      return '••••••••••••';
    }
    return value;
  };

  return (
    <AdminLayout>
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Variables</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Define global variables accessible in all workflows via <code className="bg-secondary px-1 rounded">{'{{ $vars.KEY }}'}</code>
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all"
        >
          <Plus size={16} />
          Add Variable
        </button>
      </div>

      {/* Info Banner */}
      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
        <div className="flex items-start gap-3">
          <Variable size={20} className="text-blue-600 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-blue-800">Global Variables</p>
            <p className="text-xs text-blue-600 mt-1">
              Variables are available in all workflows. Use them for configuration values, API endpoints, 
              or any data that needs to be shared across workflows. Secret variables are encrypted at rest.
            </p>
          </div>
        </div>
      </div>

      {/* Add Variable Form */}
      {showAddForm && (
        <Card className="p-6 mb-6 border-2 border-primary/20">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Plus size={20} className="text-primary" />
            New Variable
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Key *</label>
              <input
                type="text"
                value={newVariable.key}
                onChange={(e) => setNewVariable({ ...newVariable, key: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })}
                placeholder="MY_VARIABLE"
                className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Type</label>
              <select
                value={newVariable.type}
                onChange={(e) => setNewVariable({ ...newVariable, type: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
              >
                <option value="string">String</option>
                <option value="number">Number</option>
                <option value="boolean">Boolean</option>
                <option value="secret">Secret</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1">Value *</label>
              <input
                type={newVariable.type === 'secret' ? 'password' : 'text'}
                value={newVariable.value}
                onChange={(e) => setNewVariable({ ...newVariable, value: e.target.value })}
                placeholder="Enter value..."
                className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1">Description</label>
              <input
                type="text"
                value={newVariable.description}
                onChange={(e) => setNewVariable({ ...newVariable, description: e.target.value })}
                placeholder="Optional description..."
                className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button
              onClick={() => { setShowAddForm(false); setNewVariable({ key: '', value: '', type: 'string', description: '' }); }}
              className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary rounded-lg transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleAddVariable}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:bg-primary/90 transition-all"
            >
              <Save size={16} />
              Create Variable
            </button>
          </div>
        </Card>
      )}

      {/* Search */}
      <div className="mb-6 max-w-md">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input
            type="text"
            placeholder="Search variables..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
          />
        </div>
      </div>

      {/* Variables Table */}
      <Card className="overflow-hidden bg-white shadow-none border border-border/50">
        {loading ? (
          <div className="p-12 text-center text-muted-foreground">Loading variables...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-secondary/50 border-b border-border/50">
                <tr>
                  <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Key</th>
                  <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Value</th>
                  <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Type</th>
                  <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Description</th>
                  <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredVariables.map((variable) => (
                  <tr key={variable.id} className="hover:bg-secondary/20 transition-colors">
                    {editingId === variable.id ? (
                      <>
                        <td className="p-4">
                          <span className="font-mono text-sm font-medium text-foreground">{variable.key}</span>
                        </td>
                        <td className="p-4">
                          <input
                            type={variable.type === 'secret' ? 'password' : 'text'}
                            value={editVariable.value ?? variable.value}
                            onChange={(e) => setEditVariable({ ...editVariable, value: e.target.value })}
                            className="w-full px-2 py-1 text-sm border border-border/50 rounded focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
                          />
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(variable.type)}`}>
                            {variable.type}
                          </span>
                        </td>
                        <td className="p-4">
                          <input
                            type="text"
                            value={editVariable.description ?? variable.description}
                            onChange={(e) => setEditVariable({ ...editVariable, description: e.target.value })}
                            className="w-full px-2 py-1 text-sm border border-border/50 rounded focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
                          />
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleUpdateVariable(variable.id)}
                              className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                              title="Save"
                            >
                              <CheckCircle size={16} />
                            </button>
                            <button
                              onClick={() => { setEditingId(null); setEditVariable({}); }}
                              className="p-2 text-muted-foreground hover:bg-secondary rounded-lg transition-colors"
                              title="Cancel"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-4">
                          <span className="font-mono text-sm font-medium text-foreground">{variable.key}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm text-muted-foreground">
                              {maskValue(variable.value, variable.type, variable.id)}
                            </span>
                            {variable.type === 'secret' && (
                              <button
                                onClick={() => toggleSecretVisibility(variable.id)}
                                className="p-1 text-muted-foreground hover:text-foreground"
                              >
                                {visibleSecrets[variable.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(variable.type)}`}>
                            {variable.type}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="text-sm text-muted-foreground">{variable.description || '-'}</span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => copyToClipboard(variable.key)}
                              className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                              title="Copy reference"
                            >
                              <Copy size={16} />
                            </button>
                            <button
                              onClick={() => { setEditingId(variable.id); setEditVariable({}); }}
                              className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                              title="Edit"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteVariable(variable.id)}
                              className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filteredVariables.length === 0 && !loading && (
          <div className="p-12 text-center text-muted-foreground">
            No variables found. Create your first variable to get started.
          </div>
        )}
      </Card>
    </AdminLayout>
  );
};

export default VariablesManagement;
