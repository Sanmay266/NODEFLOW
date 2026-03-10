/**
 * NodePool - Efficient node instance management with pooling
 * Reduces object creation overhead for frequently used nodes
 */

const { SecureLogger } = require('../utils/securityUtils');

class NodePool {
  constructor(options = {}) {
    this.pools = new Map(); // type -> { instances: [], inUse: Set }
    this.maxPoolSize = options.maxPoolSize || 50;
    this.maxTotalInstances = options.maxTotalInstances || 500;
    this.ttl = options.ttl || 300000; // 5 minutes default
    this.logger = new SecureLogger('NodePool');

    // Metrics
    this.metrics = {
      hits: 0,
      misses: 0,
      evictions: 0,
      totalCreated: 0,
      totalReused: 0,
    };

    // Cleanup interval
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
    this.cleanupInterval.unref?.();
  }

  /**
   * Get pool key for a node type and config combination
   */
  getPoolKey(type, config) {
    // For stateless nodes, we can pool by type only
    // For stateful nodes, include config hash
    const configHash = this.hashConfig(config);
    return `${type}:${configHash}`;
  }

  /**
   * Simple config hash for pooling
   */
  hashConfig(config) {
    if (!config || Object.keys(config).length === 0) {
      return 'default';
    }
    // Hash all config properties to ensure unique instances per config
    // This is important for nodes like Set that have different modes/fields
    try {
      return JSON.stringify(config);
    } catch (e) {
      // Fallback for circular references
      return 'default';
    }
  }

  /**
   * Acquire a node instance from the pool
   */
  acquire(type, config, NodeClass) {
    const poolKey = this.getPoolKey(type, config);

    // FORCE-FRESH: Disable pooling for CodeNodes to prevent stale code persistence.
    // This ensures the user's latest code is ALWAYS used and never retrieved from cache.
    if (type === 'code') {
      // this.logger.log('NodePool: Bypassing pool for code node', { poolKey });
      return this.createInstance(type, config, NodeClass);
    }

    if (!this.pools.has(poolKey)) {
      this.pools.set(poolKey, {
        instances: [],
        inUse: new Set(),
        lastAccess: Date.now(),
      });
    }

    const pool = this.pools.get(poolKey);
    pool.lastAccess = Date.now();

    // Try to get an available instance
    const availableInstance = pool.instances.find(inst => !pool.inUse.has(inst.id));

    if (availableInstance) {
      pool.inUse.add(availableInstance.id);
      this.metrics.hits++;
      this.metrics.totalReused++;

      // Update config on reused instance to ensure it has the correct settings
      if (typeof availableInstance.updateConfig === 'function') {
        availableInstance.updateConfig(config);
      } else {
        // Fallback: update config directly
        availableInstance.config = config;
      }

      this.logger.log(`Pool hit for ${type}`, { poolKey, poolSize: pool.instances.length });
      return availableInstance;
    }

    // Create new instance if pool not full
    if (pool.instances.length < this.maxPoolSize && this.getTotalInstances() < this.maxTotalInstances) {
      const newInstance = this.createInstance(type, config, NodeClass);
      pool.instances.push(newInstance);
      pool.inUse.add(newInstance.id);
      this.metrics.misses++;
      this.metrics.totalCreated++;
      this.logger.log(`Pool miss, created new ${type}`, { poolKey, poolSize: pool.instances.length });
      return newInstance;
    }

    // Pool is full, create temporary instance (not pooled)
    this.metrics.misses++;
    this.metrics.totalCreated++;
    this.logger.log(`Pool full, creating temporary ${type}`, { poolKey });
    return this.createInstance(type, config, NodeClass);
  }

  /**
   * Release a node instance back to the pool
   */
  release(instance) {
    if (!instance || !instance.type) return;

    const poolKey = this.getPoolKey(instance.type, instance.config);
    const pool = this.pools.get(poolKey);

    if (pool && pool.inUse.has(instance.id)) {
      pool.inUse.delete(instance.id);

      // Reset instance state if it has a reset method
      if (typeof instance.reset === 'function') {
        instance.reset();
      }

      this.logger.log(`Released ${instance.type} back to pool`, { poolKey });
    }
  }

  /**
   * Create a new node instance
   */
  createInstance(type, config, NodeClass) {
    const id = `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    return new NodeClass(id, type, config);
  }

  /**
   * Get total instances across all pools
   */
  getTotalInstances() {
    let total = 0;
    for (const pool of this.pools.values()) {
      total += pool.instances.length;
    }
    return total;
  }

  /**
   * Warmup pools with common node types
   */
  async warmup(nodeTypes, NodeFactory) {
    this.logger.log('Warming up node pools', { types: nodeTypes });

    for (const type of nodeTypes) {
      try {
        const NodeClass = NodeFactory.nodeClasses[type];
        if (NodeClass) {
          // Pre-create a few instances
          const poolKey = this.getPoolKey(type, {});
          if (!this.pools.has(poolKey)) {
            this.pools.set(poolKey, {
              instances: [],
              inUse: new Set(),
              lastAccess: Date.now(),
            });
          }

          const pool = this.pools.get(poolKey);
          const warmupCount = Math.min(3, this.maxPoolSize);

          for (let i = 0; i < warmupCount; i++) {
            const instance = this.createInstance(type, {}, NodeClass);
            pool.instances.push(instance);
          }

          this.logger.log(`Warmed up ${type} pool`, { count: warmupCount });
        }
      } catch (error) {
        this.logger.warn(`Failed to warmup ${type}`, error);
      }
    }
  }

  /**
   * Cleanup expired pools
   */
  cleanup() {
    const now = Date.now();
    let evicted = 0;

    for (const [poolKey, pool] of this.pools.entries()) {
      // Remove pools not accessed recently and with no in-use instances
      if (now - pool.lastAccess > this.ttl && pool.inUse.size === 0) {
        this.pools.delete(poolKey);
        evicted += pool.instances.length;
        this.logger.log(`Evicted pool ${poolKey}`, { instanceCount: pool.instances.length });
      }
    }

    if (evicted > 0) {
      this.metrics.evictions += evicted;
    }
  }

  /**
   * Get pool statistics
   */
  getStats() {
    const poolStats = {};
    for (const [poolKey, pool] of this.pools.entries()) {
      poolStats[poolKey] = {
        total: pool.instances.length,
        inUse: pool.inUse.size,
        available: pool.instances.length - pool.inUse.size,
        lastAccess: pool.lastAccess,
      };
    }

    return {
      metrics: { ...this.metrics },
      hitRate: this.metrics.hits + this.metrics.misses > 0
        ? (this.metrics.hits / (this.metrics.hits + this.metrics.misses) * 100).toFixed(2) + '%'
        : '0%',
      totalPools: this.pools.size,
      totalInstances: this.getTotalInstances(),
      pools: poolStats,
    };
  }

  /**
   * Clear all pools
   */
  clear() {
    this.pools.clear();
    this.logger.log('All pools cleared');
  }

  /**
   * Shutdown the pool
   */
  shutdown() {
    clearInterval(this.cleanupInterval);
    this.clear();
    this.logger.log('NodePool shutdown complete');
  }
}

// Singleton instance
const nodePool = new NodePool();

module.exports = nodePool;
