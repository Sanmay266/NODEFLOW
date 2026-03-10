/**
 * Merge Node
 * Combines multiple inputs into a single output with various merge strategies
 */

const ProcessorNode = require('../ProcessorNode');

class MergeNode extends ProcessorNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.mergeMode = config.mergeMode || 'append'; // append, merge, combine, zip
    this.outputKey = config.outputKey || 'merged';
    this.waitForAll = config.waitForAll !== false; // Wait for all inputs by default
    this.inputTimeout = config.inputTimeout || 30000; // 30 seconds

    // Store inputs from different sources
    this.inputBuffer = new Map();
    this.inputTimestamps = new Map();
    this.expectedInputs = config.expectedInputs || ['input1', 'input2'];

    this.mergeCount = 0;
  }

  async performExecution(inputs, context) {
    // Handle multiple input scenario
    if (this.waitForAll && this.expectedInputs.length > 1) {
      return await this.handleMultipleInputs(inputs, context);
    }

    // Single input scenario - just pass through or format
    return await this.processSingleInput(inputs, context);
  }

  async handleMultipleInputs(inputs, context) {
    this.logger.log('--- MERGE NODE DEBUG ---', {
      waitForAll: this.waitForAll,
      expected: this.expectedInputs,
      rawInputsLength: Array.isArray(inputs) ? inputs.length : 'not-array',
      firstInputHandle: (Array.isArray(inputs) && inputs.length > 0) ? inputs[0]._handle : 'none',
    });

    const now = Date.now();

    // Clean up old inputs
    this.cleanupOldInputs(now);

    // Logic to split mixed inputs by handle
    const items = Array.isArray(inputs) ? inputs : [inputs];
    const inputsByHandle = {};

    // If context has a specific inputId, use it as default fallback
    // Otherwise rely on item._handle
    const contextInputId = context.inputId;

    for (const item of items) {
      // Determine handle for this item
      let handle = item && item._handle ? item._handle : contextInputId;

      // Fallback to 'default' if no handle info found anywhere
      if (!handle) handle = 'default';

      if (!inputsByHandle[handle]) {
        inputsByHandle[handle] = [];
      }

      inputsByHandle[handle].push(item);
    }

    // Update input buffer
    for (const [handle, data] of Object.entries(inputsByHandle)) {
      this.inputBuffer.set(handle, data);
      this.inputTimestamps.set(handle, now);

      this.logger.log(`Updated input buffer for handle ${handle}`, { count: data.length });
    }

    // Check if we have all expected inputs
    const hasAllInputs = this.expectedInputs.every(id => this.inputBuffer.has(id));

    if (!hasAllInputs && this.waitForAll) {
      // Not all inputs received yet
      this.logger.log('Waiting for more inputs', {
        received: Array.from(this.inputBuffer.keys()),
        expected: this.expectedInputs,
        waiting: this.expectedInputs.filter(id => !this.inputBuffer.has(id)),
      });

      // Return a pending status (this would be handled by the workflow engine)
      // Save state before returning pending
      context.setNodeState(this.id, {
        inputBuffer: Array.from(this.inputBuffer.entries()),
        inputTimestamps: Array.from(this.inputTimestamps.entries()),
        mergeCount: this.mergeCount,
      });
      await this.saveCheckpoint(context); // Force checkpoint

      return {
        status: 'pending',
        message: 'Waiting for all inputs',
        receivedInputs: Array.from(this.inputBuffer.keys()),
        expectedInputs: this.expectedInputs,
      };
    }

    // We have all inputs (or not waiting for all), proceed with merge
    const allInputs = {};
    for (const [id, data] of this.inputBuffer.entries()) {
      allInputs[id] = data;
    }

    const result = await this.mergeInputs(allInputs);

    // Clear processed inputs and state
    this.inputBuffer.clear();
    this.inputTimestamps.clear();
    this.mergeCount++;
    context.setNodeState(this.id, null); // Clear saved state

    return result;
  }

  // Resume from saved state
  resume(state) {
    if (!state) return;

    if (state.inputBuffer) {
      this.inputBuffer = new Map(state.inputBuffer);
    }
    if (state.inputTimestamps) {
      this.inputTimestamps = new Map(state.inputTimestamps);
    }
    if (state.mergeCount !== undefined) {
      this.mergeCount = state.mergeCount;
    }
  }

  // Enhanced checkpoint mechanism with direct state control
  async saveCheckpoint(context) {
    // Save checkpoint through context if available
    if (context.saveCheckpoint && typeof context.saveCheckpoint === 'function') {
      try {
        await context.saveCheckpoint();
        this.logger.log('Checkpoint saved successfully');
      } catch (error) {
        this.logger.warn('Failed to save checkpoint', error);
      }
    }
    
    // Also ensure state is persisted in context
    // This provides redundancy if direct checkpoint fails
    if (context.persistNodeState && typeof context.persistNodeState === 'function') {
      try {
        await context.persistNodeState(this.id, {
          inputBuffer: Array.from(this.inputBuffer.entries()),
          inputTimestamps: Array.from(this.inputTimestamps.entries()),
          mergeCount: this.mergeCount,
        });
        this.logger.log('Node state persisted successfully');
      } catch (error) {
        this.logger.warn('Failed to persist node state', error);
      }
    }
  }

  async processSingleInput(inputs, context) {
    // For single input, we might still want to format or structure the data
    const result = await this.mergeInputs({ input: inputs });
    this.mergeCount++;
    return result;
  }

  async mergeInputs(allInputs) {
    const inputKeys = Object.keys(allInputs);
    const inputValues = Object.values(allInputs);

    this.logger.log('Merging inputs', {
      mode: this.mergeMode,
      inputCount: inputKeys.length,
      inputKeys,
    });

    let mergedData;

    switch (this.mergeMode) {
      case 'append':
        mergedData = await this.appendInputs(inputValues);
        break;

      case 'merge':
        mergedData = await this.mergeObjects(inputValues);
        break;

      case 'combine':
        mergedData = await this.combineInputs(allInputs);
        break;

      case 'zip':
        mergedData = await this.zipInputs(inputValues);
        break;

      case 'first':
        mergedData = inputValues[0];
        break;

      case 'last':
        mergedData = inputValues[inputValues.length - 1];
        break;

      default:
        throw new Error(`Unknown merge mode: ${this.mergeMode}`);
    }

    return {
      [this.outputKey]: mergedData,
      inputCount: inputKeys.length,
      inputKeys,
      mergeMode: this.mergeMode,
      timestamp: new Date().toISOString(),
    };
  }

  async appendInputs(inputs) {
    // Append all arrays together, or create array from non-arrays
    const result = [];

    for (const input of inputs) {
      if (Array.isArray(input)) {
        result.push(...input);
      } else if (input !== null && input !== undefined) {
        result.push(input);
      }
    }

    return result;
  }

  async mergeObjects(inputs) {
    // Deep merge all objects
    const result = {};

    for (const input of inputs) {
      if (input && typeof input === 'object' && !Array.isArray(input)) {
        this.deepMerge(result, input);
      }
    }

    return result;
  }

  async combineInputs(allInputs) {
    // Keep inputs separate but in one object
    return { ...allInputs };
  }

  async zipInputs(inputs) {
    // Zip arrays together (like Python's zip)
    const arrays = inputs.filter(input => Array.isArray(input));

    if (arrays.length === 0) {
      return [];
    }

    const minLength = Math.min(...arrays.map(arr => arr.length));
    const result = [];

    for (let i = 0; i < minLength; i++) {
      const zipped = arrays.map(arr => arr[i]);
      result.push(zipped);
    }

    return result;
  }

  deepMerge(target, source) {
    for (const key in source) {
      if (source.hasOwnProperty(key)) {
        if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
          if (!target[key]) target[key] = {};
          this.deepMerge(target[key], source[key]);
        } else {
          target[key] = source[key];
        }
      }
    }
  }

  cleanupOldInputs(now) {
    // Remove inputs older than timeout
    for (const [id, timestamp] of this.inputTimestamps.entries()) {
      if (now - timestamp > this.inputTimeout) {
        this.inputBuffer.delete(id);
        this.inputTimestamps.delete(id);
        this.logger.warn('Removed expired input', { inputId: id, age: now - timestamp });
      }
    }
  }

  // Add input from external source (for multi-input scenarios)
  addInput(inputId, data) {
    this.inputBuffer.set(inputId, data);
    this.inputTimestamps.set(inputId, Date.now());

    this.logger.log('Input added', { inputId, hasData: !!data });
  }

  // Check if ready to merge
  isReadyToMerge() {
    if (!this.waitForAll) return true;
    return this.expectedInputs.every(id => this.inputBuffer.has(id));
  }

  // Get current input status
  getInputStatus() {
    return {
      expectedInputs: this.expectedInputs,
      receivedInputs: Array.from(this.inputBuffer.keys()),
      waitingFor: this.expectedInputs.filter(id => !this.inputBuffer.has(id)),
      isReady: this.isReadyToMerge(),
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Merge',
      description: 'Combine multiple inputs into one output',
      icon: '🔀',
      color: '#F59E0B',
      inputs: [
        {
          id: 'input1',
          name: 'Input 1',
          type: 'any',
          required: true,
        },
        {
          id: 'input2',
          name: 'Input 2',
          type: 'any',
          required: false,
        },
      ],
      outputs: [
        {
          id: 'merged',
          name: 'Merged Output',
          type: 'any',
        },
      ],
      configSchema: {
        mergeMode: {
          type: 'select',
          label: 'Merge Mode',
          options: [
            { value: 'append', label: 'Append Arrays' },
            { value: 'merge', label: 'Merge Objects' },
            { value: 'combine', label: 'Combine as Object' },
            { value: 'zip', label: 'Zip Arrays' },
            { value: 'first', label: 'First Input Only' },
            { value: 'last', label: 'Last Input Only' },
          ],
          default: 'append',
        },
        outputKey: {
          type: 'string',
          label: 'Output Key',
          default: 'merged',
          description: 'Key name for the merged data',
        },
        waitForAll: {
          type: 'boolean',
          label: 'Wait for All Inputs',
          default: true,
          description: 'Wait for all expected inputs before merging',
        },
        expectedInputs: {
          type: 'array',
          label: 'Expected Input IDs',
          default: ['input1', 'input2'],
          description: 'List of input IDs to wait for',
        },
        inputTimeout: {
          type: 'number',
          label: 'Input Timeout (ms)',
          default: 30000,
          min: 1000,
          max: 300000,
          description: 'How long to wait for inputs',
        },
      },
    };
  }

  validateConfig(config) {
    if (config.expectedInputs && !Array.isArray(config.expectedInputs)) {
      throw new Error('expectedInputs must be an array');
    }

    if (config.expectedInputs && config.expectedInputs.length === 0) {
      throw new Error('expectedInputs cannot be empty');
    }

    if (config.inputTimeout && (config.inputTimeout < 1000 || config.inputTimeout > 300000)) {
      throw new Error('inputTimeout must be between 1000ms and 300000ms');
    }

    if (!config.mergeMode) {
      throw new Error('Merge mode is required');
    }

    const validModes = ['append', 'merge', 'combine', 'zip', 'first', 'last'];
    if (!validModes.includes(config.mergeMode)) {
      throw new Error(`Invalid merge mode: ${config.mergeMode}`);
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      mergeCount: this.mergeCount,
      inputStatus: this.getInputStatus(),
      mergeMode: this.mergeMode,
      waitForAll: this.waitForAll,
    };
  }

  serialize() {
    return {
      ...super.serialize(),
      mergeCount: this.mergeCount,
      inputBuffer: Object.fromEntries(this.inputBuffer),
      expectedInputs: this.expectedInputs,
    };
  }
}

module.exports = MergeNode;
