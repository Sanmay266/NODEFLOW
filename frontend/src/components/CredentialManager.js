/**
 * Credential Manager Component
 * Allows users to create, manage, and connect OAuth credentials
 * Full page layout with sidebar
 */

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle,
  XCircle,
  ExternalLink,
  AlertCircle,
  Loader2,
  Shield,
  Search
} from 'lucide-react';
import api from '../utils/api';
import { useOptimisticData } from '../hooks/useOptimisticData';
import Sidebar from './layout/Sidebar';

// Supported credential types with their OAuth providers
const CREDENTIAL_TYPES = {
  google: {
    name: 'Google',
    icon: '🔵',
    color: 'bg-blue-500',
    description: 'Connect to Google Sheets, Gmail, Drive, Calendar',
    scopes: {
      full: 'Full Access (Sheets, Gmail, Drive, Calendar)',
      sheets: 'Google Sheets only',
      gmail: 'Gmail only',
      drive: 'Google Drive only',
      calendar: 'Google Calendar only'
    },
    oauthUrl: '/api/oauth/google/authorize'
  },
  instagram: {
    name: 'Instagram',
    icon: '📸',
    color: 'bg-pink-600',
    description: 'Connect to Instagram Graph API for Posts, Stories, Insights',
    scopes: {
      full: 'Full Access (Publishing, Management, Insights)',
      basic: 'Basic Profile & Media',
      publish: 'Publishing (Posts, Reels, Stories)',
      manage: 'Management (Comments, Insights)'
    },
  },
  whatsapp: {
    name: 'WhatsApp',
    icon: '💬',
    color: 'bg-green-500',
    description: 'Connect via Twilio, WhatsApp Business API, or Green API',
    authType: 'api_key',
    fields: [
      {
        name: 'provider',
        type: 'select',
        label: 'Provider',
        options: [
          { value: 'twilio', label: 'Twilio' },
          { value: 'whatsapp-business', label: 'WhatsApp Business API' },
          { value: 'green-api', label: 'Green API' }
        ],
        default: 'twilio',
        required: true
      },
      {
        name: 'apiKey',
        type: 'password',
        label: 'API Key / Account SID',
        required: true,
        placeholder: 'Enter API Key'
      },
      {
        name: 'apiSecret',
        type: 'password',
        label: 'API Secret / Auth Token',
        required: false,
        placeholder: 'Enter API Secret'
      },
      {
        name: 'fromNumber',
        type: 'text',
        label: 'From Number (Twilio)',
        required: false,
        placeholder: '+1234567890'
      },
      {
        name: 'phoneNumberId',
        type: 'text',
        label: 'Phone Number ID (WA Business)',
        required: false,
        placeholder: 'Enter Phone Number ID'
      }
    ]
  },
  telegram: {
    name: 'Telegram',
    icon: '🔑',
    color: 'bg-blue-400',
    description: 'Send messages and media via Telegram Bot API',
    authType: 'api_key',
    fields: [
      {
        name: "botToken",
        type: "password",
        label: "Bot Token",
        required: true
      }
    ]
  },
  stripe: {
    name: 'Stripe',
    icon: '💳',
    color: 'bg-purple-600',
    description: 'Process payments, subscriptions, and invoices',
    authType: 'api_key',
    fields: [
      {
        name: "apiKey",
        type: "password",
        label: "Secret API Key",
        required: true
      }
    ]
  },
  notion: {
    name: 'Notion',
    icon: '📝',
    color: 'bg-gray-900',
    description: 'Read and write Notion pages, databases, and blocks',
    authType: 'api_key',
    fields: [
      {
        name: "apiKey",
        type: "password",
        label: "Internal Integration Token",
        required: true
      }
    ]
  },
  airtable: {
    name: 'Airtable',
    icon: '📊',
    color: 'bg-teal-500',
    description: 'Manage Airtable bases, tables, and records',
    authType: 'api_key',
    fields: [
      {
        name: "apiKey",
        type: "password",
        label: "Personal Access Token",
        required: true
      }
    ]
  },
  discord: {
    name: 'Discord',
    icon: '🎮',
    color: 'bg-indigo-600',
    description: 'Send messages and manage Discord servers via Bot',
    authType: 'api_key',
    fields: [
      {
        name: "botToken",
        type: "password",
        label: "Bot Token",
        required: true
      }
    ]
  },
  slack: {
    name: 'Slack',
    icon: '💬',
    color: 'bg-emerald-600',
    description: 'Post messages, manage channels, and automate Slack workflows',
    authType: 'api_key',
    fields: [
      {
        name: "botToken",
        type: "password",
        label: "Bot Token",
        required: true
      }
    ]
  },
  github: {
    name: 'GitHub',
    icon: '🐙',
    color: 'bg-gray-900',
    description: 'Manage repos, issues, PRs, and GitHub Actions',
    authType: 'api_key',
    fields: [
      {
        name: "personalAccessToken",
        type: "password",
        label: "Personal Access Token",
        required: true
      }
    ]
  },
  gitlab: {
    name: 'GitLab',
    icon: '🦊',
    color: 'bg-orange-600',
    description: 'Manage GitLab projects, merge requests, and CI/CD pipelines',
    authType: 'api_key',
    fields: [
      {
        name: "personalAccessToken",
        type: "password",
        label: "Personal Access Token",
        required: true
      }
    ]
  },
  jira: {
    name: 'Jira',
    icon: '📋',
    color: 'bg-blue-700',
    description: 'Create and manage Jira issues, projects, and boards',
    authType: 'api_key',
    fields: [
      {
        name: "domain",
        type: "text",
        label: "Jira Domain (e.g. your-company.atlassian.net)",
        required: true
      },
      {
        name: "email",
        type: "text",
        label: "Email",
        required: true
      },
      {
        name: "apiToken",
        type: "password",
        label: "API Token",
        required: true
      }
    ]
  },
  linear: {
    name: 'Linear',
    icon: '📐',
    color: 'bg-violet-600',
    description: 'Track issues, cycles, and projects in Linear',
    authType: 'api_key',
    fields: [
      {
        name: "apiKey",
        type: "password",
        label: "API Key",
        required: true
      }
    ]
  },
  hubspot: {
    name: 'HubSpot',
    icon: '🧲',
    color: 'bg-orange-500',
    description: 'Manage contacts, deals, and marketing in HubSpot CRM',
    authType: 'api_key',
    fields: [
      {
        name: "apiKey",
        type: "password",
        label: "Private App Token",
        required: true
      }
    ]
  },
  mysql: {
    name: 'MySQL',
    icon: '🗄️',
    color: 'bg-blue-800',
    description: 'Query and manage MySQL databases',
    authType: 'api_key',
    fields: [
      {
        name: "host",
        type: "text",
        label: "Host",
        required: true
      },
      {
        name: "port",
        type: "text",
        label: "Port",
        default: "3306",
        required: true
      },
      {
        name: "user",
        type: "text",
        label: "User",
        required: true
      },
      {
        name: "password",
        type: "password",
        label: "Password",
        required: true
      },
      {
        name: "database",
        type: "text",
        label: "Database",
        required: true
      }
    ]
  },
  mongodb: {
    name: 'MongoDB',
    icon: '🍃',
    color: 'bg-green-700',
    description: 'Connect to MongoDB Atlas or self-hosted clusters',
    authType: 'api_key',
    fields: [
      {
        name: "connectionString",
        type: "password",
        label: "Connection String (URI)",
        required: true
      }
    ]
  },
  postgres: {
    name: 'PostgreSQL',
    icon: '🐘',
    color: 'bg-sky-700',
    description: 'Query and manage PostgreSQL databases',
    authType: 'api_key',
    fields: [
      {
        name: "host",
        type: "text",
        label: "Host",
        required: true
      },
      {
        name: "port",
        type: "text",
        label: "Port",
        default: "5432",
        required: true
      },
      {
        name: "user",
        type: "text",
        label: "User",
        required: true
      },
      {
        name: "password",
        type: "password",
        label: "Password",
        required: true
      },
      {
        name: "database",
        type: "text",
        label: "Database",
        required: true
      }
    ]
  }
};

