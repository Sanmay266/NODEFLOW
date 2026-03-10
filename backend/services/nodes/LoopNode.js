/**
 * Loop Node
 * Iterates over arrays or ranges with configurable loop logic
 */

const ProcessorNode = require('../ProcessorNode');

class LoopNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.loopType = config.loopType || 'array'; // array, range, while, for
    this.arrayField = config.arrayField || 'items';
    this.rangeStart = config.rangeStart || 0;
    this.rangeEnd = config.rangeEnd || 10;
    this.rangeStep = config.rangeStep || 1;
    this.maxIterations = config.maxIterations || 1000; // Safety limit
    this.batchSize = config.batchSize || 1; // Process items in batches
    this.collectResults = config.collectResults !== false;
    this.breakOnError = config.breakOnError !== false;
    
    // Loop state
    this.currentIteration = 0;
    this.totalIterations = 0;
    this.successfulIterations = 0;
    this.failedIterations = 0;
    this.results = [];
  }

  async performExecution(inputs, context) {
    try {
      // Reset loop state
      this.currentIteration = 0;
      this.results = [];
      
      // Get items to iterate over
      const items = await this.getLoopItems(inputs, context);
      
      this.logger.log('Starting loop', {
        loopType: this.loopType,
        itemCount: Array.isArray(items) ? items.length : 'N/A',
        batchSize: this.batchSize,
      });

      // Execute loop
      const loopResult = await this.executeLoop(items, inputs, context);
      
      this.totalIterations += this.currentIteration;
      
      return {
        loopType: this.loopType,
        iterations: this.currentIteration,
        results: this.collectResults ? this.results : null,
        summary: loopResult.summary,
        data: loopResult.data,
      };

    } catch (error) {
      this.logger.error('Loop execution failed', error);
      throw new Error(`Loop failed: ${error.message}`);
    }
  }

  async getLoopItems(inputs, context) {
    switch (this.loopType) {
      case 'array':
        const array = this.getNestedValue(inputs, this.arrayField);
        if (!Array.isArray(array)) {
          throw new Error(`Field '${this.arrayField}' is not an array`);
        }
        return array;
        
      case 'range':
        return this.generateRange(this.rangeStart, this.rangeEnd, this.rangeStep);
        
      case 'object':
        const obj = this.getNestedValue(inputs, this.arrayField);
        if (typeof obj !== 'object' || obj === null) {
          throw new Error(`Field '${this.arrayField}' is not an object`);
        }
        return Object.entries(obj);
        
      default:
        throw new Error(`Unknown loop type: ${this.loopType}`);
    }
  }

  generateRange(start, end, step) {
    const range = [];
    if (step > 0) {
      for (let i = start; i < end; i += step) {
        range.push(i);
      }
    } else if (step < 0) {
      for (let i = start; i > end; i += step) {
        range.push(i);
      }
    }
    return range;
  }

  async executeLoop(items, inputs, context) {
    const totalItems = items.length;
    const batches = this.createBatches(items, this.batchSize);
    const allResults = [];
    let successCount = 0;
    let errorCount = 0;
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      
      // Check iteration limit
      if (this.currentIteration >= this.maxIterations) {
        this.logger.warn(`Max iterations reached: ${this.maxIterations}`);
        break;
      }
      
      try {
        const batchResults = await this.processBatch(batch, inputs, context, batchIndex);
        allResults.push(...batchResults);
        successCount += batchResults.filter(r => r.success).length;
        errorCount += batchResults.filter(r => !r.success).length;
        
      } catch (error) {
        errorCount += batch.length;
        
        if (this.breakOnError) {
          this.logger.error('Loop stopped due to batch error', error);
          break;
        } else {
          this.logger.warn(`Batch ${batchIndex} failed, continuing`, error);
          // Add error results for failed batch
          const errorResults = batch.map((item, index) => ({
            success: false,
            item,
            index: this.currentIteration + index,
            error: error.message,
            timestamp: new Date().toISOString(),
          }));
          allResults.push(...errorResults);
        }
      }
      
      this.currentIteration += batch.length;
    }
    
    this.successfulIterations += successCount;
    this.failedIterations += errorCount;
    
    if (this.collectResults) {
      this.results = allResults;
    }
    
    return {
      summary: {
        totalItems,
        processedItems: this.currentIteration,
        successCount,
        errorCount,
        successRate: this.currentIteration > 0 ? ((successCount / this.currentIteration) * 100).toFixed(1) + '%' : '0%',
        completed: this.currentIteration >= totalItems || this.currentIteration >= this.maxIterations,
      },
      data: allResults,
    };
  }

  createBatches(items, batchSize) {
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  async processBatch(batch, inputs, context, batchIndex) {
    const batchResults = [];
    
    // Process batch items (could be parallel or sequential)
    for (let i = 0; i < batch.length; i++) {
      const item = batch[i];
      const itemIndex = batchIndex * this.batchSize + i;
      
      try {
        const result = await this.processLoopItem(item, itemIndex, inputs, context);
        batchResults.push({
          success: true,
          item,
          index: itemIndex,
          result,
          timestamp: new Date().toISOString(),
        });
        
      } catch (error) {
        const errorResult = {
          success: false,
          item,
          index: itemIndex,
          error: error.message,
          timestamp: new Date().toISOString(),
        };
        
        batchResults.push(errorResult);
        
        if (this.breakOnError) {
          throw error;
        }
      }
    }
    
    return batchResults;
  }

  async processLoopItem(item, index, inputs, context) {
    // Create loop context with current item and index
    const loopContext = {
      ...context,
      loop: {
        item,
        index,
        isFirst: index === 0,
        isLast: false, // We don't know total yet in streaming
        iteration: index + 1,
      },
    };
    
    // Create loop inputs with current item
    const loopInputs = {
      ...inputs,
      currentItem: item,
      currentIndex: index,
      loopItem: item,
    };
    
    // This is where the loop would execute child nodes
    // For now, we'll just return the processed item
    return await this.transformLoopItem(item, index, loopInputs, loopContext);
  }

  async transformLoopItem(item, index, inputs, context) {
    // Execute child nodes if they exist in the workflow
    // Child nodes are connected to the 'item' output port
    
    if (this.loopType === 'object' && Array.isArray(item)) {
      // For object iteration, item is [key, value]
      const [key, value] = item;
      const result = {
        key,
        value,
        index,
        processed: true,
      };
      
      // Execute child nodes with this data if available
      if (context.executeChildNodes) {
        const childResult = await context.executeChildNodes(this.id, 'item', result);
        return childResult || result;
      }
      
      return result;
    }
    
    const result = {
      originalItem: item,
      index,
      processed: true,
      timestamp: new Date().toISOString(),
    };
    
    // Execute child nodes connected to the 'item' output
    // This allows the loop to process each item through a sub-workflow
    if (context.executeChildNodes) {
      try {
        const childResult = await context.executeChildNodes(this.id, 'item', result);
        // If child nodes return data, use it; otherwise use our result
        return childResult || result;
      } catch (error) {
        this.logger.error(`Child node execution failed for item ${index}`, error);
        // Re-throw if breakOnError is true
        if (this.breakOnError) {
          throw error;
        }
        // Otherwise return error info
        return {
          ...result,
          error: error.message,
          failed: true,
        };
      }
    }
    
    return result;
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  // Control methods for loop execution
  async pauseLoop() {
    // Implementation for pausing loop execution
    this.isPaused = true;
  }

  async resumeLoop() {
    // Implementation for resuming loop execution
    this.isPaused = false;
  }

  async stopLoop() {
    // Implementation for stopping loop execution
    this.isStopped = true;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Loop',
      description: 'Iterate over arrays, objects, or ranges',
      icon: '🔄',
      color: '#F59E0B',
      category: 'flow-control',
      inputs: [
        {
          id: 'input',
          name: 'Input Data',
          type: 'any',
          required: true,
        },
      ],
      outputs: [
        {
          id: 'item',
          name: 'Current Item',
          type: 'any',
          description: 'Output for each iteration',
        },
        {
          id: 'completed',
          name: 'Loop Completed',
          type: 'object',
          description: 'Output when loop finishes',
        },
      ],
      configSchema: {
        loopType: {
          type: 'select',
          label: 'Loop Type',
          options: [
            { value: 'array', label: 'Array Items' },
            { value: 'range', label: 'Number Range' },
            { value: 'object', label: 'Object Properties' },
          ],
          default: 'array',
        },
        arrayField: {
          type: 'string',
          label: 'Array Field Path',
          placeholder: 'items or data.list',
          showIf: { loopType: ['array', 'object'] },
        },
        rangeStart: {
          type: 'number',
          label: 'Range Start',
          default: 0,
          showIf: { loopType: 'range' },
        },
        rangeEnd: {
          type: 'number',
          label: 'Range End',
          default: 10,
          showIf: { loopType: 'range' },
        },
        rangeStep: {
          type: 'number',
          label: 'Range Step',
          default: 1,
          showIf: { loopType: 'range' },
        },
        batchSize: {
          type: 'number',
          label: 'Batch Size',
          default: 1,
          min: 1,
          max: 100,
          description: 'Process items in batches',
        },
        maxIterations: {
          type: 'number',
          label: 'Max Iterations',
          default: 1000,
          min: 1,
          max: 10000,
          description: 'Safety limit for iterations',
        },
        collectResults: {
          type: 'boolean',
          label: 'Collect Results',
          default: true,
          description: 'Store results from all iterations',
        },
        breakOnError: {
          type: 'boolean',
          label: 'Break on Error',
          default: true,
          description: 'Stop loop if an iteration fails',
        },
      },
      uiComponent: 'LoopNodeUI',
    };
  }

  validateConfig(config) {
    if (config.loopType === 'array' || config.loopType === 'object') {
      if (!config.arrayField) {
        throw new Error('Array field path is required');
      }
    }

    if (config.loopType === 'range') {
      if (config.rangeStep === 0) {
        throw new Error('Range step cannot be zero');
      }
    }

    if (config.maxIterations && (config.maxIterations < 1 || config.maxIterations > 10000)) {
      throw new Error('Max iterations must be between 1 and 10000');
    }

    if (config.batchSize && (config.batchSize < 1 || config.batchSize > 100)) {
      throw new Error('Batch size must be between 1 and 100');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      loopType: this.loopType,
      totalIterations: this.totalIterations,
      successfulIterations: this.successfulIterations,
      failedIterations: this.failedIterations,
      successRate: this.totalIterations > 0 ? 
        ((this.successfulIterations / this.totalIterations) * 100).toFixed(1) + '%' : '0%',
      currentIteration: this.currentIteration,
      maxIterations: this.maxIterations,
      batchSize: this.batchSize,
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      totalIterations: this.totalIterations,
      successfulIterations: this.successfulIterations,
      failedIterations: this.failedIterations,
      results: this.collectResults ? this.results.slice(-10) : [], // Only recent results
    };
  }
}

module.exports = LoopNode;
