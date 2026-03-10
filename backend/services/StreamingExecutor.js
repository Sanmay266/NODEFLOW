/**
 * StreamingExecutor - Process large datasets in chunks/streams
 * Reduces memory usage for workflows handling large data volumes
 */

const { Transform, Readable, pipeline } = require('stream');
const { promisify } = require('util');
const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../utils/securityUtils');

const pipelineAsync = promisify(pipeline);

class StreamingExecutor {
  constructor(options = {}) {
    this.logger = new SecureLogger('StreamingExecutor');
    this.defaultChunkSize = options.chunkSize || 100;
    this.maxConcurrent = options.maxConcurrent || 5;
    this.activeStreams = new Map();
    
    this.logger.log('StreamingExecutor initialized');
  }

  /**
   * Execute workflow with streaming input
   */
  async *executeStreaming(workflow, inputStream, options = {}) {
    const {
      chunkSize = this.defaultChunkSize,
      onChunkComplete = null,
      onError = null,
    } = options;
    
    const streamId = uuidv4();
    const stats = {
      chunksProcessed: 0,
      itemsProcessed: 0,
      errors: 0,
      startTime: Date.now(),
    };
    
    this.activeStreams.set(streamId, { stats, status: 'running' });
    
    this.logger.log('Starting streaming execution', {
      streamId,
      workflowId: workflow.id,
      chunkSize,
    });
    
    try {
      let chunk = [];
      
      for await (const item of inputStream) {
        chunk.push(item);
        
        if (chunk.length >= chunkSize) {
          const result = await this.processChunk(chunk, workflow, stats);
          stats.chunksProcessed++;
          stats.itemsProcessed += chunk.length;
          
          if (onChunkComplete) {
            onChunkComplete(stats);
          }
          
          yield result;
          chunk = [];
        }
      }
      
      // Process remaining items
      if (chunk.length > 0) {
        const result = await this.processChunk(chunk, workflow, stats);
        stats.chunksProcessed++;
        stats.itemsProcessed += chunk.length;
        yield result;
      }
      
      stats.endTime = Date.now();
      stats.duration = stats.endTime - stats.startTime;
      
      this.logger.log('Streaming execution completed', {
        streamId,
        ...stats,
      });
      
    } catch (error) {
      stats.errors++;
      
      if (onError) {
        onError(error, stats);
      }
      
      this.logger.error('Streaming execution failed', {
        streamId,
        error: error.message,
      });
      
      throw error;
      
    } finally {
      this.activeStreams.delete(streamId);
    }
  }

  /**
   * Process a chunk of data through the workflow
   */
  async processChunk(chunk, workflow, stats) {
    const DataFlowEngine = require('./DataFlowEngine');
    const engine = new DataFlowEngine();
    
    try {
      const result = await engine.executeWorkflow(workflow, {
        triggerData: { items: chunk, isChunk: true, chunkIndex: stats.chunksProcessed },
        executionMode: 'parallel',
        enableCaching: false, // Disable caching for streaming
      });
      
      return {
        success: result.success,
        chunkIndex: stats.chunksProcessed,
        itemCount: chunk.length,
        data: result.result?.finalOutputs || {},
      };
      
    } catch (error) {
      return {
        success: false,
        chunkIndex: stats.chunksProcessed,
        itemCount: chunk.length,
        error: error.message,
      };
    }
  }

  /**
   * Create a transform stream for workflow processing
   */
  createTransformStream(workflow, options = {}) {
    const { chunkSize = this.defaultChunkSize, highWaterMark = 16 } = options;
    const self = this;
    let buffer = [];
    let stats = { chunksProcessed: 0, itemsProcessed: 0 };
    
    return new Transform({
      objectMode: true,
      highWaterMark,
      
      async transform(item, encoding, callback) {
        buffer.push(item);
        
        if (buffer.length >= chunkSize) {
          try {
            const result = await self.processChunk(buffer, workflow, stats);
            stats.chunksProcessed++;
            stats.itemsProcessed += buffer.length;
            buffer = [];
            callback(null, result);
          } catch (error) {
            callback(error);
          }
        } else {
          callback();
        }
      },
      
      async flush(callback) {
        if (buffer.length > 0) {
          try {
            const result = await self.processChunk(buffer, workflow, stats);
            stats.chunksProcessed++;
            stats.itemsProcessed += buffer.length;
            callback(null, result);
          } catch (error) {
            callback(error);
          }
        } else {
          callback();
        }
      },
    });
  }

  /**
   * Process array in batches (non-streaming alternative)
   */
  async processBatches(items, workflow, options = {}) {
    const {
      batchSize = this.defaultChunkSize,
      concurrency = 1,
      onBatchComplete = null,
    } = options;
    
    const batches = this.chunkArray(items, batchSize);
    const results = [];
    const stats = {
      totalBatches: batches.length,
      completedBatches: 0,
      totalItems: items.length,
      processedItems: 0,
      errors: 0,
    };
    
    this.logger.log('Processing batches', {
      totalBatches: batches.length,
      batchSize,
      concurrency,
    });
    
    // Process batches with concurrency control
    for (let i = 0; i < batches.length; i += concurrency) {
      const batchGroup = batches.slice(i, i + concurrency);
      
      const batchResults = await Promise.all(
        batchGroup.map(async (batch, idx) => {
          const batchIndex = i + idx;
          try {
            const result = await this.processChunk(batch, workflow, { chunksProcessed: batchIndex });
            stats.completedBatches++;
            stats.processedItems += batch.length;
            
            if (onBatchComplete) {
              onBatchComplete(batchIndex, result, stats);
            }
            
            return result;
          } catch (error) {
            stats.errors++;
            return {
              success: false,
              batchIndex,
              error: error.message,
            };
          }
        }),
      );
      
      results.push(...batchResults);
    }
    
    return {
      results,
      stats,
    };
  }

  /**
   * Split array into chunks
   */
  chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * Create readable stream from array
   */
  arrayToStream(array) {
    let index = 0;
    
    return new Readable({
      objectMode: true,
      read() {
        if (index < array.length) {
          this.push(array[index++]);
        } else {
          this.push(null);
        }
      },
    });
  }

  /**
   * Collect stream results into array
   */
  async streamToArray(stream) {
    const results = [];
    
    for await (const item of stream) {
      results.push(item);
    }
    
    return results;
  }

  /**
   * Get active streams
   */
  getActiveStreams() {
    return Array.from(this.activeStreams.entries()).map(([id, data]) => ({
      id,
      ...data,
    }));
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      activeStreams: this.activeStreams.size,
      defaultChunkSize: this.defaultChunkSize,
      maxConcurrent: this.maxConcurrent,
    };
  }
}

// Singleton instance
const streamingExecutor = new StreamingExecutor();

module.exports = streamingExecutor;
