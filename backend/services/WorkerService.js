/**
 * WorkerService
 * Manages background workers for workflow execution
 * Integrates with Dead Letter Queue for failed job handling
 */
const QueueService = require('./QueueService');
const DataFlowEngine = require('./DataFlowEngine');
const deadLetterQueue = require('./queue/DeadLetterQueue');
const metricsService = require('./MetricsService');
const { SecureLogger } = require('../utils/securityUtils');

class WorkerService {
  constructor() {
    this.logger = new SecureLogger('WorkerService');
    this.engine = new DataFlowEngine();
    this.isStarted = false;
    this.maxRetries = 3;
  }

  async start() {
    if (this.isStarted) return;

    await QueueService.initialize();

    // Workflow Execution Worker
    // Concurrency: 5 concurrent workflows
    QueueService.process('workflow-execution', 5, async (job) => {
      return this.handleWorkflowExecution(job);
    });

    this.logger.log('Worker Service started');
    this.isStarted = true;
  }

  async handleWorkflowExecution(job) {
    const { workflow, userId, executionId, triggerData } = job.data;
    const startTime = Date.now();

    this.logger.log(`Processing workflow execution job: ${job.id}`, { executionId });

    try {
      // Execute workflow using the engine
      const result = await this.engine.executeWorkflow(workflow, {
        userId,
        executionId,
        triggerData,
      });

      // Record queue metrics
      const duration = Date.now() - startTime;
      metricsService.recordQueueJobComplete('workflow-execution', duration);

      if (!result.success) {
        throw new Error(result.error || 'Workflow execution failed');
      }

      return result;
    } catch (error) {
      this.logger.error(`Workflow execution failed for job ${job.id}`, error);

      // Check if this is the final retry
      const attemptsMade = (job.attemptsMade || 0) + 1;
      const maxAttempts = job.opts?.attempts || this.maxRetries;

      if (attemptsMade >= maxAttempts && !job.opts?.dlqRetry) {
        // Move to dead letter queue
        await deadLetterQueue.moveToDeadLetter(job, error, {
          queueName: 'workflow-execution',
        });

        this.logger.log('Job moved to DLQ after max retries', {
          jobId: job.id,
          attempts: attemptsMade,
        });
      }

      throw error; // Triggers retry in Queue (if attempts remaining)
    }
  }

  /**
   * Get worker statistics
   */
  async getStats() {
    const queueCounts = await QueueService.getJobCounts('workflow-execution');

    return {
      isStarted: this.isStarted,
      maxRetries: this.maxRetries,
      queue: queueCounts,
      dlq: deadLetterQueue.getStats(),
    };
  }
}

module.exports = new WorkerService();
