/**
 * Crypto Node - Cryptographic operations: hash, encrypt, decrypt, sign, verify
 */

const ActionNode = require('../ActionNode');
const crypto = require('crypto');

class CryptoNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
  }

  updateConfig(config = {}) {
    this.config = config;
    this.operation = config.operation || 'hash';
  }

  async performExecution(inputs, context) {
    const inputData = this.extractInputData(inputs);
    
    try {
      let result;
      switch (this.operation) {
        case 'hash':
          result = this.performHash(inputData, context);
          break;
        case 'hmac':
          result = this.performHmac(inputData, context);
          break;
        case 'encrypt':
          result = this.performEncrypt(inputData, context);
          break;
        case 'decrypt':
          result = this.performDecrypt(inputData, context);
          break;
        case 'sign':
          result = this.performSign(inputData, context);
          break;
        case 'verify':
          result = this.performVerify(inputData, context);
          break;
        case 'generateKey':
          result = this.generateKey(inputData, context);
          break;
        case 'base64Encode':
          result = this.base64Encode(inputData, context);
          break;
        case 'base64Decode':
          result = this.base64Decode(inputData, context);
          break;
        default:
          throw new Error(`Unsupported operation: ${this.operation}`);
      }

      const outputField = this.config.outputField || 'result';
      return { success: true, operation: this.operation, [outputField]: result };
    } catch (error) {
      this.logger.error('Crypto operation failed', error);
      throw new Error(`Crypto ${this.operation} failed: ${error.message}`);
    }
  }

  getInputData(inputData, context) {
    let data = this.config.inputData || '';
    if (this.config.inputField && inputData[this.config.inputField]) {
      data = inputData[this.config.inputField];
    } else if (!data && inputData.data) {
      data = inputData.data;
    } else if (!data && typeof inputData === 'string') {
      data = inputData;
    }
    return data;
  }

  getInputBuffer(inputData, context) {
    const data = this.getInputData(inputData, context);
    const encoding = this.config.inputEncoding || 'utf8';
    
    if (Buffer.isBuffer(data)) return data;
    if (encoding === 'hex') return Buffer.from(data, 'hex');
    if (encoding === 'base64') return Buffer.from(data, 'base64');
    return Buffer.from(data, 'utf8');
  }

  formatOutput(buffer) {
    const encoding = this.config.outputEncoding || 'hex';
    if (encoding === 'base64') return buffer.toString('base64');
    if (encoding === 'utf8') return buffer.toString('utf8');
    return buffer.toString('hex');
  }

  performHash(inputData, context) {
    const algorithm = this.config.hashAlgorithm || 'sha256';
    const buffer = this.getInputBuffer(inputData, context);
    
    const hash = crypto.createHash(algorithm);
    hash.update(buffer);
    return this.formatOutput(hash.digest());
  }

  performHmac(inputData, context) {
    const algorithm = this.config.hashAlgorithm || 'sha256';
    const key = this.config.hmacKey || '';
    const buffer = this.getInputBuffer(inputData, context);
    
    if (!key) throw new Error('HMAC key is required');
    
    const hmac = crypto.createHmac(algorithm, key);
    hmac.update(buffer);
    return this.formatOutput(hmac.digest());
  }

  performEncrypt(inputData, context) {
    const algorithm = this.config.encryptionAlgorithm || 'aes-256-cbc';
    const key = this.config.encryptionKey || '';
    const buffer = this.getInputBuffer(inputData, context);
    
    if (!key) throw new Error('Encryption key is required');

    // Determine key length based on algorithm
    const keyLengths = {
      'aes-128-cbc': 16, 'aes-128-gcm': 16,
      'aes-192-cbc': 24,
      'aes-256-cbc': 32, 'aes-256-gcm': 32,
      'des-ede3-cbc': 24,
    };
    const keyLength = keyLengths[algorithm] || 32;
    
    // Derive key from provided key
    const keyBuffer = crypto.createHash('sha256').update(key).digest().slice(0, keyLength);
    
    // Generate IV
    const ivLength = algorithm.includes('gcm') ? 12 : 16;
    let iv;
    if (this.config.iv) {
      iv = Buffer.from(this.config.iv, 'hex');
    } else {
      iv = crypto.randomBytes(ivLength);
    }

    const cipher = crypto.createCipheriv(algorithm, keyBuffer, iv);
    let encrypted = cipher.update(buffer);
    encrypted = Buffer.concat([encrypted, cipher.final()]);

    const result = {
      encrypted: this.formatOutput(encrypted),
      iv: iv.toString('hex'),
    };

    if (algorithm.includes('gcm')) {
      result.authTag = cipher.getAuthTag().toString('hex');
    }

    return result;
  }

  performDecrypt(inputData, context) {
    const algorithm = this.config.encryptionAlgorithm || 'aes-256-cbc';
    const key = this.config.encryptionKey || '';
    const iv = this.config.iv || '';
    
    if (!key) throw new Error('Encryption key is required');
    if (!iv) throw new Error('IV is required for decryption');

    // Get encrypted data
    let encryptedData = this.getInputData(inputData, context);
    if (typeof encryptedData === 'object' && encryptedData.encrypted) {
      encryptedData = encryptedData.encrypted;
    }
    const encryptedBuffer = Buffer.from(encryptedData, 'hex');

    // Derive key
    const keyLengths = {
      'aes-128-cbc': 16, 'aes-128-gcm': 16,
      'aes-192-cbc': 24,
      'aes-256-cbc': 32, 'aes-256-gcm': 32,
      'des-ede3-cbc': 24,
    };
    const keyLength = keyLengths[algorithm] || 32;
    const keyBuffer = crypto.createHash('sha256').update(key).digest().slice(0, keyLength);
    const ivBuffer = Buffer.from(iv, 'hex');

    const decipher = crypto.createDecipheriv(algorithm, keyBuffer, ivBuffer);
    
    if (algorithm.includes('gcm')) {
      const authTag = this.config.authTag || inputData.authTag;
      if (!authTag) throw new Error('Auth tag is required for GCM decryption');
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    }

    let decrypted = decipher.update(encryptedBuffer);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    
    return decrypted.toString('utf8');
  }

  performSign(inputData, context) {
    const algorithm = this.config.signAlgorithm || 'RSA-SHA256';
    const privateKey = this.config.privateKey || '';
    const buffer = this.getInputBuffer(inputData, context);
    
    if (!privateKey) throw new Error('Private key is required for signing');

    const sign = crypto.createSign(algorithm);
    sign.update(buffer);
    const signature = sign.sign(privateKey);
    
    return this.formatOutput(signature);
  }

  performVerify(inputData, context) {
    const algorithm = this.config.signAlgorithm || 'RSA-SHA256';
    const publicKey = this.config.publicKey || '';
    const signature = this.config.signature || inputData.signature || '';
    const buffer = this.getInputBuffer(inputData, context);
    
    if (!publicKey) throw new Error('Public key is required for verification');
    if (!signature) throw new Error('Signature is required for verification');

    const verify = crypto.createVerify(algorithm);
    verify.update(buffer);
    
    const sigBuffer = Buffer.from(signature, this.config.outputEncoding || 'hex');
    const isValid = verify.verify(publicKey, sigBuffer);
    
    return { valid: isValid };
  }

  generateKey(inputData, context) {
    const keyType = this.config.keyType || 'random';
    
    switch (keyType) {
      case 'random': {
        const length = this.config.keyLength || 32;
        const bytes = crypto.randomBytes(length);
        return this.formatOutput(bytes);
      }
      case 'aes': {
        const length = this.config.keyLength || 32;
        const key = crypto.randomBytes(length);
        return { key: this.formatOutput(key), algorithm: `aes-${length * 8}-cbc` };
      }
      case 'rsa': {
        const keySize = this.config.rsaKeySize || 2048;
        const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
          modulusLength: keySize,
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        return { publicKey, privateKey, keySize };
      }
      case 'uuid': {
        return crypto.randomUUID();
      }
      default:
        throw new Error(`Unsupported key type: ${keyType}`);
    }
  }

  base64Encode(inputData, context) {
    const buffer = this.getInputBuffer(inputData, context);
    return buffer.toString('base64');
  }

  base64Decode(inputData, context) {
    const data = this.getInputData(inputData, context);
    return Buffer.from(data, 'base64').toString('utf8');
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Crypto',
      description: 'Cryptographic operations: hash, encrypt, decrypt, sign, verify',
      icon: '🔐',
      color: '#2E7D32',
      category: 'transform',
    };
  }
}

module.exports = CryptoNode;
