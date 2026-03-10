/**
 * MemoryQueueAdapter
 * In-memory queue implementation for development and fallback
 * Supports priority-based job ordering
 */
const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../../utils/securityUtils');

// Priority levels - lower number = higher priority
const PRIORITY_LEVELS = {
    CRITICAL: 0,
    HIGH: 1,
    NORMAL: 5,
    LOW: 10,
};

class MemoryQueueAdapter {
    constructor(name, options = {}) {
        this.name = name;
        this.options = options;
        this.logger = new SecureLogger(`MemoryQueue:${name}`);

        this.jobs = new Map(); // id -> job
        this.waiting = []; // ids (sorted by priority)
        this.active = []; // ids
        this.completed = []; // ids
        this.failed = []; // ids
        this.delayed = []; // ids with delay

        this.processors = [];
        this.isPaused = false;

        this.processLoopInterval = null;
        this.delayLoopInterval = null;

        // Start processing loop
        this.processLoop();
        // Start delay checker
        this.delayLoop();
    }

    /**
     * Normalize priority value
     */
    normalizePriority(priority) {
        if (typeof priority === 'string') {
            const upperPriority = priority.toUpperCase();
            return PRIORITY_LEVELS[upperPriority] ?? PRIORITY_LEVELS.NORMAL;
        }
        if (typeof priority === 'number') {
            return Math.max(0, Math.min(10, priority));
        }
        return PRIORITY_LEVELS.NORMAL;
    }

    async add(data, options = {}) {
        const jobId = options.jobId || uuidv4();
        const priority = this.normalizePriority(options.priority);
        const delay = options.delay || 0;

        const job = {
            id: jobId,
            data,
            opts: { ...options, priority },
            priority,
            progress: 0,
            timestamp: Date.now(),
            status: delay > 0 ? 'delayed' : 'waiting',
            attemptsMade: 0,
            processAfter: delay > 0 ? Date.now() + delay : null,
        };

        this.jobs.set(jobId, job);

        if (delay > 0) {
            // Add to delayed queue
            this.delayed.push(jobId);
            this.logger.log(`Job delayed: ${jobId}`, { type: this.name, delay, priority });
        } else {
            // Insert into waiting queue based on priority
            this.insertByPriority(jobId, priority);
            this.logger.log(`Job added: ${jobId}`, { type: this.name, priority });
        }

        return job;
    }

    /**
     * Insert job into waiting queue maintaining priority order
     */
    insertByPriority(jobId, priority) {
        // Find the right position to insert (lower priority number = higher priority)
        let insertIndex = this.waiting.length;
        
        for (let i = 0; i < this.waiting.length; i++) {
            const existingJob = this.jobs.get(this.waiting[i]);
            if (existingJob && existingJob.priority > priority) {
                insertIndex = i;
                break;
            }
        }

        this.waiting.splice(insertIndex, 0, jobId);
    }

    /**
     * Update job priority (can promote/demote in queue)
     */
    updatePriority(jobId, newPriority) {
        const job = this.jobs.get(jobId);
        if (!job) {
            throw new Error('Job not found');
        }

        const normalizedPriority = this.normalizePriority(newPriority);
        const oldPriority = job.priority;
        job.priority = normalizedPriority;
        job.opts.priority = normalizedPriority;

        // If in waiting queue, reposition
        const waitingIndex = this.waiting.indexOf(jobId);
        if (waitingIndex !== -1) {
            this.waiting.splice(waitingIndex, 1);
            this.insertByPriority(jobId, normalizedPriority);
            this.logger.log(`Job priority updated: ${jobId}`, { oldPriority, newPriority: normalizedPriority });
        }

        return { oldPriority, newPriority: normalizedPriority };
    }

    /**
     * Get queue position for a job
     */
    getQueuePosition(jobId) {
        const index = this.waiting.indexOf(jobId);
        return index === -1 ? null : index + 1;
    }

    /**
     * Remove job from queue
     */
    removeJob(jobId) {
        const job = this.jobs.get(jobId);
        if (!job) return false;

        // Remove from appropriate queue
        const removeFromArray = (arr) => {
            const index = arr.indexOf(jobId);
            if (index !== -1) {
                arr.splice(index, 1);
                return true;
            }
            return false;
        };

        removeFromArray(this.waiting) ||
        removeFromArray(this.active) ||
        removeFromArray(this.delayed);

        job.status = 'removed';
        this.logger.log(`Job removed: ${jobId}`);
        return true;
    }

    process(concurrency, handler) {
        if (typeof concurrency === 'function') {
            handler = concurrency;
            concurrency = 1;
        }
        this.processors.push({ handler, concurrency });
    }

