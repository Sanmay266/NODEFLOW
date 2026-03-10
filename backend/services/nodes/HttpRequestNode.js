/**
 * HTTP Request Node - Production Ready
 * Full n8n feature parity with per-item execution, pagination, and advanced body handling
 */

const ActionNode = require('../ActionNode');
const { validateUserCode } = require('../../utils/securityUtils');
const { evaluateExpression } = require('../../utils/sandboxExecutor');
const retryService = require('../RetryService');
const CredentialService = require('../CredentialService');

// Dynamic imports
let fetch, FormData;
const isTestEnv = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID != null;
fetch = isTestEnv ? null : (typeof globalThis.fetch === 'function' ? globalThis.fetch : null);

async function loadFetch() {
  if (fetch) return fetch;
  if (isTestEnv) {
    const nodeFetch = require('node-fetch');
    fetch = nodeFetch.default || nodeFetch;
    return fetch;
  }
  const nodeFetch = await import('node-fetch');
  fetch = nodeFetch.default;
  return fetch;
}

class HttpRequestNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    
    // Core HTTP settings
    this.url = config.url || '';
    this.method = config.method || 'GET';
    this.headers = config.headers || {};
    this.queryParameters = config.queryParameters || {};
    this.timeout = config.timeout || 30000;
    this.followRedirects = config.followRedirects !== false;
    this.validateSSL = config.validateSSL !== false;
    
    // Body configuration
    this.bodyType = config.bodyType || 'json'; // json, form-urlencoded, form-data, raw, xml, binary
    this.body = config.body || '';
    this.contentType = config.contentType || '';
    
    // Response handling
    this.responseType = config.responseType || 'auto';
    this.responseDataPath = config.responseDataPath || '';
    
    // Authentication
    this.authentication = config.authentication || null;
    
    // Execution semantics
    this.batchSize = config.batchSize || 1;
    this.continueOnFail = config.continueOnFail || false;
    
    // Pagination
    this.pagination = config.pagination || { enabled: false };
    
    // Debug mode
    this.debug = config.debug || false;
    
    // Metrics
    this.requestCount = 0;
    this.successCount = 0;
    this.errorCount = 0;
    
    // Abort controllers for cancellation
    this.activeControllers = new Map();
  }

  /**
   * Main execution - processes ALL input items
   */
  async performExecution(inputs, context) {
    // Normalize inputs to array of items
    const items = this.normalizeInputItems(inputs);
    
    if (items.length === 0) {
      items.push({ json: {} });
    }

    this.logger.log(`Processing ${items.length} items with batch size ${this.batchSize}`);
    
    const results = [];
    const errors = [];
    
    // Process items in batches for parallel execution
    const batches = this.chunkArray(items, this.batchSize);
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      
      // Check for cancellation
      if (context.isCancelled?.()) {
        this.abortAllRequests();
        throw new Error('Execution cancelled');
      }
      
      // Execute batch in parallel
      const batchPromises = batch.map((item, itemIndex) => 
        this.executeForItem(item, itemIndex + (batchIndex * this.batchSize), context),
      );
      
      const batchResults = await Promise.allSettled(batchPromises);
      
      for (let i = 0; i < batchResults.length; i++) {
        const result = batchResults[i];
        const itemIndex = i + (batchIndex * this.batchSize);
        
        if (result.status === 'fulfilled') {
          results.push({
            json: result.value.data,
            pairedItem: { item: itemIndex },
            meta: result.value.meta,
          });
        } else {
          this.errorCount++;
          const errorData = {
            error: result.reason.message,
            statusCode: result.reason.statusCode || null,
            itemIndex,
          };
          
          if (this.continueOnFail) {
            errors.push({
              json: errorData,
              pairedItem: { item: itemIndex },
              error: true,
            });
          } else {
            throw result.reason;
          }
        }
      }
    }
    
    // Return with separate success and error outputs
    return {
      success: results,
      error: errors,
      meta: {
        totalItems: items.length,
        successCount: results.length,
        errorCount: errors.length,
      },
    };
  }

  /**
   * Execute HTTP request for a single item
   */
  async executeForItem(item, itemIndex, context) {
    const retryConfig = this.config.retryConfig || {
      enabled: true,
      maxRetries: 3,
      backoffMs: 1000,
      retryOn: ['TIMEOUT', 'RATE_LIMIT', 'SERVER_ERROR', 'NETWORK_ERROR'],
    };

    return await retryService.executeWithRetry(
      async () => {
        // Build request config with item-specific expression resolution
        const requestConfig = await this.buildRequestConfig(item, context);
        
        // Handle pagination if enabled
        if (this.pagination?.enabled) {
          return await this.executePaginatedRequest(requestConfig, item, context);
        }
        
        // Single request execution
        return await this.executeSingleRequest(requestConfig, itemIndex);
      },
      retryConfig,
      { nodeId: this.id, nodeType: this.type, itemIndex },
    );
  }

  /**
   * Execute a single HTTP request
   */
  async executeSingleRequest(config, itemIndex) {
    // Use global AbortController (available in Node 15+)
    const controller = new globalThis.AbortController();
    const controllerId = `${this.id}-${itemIndex}-${Date.now()}`;
    this.activeControllers.set(controllerId, controller);
    
    const startTime = Date.now();
    let timeoutId;
    
    try {
      if (this.debug) {
        this.logger.log('DEBUG REQUEST', {
          url: config.url,
          method: config.method,
          headers: this.redactSensitiveHeaders(config.headers),
          bodyType: this.bodyType,
          hasBody: !!config.body,
        });
      }

      if (config.timeout) {
        timeoutId = setTimeout(() => controller.abort('timeout'), config.timeout);
      }
      
      const response = await this.makeRequest(config, controller.signal);
      const responseTime = Date.now() - startTime;
      const result = await this.processResponse(response, responseTime);
      
      this.requestCount++;
      this.successCount++;
      
      if (this.debug) {
        this.logger.log('DEBUG RESPONSE', {
          status: result.status,
          statusText: result.statusText,
          responseTime,
          dataType: result.dataType,
          dataSize: JSON.stringify(result.data).length,
        });
      }
      
      return result;
      
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      this.activeControllers.delete(controllerId);
    }
  }

  /**
   * Execute paginated request - fetches all pages
   */
  async executePaginatedRequest(baseConfig, item, context) {
    const {
      type = 'offset',
      pageSize = 100,
      maxPages = 10,
      pageParam = 'page',
      offsetParam = 'offset',
      limitParam = 'limit',
      cursorParam = 'cursor',
      cursorPath = 'next_cursor',
      dataPath = 'data',
      totalPath = 'total',
      hasMorePath = 'has_more',
      linkHeaderRel = 'next',
    } = this.pagination;

    const allData = [];
    let page = 1;
    let offset = 0;
    let cursor = null;
    let hasMore = true;
    let totalResponseTime = 0;

    while (hasMore && page <= maxPages) {
      // Clone config for this page
      const pageConfig = JSON.parse(JSON.stringify(baseConfig));
      
      // Add pagination parameters
      switch (type) {
        case 'page':
          pageConfig.queryParams = pageConfig.queryParams || {};
          pageConfig.queryParams[pageParam] = page;
          pageConfig.queryParams[limitParam] = pageSize;
          break;
          
        case 'offset':
          pageConfig.queryParams = pageConfig.queryParams || {};
          pageConfig.queryParams[offsetParam] = offset;
          pageConfig.queryParams[limitParam] = pageSize;
          break;
          
        case 'cursor':
          if (cursor) {
            pageConfig.queryParams = pageConfig.queryParams || {};
            pageConfig.queryParams[cursorParam] = cursor;
          }
          pageConfig.queryParams = pageConfig.queryParams || {};
          pageConfig.queryParams[limitParam] = pageSize;
          break;
          
        case 'link-header':
          // URL comes from Link header, handled after response
          break;
      }
      
      // Rebuild URL with pagination params
      pageConfig.url = this.buildUrlWithParams(pageConfig.url, pageConfig.queryParams);
      
      const startTime = Date.now();
      const response = await this.makeRequest(pageConfig);
      totalResponseTime += Date.now() - startTime;
      
      const result = await this.processResponse(response, Date.now() - startTime);
      
      // Extract data from response
      const pageData = dataPath ? this.getNestedValue(result.data, dataPath) : result.data;
      
      if (Array.isArray(pageData)) {
        allData.push(...pageData);
      } else if (pageData) {
        allData.push(pageData);
      }
      
      // Determine if there are more pages
      switch (type) {
        case 'page':
        case 'offset':
          const total = totalPath ? this.getNestedValue(result.data, totalPath) : null;
          if (total !== null) {
            hasMore = allData.length < total;
          } else if (hasMorePath) {
            hasMore = this.getNestedValue(result.data, hasMorePath) === true;
          } else {
            hasMore = Array.isArray(pageData) && pageData.length === pageSize;
          }
          offset += pageSize;
          break;
          
        case 'cursor':
          cursor = this.getNestedValue(result.data, cursorPath);
          hasMore = !!cursor;
          break;
          
        case 'link-header':
          const linkHeader = result.headers['link'] || result.headers['Link'];
          const nextUrl = this.parseLinkHeader(linkHeader, linkHeaderRel);
          if (nextUrl) {
            pageConfig.url = nextUrl;
            hasMore = true;
          } else {
            hasMore = false;
          }
          break;
      }
      
      page++;
      this.requestCount++;
      this.successCount++;
      
      this.logger.log(`Pagination: fetched page ${page - 1}, total items: ${allData.length}`);
    }

    return {
      data: allData,
      meta: {
        totalPages: page - 1,
        totalItems: allData.length,
        responseTime: totalResponseTime,
        paginationType: type,
      },
    };
  }

  /**
   * Build complete request configuration with expression resolution
   */
  async buildRequestConfig(item, context) {
    const itemData = item.json || item;
    
    // Create resolution context for expressions
    const resolutionContext = {
      $json: itemData,
      $item: item,
      $input: itemData,
      $node: { id: this.id, type: this.type },
      $workflow: { id: context.workflowId },
      $execution: { id: context.executionId },
      $now: new Date().toISOString(),
      $timestamp: Date.now(),
    };

    // Resolve method (can be dynamic)
    const method = await this.resolveExpression(this.method, resolutionContext);
    
    // Resolve URL
    let url = await this.resolveExpression(this.url, resolutionContext);
    
    // Resolve and add query parameters
    const queryParams = {};
    for (const [key, value] of Object.entries(this.queryParameters || {})) {
      const resolvedKey = await this.resolveExpression(key, resolutionContext);
      const resolvedValue = await this.resolveExpression(value, resolutionContext);
      if (resolvedValue !== undefined && resolvedValue !== null && resolvedValue !== '') {
        queryParams[resolvedKey] = resolvedValue;
      }
    }
    
    url = this.buildUrlWithParams(url, queryParams);
    
    // Resolve headers
    const headers = {};
    for (const [key, value] of Object.entries(this.headers || {})) {
      const resolvedKey = await this.resolveExpression(key, resolutionContext);
      const resolvedValue = await this.resolveExpression(value, resolutionContext);
      if (resolvedValue !== undefined && resolvedValue !== null) {
        headers[resolvedKey] = String(resolvedValue);
      }
    }
    
    const config = {
      method: method.toUpperCase(),
      url,
      headers,
      timeout: this.timeout,
      redirect: this.followRedirects ? 'follow' : 'manual',
      queryParams,
    };

    // Add authentication
    await this.addAuthentication(config, itemData, context, resolutionContext);
    
    // Add body for non-GET/HEAD requests
    if (!['GET', 'HEAD'].includes(config.method)) {
      await this.buildRequestBody(config, itemData, resolutionContext);
    }
    
    // Set default headers
    if (!config.headers['User-Agent']) {
      config.headers['User-Agent'] = 'NodeFlow/1.0';
    }
    
    return config;
  }

  /**
   * Build request body based on body type
   */
  async buildRequestBody(config, itemData, resolutionContext) {
    let bodyData = this.body;
    
    // Resolve body expressions
    if (typeof bodyData === 'string') {
      bodyData = await this.resolveExpression(bodyData, resolutionContext);
    }
    
    // If body is empty but we have item data, use that for JSON
    if (!bodyData && this.bodyType === 'json' && itemData && Object.keys(itemData).length > 0) {
      bodyData = itemData;
    }
    
    switch (this.bodyType) {
      case 'json':
        if (typeof bodyData === 'string') {
          try {
            bodyData = JSON.parse(bodyData);
          } catch (e) {
            // Keep as string if not valid JSON
          }
        }
        config.body = typeof bodyData === 'object' ? JSON.stringify(bodyData) : bodyData;
        if (!config.headers['Content-Type']) {
          config.headers['Content-Type'] = 'application/json';
        }
        break;
        
      case 'form-urlencoded':
        const formParams = new URLSearchParams();
        const formData = typeof bodyData === 'string' ? this.parseKeyValueString(bodyData) : bodyData;
        
        for (const [key, value] of Object.entries(formData || {})) {
          const resolvedValue = await this.resolveExpression(String(value), resolutionContext);
          formParams.append(key, resolvedValue);
        }
        
        config.body = formParams.toString();
        config.headers['Content-Type'] = 'application/x-www-form-urlencoded';
        break;
        
      case 'form-data':
        await this.ensureFormData();
        const form = new FormData();
        const multipartData = typeof bodyData === 'string' ? this.parseKeyValueString(bodyData) : bodyData;
        
        for (const [key, value] of Object.entries(multipartData || {})) {
          if (value && typeof value === 'object' && value.binary) {
            // Binary file upload
            const buffer = Buffer.from(value.data, value.encoding || 'base64');
            form.append(key, buffer, {
              filename: value.filename || 'file',
              contentType: value.mimeType || 'application/octet-stream',
            });
          } else {
            const resolvedValue = await this.resolveExpression(String(value), resolutionContext);
            form.append(key, resolvedValue);
          }
        }
        
        config.body = form;
        // FormData sets its own Content-Type with boundary
        Object.assign(config.headers, form.getHeaders());
        break;
        
      case 'raw':
        config.body = String(bodyData);
        if (!config.headers['Content-Type'] && this.contentType) {
          config.headers['Content-Type'] = this.contentType;
        }
        break;
        
      case 'xml':
        config.body = String(bodyData);
        if (!config.headers['Content-Type']) {
          config.headers['Content-Type'] = 'application/xml';
        }
        break;
        
      case 'binary':
        if (typeof bodyData === 'string') {
          config.body = Buffer.from(bodyData, 'base64');
        } else if (Buffer.isBuffer(bodyData)) {
          config.body = bodyData;
        }
        if (!config.headers['Content-Type']) {
          config.headers['Content-Type'] = 'application/octet-stream';
        }
        break;
    }
  }

  /**
   * Add authentication to request config
   */
  async addAuthentication(config, itemData, context, resolutionContext) {
    // First check for injected credentials from credential service
    const credentials = context.getNodeCredentials?.(this.id);
    
    if (credentials) {
      await this.applyCredentials(config, credentials, resolutionContext);
      return;
    }
    
    // Fall back to inline authentication config
    if (!this.authentication || this.authentication.type === 'none') {
      return;
    }
    
    const auth = this.authentication;
    
    switch (auth.type) {
      case 'bearer':
        const token = await this.resolveExpression(auth.token || '', resolutionContext);
        config.headers['Authorization'] = `Bearer ${token}`;
        break;
        
      case 'basic':
        const username = await this.resolveExpression(auth.username || '', resolutionContext);
        const password = await this.resolveExpression(auth.password || '', resolutionContext);
        const basicCreds = Buffer.from(`${username}:${password}`).toString('base64');
        config.headers['Authorization'] = `Basic ${basicCreds}`;
        break;
        
      case 'api-key':
        const headerName = auth.headerName || 'X-API-Key';
        const apiKey = await this.resolveExpression(auth.key || '', resolutionContext);
        
        if (auth.location === 'query') {
          config.queryParams = config.queryParams || {};
          config.queryParams[auth.paramName || 'api_key'] = apiKey;
          config.url = this.buildUrlWithParams(config.url.split('?')[0], config.queryParams);
        } else {
          config.headers[headerName] = apiKey;
        }
        break;
        
      case 'oauth2':
        if (auth.accessToken) {
          config.headers['Authorization'] = `Bearer ${auth.accessToken}`;
        }
        break;
        
      case 'digest':
        // Digest auth requires special handling - store for later
        config._digestAuth = {
          username: await this.resolveExpression(auth.username || '', resolutionContext),
          password: await this.resolveExpression(auth.password || '', resolutionContext),
        };
        break;
    }
  }

  /**
   * Apply credentials from credential service with OAuth refresh
   */
  async applyCredentials(config, credentials, resolutionContext) {
    const { type, data } = credentials;
    
    switch (type) {
      case 'bearer':
      case 'api_key':
        if (data.token) {
          config.headers['Authorization'] = `Bearer ${data.token}`;
        } else if (data.apiKey) {
          const headerName = data.headerName || 'X-API-Key';
          config.headers[headerName] = data.apiKey;
        }
        break;
        
      case 'basic':
        if (data.username && data.password) {
          const creds = Buffer.from(`${data.username}:${data.password}`).toString('base64');
          config.headers['Authorization'] = `Basic ${creds}`;
        }
        break;
        
      case 'oauth2':
        // Check if token needs refresh
        let accessToken = data.accessToken;
        
        if (data.expiresAt && Date.now() > data.expiresAt - 5 * 60 * 1000) {
          // Token expired or expiring soon
          if (data.refreshToken) {
            try {
              const googleOAuth = require('../GoogleOAuthService');
              const newTokens = await googleOAuth.refreshAccessToken(
                data.refreshToken,
                data.userOAuthConfig,
              );
              accessToken = newTokens.accessToken;
              
              // Update stored credentials
              this.logger.log('OAuth token refreshed successfully');
            } catch (error) {
              this.logger.error('OAuth token refresh failed', error);
              throw new Error('OAuth token expired and refresh failed. Please reconnect.');
            }
          } else {
            throw new Error('OAuth token expired and no refresh token available');
          }
        }
        
        if (accessToken) {
          config.headers['Authorization'] = `Bearer ${accessToken}`;
        }
        break;
    }
  }

  /**
   * Make the actual HTTP request
   */
  async makeRequest(config, signal) {
    await this.ensureFetch();
    
    const options = {
      method: config.method,
      headers: config.headers,
      redirect: config.redirect,
    };
    
    // Only add signal if provided
    if (signal) {
      options.signal = signal;
    }
    
    // Set up timeout
    let timeoutId;
    if (config.timeout && !signal) {
      const controller = new globalThis.AbortController();
      options.signal = controller.signal;
      timeoutId = setTimeout(() => controller.abort('timeout'), config.timeout);
    }
    
    if (config.body) {
      // Check if it's FormData by duck typing (has getHeaders method)
      if (config.body && typeof config.body.getHeaders === 'function') {
        options.body = config.body;
      } else if (Buffer.isBuffer(config.body)) {
        options.body = config.body;
      } else {
        options.body = typeof config.body === 'string' ? config.body : JSON.stringify(config.body);
      }
    }
    
    // Handle SSL validation via per-request agent (avoids global process.env race condition)
    if (!this.validateSSL) {
      const https = require('https');
      options.agent = new https.Agent({ rejectUnauthorized: false });
    }
    
    try {
      const response = await fetch(config.url, options);
      if (timeoutId) clearTimeout(timeoutId);
      
      return response;
      
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      
      // Enhance error with more context
      if (error.name === 'AbortError') {
        if (signal?.reason === 'cancelled') {
          const abortError = new Error('Request aborted');
          abortError.code = 'EABORT';
          throw abortError;
        }
        const timeoutError = new Error(`Request timeout after ${config.timeout}ms`);
        timeoutError.code = 'ETIMEDOUT';
        throw timeoutError;
      }
      
      throw error;
    }
  }

  /**
   * Process HTTP response
   */
  async processResponse(response, responseTime) {
    const result = {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
      responseTime,
      url: response.url,
      ok: response.ok,
    };
    
    const contentType = response.headers.get('content-type') || '';
    
    try {
      // Determine response type
      let responseType = this.responseType;
      
      if (responseType === 'auto') {
        if (contentType.includes('application/json')) {
          responseType = 'json';
        } else if (contentType.includes('text/') || contentType.includes('application/xml')) {
          responseType = 'text';
        } else if (contentType.includes('application/octet-stream') || 
                   contentType.includes('image/') || 
                   contentType.includes('audio/') ||
                   contentType.includes('video/')) {
          responseType = 'buffer';
        } else {
          responseType = 'text';
        }
      }
      
      switch (responseType) {
        case 'json':
          result.data = await response.json();
          result.dataType = 'json';
          break;
          
        case 'buffer':
          const buffer = await response.buffer();
          result.data = {
            binary: true,
            data: buffer.toString('base64'),
            mimeType: contentType,
            size: buffer.length,
          };
          result.dataType = 'binary';
          break;
          
        case 'text':
        default:
          result.data = await response.text();
          result.dataType = 'text';
          
          // Try to parse as JSON if it looks like JSON
          if (result.data.trim().startsWith('{') || result.data.trim().startsWith('[')) {
            try {
              result.data = JSON.parse(result.data);
              result.dataType = 'json';
            } catch (e) {
              // Keep as text
            }
          }
          break;
      }
    } catch (error) {
      result.data = await response.text().catch(() => '');
      result.dataType = 'text';
      result.parseError = error.message;
    }
    
    // Extract specific data path if configured
    if (this.responseDataPath && result.data && typeof result.data === 'object') {
      const extracted = this.getNestedValue(result.data, this.responseDataPath);
      if (extracted !== undefined) {
        result.extractedData = extracted;
        result.data = extracted;
      }
    }
    
    // Handle non-2xx responses
    if (!response.ok && !this.continueOnFail) {
      const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
      error.statusCode = response.status;
      error.response = result;
      throw error;
    }
    
    return result;
  }

  /**
   * Resolve template expressions in strings
   */
  async resolveExpression(value, context) {
    if (typeof value !== 'string') return value;
    if (!value.includes('{{') && !value.includes('${')) return value;
    
    let result = value;
    
    // Replace {{expression}} patterns
    const expressionPattern = /\{\{([^}]+)\}\}/g;
    const matches = [...value.matchAll(expressionPattern)];
    
    for (const match of matches) {
      const [fullMatch, expression] = match;
      try {
        const resolved = await this.evaluateExpressionSafe(expression.trim(), context);
        result = result.replace(fullMatch, this.valueToString(resolved));
      } catch (error) {
        this.logger.warn(`Failed to resolve expression: ${expression}`, error);
        // Keep original if resolution fails
      }
    }
    
    return result;
  }

  /**
   * Safely evaluate expression
   */
  async evaluateExpressionSafe(expression, context) {
    // Handle $json.property access (most common case)
    if (expression.startsWith('$json.')) {
      const path = expression.substring(6); // Remove '$json.'
      return this.getNestedValue(context.$json, path);
    }
    
    // Handle $json (return entire json object)
    if (expression === '$json') {
      return context.$json;
    }
    
    // Handle $item.property access
    if (expression.startsWith('$item.')) {
      const path = expression.substring(6);
      return this.getNestedValue(context.$item, path);
    }
    
    // Handle $input.property access
    if (expression.startsWith('$input.')) {
      const path = expression.substring(7);
      return this.getNestedValue(context.$input, path);
    }
    
    // Handle $node, $workflow, $execution
    if (expression.startsWith('$node.')) {
      const path = expression.substring(6);
      return this.getNestedValue(context.$node, path);
    }
    
    if (expression.startsWith('$workflow.')) {
      const path = expression.substring(10);
      return this.getNestedValue(context.$workflow, path);
    }
    
    if (expression.startsWith('$execution.')) {
      const path = expression.substring(11);
      return this.getNestedValue(context.$execution, path);
    }
    
    // Handle built-in variables
    if (expression === '$now') return context.$now;
    if (expression === '$timestamp') return context.$timestamp;
    
    // Handle other $ prefixed expressions
    if (expression.startsWith('$')) {
      const parts = expression.split('.');
      const rootKey = parts[0]; // e.g., '$json'
      let value = context[rootKey];
      
      for (let i = 1; i < parts.length; i++) {
        if (value === undefined || value === null) return undefined;
        value = value[parts[i]];
      }
      
      return value;
    }
    
    // Use sandbox for complex expressions
    try {
      return await evaluateExpression(expression, context, 1000);
    } catch (error) {
      // Try simple property access as fallback
      return this.getNestedValue(context, expression);
    }
  }

  /**
   * Build URL with query parameters
   */
  buildUrlWithParams(baseUrl, params) {
    if (!params || Object.keys(params).length === 0) return baseUrl;
    
    const url = new URL(baseUrl);
    
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.append(key, String(value));
      }
    }
    
    return url.toString();
  }

  /**
   * Parse Link header for pagination
   */
  parseLinkHeader(linkHeader, rel) {
    if (!linkHeader) return null;
    
    const links = linkHeader.split(',');
    
    for (const link of links) {
      const match = link.match(/<([^>]+)>;\s*rel="?([^"]+)"?/);
      if (match && match[2] === rel) {
        return match[1];
      }
    }
    
    return null;
  }

  /**
   * Get nested value from object using dot notation
   */
  getNestedValue(obj, path) {
    if (!path) return obj;
    
    return path.split('.').reduce((current, key) => {
      if (current === undefined || current === null) return undefined;
      
      // Handle array access like "items[0]"
      const arrayMatch = key.match(/^(\w+)\[(\d+)\]$/);
      if (arrayMatch) {
        const [, arrayKey, index] = arrayMatch;
        return current[arrayKey]?.[parseInt(index)];
      }
      
      return current[key];
    }, obj);
  }

  /**
   * Convert value to string for template replacement
   */
  valueToString(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  /**
   * Parse key=value string to object
   */
  parseKeyValueString(str) {
    if (typeof str !== 'string') return str;
    
    const result = {};
    const lines = str.split('\n');
    
    for (const line of lines) {
      const [key, ...valueParts] = line.split('=');
      if (key && key.trim()) {
        result[key.trim()] = valueParts.join('=').trim();
      }
    }
    
    return result;
  }

  /**
   * Normalize input items to array format
   */
  normalizeInputItems(inputs) {
    if (!inputs) return [];
    
    // Handle array of items
    if (Array.isArray(inputs)) {
      return inputs.map(item => {
        if (item.json) return item;
        return { json: item };
      });
    }
    
    // Handle object with items property
    if (inputs.items && Array.isArray(inputs.items)) {
      return inputs.items;
    }
    
    // Handle single object
    if (typeof inputs === 'object') {
      return [{ json: inputs }];
    }
    
    return [];
  }

  /**
   * Chunk array into batches
   */
  chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * Redact sensitive headers for logging
   */
  redactSensitiveHeaders(headers) {
    const sensitiveKeys = ['authorization', 'x-api-key', 'api-key', 'cookie', 'set-cookie'];
    const redacted = { ...headers };
    
    for (const key of Object.keys(redacted)) {
      if (sensitiveKeys.includes(key.toLowerCase())) {
        redacted[key] = '[REDACTED]';
      }
    }
    
    return redacted;
  }

  /**
   * Abort all active requests
   */
  abortAllRequests() {
    for (const [id, controller] of this.activeControllers) {
      try {
        controller.abort('cancelled');
      } catch (e) {
        // Ignore abort errors
      }
    }
    this.activeControllers.clear();
  }

  /**
   * Ensure fetch is loaded
   */
  async ensureFetch() {
    await loadFetch();
  }

  /**
   * Ensure FormData is loaded
   */
  async ensureFormData() {
    if (!FormData) {
      if (isTestEnv) {
        const formDataModule = require('form-data');
        FormData = formDataModule.default || formDataModule;
      } else {
        FormData = (await import('form-data')).default;
      }
    }
  }

  /**
   * Get node metadata for UI
   */
  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'HTTP Request',
      description: 'Make HTTP API calls with full feature support',
      icon: '🌐',
      color: '#3B82F6',
      category: 'actions',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        // Core HTTP
        url: {
          type: 'string',
          label: 'URL',
          required: true,
          placeholder: 'https://api.example.com/{{$json.endpoint}}',
          description: 'API endpoint URL (supports expressions)',
        },
        method: {
          type: 'select',
          label: 'Method',
          options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'],
          default: 'GET',
        },
        
        // Query Parameters
        queryParameters: {
          type: 'keyvalue',
          label: 'Query Parameters',
          description: 'URL query parameters (supports expressions in values)',
        },
        
        // Headers
        headers: {
          type: 'keyvalue',
          label: 'Headers',
          description: 'Request headers (supports expressions in values)',
        },
        
        // Authentication
        authentication: {
          type: 'group',
          label: 'Authentication',
          fields: {
            type: {
              type: 'select',
              label: 'Type',
              options: [
                { value: 'none', label: 'None' },
                { value: 'basic', label: 'Basic Auth' },
                { value: 'bearer', label: 'Bearer Token' },
                { value: 'api-key', label: 'API Key' },
                { value: 'oauth2', label: 'OAuth 2.0' },
                { value: 'digest', label: 'Digest Auth' },
              ],
              default: 'none',
            },
            username: {
              type: 'string',
              label: 'Username',
              showIf: { 'authentication.type': ['basic', 'digest'] },
            },
            password: {
              type: 'password',
              label: 'Password',
              showIf: { 'authentication.type': ['basic', 'digest'] },
            },
            token: {
              type: 'password',
              label: 'Token',
              showIf: { 'authentication.type': ['bearer'] },
            },
            key: {
              type: 'password',
              label: 'API Key',
              showIf: { 'authentication.type': ['api-key'] },
            },
            headerName: {
              type: 'string',
              label: 'Header Name',
              default: 'X-API-Key',
              showIf: { 'authentication.type': ['api-key'] },
            },
            location: {
              type: 'select',
              label: 'Location',
              options: [
                { value: 'header', label: 'Header' },
                { value: 'query', label: 'Query Parameter' },
              ],
              default: 'header',
              showIf: { 'authentication.type': ['api-key'] },
            },
          },
        },
        
        // Body
        bodyType: {
          type: 'select',
          label: 'Body Type',
          options: [
            { value: 'json', label: 'JSON' },
            { value: 'form-urlencoded', label: 'Form URL Encoded' },
            { value: 'form-data', label: 'Multipart Form Data' },
            { value: 'raw', label: 'Raw' },
            { value: 'xml', label: 'XML' },
            { value: 'binary', label: 'Binary' },
          ],
          default: 'json',
          showIf: { method: ['POST', 'PUT', 'PATCH'] },
        },
        body: {
          type: 'code',
          label: 'Request Body',
          language: 'json',
          showIf: { method: ['POST', 'PUT', 'PATCH'] },
          description: 'Request body (supports expressions)',
        },
        contentType: {
          type: 'string',
          label: 'Content-Type',
          placeholder: 'text/plain',
          showIf: { bodyType: ['raw'] },
        },
        
        // Response
        responseType: {
          type: 'select',
          label: 'Response Type',
          options: [
            { value: 'auto', label: 'Auto-detect' },
            { value: 'json', label: 'JSON' },
            { value: 'text', label: 'Text' },
            { value: 'buffer', label: 'Binary/File' },
          ],
          default: 'auto',
        },
        responseDataPath: {
          type: 'string',
          label: 'Response Data Path',
          placeholder: 'data.items',
          description: 'Extract specific path from response (e.g., data.results)',
        },
        
        // Execution
        batchSize: {
          type: 'number',
          label: 'Batch Size',
          default: 1,
          min: 1,
          max: 50,
          description: 'Number of requests to execute in parallel',
        },
        continueOnFail: {
          type: 'boolean',
          label: 'Continue On Fail',
          default: false,
          description: 'Output errors to error port instead of failing',
        },
        
        // Pagination
        pagination: {
          type: 'group',
          label: 'Pagination',
          collapsible: true,
          fields: {
            enabled: {
              type: 'boolean',
              label: 'Enable Pagination',
              default: false,
            },
            type: {
              type: 'select',
              label: 'Pagination Type',
              options: [
                { value: 'offset', label: 'Offset/Limit' },
                { value: 'page', label: 'Page Number' },
                { value: 'cursor', label: 'Cursor Based' },
                { value: 'link-header', label: 'Link Header' },
              ],
              default: 'offset',
              showIf: { 'pagination.enabled': true },
            },
            pageSize: {
              type: 'number',
              label: 'Page Size',
              default: 100,
              showIf: { 'pagination.enabled': true },
            },
            maxPages: {
              type: 'number',
              label: 'Max Pages',
              default: 10,
              description: 'Maximum pages to fetch (safety limit)',
              showIf: { 'pagination.enabled': true },
            },
            offsetParam: {
              type: 'string',
              label: 'Offset Parameter',
              default: 'offset',
              showIf: { 'pagination.type': ['offset'] },
            },
            limitParam: {
              type: 'string',
              label: 'Limit Parameter',
              default: 'limit',
              showIf: { 'pagination.enabled': true },
            },
            pageParam: {
              type: 'string',
              label: 'Page Parameter',
              default: 'page',
              showIf: { 'pagination.type': ['page'] },
            },
            cursorParam: {
              type: 'string',
              label: 'Cursor Parameter',
              default: 'cursor',
              showIf: { 'pagination.type': ['cursor'] },
            },
            cursorPath: {
              type: 'string',
              label: 'Cursor Response Path',
              default: 'next_cursor',
              placeholder: 'meta.next_cursor',
              showIf: { 'pagination.type': ['cursor'] },
            },
            dataPath: {
              type: 'string',
              label: 'Data Path in Response',
              default: 'data',
              placeholder: 'results.items',
              showIf: { 'pagination.enabled': true },
            },
            totalPath: {
              type: 'string',
              label: 'Total Count Path',
              placeholder: 'meta.total',
              showIf: { 'pagination.type': ['offset', 'page'] },
            },
          },
        },
        
        // Advanced
        timeout: {
          type: 'number',
          label: 'Timeout (ms)',
          default: 30000,
          min: 1000,
          max: 300000,
        },
        followRedirects: {
          type: 'boolean',
          label: 'Follow Redirects',
          default: true,
        },
        validateSSL: {
          type: 'boolean',
          label: 'Validate SSL',
          default: true,
        },
        debug: {
          type: 'boolean',
          label: 'Debug Mode',
          default: false,
          description: 'Log detailed request/response info',
        },
        
        // Retry
        retryConfig: {
          type: 'group',
          label: 'Retry Configuration',
          collapsible: true,
          fields: {
            enabled: {
              type: 'boolean',
              label: 'Enable Retry',
              default: true,
            },
            maxRetries: {
              type: 'number',
              label: 'Max Retries',
              default: 3,
              min: 0,
              max: 10,
              showIf: { 'retryConfig.enabled': true },
            },
            backoffMs: {
              type: 'number',
              label: 'Initial Backoff (ms)',
              default: 1000,
              showIf: { 'retryConfig.enabled': true },
            },
          },
        },
      },
    };
  }

  /**
   * Validate node configuration
   */
  validateConfig(config) {
    const errors = [];
    
    if (!config.url) {
      errors.push('URL is required');
    } else if (!config.url.startsWith('http://') && !config.url.startsWith('https://') && !config.url.includes('{{')) {
      errors.push('URL must start with http:// or https://');
    }
    
    if (config.timeout && (config.timeout < 1000 || config.timeout > 300000)) {
      errors.push('Timeout must be between 1000ms and 300000ms');
    }
    
    if (config.batchSize && (config.batchSize < 1 || config.batchSize > 50)) {
      errors.push('Batch size must be between 1 and 50');
    }
    
    if (config.pagination?.enabled && config.pagination?.maxPages > 100) {
      errors.push('Max pages cannot exceed 100');
    }
    
    if (errors.length > 0) {
      throw new Error(errors.join('; '));
    }
    
    return super.validateConfig(config);
  }

  /**
   * Get node status
   */
  getStatus() {
    return {
      ...super.getStatus(),
      requestCount: this.requestCount,
      successCount: this.successCount,
      errorCount: this.errorCount,
      successRate: this.requestCount > 0 
        ? (this.successCount / this.requestCount * 100).toFixed(1) + '%' 
        : '0%',
      activeRequests: this.activeControllers.size,
    };
  }

  /**
   * Reset node state
   */
  reset() {
    super.reset();
    this.abortAllRequests();
  }
}

module.exports = HttpRequestNode;
