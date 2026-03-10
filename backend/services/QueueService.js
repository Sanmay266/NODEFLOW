/**
 * QueueService
 * Manages job queues and abstracts the underlying implementation (Redis vs Memory)
 * Defaults to Memory queue unless REDIS_URL or REDIS_HOST is explicitly set AND Redis is available
 */
const { SecureLogger } = require('../utils/securityUtils');

// Lazy load adapters to avoid connection errors on import
let RedisQueueAdapter = null;
let MemoryQueueAdapter = null;

class QueueService {
    constructor() {
        this.queues = new Map();
        this.logger = new SecureLogger('QueueService');
        this.useRedis = false;
        this.initialized = false;
        this.redisAvailable = false;
    }

    async initialize() {
        if (this.initialized) return;

        // Only try Redis if explicitly configured
        const redisConfigured = !!(process.env.REDIS_URL || process.env.REDIS_HOST);
        
        if (redisConfigured) {
            this.redisAvailable = await this.checkRedisConnection();
            this.useRedis = this.redisAvailable;
            
            if (!this.redisAvailable) {
                this.logger.warn('Redis configured but not available, falling back to Memory queue');
            }
        }

        this.logger.log(`Queue Service initialized. Mode: ${this.useRedis ? 'REDIS' : 'MEMORY'}`);
        this.initialized = true;
    }

    async checkRedisConnection() {
        // Try to connect to Redis and verify it's available
        try {
            const Redis = require('ioredis');
            const redis = new Redis({
                host: process.env.REDIS_HOST || '127.0.0.1',
                port: process.env.REDIS_PORT || 6379,
                password: process.env.REDIS_PASSWORD,
                connectTimeout: 3000,
                maxRetriesPerRequest: 1,
                retryStrategy: () => null, // Don't retry
            });

            return new Promise((resolve) => {
                const timeout = setTimeout(() => {
                    redis.disconnect();
                    resolve(false);
                }, 3000);

                redis.on('connect', () => {
                    clearTimeout(timeout);
                    redis.disconnect();
                    resolve(true);
                });

                redis.on('error', () => {
                    clearTimeout(timeout);
                    redis.disconnect();
                    resolve(false);
                });
            });
        } catch (error) {
            this.logger.warn('Redis check failed', error.message);
            return false;
        }
    }

    getQueue(name) {
        // Ensure we're initialized before creating queues
        if (!this.initialized) {
            this.logger.warn('QueueService not initialized, using Memory queue');
            this.useRedis = false;
        }

        if (!this.queues.has(name)) {
            let adapter;
            
            if (this.useRedis && this.redisAvailable) {
                try {
                    if (!RedisQueueAdapter) {
                        RedisQueueAdapter = require('./queue/RedisQueueAdapter');
                    }
                    adapter = new RedisQueueAdapter(name);
                    this.logger.log(`Created Redis queue: ${name}`);
                } catch (error) {
                    this.logger.warn(`Failed to create Redis queue "${name}", using Memory`, error.message);
                    if (!MemoryQueueAdapter) {
                        MemoryQueueAdapter = require('./queue/MemoryQueueAdapter');
                    }
                    adapter = new MemoryQueueAdapter(name);
                }
            } else {
                if (!MemoryQueueAdapter) {
                    MemoryQueueAdapter = require('./queue/MemoryQueueAdapter');
                }
                adapter = new MemoryQueueAdapter(name);
                this.logger.log(`Created Memory queue: ${name}`);
            }
            
            this.queues.set(name, adapter);
        }
        return this.queues.get(name);
    }

    async addJob(queueName, data, options = {}) {
        await this.initialize();
        const queue = this.getQueue(queueName);
        return queue.add(data, options);
    }

    process(queueName, concurrency, handler) {
        this.initialize().then(() => {
            const queue = this.getQueue(queueName);
            queue.process(concurrency, handler);
        });
    }

    async getJobCounts(queueName) {
        await this.initialize();
        const queue = this.getQueue(queueName);
        return queue.getJobCounts();
    }

    isRedisEnabled() {
        return this.useRedis;
    }

    getStatus() {
        return {
            initialized: this.initialized,
            mode: this.useRedis ? 'redis' : 'memory',
            redisAvailable: this.redisAvailable,
            queueCount: this.queues.size,
        };
    }
}

module.exports = new QueueService();
