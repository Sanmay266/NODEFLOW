/**
 * Base Processor Node Class
 * For nodes that process data (Transform, Filter, Merge, etc.)
 */

const BaseNode = require('./BaseNode');

class ProcessorNode extends BaseNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.isProcessor = true;
    this.processedItemCount = 0;
  }

  // Execute with data processing tracking
  async execute(inputs, context) {
    const result = await super.execute(inputs, context);
    
    // Track processed items
    if (Array.isArray(result.data)) {
      this.processedItemCount += result.data.length;
    } else if (result.data) {
      this.processedItemCount += 1;
    }
    
    return result;
  }

  // Get processor metadata
  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      category: 'processors',
      color: '#F59E0B', // Yellow for processors
      isProcessor: true,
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
          id: 'output',
          name: 'Processed Data',
          type: 'any',
        },
      ],
    };
  }

  // Get processor status
  getStatus() {
    return {
      ...super.getStatus(),
      processedItemCount: this.processedItemCount,
    };
  }

  // Helper method to process arrays
  async processArray(array, processFn) {
    if (!Array.isArray(array)) {
      throw new Error('Input must be an array');
    }
    
    const results = [];
    for (let i = 0; i < array.length; i++) {
      try {
        const result = await processFn(array[i], i, array);
        if (result !== undefined) {
          results.push(result);
        }
      } catch (error) {
        this.logger.error(`Error processing item ${i}`, error);
        throw new Error(`Failed to process item ${i}: ${error.message}`);
      }
    }
    
    return results;
  }

  // Helper method to validate data types
  validateDataType(data, expectedType, fieldName = 'data') {
    const actualType = Array.isArray(data) ? 'array' : typeof data;
    
    if (expectedType === 'any') return true;
    
    if (expectedType === 'array' && !Array.isArray(data)) {
      throw new Error(`${fieldName} must be an array, got ${actualType}`);
    }
    
    if (expectedType !== 'array' && actualType !== expectedType) {
      throw new Error(`${fieldName} must be ${expectedType}, got ${actualType}`);
    }
    
    return true;
  }
}

module.exports = ProcessorNode;