    async processLoop() {
        if (this.processLoopInterval) {
            clearInterval(this.processLoopInterval);
        }
        this.processLoopInterval = setInterval(async () => {
            if (this.isPaused || this.waiting.length === 0 || this.processors.length === 0) return;

            const processor = this.processors[0];

            if (this.active.length >= processor.concurrency) return;

            // Get highest priority job (first in sorted queue)
            const jobId = this.waiting.shift();
            if (!jobId) return;

            const job = this.jobs.get(jobId);
            if (!job) return;

            this.active.push(jobId);
            job.status = 'active';
            job.processedOn = Date.now();

            this.executeJob(job, processor.handler);
        }, 100);
        this.processLoopInterval.unref?.();
    }

    /**
     * Check delayed jobs and move to waiting queue when ready
     */
    delayLoop() {
        if (this.delayLoopInterval) {
            clearInterval(this.delayLoopInterval);
        }
        this.delayLoopInterval = setInterval(() => {
            const now = Date.now();
            const readyJobs = [];

            for (let i = this.delayed.length - 1; i >= 0; i--) {
                const jobId = this.delayed[i];
                const job = this.jobs.get(jobId);
                
                if (job && job.processAfter && job.processAfter <= now) {
                    this.delayed.splice(i, 1);
                    job.status = 'waiting';
                    job.processAfter = null;
                    readyJobs.push({ jobId, priority: job.priority });
                }
            }

            // Add ready jobs to waiting queue by priority
            for (const { jobId, priority } of readyJobs) {
                this.insertByPriority(jobId, priority);
                this.logger.log(`Delayed job ready: ${jobId}`);
            }
        }, 1000);
        this.delayLoopInterval.unref?.();
    }

    async executeJob(job, handler) {
        try {
            this.logger.log(`Processing job: ${job.id}`, { priority: job.priority });

            const jobWrapper = {
                ...job,
                progress: (p) => { job.progress = p; },
                log: (msg) => { this.logger.log(`[Job ${job.id}] ${msg}`); },
                updateProgress: (p) => { job.progress = p; },
            };

            const result = await handler(jobWrapper);

            this.completeJob(job.id, result);
        } catch (error) {
            this.failJob(job.id, error);
        }
    }

    completeJob(jobId, result) {
        const index = this.active.indexOf(jobId);
        if (index > -1) this.active.splice(index, 1);

        const job = this.jobs.get(jobId);
        if (job) {
            job.status = 'completed';
            job.returnvalue = result;
            job.finishedOn = Date.now();
            this.completed.push(jobId);
            this.logger.log(`Job completed: ${jobId}`);
        }
    }

    failJob(jobId, error) {
        const index = this.active.indexOf(jobId);
        if (index > -1) this.active.splice(index, 1);

        const job = this.jobs.get(jobId);
        if (job) {
            job.attemptsMade++;

            const maxAttempts = job.opts.attempts || 1;
            if (job.attemptsMade < maxAttempts) {
                this.logger.warn(`Job failed, retrying (${job.attemptsMade}/${maxAttempts}): ${jobId}`);
                job.status = 'waiting';
                // Re-queue with same priority
                this.insertByPriority(jobId, job.priority);
            } else {
                job.status = 'failed';
                job.failedReason = error.message;
                job.finishedOn = Date.now();
                this.failed.push(jobId);
                this.logger.error(`Job failed permanently: ${jobId}`, error);
            }
        }
    }

    async getJob(jobId) {
        return this.jobs.get(jobId);
    }

    async getJobCounts() {
        return {
            waiting: this.waiting.length,
            active: this.active.length,
            completed: this.completed.length,
            failed: this.failed.length,
            delayed: this.delayed.length,
        };
    }

    /**
     * Get jobs by priority
     */
    getJobsByPriority() {
        const byPriority = {
            critical: [],
            high: [],
            normal: [],
            low: [],
        };

        for (const jobId of this.waiting) {
            const job = this.jobs.get(jobId);
            if (!job) continue;

            if (job.priority <= 0) byPriority.critical.push(job);
            else if (job.priority <= 2) byPriority.high.push(job);
            else if (job.priority <= 6) byPriority.normal.push(job);
            else byPriority.low.push(job);
        }

        return byPriority;
    }

    /**
     * Pause the queue
     */
    pause() {
        this.isPaused = true;
        this.logger.log('Queue paused');
    }

    /**
     * Resume the queue
     */
    resume() {
        this.isPaused = false;
        this.logger.log('Queue resumed');
    }

    /**
     * Get queue status
     */
    getStatus() {
        return {
            name: this.name,
            isPaused: this.isPaused,
            counts: {
                waiting: this.waiting.length,
                active: this.active.length,
                completed: this.completed.length,
                failed: this.failed.length,
                delayed: this.delayed.length,
            },
            byPriority: this.getJobsByPriority(),
        };
    }
}

module.exports = MemoryQueueAdapter;
