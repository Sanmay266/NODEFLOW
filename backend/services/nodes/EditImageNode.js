/**
 * Edit Image Node
 * Resize, crop, rotate, and manipulate images
 * Uses sharp library for high-performance image processing
 */

const ActionNode = require('../ActionNode');

// Dynamic import for sharp
let sharp;
try {
  sharp = require('sharp');
} catch (e) {
  // Will be handled in execution
}

class EditImageNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'resize';
    this.width = config.width || null;
    this.height = config.height || null;
    this.fit = config.fit || 'cover';
    this.format = config.format || 'jpeg';
    this.quality = config.quality || 80;
    this.rotation = config.rotation || 0;
    this.flipHorizontal = config.flipHorizontal || false;
    this.flipVertical = config.flipVertical || false;
    this.grayscale = config.grayscale || false;
    this.blur = config.blur || 0;
    this.cropX = config.cropX || 0;
    this.cropY = config.cropY || 0;
    this.cropWidth = config.cropWidth || null;
    this.cropHeight = config.cropHeight || null;
    this.watermarkText = config.watermarkText || '';
    this.inputField = config.inputField || 'image';
    this.outputField = config.outputField || 'image';

    this.opsCount = 0;
  }

  async performExecution(inputs, context) {
    const inputData = this.extractInputData(inputs);

    if (!sharp) {
      try {
        sharp = require('sharp');
      } catch (e) {
        throw new Error('sharp module is not installed. Please install it with: npm install sharp');
      }
    }

    // Get image data from input
    let imageData = inputData[this.inputField] || inputData.image || inputData.data;
    
    if (!imageData) {
      throw new Error(`Input field "${this.inputField}" is empty or not found`);
    }

    // Convert to buffer if needed
    let inputBuffer;
    if (Buffer.isBuffer(imageData)) {
      inputBuffer = imageData;
    } else if (typeof imageData === 'string') {
      // Check if it's base64
      if (imageData.startsWith('data:image')) {
        const base64Data = imageData.split(',')[1];
        inputBuffer = Buffer.from(base64Data, 'base64');
      } else {
        inputBuffer = Buffer.from(imageData, 'base64');
      }
    } else {
      throw new Error('Image data must be a Buffer or base64 string');
    }

    try {
      let image = sharp(inputBuffer);

      // Get original metadata
      const metadata = await image.metadata();

      // Apply operations based on selected operation
      switch (this.operation) {
        case 'resize':
          image = this.applyResize(image);
          break;
        case 'crop':
          image = this.applyCrop(image, metadata);
          break;
        case 'rotate':
          image = image.rotate(this.rotation);
          break;
        case 'flip':
          if (this.flipHorizontal) image = image.flop();
          if (this.flipVertical) image = image.flip();
          break;
        case 'convert':
          // Format conversion handled below
          break;
        case 'effects':
          image = this.applyEffects(image);
          break;
        case 'watermark':
          image = await this.applyWatermark(image, metadata);
          break;
        case 'composite':
          // Multiple operations
          image = this.applyResize(image);
          image = this.applyEffects(image);
          if (this.rotation) image = image.rotate(this.rotation);
          break;
      }

      // Apply output format
      switch (this.format) {
        case 'jpeg':
        case 'jpg':
          image = image.jpeg({ quality: this.quality });
          break;
        case 'png':
          image = image.png({ compressionLevel: Math.floor((100 - this.quality) / 10) });
          break;
        case 'webp':
          image = image.webp({ quality: this.quality });
          break;
        case 'avif':
          image = image.avif({ quality: this.quality });
          break;
        case 'gif':
          image = image.gif();
          break;
      }

      // Get output buffer
      const outputBuffer = await image.toBuffer();
      const outputMetadata = await sharp(outputBuffer).metadata();

      this.opsCount++;

      return {
        success: true,
        operation: this.operation,
        [this.outputField]: outputBuffer.toString('base64'),
        mimeType: `image/${this.format}`,
        metadata: {
          originalWidth: metadata.width,
          originalHeight: metadata.height,
          originalFormat: metadata.format,
          outputWidth: outputMetadata.width,
          outputHeight: outputMetadata.height,
          outputFormat: this.format,
          outputSize: outputBuffer.length,
        },
      };

    } catch (error) {
      this.logger.error('Image processing failed', error);
      throw new Error(`Image ${this.operation} failed: ${error.message}`);
    }
  }

  applyResize(image) {
    const options = { fit: this.fit };
    if (this.width) options.width = parseInt(this.width);
    if (this.height) options.height = parseInt(this.height);
    
    if (options.width || options.height) {
      return image.resize(options);
    }
    return image;
  }

  applyCrop(image, metadata) {
    const left = parseInt(this.cropX) || 0;
    const top = parseInt(this.cropY) || 0;
    const width = parseInt(this.cropWidth) || (metadata.width - left);
    const height = parseInt(this.cropHeight) || (metadata.height - top);

    return image.extract({ left, top, width, height });
  }

  applyEffects(image) {
    if (this.grayscale) {
      image = image.grayscale();
    }
    if (this.blur > 0) {
      image = image.blur(this.blur);
    }
    return image;
  }

  async applyWatermark(image, metadata) {
    if (!this.watermarkText) return image;

    // Create SVG text overlay
    const fontSize = Math.max(metadata.width / 20, 16);
    const svg = `
      <svg width="${metadata.width}" height="${metadata.height}">
        <style>
          .watermark { fill: rgba(255,255,255,0.5); font-size: ${fontSize}px; font-family: Arial; }
        </style>
        <text x="50%" y="95%" text-anchor="middle" class="watermark">${this.watermarkText}</text>
      </svg>
    `;

    return image.composite([{
      input: Buffer.from(svg),
      gravity: 'southeast',
    }]);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Edit Image',
      description: 'Resize, crop, rotate, and edit images',
      icon: '🖼️',
      color: '#EC4899',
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
            { value: 'resize', label: 'Resize' },
            { value: 'crop', label: 'Crop' },
            { value: 'rotate', label: 'Rotate' },
            { value: 'flip', label: 'Flip' },
            { value: 'convert', label: 'Convert Format' },
            { value: 'effects', label: 'Apply Effects' },
            { value: 'watermark', label: 'Add Watermark' },
            { value: 'composite', label: 'Multiple Operations' },
          ],
          default: 'resize',
        },
        width: { type: 'number', label: 'Width (px)', showIf: { operation: ['resize', 'composite'] } },
        height: { type: 'number', label: 'Height (px)', showIf: { operation: ['resize', 'composite'] } },
        fit: {
          type: 'select',
          label: 'Fit Mode',
          options: [
            { value: 'cover', label: 'Cover (crop to fit)' },
            { value: 'contain', label: 'Contain (fit inside)' },
            { value: 'fill', label: 'Fill (stretch)' },
            { value: 'inside', label: 'Inside (preserve aspect)' },
            { value: 'outside', label: 'Outside (minimum size)' },
          ],
          default: 'cover',
          showIf: { operation: ['resize', 'composite'] },
        },
        cropX: { type: 'number', label: 'Crop X', default: 0, showIf: { operation: 'crop' } },
        cropY: { type: 'number', label: 'Crop Y', default: 0, showIf: { operation: 'crop' } },
        cropWidth: { type: 'number', label: 'Crop Width', showIf: { operation: 'crop' } },
        cropHeight: { type: 'number', label: 'Crop Height', showIf: { operation: 'crop' } },
        rotation: { type: 'number', label: 'Rotation (degrees)', default: 0, showIf: { operation: ['rotate', 'composite'] } },
        flipHorizontal: { type: 'boolean', label: 'Flip Horizontal', showIf: { operation: 'flip' } },
        flipVertical: { type: 'boolean', label: 'Flip Vertical', showIf: { operation: 'flip' } },
        grayscale: { type: 'boolean', label: 'Grayscale', showIf: { operation: ['effects', 'composite'] } },
        blur: { type: 'number', label: 'Blur (0-100)', default: 0, showIf: { operation: ['effects', 'composite'] } },
        watermarkText: { type: 'string', label: 'Watermark Text', showIf: { operation: 'watermark' } },
        format: {
          type: 'select',
          label: 'Output Format',
          options: [
            { value: 'jpeg', label: 'JPEG' },
            { value: 'png', label: 'PNG' },
            { value: 'webp', label: 'WebP' },
            { value: 'avif', label: 'AVIF' },
            { value: 'gif', label: 'GIF' },
          ],
          default: 'jpeg',
        },
        quality: { type: 'number', label: 'Quality (1-100)', default: 80 },
        inputField: { type: 'string', label: 'Input Field', default: 'image' },
        outputField: { type: 'string', label: 'Output Field', default: 'image' },
      },
    };
  }
}

module.exports = EditImageNode;
