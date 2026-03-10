/**
 * YouTube Node
 * Full YouTube Data API v3 integration: videos, channels, playlists, comments, subscriptions, captions, search
 */

const ActionNode = require('../ActionNode');
const https = require('https');

class YouTubeNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    // Rate limiting state
    this.lastRequestTime = null;
    this.requestCount = 0;
    this.rateLimitWindow = 60000;
    this.maxRequestsPerWindow = 100;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'video';
    this.operation = config.videoOperation || config.channelOperation || config.playlistOperation ||
                     config.playlistItemOperation || config.commentOperation || config.subscriptionOperation ||
                     config.captionOperation || config.analyticsOperation ||
                     config.operation || 'get';
    this.maxResults = config.maxResults || 25;
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);
    const credentials = context.getNodeCredentials?.(this.id);
    const apiKey = credentials?.data?.apiKey || this.config.apiKey;
    const accessToken = credentials?.data?.accessToken || this.config.accessToken;

    if (!apiKey && !accessToken) {
      throw this.createStructuredError('MISSING_CREDENTIALS', 'YouTube API key or OAuth token is required',
        'Configure your API key or OAuth credentials.', false, { operation: this.operation });
    }

    try {
      let result;
      const c = this.config;
      const d = inputData;
      const resolve = (field) => this.processTemplate(c[field] || d[field] || '', inputs, context);
      const parts = (c.parts || ['snippet', 'statistics']).join(',');
      const auth = accessToken ? { token: accessToken } : { key: apiKey };

      switch (this.resource) {
        case 'video':   result = await this.executeVideo(resolve, auth, parts); break;
        case 'channel': result = await this.executeChannel(resolve, auth, parts); break;
        case 'playlist': result = await this.executePlaylist(resolve, auth, parts); break;
        case 'playlistItem': result = await this.executePlaylistItem(resolve, auth); break;
        case 'comment': result = await this.executeComment(resolve, auth); break;
        case 'subscription': result = await this.executeSubscription(resolve, auth); break;
        case 'caption': result = await this.executeCaption(resolve, auth); break;
        case 'search':  result = await this.executeSearch(resolve, auth); break;
        default: throw new Error(`Unknown resource: ${this.resource}`);
      }

      return { success: true, resource: this.resource, operation: this.operation, data: result };
    } catch (error) {
      if (error.errorCode) throw error;
      throw this.createStructuredError('YOUTUBE_API_ERROR', `YouTube API error: ${error.message}`,
        'Failed to execute YouTube operation.', true, { operation: this.operation, originalError: error.message });
    }
  }

  // ===== VIDEO =====
  async executeVideo(resolve, auth, parts) {
    switch (this.operation) {
      case 'get': return this.ytGet('/videos', { id: resolve('videoId'), part: parts }, auth);
      case 'list': return this.ytGet('/videos', { chart: 'mostPopular', part: parts, maxResults: this.maxResults, pageToken: this.config.pageToken || '' }, auth);
      case 'update': return this.ytPost('/videos', { part: 'snippet,status' }, {
        id: resolve('videoId'),
        snippet: { title: this.config.videoTitle, description: this.config.videoDescription, tags: (this.config.videoTags || '').split(','), categoryId: this.config.categoryId || '22' },
        status: { privacyStatus: this.config.privacyStatus || 'private' },
      }, auth);
      case 'delete': return this.ytDelete('/videos', { id: resolve('videoId') }, auth);
      case 'rate': return this.ytPost('/videos/rate', { id: resolve('videoId'), rating: this.config.rating || 'like' }, null, auth);
      default: throw new Error(`Unknown video operation: ${this.operation}`);
    }
  }

  // ===== CHANNEL =====
  async executeChannel(resolve, auth, parts) {
    switch (this.operation) {
      case 'get': return this.ytGet('/channels', { id: resolve('channelId'), part: parts }, auth);
      case 'list': return this.ytGet('/channels', { mine: true, part: parts }, auth);
      default: throw new Error(`Unknown channel operation: ${this.operation}`);
    }
  }

  // ===== PLAYLIST =====
  async executePlaylist(resolve, auth, parts) {
    switch (this.operation) {
      case 'get': return this.ytGet('/playlists', { id: resolve('playlistId'), part: 'snippet,contentDetails' }, auth);
      case 'list': return this.ytGet('/playlists', { channelId: resolve('channelId') || '', mine: !resolve('channelId'), part: 'snippet,contentDetails', maxResults: this.maxResults }, auth);
      case 'create': return this.ytPost('/playlists', { part: 'snippet,status' }, {
        snippet: { title: this.config.playlistTitle, description: this.config.playlistDescription || '' },
        status: { privacyStatus: this.config.privacyStatus || 'private' },
      }, auth);
      case 'update': return this.ytPost('/playlists', { part: 'snippet,status' }, {
        id: resolve('playlistId'),
        snippet: { title: this.config.playlistTitle, description: this.config.playlistDescription || '' },
        status: { privacyStatus: this.config.privacyStatus || 'private' },
      }, auth);
      case 'delete': return this.ytDelete('/playlists', { id: resolve('playlistId') }, auth);
      default: throw new Error(`Unknown playlist operation: ${this.operation}`);
    }
  }

  // ===== PLAYLIST ITEM =====
  async executePlaylistItem(resolve, auth) {
    switch (this.operation) {
      case 'list': return this.ytGet('/playlistItems', { playlistId: resolve('playlistId'), part: 'snippet,contentDetails', maxResults: this.maxResults }, auth);
      case 'insert': return this.ytPost('/playlistItems', { part: 'snippet' }, {
        snippet: { playlistId: resolve('playlistId'), resourceId: { kind: 'youtube#video', videoId: resolve('videoId') } },
      }, auth);
      case 'delete': return this.ytDelete('/playlistItems', { id: resolve('playlistItemId') }, auth);
      default: throw new Error(`Unknown playlistItem operation: ${this.operation}`);
    }
  }

  // ===== COMMENT =====
  async executeComment(resolve, auth) {
    switch (this.operation) {
      case 'listThreads': return this.ytGet('/commentThreads', { videoId: resolve('videoId'), part: 'snippet', maxResults: this.maxResults, order: 'relevance' }, auth);
      case 'insert': return this.ytPost('/commentThreads', { part: 'snippet' }, {
        snippet: { videoId: resolve('videoId'), topLevelComment: { snippet: { textOriginal: this.config.commentText } } },
      }, auth);
      case 'reply': return this.ytPost('/comments', { part: 'snippet' }, {
        snippet: { parentId: resolve('commentThreadId'), textOriginal: this.config.commentText },
      }, auth);
      case 'update': return this.ytPost('/comments', { part: 'snippet' }, {
        id: resolve('commentId'), snippet: { textOriginal: this.config.commentText },
      }, auth);
      case 'delete': return this.ytDelete('/comments', { id: resolve('commentId') }, auth);
      default: throw new Error(`Unknown comment operation: ${this.operation}`);
    }
  }

  // ===== SUBSCRIPTION =====
  async executeSubscription(resolve, auth) {
    switch (this.operation) {
      case 'list': return this.ytGet('/subscriptions', { mine: true, part: 'snippet,contentDetails', maxResults: this.maxResults }, auth);
      case 'insert': return this.ytPost('/subscriptions', { part: 'snippet' }, {
        snippet: { resourceId: { kind: 'youtube#channel', channelId: resolve('channelId') } },
      }, auth);
      case 'delete': return this.ytDelete('/subscriptions', { id: resolve('subscriptionId') }, auth);
      default: throw new Error(`Unknown subscription operation: ${this.operation}`);
    }
  }

  // ===== CAPTION =====
  async executeCaption(resolve, auth) {
    switch (this.operation) {
      case 'list': return this.ytGet('/captions', { videoId: resolve('videoId'), part: 'snippet' }, auth);
      case 'delete': return this.ytDelete('/captions', { id: resolve('captionId') }, auth);
      default: throw new Error(`Unknown caption operation: ${this.operation}`);
    }
  }

  // ===== SEARCH =====
  async executeSearch(resolve, auth) {
    return this.ytGet('/search', {
      q: resolve('query'), part: 'snippet', type: this.config.searchType || 'video',
      maxResults: this.maxResults, order: this.config.order || 'relevance',
      pageToken: this.config.pageToken || '',
    }, auth);
  }

  /**
   * Create a structured error with proper categorization
   */
  createStructuredError(errorCode, message, userMessage, retryable, debugInfo = {}) {
    const error = new Error(message);
    error.errorCode = errorCode;
    error.userMessage = userMessage;
    error.retryable = retryable;
    error.debugInfo = debugInfo;
    error.timestamp = new Date().toISOString();
    error.nodeId = this.id;
    error.nodeType = this.type;
    return error;
  }

  // ===== HTTP HELPERS =====
  async ytGet(endpoint, params, auth) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    }
    if (auth.key) qs.set('key', auth.key);
    return this.makeYtRequest('GET', `${endpoint}?${qs}`, null, auth);
  }

  async ytPost(endpoint, params, body, auth) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    }
    if (auth.key) qs.set('key', auth.key);
    return this.makeYtRequest('POST', `${endpoint}?${qs}`, body, auth);
  }

  async ytDelete(endpoint, params, auth) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    }
    if (auth.key) qs.set('key', auth.key);
    return this.makeYtRequest('DELETE', `${endpoint}?${qs}`, null, auth);
  }

  async makeYtRequest(method, path, body, auth) {
    await this.checkRateLimit();

    return new Promise((resolve, reject) => {
      const headers = { 'Content-Type': 'application/json' };
      if (auth.token) headers['Authorization'] = `Bearer ${auth.token}`;

      const options = {
        hostname: 'www.googleapis.com',
        path: `/youtube/v3${path}`,
        method,
        headers,
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            if (res.statusCode === 204) { resolve({ success: true }); return; }

            if (res.statusCode === 403 || res.statusCode === 429) {
              const json = JSON.parse(data);
              const reason = json.error?.errors?.[0]?.reason;
              if (reason === 'quotaExceeded') {
                reject(this.createStructuredError('QUOTA_EXCEEDED', 'YouTube API quota exceeded',
                  'Quota exceeded. Resets at midnight PT.', false, { statusCode: res.statusCode, reason }));
                return;
              }
              reject(this.createStructuredError('RATE_LIMIT_EXCEEDED', json.error?.message || 'Rate limited',
                'Too many requests. Wait and try again.', true, { statusCode: res.statusCode }));
              return;
            }

            const json = data ? JSON.parse(data) : { success: true };
            if (json.error) {
              reject(this.createStructuredError('API_ERROR', json.error.message,
                `YouTube API error: ${json.error.message}`, res.statusCode >= 500, { statusCode: res.statusCode }));
            } else {
              resolve(json);
            }
          } catch (e) {
            reject(new Error('Invalid JSON response from YouTube'));
          }
        });
      });

      req.on('error', reject);
      if (body && method !== 'GET' && method !== 'DELETE') req.write(JSON.stringify(body));
      req.end();
    });
  }

  async checkRateLimit() {
    const now = Date.now();
    if (this.lastRequestTime && (now - this.lastRequestTime) > this.rateLimitWindow) this.requestCount = 0;
    if (this.requestCount >= this.maxRequestsPerWindow) {
      const waitTime = this.rateLimitWindow - (now - this.lastRequestTime);
      if (waitTime > 0) { await new Promise(r => setTimeout(r, waitTime)); this.requestCount = 0; }
    }
    if (this.lastRequestTime) {
      const elapsed = now - this.lastRequestTime;
      if (elapsed < 100) await new Promise(r => setTimeout(r, 100 - elapsed));
    }
    this.lastRequestTime = Date.now();
    this.requestCount++;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'YouTube',
      description: 'YouTube: videos, channels, playlists, comments, subscriptions, search',
      icon: '▶️',
      color: '#FF0000',
      category: 'integrations',
      credentials: { required: true, type: 'oauth2', provider: 'google' },
    };
  }
}

module.exports = YouTubeNode;
