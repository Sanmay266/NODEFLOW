/**
 * Credential Selector Component - BYOO (Bring Your Own OAuth) Style
 * Users provide their own Google Cloud OAuth credentials for privacy
 */

import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Plus, Check, AlertCircle, ExternalLink, Loader2, Key, HelpCircle, Eye, EyeOff } from 'lucide-react';
import api from '../utils/api';

const CredentialSelector = ({
  provider,
  value,
  onChange,
  required = true,
  scope = 'full'
}) => {
  const [credentials, setCredentials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [showSetupForm, setShowSetupForm] = useState(false);
  const [setupGuide, setSetupGuide] = useState(null);
  const [showGuide, setShowGuide] = useState(false);

  // BYOO form state
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [credentialName, setCredentialName] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');

  const API_KEY_PROVIDERS = [
    'telegram', 'slack', 'discord', 'stripe', 'notion', 'airtable', 'github', 'gitlab', 'jira', 'hubspot', 'linear'
  ];

  const loadCredentials = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.client.get('/api/credentials');
      console.log('[CredentialSelector] Fetched credentials:', response.data);
      console.log('[CredentialSelector] Filtering for provider:', provider);

      const filtered = (response.data || []).filter(c => c.provider === provider);
      console.log('[CredentialSelector] Filtered credentials:', filtered);

      setCredentials(filtered);
    } catch (err) {
      console.error('Failed to load credentials:', err);
      setCredentials([]);
    } finally {
      setLoading(false);
    }
  }, [provider]);

  const loadSetupGuide = useCallback(async () => {
    try {
      const response = await api.client.get(`/api/oauth/${provider}/setup-guide`);
      setSetupGuide(response.data);
    } catch (err) {
      console.error('Failed to load setup guide:', err);
    }
  }, [provider]);

  useEffect(() => {
    loadCredentials();
    loadSetupGuide();
  }, [loadCredentials, loadSetupGuide]);

  const startOAuthFlow = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      setError('Please enter both Client ID and Client Secret');
      return;
    }

    setConnecting(true);
    setError('');

    try {
      const response = await api.client.post(`/api/oauth/${provider}/authorize`, {
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
        scope,
        credentialName: credentialName.trim() || `${getProviderName(provider)} Account`,
        redirectTo: window.location.pathname
      });

      // Redirect to Google's consent screen
      window.location.href = response.data.authUrl;
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to start OAuth flow');
      setConnecting(false);
    }
  };

  const selectedCredential = credentials.find(c => c.id === value);

  const getProviderName = (p) => {
    if (!p) return 'Account';
    const names = {
      google: 'Google', slack: 'Slack', github: 'GitHub', instagram: 'Instagram',
      whatsapp: 'WhatsApp', telegram: 'Telegram', notion: 'Notion', airtable: 'Airtable',
      jira: 'Jira', linear: 'Linear', stripe: 'Stripe', paypal: 'PayPal',
      x: 'X', spotify: 'Spotify', youtube: 'YouTube', linkedin: 'LinkedIn',
      discord: 'Discord', hubspot: 'HubSpot', 'microsoft-teams': 'Microsoft Teams',
      dropbox: 'Dropbox', gitlab: 'GitLab', mysql: 'MySQL', mongodb: 'MongoDB'
    };
    return names[p] || p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, ' ');
  };

  if (loading) {
    return (
      <div className="relative">
        <div className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          <span className="text-sm text-gray-400">Loading credentials...</span>
        </div>
      </div>
    );
  }

  // Setup form for BYOO
  if (showSetupForm) {
    // If provider uses simple API key-style credentials (like Telegram), show a single-token form
    if (API_KEY_PROVIDERS.includes(provider)) {
      const tokenLabel = provider === 'telegram' ? 'Bot Token' : 'API Key';
      const placeholder = provider === 'telegram' ? '123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11' : 'Enter API key';

      const saveApiKey = async () => {
        if (!apiKey.trim()) {
          setError('Please enter the token');
          return;
        }
        setConnecting(true);
        setError('');
        try {
          const payload = {
            provider,
            name: credentialName.trim() || `${getProviderName(provider)} Account`,
            data: provider === 'telegram' ? { botToken: apiKey.trim() } : { apiKey: apiKey.trim() }
          };

          const resp = await api.client.post('/api/credentials', payload);
          // Refresh the credential list and select the new one
          await loadCredentials();
          if (resp?.data?.id && onChange) onChange(resp.data.id);
          setShowSetupForm(false);
        } catch (err) {
          setError(err.response?.data?.message || err.message || 'Failed to save credential');
        } finally {
          setConnecting(false);
        }
      };

      return (
        <div className="space-y-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-900 flex items-center gap-2">
              <Key className="w-4 h-4" />
              Connect {getProviderName(provider)} Account
            </h4>
            <button
              type="button"
              onClick={() => setShowSetupForm(false)}
              className="text-gray-400 hover:text-gray-600 text-sm"
            >
              Cancel
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Credential Name (optional)</label>
            <input
              type="text"
              value={credentialName}
              onChange={(e) => setCredentialName(e.target.value)}
              placeholder={`My ${getProviderName(provider)} Account`}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{tokenLabel} <span className="text-red-500">*</span></label>
            <div className="relative">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={placeholder}
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-red-600 text-sm">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={saveApiKey}
            disabled={connecting || !apiKey.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 text-white rounded-lg font-medium hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {connecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <ExternalLink className="w-4 h-4" />
                Save {getProviderName(provider)} Credential
              </>
            )}
          </button>

          <p className="text-xs text-gray-500 text-center">Your credential is encrypted and stored securely.</p>
        </div>
      );
    }

    // Fallback: existing OAuth BYOO form
    return (
      <div className="space-y-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-gray-900 flex items-center gap-2">
            <Key className="w-4 h-4" />
            Connect {getProviderName(provider)} Account
          </h4>
          <button
            type="button"
            onClick={() => setShowSetupForm(false)}
            className="text-gray-400 hover:text-gray-600 text-sm"
          >
            Cancel
          </button>
        </div>

        {/* Setup guide toggle */}
        <button
          type="button"
          onClick={() => setShowGuide(!showGuide)}
          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
        >
          <HelpCircle className="w-4 h-4" />
          {showGuide ? 'Hide setup guide' : 'How to get OAuth credentials'}
        </button>

        {/* Setup guide */}
        {showGuide && setupGuide && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm space-y-3">
            <p className="font-medium text-blue-900">Setup your {getProviderName(provider)} OAuth App:</p>
            {setupGuide.steps?.map((step) => (
              <div key={step.step} className="space-y-1">
                <p className="font-medium text-blue-800">{step.step}. {step.title}</p>
                <ul className="list-disc list-inside text-blue-700 space-y-0.5 ml-2">
                  {step.instructions.map((inst, i) => (
                    <li key={i} className="text-xs">{inst}</li>
                  ))}
                </ul>
              </div>
            ))}
            {setupGuide.redirectUri && (
              <div className="mt-2 p-2 bg-white rounded border border-blue-200">
                <p className="text-xs text-blue-800 font-medium">Redirect URI (copy this):</p>
                <code className="text-xs text-blue-900 break-all">{setupGuide.redirectUri}</code>
              </div>
            )}
          </div>
        )}

        {/* Credential name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Credential Name (optional)
          </label>
          <input
            type="text"
            value={credentialName}
            onChange={(e) => setCredentialName(e.target.value)}
            placeholder={`My ${getProviderName(provider)} Account`}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          />
        </div>

        {/* Client ID */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Client ID (or App ID) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder={provider === 'google' ? "xxxx.apps.googleusercontent.com" : "Enter Client ID"}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
          />
        </div>

        {/* Client Secret */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Client Secret (or App Secret) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder={provider === 'google' ? "GOCSPX-xxxx" : "Enter Client Secret"}
              className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        {/* Connect button */}
        <button
          type="button"
          onClick={startOAuthFlow}
          disabled={connecting || !clientId.trim() || !clientSecret.trim()}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 text-white rounded-lg font-medium hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {connecting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Connecting...
            </>
          ) : (
            <>
              <ExternalLink className="w-4 h-4" />
              Connect {getProviderName(provider)} Account
            </>
          )}
        </button>

        <p className="text-xs text-gray-500 text-center">
          Your OAuth credentials are encrypted and stored securely.
          Only you can access your connected accounts.
        </p>
      </div>
    );
  }

  // No credentials exist - show prominent setup button
  if (credentials.length === 0) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setShowSetupForm(true)}
          className="w-full flex items-center justify-between px-3 py-2.5 bg-white border-2 border-dashed border-orange-300 rounded-lg text-orange-600 hover:bg-orange-50 hover:border-orange-400 transition-all group"
        >
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span className="font-medium">Connect {getProviderName(provider)} Account</span>
          </div>
          <Key className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />
        </button>
        <p className="text-xs text-gray-500 text-center">
          You'll need your own {getProviderName(provider)} OAuth credentials
        </p>
      </div>
    );
  }

  // Has credentials - show dropdown
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-3 py-2 bg-white border rounded-lg text-sm transition-all ${isOpen
          ? 'border-orange-500 ring-1 ring-orange-500'
          : 'border-gray-200 hover:border-gray-300'
          } ${!value && required ? 'border-red-300 bg-red-50' : ''}`}
      >
        <div className="flex items-center gap-2 min-w-0" onClick={(e) => {
          // Prevent dropdown toggle if clicking selected item to allow potential "clear" in future
          if (isOpen) e.stopPropagation();
          setIsOpen(!isOpen);
        }}>
          {selectedCredential ? (
            <>
              <div className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                <span className="text-xs">🔵</span>
              </div>
              <div className="truncate">
                <span className="font-medium text-gray-900">{selectedCredential.name}</span>
                {selectedCredential.data?.email && (
                  <span className="text-gray-500 ml-1">({selectedCredential.data.email})</span>
                )}
              </div>
            </>
          ) : (
            <span className="text-gray-500">Select credential...</span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
            {/* Credential options */}
            <div className="max-h-48 overflow-y-auto">
              {credentials.map(cred => (
                <button
                  key={cred.id}
                  type="button"
                  onClick={() => {
                    onChange(cred.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-gray-50 transition-colors ${value === cred.id ? 'bg-orange-50' : ''
                    }`}
                >
                  <div className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                    <span className="text-xs">🔵</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 truncate text-sm">{cred.name}</div>
                    {cred.data?.email && (
                      <div className="text-xs text-gray-500 truncate">{cred.data.email}</div>
                    )}
                  </div>
                  {value === cred.id && (
                    <Check className="w-4 h-4 text-orange-500 flex-shrink-0" />
                  )}
                </button>
              ))}
            </div>

            {/* Create new credential */}
            <div className="border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setShowSetupForm(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-orange-600 hover:bg-orange-50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span className="text-sm font-medium">Connect another account</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Error hint */}
      {!value && required && (
        <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />
          Credential is required
        </p>
      )}
    </div>
  );
};

export default CredentialSelector;
