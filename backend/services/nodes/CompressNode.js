/**
 * Compress Node
 * Compress and decompress data using various algorithms (gzip, deflate, zip)
 */

const ActionNode = require('../ActionNode');
const zlib = require('zlib');
const { promisify } = require('util');

// Promisify zlib functions
const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);
const deflate = promisify(zlib.deflate);
const inflate = promisify(zlib.inflate);
const brotliCompress = promisify(zlib.brotliCompress);
const brotliDecompress = promisify(zlib.brotliDecompress);

class CompressNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'compress';
    this.algorithm = config.algorithm || 'gzip';
    this.inputField = config.inputField || 'data';
    this.outputField = config.outputField || 'compressed';
    this.encoding = config.encoding || 'base64';

    // Statistics
    this.opsCount = 0;
  }

  async performExecution(inputs, context) {
    const inputData = this.extractInputData(inputs);

    // Get the data to process
    let data = inputData[this.inputField] || inputData.data || inputData;
    
    if (data === undefined || data === null) {
      throw new Error(`Input field "${this.inputField}" is empty or not found`);
    }

    // Convert to buffer if needed
    let inputBuffer;
    if (Buffer.isBuffer(data)) {
      inputBuffer = data;
    } else if (typeof data === 'string') {
      // Check if it's base64 encoded (for decompression)
      if (this.operation === 'decompress' && this.encoding === 'base64') {
        inputBuffer = Buffer.from(data, 'base64');
      } else {
        inputBuffer = Buffer.from(data, 'utf-8');
      }
    } else if (typeof data === 'object') {
      inputBuffer = Buffer.from(JSON.stringify(data), 'utf-8');
    } else {
      inputBuffer = Buffer.from(String(data), 'utf-8');
    }

    const originalSize = inputBuffer.length;
    let result;

    try {
      if (this.operation === 'compress') {
        result = await this.compress(inputBuffer);
      } else {
        result = await this.decompress(inputBuffer);
      }

      const resultSize = result.length;

      // Format output based on encoding preference
      let outputData;
      if (this.operation === 'compress') {
        outputData = this.encoding === 'base64' 
          ? result.toString('base64')
          : result.toString('hex');
      } else {
        // For decompression, try to parse as JSON if possible
        const decompressedStr = result.toString('utf-8');
        try {
          outputData = JSON.parse(decompressedStr);
        } catch {
          outputData = decompressedStr;
        }
      }

      this.opsCount++;

      return {
        success: true,
        operation: this.operation,
        algorithm: this.algorithm,
        [this.outputField]: outputData,
        stats: {
          originalSize,
          resultSize,
          ratio: this.operation === 'compress' 
            ? ((1 - resultSize / originalSize) * 100).toFixed(2) + '%'
            : ((resultSize / originalSize) * 100).toFixed(2) + 'x',
        },
      };

    } catch (error) {
      this.logger.error('Compression operation failed', error);
      throw new Error(`${this.operation} failed: ${error.message}`);
    }
  }

  async compress(buffer) {
    switch (this.algorithm) {
      case 'gzip':
        return gzip(buffer);
      case 'deflate':
        return deflate(buffer);
      case 'brotli':
        return brotliCompress(buffer);
      default:
        throw new Error(`Unknown compression algorithm: ${this.algorithm}`);
    }
  }

  async decompress(buffer) {
    switch (this.algorithm) {
      case 'gzip':
        return gunzip(buffer);
      case 'deflate':
        return inflate(buffer);
      case 'brotli':
        return brotliDecompress(buffer);
      default:
        throw new Error(`Unknown decompression algorithm: ${this.algorithm}`);
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Compress',
      description: 'Compress or decompress data',
      icon: '🗜️',
      color: '#8B5CF6',
      category: 'processors',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'compress', label: 'Compress' },
            { value: 'decompress', label: 'Decompress' },
          ],
          default: 'compress',
        },
        algorithm: {
          type: 'select',
          label: 'Algorithm',
          options: [
            { value: 'gzip', label: 'Gzip (most compatible)' },
            { value: 'deflate', label: 'Deflate (raw)' },
            { value: 'brotli', label: 'Brotli (best ratio)' },
          ],
          default: 'gzip',
        },
        inputField: {
          type: 'string',
          label: 'Input Field',
          default: 'data',
          placeholder: 'data',
          description: 'Field name containing data to process',
        },
        outputField: {
          type: 'string',
          label: 'Output Field',
          default: 'compressed',
          placeholder: 'compressed',
          description: 'Field name for the result',
        },
        encoding: {
          type: 'select',
          label: 'Output Encoding',
          options: [
            { value: 'base64', label: 'Base64 (recommended)' },
            { value: 'hex', label: 'Hexadecimal' },
          ],
          default: 'base64',
          description: 'Encoding for compressed output',
          showIf: { operation: 'compress' },
        },
      },
    };
  }
}

module.exports = CompressNode;
