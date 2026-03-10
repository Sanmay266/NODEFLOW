/**
 * CacheService - Caching layer for node results and expensive operations
 * Supports TTL, LRU eviction, and cache invalidation
 */

const crypto = require('crypto');
const { SecureLogger } = require('../utils/securityUtils');

class CacheService {
  constructor(options = {}) {
    this.cache = new Map();
    this.ttlMap = new Map();
    this.accessOrder = []; // For LRU eviction
    this.maxSize = options.maxSize || 1000;
    this.defaultTTL = options.defaultTTL || 300000; // 5 minutes
    this.logger = new SecureLogger('CacheService');
    
    // Metrics
    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      evictions: 0,
      invalidations: 0,
    };
    
    // Cleanup interval
    this.cleanupInterval = setInterval(() => this.cleanupExpired(), 30000);
    this.cleanupInterval.unref?.();
    
    // Cache configuration per node type
    this.cacheConfig = {
      'http-request': { ttl: 60000, cacheable: true },  // 1 minute for HTTP
      'database': { ttl: 30000, cacheable: true },      // 30 seconds for DB
      'json-transform': { ttl: 300000, cacheable: true }, // 5 minutes for transforms
      'code': { ttl: 0, cacheable: false },             // Don't cache code execution
      'manual-trigger': { ttl: 0, cacheable: false },
      'webhook-trigger': { ttl: 0, cacheable: false },
      'schedule-trigger': { ttl: 0, cacheable: false },
    };
  }

  /**
   * Generate cache key from node execution parameters
   */
  generateKey(nodeId, nodeType, inputs, config) {
    const keyData = {
      nodeId,
      nodeType,
      inputs: this.sanitizeForKey(inputs),
      config: this.sanitizeForKey(config),
    };
    
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(keyData))
      .digest('hex');
  }

  /**
   * Sanitize data for cache key generation
   * Removes non-deterministic values
   */
  sanitizeForKey(data) {
    if (data === null || data === undefined) return null;
    if (typeof data !== 'object') return data;
    
    const sanitized = {};
    for (const [key, value] of Object.entries(data)) {
      // Skip non-deterministic fields
      if (['timestamp', 'executionId', 'random', 'uuid'].includes(key)) continue;
      sanitized[key] = this.sanitizeForKey(value);
    }
    return sanitized;
  }

  /**
   * Check if a node type is cacheable
   */
  isCacheable(nodeType) {
    const config = this.cacheConfig[nodeType];
    return config ? config.cacheable : false;
  }

  /**
   * Get TTL for a node type
   */
  getTTL(nodeType) {
    const config = this.cacheConfig[nodeType];
    return config ? config.ttl : this.defaultTTL;
  }

  /**
   * Get cached value
   */
  get(key) {
    if (!this.cache.has(key)) {
      this.metrics.misses++;
      return null;
    }
    
    // Check if expired
    const expiry = this.ttlMap.get(key);
    if (expiry && Date.now() > expiry) {
      this.delete(key);
      this.metrics.misses++;
      return null;
    }
    
    // Update access order for LRU
    this.updateAccessOrder(key);
    this.metrics.hits++;
    
    return this.cache.get(key);
  }

  /**
   * Set cached value
   */
  set(key, value, ttl = null) {
    // Evict if at capacity
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }
    
    this.cache.set(key, value);
    
    if (ttl && ttl > 0) {
      this.ttlMap.set(key, Date.now() + ttl);
    }
    
    this.updateAccessOrder(key);
    this.metrics.sets++;
    
    this.logger.log('Cache set', { key: key.substring(0, 16) + '...', ttl });
  }

  /**
   * Delete cached value
   */
  delete(key) {
    this.cache.delete(key);
    this.ttlMap.delete(key);
    this.accessOrder = this.accessOrder.filter(k => k !== key);
  }

  /**
   * Get or execute - main caching method
   */
  async getOrExecute(nodeId, nodeType, inputs, config, executeFn) {
    // Check if cacheable
    if (!this.isCacheable(nodeType)) {
      return await executeFn();
    }
    
    const key = this.generateKey(nodeId, nodeType, inputs, config);
    const cached = this.get(key);
    
    if (cached !== null) {
      this.logger.log('Cache hit', { nodeId, nodeType });
      return {
        ...cached,
        fromCache: true,
        cacheKey: key,
      };
    }
    
    // Execute and cache
    const result = await executeFn();
    
    // Only cache successful results
    if (result && result.success) {
      const ttl = this.getTTL(nodeType);
      if (ttl > 0) {
        this.set(key, result, ttl);
      }
    }
    
    return result;
  }

  /**
   * Update LRU access order
   */
  updateAccessOrder(key) {
    this.accessOrder = this.accessOrder.filter(k => k !== key);
    this.accessOrder.push(key);
  }

  /**
   * Evict least recently used entry
   */
  evictLRU() {
    if (this.accessOrder.length === 0) return;
    
    const lruKey = this.accessOrder.shift();
    this.cache.delete(lruKey);
    this.ttlMap.delete(lruKey);
    this.metrics.evictions++;
    
    this.logger.log('LRU eviction', { key: lruKey.substring(0, 16) + '...' });
  }

  /**
   * Cleanup expired entries
   */
  cleanupExpired() {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [key, expiry] of this.ttlMap.entries()) {
      if (now > expiry) {
        this.delete(key);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      this.logger.log('Cleaned expired entries', { count: cleaned });
    }
  }

  /**
   * Invalidate cache entries by pattern
   */
  invalidateByPattern(pattern) {
    let invalidated = 0;
    
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.delete(key);
        invalidated++;
      }
    }
    
    this.metrics.invalidations += invalidated;
    this.logger.log('Cache invalidation', { pattern, count: invalidated });
    return invalidated;
  }

  /**
   * Invalidate cache for a specific node
   */
  invalidateNode(nodeId) {
    return this.invalidateByPattern(nodeId);
  }

  /**
   * Invalidate cache for a workflow
   */
  invalidateWorkflow(workflowId) {
    return this.invalidateByPattern(workflowId);
  }

  /**
   * Configure caching for a node type
   */
  configureNodeType(nodeType, config) {
    this.cacheConfig[nodeType] = {
      ttl: config.ttl || this.defaultTTL,
      cacheable: config.cacheable !== false,
    };
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      metrics: { ...this.metrics },
      hitRate: this.metrics.hits + this.metrics.misses > 0
        ? (this.metrics.hits / (this.metrics.hits + this.metrics.misses) * 100).toFixed(2) + '%'
        : '0%',
      nodeTypeConfig: { ...this.cacheConfig },
    };
  }

  /**
   * Clear all cache
   */
  clear() {
    this.cache.clear();
    this.ttlMap.clear();
    this.accessOrder = [];
    this.logger.log('Cache cleared');
  }

  /**
   * Shutdown the cache service
   */
  shutdown() {
    clearInterval(this.cleanupInterval);
    this.clear();
    this.logger.log('CacheService shutdown complete');
  }
}

// Singleton instance
const cacheService = new CacheService();

module.exports = cacheService;