const CredentialManager = ({ onCredentialSelect, selectedCredentialId, filterProvider }) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [validatingId, setValidatingId] = useState(null);
  const [oauthStatus, setOauthStatus] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [error, setError] = useState(null);

  // Handle sidebar state changes
  const handleSidebarToggle = (isCollapsed) => {
    setSidebarCollapsed(isCollapsed);
  };

  // Use optimistic data loading for instant navigation
  const {
    data: credentials = [],
    isLoading,
    refresh: refreshCredentials
  } = useOptimisticData('credentials-list', async () => {
    try {
      const response = await api.client.get('/api/credentials');
      let creds = response.data || [];

      // Filter by provider if specified
      if (filterProvider) {
        creds = creds.filter(c => c.provider === filterProvider);
      }

      return creds;
    } catch (err) {
      console.error('Failed to load credentials:', err);
      throw new Error('Failed to load credentials');
    }
  });

  // Show loading only on initial load, not on refreshes
  const loading = isLoading && credentials.length === 0;

  // Load credentials on mount
  useEffect(() => {
    checkOAuthStatus();

    // Check for OAuth callback success/error in URL
    const params = new URLSearchParams(window.location.search);
    console.log('[CredentialManager] Checking URL params:', Object.fromEntries(params.entries()));

    if (params.get('success') === 'true') {
      console.log('[CredentialManager] Success param found, refreshing credentials...');
      // Small delay to ensure DB write is committed before read
      setTimeout(() => {
        refreshCredentials().then(() => {
          console.log('[CredentialManager] Credentials refreshed successfully');
        });
      }, 500);

      // Clean URL
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (params.get('error')) {
      const errorMsg = decodeURIComponent(params.get('error'));
      console.error('[CredentialManager] Error param found:', errorMsg);
      setError(errorMsg);
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkOAuthStatus = async () => {
    try {
      const [googleRes, instagramRes] = await Promise.all([
        api.client.get('/api/oauth/google/status').catch(() => ({ data: {} })),
        api.client.get('/api/oauth/instagram/status').catch(() => ({ data: {} }))
      ]);

      setOauthStatus({
        google: googleRes.data,
        instagram: instagramRes.data
      });
    } catch (err) {
      console.error('Failed to check OAuth status:', err);
    }
  };

  const startOAuthFlow = (provider, scope = 'full') => {
    const credType = CREDENTIAL_TYPES[provider];
    if (!credType) return;

    // Build OAuth URL with parameters
    const params = new URLSearchParams({
      scope,
      credentialName: `${credType.name} - ${new Date().toLocaleDateString()}`,
      redirectTo: window.location.pathname
    });

    // Redirect to OAuth flow
    window.location.href = `${credType.oauthUrl}?${params.toString()}`;
  };

  const validateCredential = async (credentialId, provider) => {
    setValidatingId(credentialId);
    try {
      const response = await api.client.get(`/api/oauth/${provider}/validate/${credentialId}`);

      if (!response.data.valid && response.data.needsReauth) {
        setError(`Credential expired. Please reconnect your ${provider} account.`);
      }

      // Refresh credentials to get updated validation status
      refreshCredentials();
    } catch (err) {
      console.error('Validation failed:', err);
    } finally {
      setValidatingId(null);
    }
  };

  const deleteCredential = async (credentialId) => {
    if (!window.confirm('Are you sure you want to delete this credential? Workflows using it will stop working.')) {
      return;
    }

    try {
      await api.client.delete(`/api/credentials/${credentialId}`);
      refreshCredentials(); // Refresh the optimistic data
    } catch (err) {
      setError('Failed to delete credential');
      console.error(err);
    }
  };

  const refreshCredential = async (credentialId, provider) => {
    try {
      await api.client.post(`/api/oauth/${provider}/refresh`, { credentialId });
      await validateCredential(credentialId, provider);
    } catch (err) {
      setError('Failed to refresh credential');
      console.error(err);
    }
  };

  if (loading) {
    return null; // Don't show skeleton per user feedback, prefer blank state or optimistic UI
  }

  // Filter credentials by search term
  const filteredCredentials = credentials.filter(cred =>
    cred.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    cred.provider?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden">
      <Sidebar onSidebarToggle={handleSidebarToggle} />

      <div className={`flex-1 flex flex-col min-w-0 bg-background p-4 pl-0 overflow-auto transition-all duration-150 ${sidebarCollapsed ? 'content-with-collapsed-sidebar' : 'content-with-expanded-sidebar'}`}>
        <div className="flex-1 flex flex-col bg-white rounded-[2rem] shadow-sm border border-border/50 overflow-hidden relative">
          <div className="p-8 overflow-y-auto h-full">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-semibold text-foreground mb-1">Credentials</h1>
                <p className="text-sm text-muted-foreground">
                  Manage your API keys and service connections
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all"
              >
                <Plus className="w-4 h-4" />
                Add Credential
              </button>
            </div>

            {/* Search */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <input
                type="text"
                placeholder="Search credentials..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            {/* Error Alert */}
            {error && (
              <div className="flex items-center gap-2 p-4 mb-6 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{error}</span>
                <button onClick={() => setError(null)} className="p-1 hover:bg-red-100 rounded">
                  <XCircle className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Credentials List */}
            {filteredCredentials.length === 0 ? (
              <div className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent rounded-lg">
                <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
                  <Shield className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {searchTerm ? 'No credentials found' : 'No credentials yet'}
                </h3>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                  {searchTerm
                    ? `No credentials match "${searchTerm}"`
                    : 'Connect your accounts to use integrations in your workflows'
                  }
                </p>
                {!searchTerm && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="inline-flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Add First Credential
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCredentials.map((credential, index) => (
                  <CredentialCard
                    key={credential.id}
                    credential={credential}
                    isSelected={selectedCredentialId === credential.id}
                    isValidating={validatingId === credential.id}
                    isLast={index === filteredCredentials.length - 1}
                    onSelect={() => onCredentialSelect?.(credential)}
                    onValidate={() => validateCredential(credential.id, credential.provider)}
                    onRefresh={() => refreshCredential(credential.id, credential.provider)}
                    onDelete={() => deleteCredential(credential.id)}
                  />
                ))}
              </div>
            )}

            {/* Create Credential Modal */}
            {showCreateModal && (
              <CreateCredentialModal
                oauthStatus={oauthStatus}
                onClose={() => setShowCreateModal(false)}
                onStartOAuth={startOAuthFlow}
                onCredentialCreated={refreshCredentials}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Individual credential card
const CredentialCard = ({
  credential,
  isSelected,
  isValidating,
  isLast,
  onSelect,
  onValidate,
  onRefresh,
  onDelete
}) => {
  const credType = CREDENTIAL_TYPES[credential.provider] || {};

  return (
    <div
      className={`
        flex items-center justify-between p-4 border border-border/50 rounded-lg transition-all cursor-pointer
        ${isSelected
          ? 'bg-primary/5 border-primary/20'
          : 'hover:bg-secondary/30'
        }
      `}
      onClick={onSelect}
    >
      <div className="flex items-center gap-4">
        {/* Provider Icon */}
        <div className={`w-10 h-10 rounded-lg ${credType.color || 'bg-secondary'} flex items-center justify-center text-white text-lg shadow-sm`}>
          {credType.icon || '🔑'}
        </div>

        {/* Info */}
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground text-sm">
              {credential.name}
            </span>
            {credential._validated === true && (
              <span className="flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                <CheckCircle className="w-3 h-3" />
                Valid
              </span>
            )}
            {credential._validated === false && (
              <span className="flex items-center gap-1 text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                <XCircle className="w-3 h-3" />
                Invalid
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
            <span>{credType.name || credential.provider}</span>
            {credential.metadata?.email && (
              <>
                <span>•</span>
                <span>{credential.metadata.email}</span>
              </>
            )}
            {credential.metadata?.username && !credential.metadata?.email && (
              <>
                <span>•</span>
                <span>@{credential.metadata.username}</span>
              </>
            )}
            {credential.metadata?.domain && !credential.metadata?.email && (
              <>
                <span>•</span>
                <span>{credential.metadata.domain}</span>
              </>
            )}
            <span>•</span>
            <span>Created {new Date(credential.created_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
        <button
          onClick={onValidate}
          disabled={isValidating}
          className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
          title="Validate credential"
        >
          {isValidating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle className="w-4 h-4" />
          )}
        </button>
        <button
          onClick={onRefresh}
          className="p-2 text-muted-foreground hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
          title="Refresh token"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
        <button
          onClick={onDelete}
          className="p-2 text-muted-foreground hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          title="Delete credential"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// Modal for creating new credentials
const CreateCredentialModal = ({ oauthStatus, onClose, onStartOAuth, onCredentialCreated }) => {
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedScope, setSelectedScope] = useState('full');
  const [searchQuery, setSearchQuery] = useState('');
  const [googleClientId, setGoogleClientId] = useState('');
  const [googleClientSecret, setGoogleClientSecret] = useState('');
  const [oauthLoading, setOauthLoading] = useState(false);
  const [oauthError, setOauthError] = useState('');

  // Group and filter providers
  const filteredProviders = Object.entries(CREDENTIAL_TYPES).filter(([key, provider]) =>
    provider.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    provider.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[90vh] overflow-hidden transform transition-all">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50">
          <div>
            <h3 className="text-xl font-semibold text-gray-900">
              {selectedProvider ? `Connect ${CREDENTIAL_TYPES[selectedProvider].name}` : 'Add New Credential'}
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              {selectedProvider ? 'Configure your connection details safely' : 'Select a service to securely connect to NodeFlow'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-gray-50/30">
          {!selectedProvider ? (
            // Provider Selection
            <div className="space-y-6">
              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Search for an integration (e.g. Postgres, Stripe, Notion)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
                />
              </div>

              {filteredProviders.length === 0 ? (
                <div className="py-12 text-center text-gray-500">
                  <p>No integrations found matching "{searchQuery}"</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProviders.map(([key, provider]) => {
                    const status = oauthStatus[key];
                    const isConfigured = status?.configured !== false;

                    return (
                      <button
                        key={key}
                        onClick={() => isConfigured && setSelectedProvider(key)}
                        disabled={!isConfigured}
                        className={`
                          group relative flex flex-col p-5 bg-white rounded-xl border transition-all text-left h-full
                          ${isConfigured
                            ? 'border-gray-200 hover:border-blue-400 hover:shadow-md hover:-translate-y-0.5 cursor-pointer'
                            : 'border-gray-100 opacity-60 cursor-not-allowed bg-gray-50'
                          }
                        `}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className={`w-12 h-12 rounded-xl ${provider.color} flex items-center justify-center text-white text-2xl shadow-sm group-hover:scale-105 transition-transform`}>
                            {provider.icon}
                          </div>
                          {!isConfigured && (
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-orange-600 bg-orange-50 px-2 py-1 rounded border border-orange-100">
                              Setup Required
                            </span>
                          )}
                        </div>

                        <div className="mt-auto">
                          <h4 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                            {provider.name}
                          </h4>
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                            {provider.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-xl mx-auto bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              {CREDENTIAL_TYPES[selectedProvider].authType === 'api_key' ?
                <ApiKeyForm
                  providerKey={selectedProvider}
                  providerInfo={CREDENTIAL_TYPES[selectedProvider]}
                  onClose={(needsRefresh) => {
                    if (needsRefresh && onCredentialCreated) {
                      onCredentialCreated();
                    }
                    onClose();
                  }}
                /> :
                // OAuth Flow with Client ID/Secret collection
                <>
                  <button
                    onClick={() => { setSelectedProvider(null); setOauthError(''); }}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    ← Back to providers
                  </button>

                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg mt-3">
                    <div className={`w-10 h-10 rounded-lg ${CREDENTIAL_TYPES[selectedProvider].color} flex items-center justify-center text-white text-lg`}>
                      {CREDENTIAL_TYPES[selectedProvider].icon}
                    </div>
                    <div>
                      <div className="font-medium">{CREDENTIAL_TYPES[selectedProvider].name}</div>
                      <div className="text-xs text-gray-500">Enter your OAuth credentials & select permissions</div>
                    </div>
                  </div>

                  {oauthError && (
                    <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm mt-3">
                      {oauthError}
                    </div>
                  )}

                  {/* Client ID & Secret fields */}
                  <div className="space-y-3 mt-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Client ID</label>
                      <input
                        type="text"
                        value={googleClientId}
                        onChange={(e) => setGoogleClientId(e.target.value)}
                        placeholder="Enter your Google OAuth Client ID"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Client Secret</label>
                      <input
                        type="password"
                        value={googleClientSecret}
                        onChange={(e) => setGoogleClientSecret(e.target.value)}
                        placeholder="Enter your Google OAuth Client Secret"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      />
                    </div>
                  </div>

                  {/* Scope selection */}
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Permissions</label>
                    <div className="space-y-2">
                      {Object.entries(CREDENTIAL_TYPES[selectedProvider].scopes).map(([key, label]) => (
                        <label
                          key={key}
                          className={`
                            flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all
                            ${selectedScope === key
                              ? 'border-blue-500 bg-blue-50'
                              : 'hover:border-gray-300'
                            }
                          `}
                        >
                          <input
                            type="radio"
                            name="scope"
                            value={key}
                            checked={selectedScope === key}
                            onChange={() => setSelectedScope(key)}
                            className="text-blue-600"
                          />
                          <span className="text-sm">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      if (!googleClientId || !googleClientSecret) {
                        setOauthError('Please enter both Client ID and Client Secret');
                        return;
                      }
                      setOauthLoading(true);
                      setOauthError('');
                      try {
                        const response = await api.client.post(CREDENTIAL_TYPES[selectedProvider].oauthUrl, {
                          clientId: googleClientId,
                          clientSecret: googleClientSecret,
                          scope: selectedScope,
                          credentialName: `${CREDENTIAL_TYPES[selectedProvider].name} - ${new Date().toLocaleDateString()}`,
                          redirectTo: window.location.pathname
                        });
                        // Redirect to Google's auth URL
                        window.location.href = response.data.authUrl;
                      } catch (err) {
                        setOauthError(err.response?.data?.message || err.response?.data?.error || 'Failed to start OAuth flow');
                        setOauthLoading(false);
                      }
                    }}
                    disabled={oauthLoading}
                    className="w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 mt-4 disabled:opacity-50"
                  >
                    {oauthLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ExternalLink className="w-4 h-4" />
                    )}
                    Connect {CREDENTIAL_TYPES[selectedProvider].name}
                  </button>

                  <p className="text-xs text-gray-500 text-center mt-2">
                    You'll be redirected to {CREDENTIAL_TYPES[selectedProvider].name} to authorize access
                  </p>
                </>
              }
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ApiKeyForm = ({ providerKey, providerInfo, onClose }) => {
  const [formData, setFormData] = useState({ name: `${providerInfo.name} Connection` });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    try {
      setLoading(true);
      setError('');

      const { name, ...data } = formData;
      if (!name) throw new Error('Credential name is required');

      await api.client.post('/api/credentials', {
        name,
        type: providerKey,
        data: data
      });

      onClose(true); // pass true to indicate success/refresh needed
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button onClick={() => onClose()} className="text-sm text-blue-600 hover:underline">
        ← Cancel Setup
      </button>
      <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg mt-3 mb-4">
        <div className={`w-10 h-10 rounded-lg ${providerInfo.color} flex items-center justify-center text-white text-lg`}>
          {providerInfo.icon}
        </div>
        <div>
          <div className="font-medium">{providerInfo.name}</div>
          <div className="text-xs text-gray-500">Configure connection details</div>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm mb-4">
          {error}
        </div>
      )}

      <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Connection Name</label>
          <input
            value={formData.name || ''}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>

        {providerInfo.fields?.map(field => (
          <div key={field.name}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {field.label} {field.required && <span className="text-red-500">*</span>}
            </label>
            {field.type === 'select' ? (
              <select
                value={formData[field.name] || field.default || ''}
                onChange={e => setFormData({ ...formData, [field.name]: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              >
                <option value="" disabled>Select {field.label}</option>
                {field.options?.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            ) : (
              <input
                type={field.type === 'password' ? 'password' : 'text'}
                placeholder={field.placeholder || ''}
                value={formData[field.name] || ''}
                onChange={e => setFormData({ ...formData, [field.name]: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            )}
          </div>
        ))}
      </div>

      <button
        onClick={handleCreate}
        disabled={loading}
        className="w-full py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 mt-6"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
        Save Credential
      </button>
    </>
  );
};

export default CredentialManager;
