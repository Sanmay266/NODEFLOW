/**
 * RedisQueueAdapter
 * Redis-based queue implementation using Bull
 */
const Queue = require('bull');
const { SecureLogger } = require('../../utils/securityUtils');

class RedisQueueAdapter {
    constructor(name, options = {}) {
        this.name = name;
        this.logger = new SecureLogger(`RedisQueue:${name}`);
        this.errorLogged = false; // Prevent error spam

        this.queue = new Queue(name, {
            redis: {
                port: process.env.REDIS_PORT || 6379,
                host: process.env.REDIS_HOST || '127.0.0.1',
                password: process.env.REDIS_PASSWORD,
                maxRetriesPerRequest: 3,
                retryStrategy: (times) => {
                    if (times > 3) return null; // Stop retrying after 3 attempts
                    return Math.min(times * 200, 2000);
                },
            },
            defaultJobOptions: {
                removeOnComplete: 100, // Keep last 100 completed jobs
                removeOnFail: 200,      // Keep last 200 failed jobs
            },
            limiter: options.limiter || {
                max: 1000, // Max jobs per time window
                duration: 1000, // Time window in ms (1 second)
            },
            ...options,
        });

        this.queue.on('error', (error) => {
            // Only log connection errors once to prevent spam
            if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
                if (!this.errorLogged) {
                    this.logger.warn('Redis connection failed - queue operations will fail', { code: error.code });
                    this.errorLogged = true;
                }
            } else {
                this.logger.error('Queue error', error);
            }
        });

        this.queue.on('failed', (job, err) => {
            this.logger.error(`Job ${job.id} failed`, err);
        });
    }

    async add(data, options = {}) {
        return this.queue.add(data, options);
    }

    process(concurrency, handler) {
        return this.queue.process(concurrency, handler);
    }

    async getJob(jobId) {
        return this.queue.getJob(jobId);
    }

    async getJobCounts() {
        return this.queue.getJobCounts();
    }

    async close() {
        return this.queue.close();
    }
}

module.exports = RedisQueueAdapter;
