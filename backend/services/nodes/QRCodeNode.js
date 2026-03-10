/**
 * QR Code Node
 * Generate and read QR codes
 */

const ActionNode = require('../ActionNode');

// Dynamic imports
let QRCode, Jimp;

class QRCodeNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'generate';
    this.content = config.content || '';
    this.size = config.size || 256;
    this.margin = config.margin || 4;
    this.darkColor = config.darkColor || '#000000';
    this.lightColor = config.lightColor || '#ffffff';
    this.errorCorrectionLevel = config.errorCorrectionLevel || 'M';
    this.format = config.format || 'png';
    this.inputField = config.inputField || 'image';
    this.outputField = config.outputField || 'qrcode';
  }

  async performExecution(inputs, context) {
    const inputData = this.extractInputData(inputs);

    if (this.operation.startsWith('generate') && this.operation !== 'generateBatch') {
      const content = this.buildContent(inputData, inputs, context);
      return this.coreGenerate(content, inputs, context);
    } else if (this.operation === 'generateBatch') {
      let items = [];
      if (this.config.batchContents) {
        const resolved = this.processTemplate(this.config.batchContents, inputs, context);
        try {
          items = typeof resolved === 'string' ? JSON.parse(resolved) : resolved;
        } catch (e) {
          items = Array.isArray(resolved) ? resolved : [resolved];
        }
      } else if (Array.isArray(inputData)) {
        items = inputData;
      } else if (inputData && inputData[this.inputField] && Array.isArray(inputData[this.inputField])) {
        items = inputData[this.inputField];
      }

      if (!Array.isArray(items)) {
        throw new Error('generateBatch expects an array of contents');
      }

      const results = [];
      for (const item of items) {
        const contentText = typeof item === 'string' ? item : (item.content || item.text || item.url || JSON.stringify(item));
        const processed = this.processTemplate(contentText, inputs, context);
        try {
          results.push(await this.coreGenerate(processed, inputs, context));
        } catch (e) {
          results.push({ success: false, error: e.message });
        }
      }
      return results;
    } else if (this.operation === 'read') {
      return this.readQRCode(inputData);
    } else if (this.operation === 'readBatch') {
      const field = this.config.batchInputField || 'images';
      const items = inputData[field] || inputData;

      if (!Array.isArray(items)) {
        throw new Error(`readBatch expects an array of images in field "${field}" or as direct input`);
      }

      const results = [];
      for (const item of items) {
        try {
          // Wrap individual item to simulate standard inputData for readQRCode
          const mockInput = typeof item === 'object' && item !== null ? item : { [this.inputField]: item };
          results.push(await this.readQRCode(mockInput));
        } catch (e) {
          results.push({ success: false, error: e.message });
        }
      }
      return results;
    }

    throw new Error(`Unsupported operation: ${this.operation}`);
  }

  buildContent(inputData, inputs, context) {
    let content = '';

    switch (this.operation) {
      case 'generate':
        content = this.content || inputData.content || inputData.text || inputData.url;
        break;
      case 'generateVCard':
        content = [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `N:${this.config.vcardName || ''}`,
          `ORG:${this.config.vcardOrg || ''}`,
          `TITLE:${this.config.vcardTitle || ''}`,
          `TEL:${this.config.vcardPhone || ''}`,
          `EMAIL:${this.config.vcardEmail || ''}`,
          `URL:${this.config.vcardWebsite || ''}`,
          `ADR:${this.config.vcardAddress || ''}`,
          'END:VCARD'
        ].join('\n');
        break;
      case 'generateWifi':
        const enc = this.config.wifiEncryption || 'WPA';
        const ssid = this.config.wifiSsid || '';
        const pass = this.config.wifiPassword || '';
        const hidden = this.config.wifiHidden ? 'true' : 'false';
        content = `WIFI:T:${enc};S:${ssid};P:${pass};H:${hidden};;`;
        break;
      case 'generateEvent':
        content = [
          'BEGIN:VEVENT',
          `SUMMARY:${this.config.eventTitle || ''}`,
          `LOCATION:${this.config.eventLocation || ''}`,
          `DTSTART:${(this.config.eventStart || '').replace(/[-:]/g, '')}`,
          `DTEND:${(this.config.eventEnd || '').replace(/[-:]/g, '')}`,
          `DESCRIPTION:${this.config.eventDescription || ''}`,
          'END:VEVENT'
        ].join('\n');
        break;
      case 'generateSMS':
        content = `smsto:${this.config.smsPhone || ''}:${this.config.smsMessage || ''}`;
        break;
      case 'generateEmail':
        content = `mailto:${this.config.emailTo || ''}?subject=${encodeURIComponent(this.config.emailSubject || '')}&body=${encodeURIComponent(this.config.emailBody || '')}`;
        break;
      case 'generateGeo':
        content = `geo:${this.config.geoLatitude || 0},${this.config.geoLongitude || 0}${this.config.geoQuery ? `?q=${encodeURIComponent(this.config.geoQuery)}` : ''}`;
        break;
      case 'generatePhone':
        content = `tel:${this.config.phoneNumber || ''}`;
        break;
    }

    return this.processTemplate(content, inputs, context);
  }

  parseImageInput(imageData) {
    if (!imageData) return null;
    if (Buffer.isBuffer(imageData)) return imageData;
    if (typeof imageData === 'string') {
      if (imageData.startsWith('data:image')) {
        return Buffer.from(imageData.split(',')[1], 'base64');
      } else if (imageData.startsWith('http')) {
        return imageData; // Jimp can load URLs
      } else {
        return Buffer.from(imageData, 'base64');
      }
    }
    return null;
  }

  async coreGenerate(content, inputs, context) {
    if (!QRCode) {
      try {
        QRCode = require('qrcode');
      } catch (e) {
        throw new Error('qrcode module is not installed. Please install it with: npm install qrcode');
      }
    }

    if (!content) {
      throw new Error('Content to encode is required');
    }

    // Map UI formats to qrcode library types
    const formatMap = {
      png: 'image/png',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      dataUrl: 'image/png' // fallback
    };

    let qrType = formatMap[this.format] || 'image/png';

    const options = {
      width: this.size,
      margin: this.margin,
      color: {
        dark: this.darkColor,
        light: this.lightColor,
      },
      errorCorrectionLevel: this.errorCorrectionLevel,
      type: this.format === 'svg' ? 'svg' : qrType
    };

    try {
      let result;

      if (this.format === 'svg') {
        result = await QRCode.toString(content, options);
        return {
          success: true,
          operation: this.operation,
          format: 'svg',
          [this.outputField]: result,
          content,
        };
      } else {
        // Generate Data URL natively
        const dataUrl = await QRCode.toDataURL(content, options);
        let base64 = dataUrl.split(',')[1];
        let finalFormat = this.format;

        // Handle optional Logo composition via Jimp if specified
        if (this.config.logoImage) {
          if (!Jimp) {
            try { Jimp = require('jimp'); } catch (e) { }
          }
          if (Jimp) {
            let bgImage = await Jimp.read(Buffer.from(base64, 'base64'));
            // Resolve logo image from template if necessary
            const rawLogo = this.processTemplate(this.config.logoImage, inputs, context);
            const logoBuffer = this.parseImageInput(rawLogo);

            if (logoBuffer) {
              let logo = await Jimp.read(logoBuffer);
              const logoSizePercent = this.config.logoSize || 20;
              const logoDim = Math.floor(bgImage.bitmap.width * (logoSizePercent / 100));
              logo.resize(logoDim, Jimp.AUTO);

              const x = Math.floor((bgImage.bitmap.width - logo.bitmap.width) / 2);
              const y = Math.floor((bgImage.bitmap.height - logo.bitmap.height) / 2);

              bgImage.composite(logo, x, y);

              // Get composited base64 back out
              const jimpMime = finalFormat === 'jpeg' ? Jimp.MIME_JPEG : Jimp.MIME_PNG;
              const compositedDataUrl = await bgImage.getBase64Async(jimpMime);
              base64 = compositedDataUrl.split(',')[1];
            }
          } else {
            this.logger.warn('Jimp is not installed. Skipping logo composition.');
          }
        }

        let outputData = this.format === 'dataUrl' ? `data:${qrType};base64,${base64}` : base64;

        return {
          success: true,
          operation: this.operation,
          format: finalFormat,
          [this.outputField]: outputData,
          content,
          size: this.size,
        };
      }
    } catch (error) {
      throw new Error(`QR code generation failed: ${error.message}`);
    }
  }

  async readQRCode(inputData) {
    if (!Jimp) {
      try {
        Jimp = require('jimp');
        const jsQR = require('jsqr');
        this.jsQR = jsQR;
      } catch (e) {
        throw new Error('jimp and jsqr modules are required for reading QR codes. Install with: npm install jimp jsqr');
      }
    }

    let imageData = inputData[this.inputField] || inputData.image || inputData.data || inputData;

    if (typeof imageData === 'object' && !Buffer.isBuffer(imageData)) {
      // if it's still an object, and standard fields failed, attempt to find a string/buffer
      throw new Error(`Input field "${this.inputField}" is empty or not found in input object`);
    }

    if (!imageData) {
      throw new Error(`Input field "${this.inputField}" is empty or not found`);
    }

    try {
      // Convert base64 to buffer if needed
      let buffer = this.parseImageInput(imageData);
      if (!buffer) {
        throw new Error('Unrecognizable image data format provided.');
      }

      if (typeof buffer === 'string' && buffer.startsWith('http')) {
        // Jimp can read URL string directly
      } else if (!Buffer.isBuffer(buffer)) {
        throw new Error('Parsed image data is invalid.');
      }

      const image = await Jimp.read(buffer);
      const { data, width, height } = image.bitmap;

      // Convert to Uint8ClampedArray for jsQR
      const imageDataArray = new Uint8ClampedArray(data);
      const code = this.jsQR(imageDataArray, width, height);

      if (!code) {
        return {
          success: false,
          operation: 'read',
          error: 'No QR code found in image',
          decoded: null,
        };
      }

      const result = {
        success: true,
        operation: 'read',
        decoded: code.data,
        location: code.location,
      };

      if (this.config.includeRawData) {
        if (typeof code.binaryData !== 'undefined') {
          // jsQR version dependencies might place raw binary here
          result.rawData = Array.from(code.binaryData);
        }
      }

      // Attempt to map to outputField in standard format
      result[this.outputField || 'qrcode'] = code.data;
      return result;

    } catch (error) {
      throw new Error(`QR code reading failed: ${error.message}`);
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'QR Code',
      description: 'Generate and read QR codes',
      icon: '📱',
      color: '#1D1D1D',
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
            { value: 'generate', label: 'Generate QR Code' },
            { value: 'read', label: 'Read QR Code' },
          ],
          default: 'generate',
        },
        content: {
          type: 'string',
          label: 'Content',
          placeholder: 'https://example.com or any text',
          description: 'Text, URL, or data to encode',
          showIf: { operation: 'generate' },
        },
        size: {
          type: 'number',
          label: 'Size (px)',
          default: 256,
          showIf: { operation: 'generate' },
        },
        margin: {
          type: 'number',
          label: 'Margin',
          default: 4,
          showIf: { operation: 'generate' },
        },
        darkColor: {
          type: 'string',
          label: 'Dark Color',
          default: '#000000',
          showIf: { operation: 'generate' },
        },
        lightColor: {
          type: 'string',
          label: 'Light Color',
          default: '#ffffff',
          showIf: { operation: 'generate' },
        },
        errorCorrectionLevel: {
          type: 'select',
          label: 'Error Correction',
          options: [
            { value: 'L', label: 'Low (7%)' },
            { value: 'M', label: 'Medium (15%)' },
            { value: 'Q', label: 'Quartile (25%)' },
            { value: 'H', label: 'High (30%)' },
          ],
          default: 'M',
          showIf: { operation: 'generate' },
        },
        format: {
          type: 'select',
          label: 'Output Format',
          options: [
            { value: 'png', label: 'PNG (base64)' },
            { value: 'svg', label: 'SVG' },
          ],
          default: 'png',
          showIf: { operation: 'generate' },
        },
        inputField: {
          type: 'string',
          label: 'Input Field',
          default: 'image',
          showIf: { operation: 'read' },
        },
        outputField: {
          type: 'string',
          label: 'Output Field',
          default: 'qrcode',
        },
      },
    };
  }
}

module.exports = QRCodeNode;
