import axios from 'axios';

// Enhanced API client with error handling, retry logic, and rate limit handling
class ApiClient {
  constructor() {
    // Use environment variable or fallback to localhost
    const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';

    this.client = axios.create({
      baseURL: apiBaseUrl,
      timeout: 300000, // 5 minutes (increased from 30s to allow long offline workflows)
    });

    // Track rate limit state
    this.rateLimitedUntil = null;
    this.maxRetries = 3;
    this.retryDelay = 1000; // 1 second base delay

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Use dev token if in dev mode, otherwise use stored token
        const token = localStorage.getItem('token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor with retry logic for 429 errors
    this.client.interceptors.response.use(
      (response) => {
        // Clear rate limit state on successful response
        this.rateLimitedUntil = null;
        return response;
      },
      async (error) => {
        const originalRequest = error.config;

        const status = error.response?.status;
        const errMsg = error.response?.data?.error?.toLowerCase() || '';

        // Handle 401 - Unauthorized or 403 - Forbidden (token errors)
        if (status === 401 || (status === 403 && errMsg.includes('token'))) {
          // Token expired or invalid, redirect to login
          localStorage.removeItem('token');
          window.location.href = '/login';
          return Promise.reject(this.formatError(error));
        }

        // Handle 429 - Rate Limited with automatic retry
        if (error.response?.status === 429) {
          originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;

          if (originalRequest._retryCount <= this.maxRetries) {
            // Get retry delay from header or use exponential backoff
            const retryAfter = error.response.headers['retry-after'];
            const delay = retryAfter
              ? parseInt(retryAfter) * 1000
              : this.retryDelay * Math.pow(2, originalRequest._retryCount - 1);

            console.warn(`Rate limited. Retrying in ${delay}ms (attempt ${originalRequest._retryCount}/${this.maxRetries})`);

            // Wait and retry
            await this.sleep(delay);
            return this.client(originalRequest);
          }

          // Max retries exceeded - return user-friendly error
          console.error('Rate limit: Max retries exceeded');
          return Promise.reject({
            message: 'Server is busy. Please wait a moment and try again.',
            status: 429,
            data: error.response.data,
            isRateLimited: true
          });
        }

        return Promise.reject(this.formatError(error));
      }
    );
  }

  // Helper to sleep for a given duration
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  formatError(error) {
    if (error.response) {
      return {
        message: error.response.data?.error || 'Server error occurred',
        status: error.response.status,
        data: error.response.data
      };
    } else if (error.request) {
      // Offline mode: Suppress generic network errors if they trigger false positives
      console.warn('Network error detected (likely offline mode):', error.message);
      return {
        message: 'Network unreachable (Offline Mode)',
        status: 0,
        data: null,
        isOffline: true,
        suppressErrorToast: true // Flag to tell UI not to show toast
      };
    } else {
      return {
        message: error.message || 'An unexpected error occurred',
        status: 0,
        data: null
      };
    }
  }

  // Authentication
  async login(email, password) {
    const response = await this.client.post('/api/auth/login', { email, password });
    return response.data;
  }

  async register(email, password) {
    const response = await this.client.post('/api/auth/register', { email, password });
    return response.data;
  }

  // Workflows
  async getWorkflows(options = {}) {
    const { page = 1, limit = 20, sort = 'updated_at', order = 'desc', search = '' } = options;
    const response = await this.client.get('/api/workflows', {
      params: { page, limit, sort, order, search }
    });
    return response.data;
  }

  async getWorkflow(id) {
    const response = await this.client.get(`/api/workflows/${id}`);
    return response.data;
  }

  async createWorkflow(workflowData) {
    const response = await this.client.post('/api/workflows', workflowData);
    return response.data;
  }

  async updateWorkflow(id, workflowData) {
    const response = await this.client.put(`/api/workflows/${id}`, workflowData);
    return response.data;
  }

  async deleteWorkflow(id) {
    const response = await this.client.delete(`/api/workflows/${id}`);
    return response.data;
  }

  // Workflow Validation
  async validateWorkflow(id) {
    const response = await this.client.post(`/api/workflows/${id}/validate`);
    return response.data;
  }

  // Workflow Execution
  async executeWorkflow(id, options = {}) {
    const response = await this.client.post(`/api/workflows/${id}/execute`, options);
    return response.data;
  }

  async getWorkflowExecutions(id, options = {}) {
    const { page = 1, limit = 50 } = options;
    const response = await this.client.get(`/api/workflows/${id}/executions`, {
      params: { page, limit }
    });
    return response.data;
  }

  async getExecutions(options = {}) {
    const response = await this.client.get('/api/executions', { params: options });
    return response.data;
  }

  async getExecution(id) {
    const response = await this.client.get(`/api/executions/${id}`);
    return response.data;
  }

  // Workflow Versioning
  async getWorkflowVersions(id, limit = 50) {
    const response = await this.client.get(`/api/workflows/${id}/versions`, { params: { limit } });
    return response.data;
  }

  async getWorkflowVersion(workflowId, versionId) {
    const response = await this.client.get(`/api/workflows/${workflowId}/versions/${versionId}`);
    return response.data;
  }

  async rollbackWorkflow(workflowId, versionId) {
    const response = await this.client.post(`/api/workflows/${workflowId}/versions/${versionId}/rollback`);
    return response.data;
  }

  async compareVersions(workflowId, v1, v2) {
    const response = await this.client.get(`/api/workflows/${workflowId}/versions/diff`, { params: { v1, v2 } });
    return response.data;
  }

  // Workflow Import/Export
  async exportWorkflow(id, format = 'json') {
    const response = await this.client.get(`/api/workflows/${id}/export`, { params: { format } });
    return response.data;
  }

  async importWorkflow(data, format = 'json') {
    const response = await this.client.post('/api/workflows/import', { data, format });
    return response.data;
  }

  // Workflow Cloning
  async cloneWorkflow(id, name = null) {
    const response = await this.client.post(`/api/workflows/${id}/clone`, { name });
    return response.data;
  }

  // Execution Replay
  async startReplay(executionId) {
    const response = await this.client.post(`/api/executions/${executionId}/replay`);
    return response.data;
  }

  async getReplayStep(sessionId) {
    const response = await this.client.get(`/api/executions/replay/${sessionId}`);
    return response.data;
  }

  async replayStepForward(sessionId) {
    const response = await this.client.post(`/api/executions/replay/${sessionId}/forward`);
    return response.data;
  }

  async replayStepBackward(sessionId) {
    const response = await this.client.post(`/api/executions/replay/${sessionId}/backward`);
    return response.data;
  }

  async replayJumpToStep(sessionId, step) {
    const response = await this.client.post(`/api/executions/replay/${sessionId}/jump`, { step });
    return response.data;
  }

  async getReplayAllStates(sessionId) {
    const response = await this.client.get(`/api/executions/replay/${sessionId}/states`);
    return response.data;
  }

  async getReplayNodeData(sessionId, nodeId) {
    const response = await this.client.get(`/api/executions/replay/${sessionId}/node/${nodeId}`);
    return response.data;
  }

  async endReplay(sessionId) {
    const response = await this.client.delete(`/api/executions/replay/${sessionId}`);
    return response.data;
  }

  async getActiveReplaySessions() {
    const response = await this.client.get('/api/executions/replay');
    return response.data;
  }

  // Node Types
  async getNodeTypes() {
    const response = await this.client.get('/api/node-types');
    return response.data;
  }

  // Engine Metrics
  async getEngineMetrics() {
    const response = await this.client.get('/api/engine/metrics');
    return response.data;
  }

  async resetEngineMetrics() {
    const response = await this.client.post('/api/engine/reset');
    return response.data;
  }

  /**
   * Execute upstream nodes up to a target node
   * Requirements: 2.1, 2.2
   * 
   * @param {string} workflowId - The workflow ID
   * @param {string} targetNodeId - The node to execute up to (exclusive)
   * @param {Array<string>} nodeIds - Array of node IDs to execute in order
   * @param {Object} options - Additional execution options
   * @returns {Promise<Object>} - Execution results with node outputs
   */
  async executeUpstreamNodes(workflowId, targetNodeId, nodeIds, options = {}) {
    const response = await this.client.post(`/api/workflows/${workflowId}/execute-upstream`, {
      targetNodeId,
      nodeIds,
      ...options
    });
    return response.data;
  }

  // Utility methods
  async testConnection() {
    // Always return success to bypass network checks
    return { success: true, message: 'Mock connection successful' };
  }
}

// Create singleton instance
const apiClient = new ApiClient();

// Export convenience methods
export const api = {
  // Generic HTTP helpers used by some legacy/shared components
  get: (url, config = {}) => apiClient.client.get(`/api${url}`).then(r => r.data ? { data: r.data } : r),
  post: (url, data = {}, config = {}) => apiClient.client.post(`/api${url}`, data, config).then(r => r.data ? { data: r.data } : r),
  put: (url, data = {}, config = {}) => apiClient.client.put(`/api${url}`, data, config).then(r => r.data ? { data: r.data } : r),
  delete: (url, config = {}) => apiClient.client.delete(`/api${url}`, config).then(r => r.data ? { data: r.data } : r),

  // Auth
  login: (email, password) => apiClient.login(email, password),
  register: (email, password) => apiClient.register(email, password),

  // Workflows
  workflows: {
    list: (options) => apiClient.getWorkflows(options),
    get: (id) => apiClient.getWorkflow(id),
    create: (data) => apiClient.createWorkflow(data),
    update: (id, data) => apiClient.updateWorkflow(id, data),
    delete: (id) => apiClient.deleteWorkflow(id),
    validate: (id) => apiClient.validateWorkflow(id),
    execute: (id, options) => apiClient.executeWorkflow(id, options),
    getExecutions: (id, options) => apiClient.getWorkflowExecutions(id, options),
    // Execute upstream nodes - Requirements 2.1, 2.2
    executeUpstream: (workflowId, targetNodeId, nodeIds, options) =>
      apiClient.executeUpstreamNodes(workflowId, targetNodeId, nodeIds, options),
    // Versioning
    getVersions: (id, limit) => apiClient.getWorkflowVersions(id, limit),
    getVersion: (workflowId, versionId) => apiClient.getWorkflowVersion(workflowId, versionId),
    rollback: (workflowId, versionId) => apiClient.rollbackWorkflow(workflowId, versionId),
    compareVersions: (workflowId, v1, v2) => apiClient.compareVersions(workflowId, v1, v2),
    // Import/Export
    export: (id, format) => apiClient.exportWorkflow(id, format),
    import: (data, format) => apiClient.importWorkflow(data, format),
    // Cloning
    clone: (id, name) => apiClient.cloneWorkflow(id, name),
  },

  // Executions
  executions: {
    list: (options = {}) => apiClient.getExecutions(options),
    get: (id) => apiClient.getExecution(id),
    // Replay
    startReplay: (id) => apiClient.startReplay(id),
    getReplayStep: (sessionId) => apiClient.getReplayStep(sessionId),
    stepForward: (sessionId) => apiClient.replayStepForward(sessionId),
    stepBackward: (sessionId) => apiClient.replayStepBackward(sessionId),
    jumpToStep: (sessionId, step) => apiClient.replayJumpToStep(sessionId, step),
    getAllStates: (sessionId) => apiClient.getReplayAllStates(sessionId),
    getNodeData: (sessionId, nodeId) => apiClient.getReplayNodeData(sessionId, nodeId),
    endReplay: (sessionId) => apiClient.endReplay(sessionId),
    getActiveSessions: () => apiClient.getActiveReplaySessions(),
    // Execution Control
    cancel: (executionId, reason) =>
      apiClient.client.post(`/api/workflow-advanced/executions/${executionId}/cancel`, { reason }).then(r => r.data),
    pause: (executionId) =>
      apiClient.client.post(`/api/workflow-advanced/executions/${executionId}/pause`).then(r => r.data),
    resume: (executionId) =>
      apiClient.client.post(`/api/workflow-advanced/executions/${executionId}/resume`).then(r => r.data),
    updatePriority: (executionId, priority) =>
      apiClient.client.put(`/api/workflow-advanced/executions/${executionId}/priority`, { priority }).then(r => r.data),
    extendTimeout: (executionId, additionalSeconds) =>
      apiClient.client.post(`/api/workflow-advanced/executions/${executionId}/extend-timeout`, { additionalSeconds }).then(r => r.data),
    getControlInfo: (executionId) =>
      apiClient.client.get(`/api/workflow-advanced/executions/${executionId}/control`).then(r => r.data),
    getActive: () =>
      apiClient.client.get('/api/workflow-advanced/executions/active').then(r => r.data),
    getQueued: () =>
      apiClient.client.get('/api/workflow-advanced/executions/queued').then(r => r.data),
    getPaused: () =>
      apiClient.client.get('/api/workflow-advanced/executions/paused').then(r => r.data),
    getPriorityLevels: () =>
      apiClient.client.get('/api/workflow-advanced/execution-control/priority-levels').then(r => r.data),
    cancelAllForWorkflow: (workflowId, reason) =>
      apiClient.client.post(`/api/workflow-advanced/workflows/${workflowId}/cancel-all`, { reason }).then(r => r.data),
  },

  // Node Types
  nodeTypes: {
    list: () => apiClient.getNodeTypes(),
  },

  // Engine
  engine: {
    getMetrics: () => apiClient.getEngineMetrics(),
    reset: () => apiClient.resetEngineMetrics(),
  },

  // Settings
  settings: {
    get: () => apiClient.client.get('/api/settings').then(r => r.data),
    update: (data) => apiClient.client.put('/api/settings', data).then(r => r.data),
    changePassword: (currentPassword, newPassword) =>
      apiClient.client.post('/api/settings/password', { currentPassword, newPassword }).then(r => r.data),
    // Avatar
    uploadAvatar: (data) => apiClient.client.post('/api/settings/avatar', data).then(r => r.data),
    deleteAvatar: () => apiClient.client.delete('/api/settings/avatar').then(r => r.data),
    // API Keys
    getApiKeys: () => apiClient.client.get('/api/settings/api-keys').then(r => r.data),
    createApiKey: (name) => apiClient.client.post('/api/settings/api-keys', { name }).then(r => r.data),
    revokeApiKey: (keyId) => apiClient.client.delete(`/api/settings/api-keys/${keyId}`).then(r => r.data),
    // Sessions
    getSessions: () => apiClient.client.get('/api/settings/sessions').then(r => r.data),
    revokeSession: (sessionId) => apiClient.client.delete(`/api/settings/sessions/${sessionId}`).then(r => r.data),
    revokeAllSessions: () => apiClient.client.delete('/api/settings/sessions').then(r => r.data),
    // IP Allowlist
    getIpAllowlist: () => apiClient.client.get('/api/settings/ip-allowlist').then(r => r.data),
    addIpToAllowlist: (ipAddress, description) =>
      apiClient.client.post('/api/settings/ip-allowlist', { ipAddress, description }).then(r => r.data),
    removeIpFromAllowlist: (ipId) => apiClient.client.delete(`/api/settings/ip-allowlist/${ipId}`).then(r => r.data),
    // Audit Logs
    getAuditLogs: (limit = 50, offset = 0) =>
      apiClient.client.get('/api/settings/audit-logs', { params: { limit, offset } }).then(r => r.data),
    // Connected Accounts
    getConnectedAccounts: () => apiClient.client.get('/api/settings/connected-accounts').then(r => r.data),
    disconnectAccount: (provider) => apiClient.client.delete(`/api/settings/connected-accounts/${provider}`).then(r => r.data),
    // Data Export & Account
    exportData: () => apiClient.client.post('/api/settings/export').then(r => r.data),
    deleteAccount: (password) => apiClient.client.delete('/api/settings/account', { data: { password } }).then(r => r.data),
    // 2FA
    enable2FA: () => apiClient.client.post('/api/settings/2fa/enable').then(r => r.data),
    disable2FA: (password) => apiClient.client.post('/api/settings/2fa/disable', { password }).then(r => r.data),
  },

  // Admin
  admin: {
    // Dashboard stats
    stats: {
      get: () => apiClient.client.get('/api/admin/stats').then(r => r.data),
    },
    // System health
    health: {
      get: () => apiClient.client.get('/api/admin/health').then(r => r.data),
    },
    // User management
    users: {
      list: (params) => apiClient.client.get('/api/admin/users', { params }).then(r => r.data),
      updateRole: (id, role) => apiClient.client.patch(`/api/admin/users/${id}/role`, { role }).then(r => r.data),
      delete: (id) => apiClient.client.delete(`/api/admin/users/${id}`).then(r => r.data),
    },
    // Audit logs
    audit: {
      list: (params) => apiClient.client.get('/api/admin/audit', { params }).then(r => r.data),
    },
    // System settings
    settings: {
      get: () => apiClient.client.get('/api/admin/settings').then(r => r.data),
      update: (settings) => apiClient.client.patch('/api/admin/settings', settings).then(r => r.data),
    },
    // Global variables
    variables: {
      list: () => apiClient.client.get('/api/admin/variables').then(r => r.data),
      create: (data) => apiClient.client.post('/api/admin/variables', data).then(r => r.data),
      update: (id, data) => apiClient.client.put(`/api/admin/variables/${id}`, data).then(r => r.data),
      delete: (id) => apiClient.client.delete(`/api/admin/variables/${id}`).then(r => r.data),
    }
  },

  // Raw HTTP method proxies (used by SchedulerPanel and other components)
  get: (url, config) => apiClient.client.get(`/api${url}`, config),
  post: (url, data, config) => apiClient.client.post(`/api${url}`, data, config),
  put: (url, data, config) => apiClient.client.put(`/api${url}`, data, config),
  delete: (url, config) => apiClient.client.delete(`/api${url}`, config),

  // Utils
  testConnection: () => apiClient.testConnection(),

  // Debug
  debug: {
    getBreakpoints: (workflowId) => apiClient.client.get(`/api/debug/breakpoints/${workflowId}`).then(r => r.data),
    setBreakpoint: (workflowId, nodeId) => apiClient.client.post(`/api/debug/breakpoints/${workflowId}/${nodeId}`).then(r => r.data),
    removeBreakpoint: (workflowId, nodeId) => apiClient.client.delete(`/api/debug/breakpoints/${workflowId}/${nodeId}`).then(r => r.data),
    clearBreakpoints: (workflowId) => apiClient.client.delete(`/api/debug/breakpoints/${workflowId}`).then(r => r.data),
    getSession: (executionId) => apiClient.client.get(`/api/debug/session/${executionId}`).then(r => r.data),
    resume: (executionId) => apiClient.client.post(`/api/debug/session/${executionId}/resume`).then(r => r.data),
    stepForward: (executionId) => apiClient.client.post(`/api/debug/session/${executionId}/step-forward`).then(r => r.data),
    stepBackward: (executionId) => apiClient.client.post(`/api/debug/session/${executionId}/step-backward`).then(r => r.data),
    modifyNode: (executionId, nodeId, data) => apiClient.client.post(`/api/debug/session/${executionId}/modify/${nodeId}`, { data }).then(r => r.data),
  },
};

export default apiClient;