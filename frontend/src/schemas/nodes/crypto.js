/**
 * Crypto Node Schema
 * Cryptographic operations: hashing, encryption, decryption, signing
 */

import { COMMON_FIELDS } from '../common-fields.js';

const cryptoSchema = {
  type: 'crypto',
  category: 'transform',
  name: 'Crypto',
  description: 'Cryptographic operations: hash, encrypt, decrypt, sign, verify',
  icon: '🔐',
  color: '#2E7D32',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'hash', label: 'Hash' },
        { value: 'hmac', label: 'HMAC' },
        { value: 'encrypt', label: 'Encrypt' },
        { value: 'decrypt', label: 'Decrypt' },
        { value: 'sign', label: 'Sign' },
        { value: 'verify', label: 'Verify Signature' },
        { value: 'generateKey', label: 'Generate Key' },
        { value: 'base64Encode', label: 'Base64 Encode' },
        { value: 'base64Decode', label: 'Base64 Decode' }
      ],
      default: 'hash',
      group: 'operation'
    },

    // Input
    inputData: {
      type: 'textarea',
      label: 'Input Data',
      placeholder: 'Data to process...',
      description: 'Data to hash/encrypt/sign (or use input from previous node)',
      group: 'input'
    },
    
    inputField: {
      type: 'string',
      label: 'Input Field',
      placeholder: 'data',
      description: 'Field name from input data to use',
      group: 'input'
    },
    
    inputEncoding: {
      type: 'select',
      label: 'Input Encoding',
      options: [
        { value: 'utf8', label: 'UTF-8' },
        { value: 'hex', label: 'Hex' },
        { value: 'base64', label: 'Base64' },
        { value: 'binary', label: 'Binary' }
      ],
      default: 'utf8',
      group: 'input'
    },
    
    // Hash Options
    hashAlgorithm: {
      type: 'select',
      label: 'Hash Algorithm',
      options: [
        { value: 'md5', label: 'MD5' },
        { value: 'sha1', label: 'SHA-1' },
        { value: 'sha256', label: 'SHA-256' },
        { value: 'sha384', label: 'SHA-384' },
        { value: 'sha512', label: 'SHA-512' },
        { value: 'sha3-256', label: 'SHA3-256' },
        { value: 'sha3-512', label: 'SHA3-512' }
      ],
      default: 'sha256',
      showIf: { operation: ['hash', 'hmac'] },
      group: 'hash'
    },
    
    hmacKey: {
      type: 'password',
      label: 'HMAC Key',
      placeholder: 'Secret key for HMAC',
      showIf: { operation: 'hmac' },
      group: 'hash'
    },

    // Encryption Options
    encryptionAlgorithm: {
      type: 'select',
      label: 'Encryption Algorithm',
      options: [
        { value: 'aes-128-cbc', label: 'AES-128-CBC' },
        { value: 'aes-192-cbc', label: 'AES-192-CBC' },
        { value: 'aes-256-cbc', label: 'AES-256-CBC' },
        { value: 'aes-128-gcm', label: 'AES-128-GCM' },
        { value: 'aes-256-gcm', label: 'AES-256-GCM' },
        { value: 'des-ede3-cbc', label: '3DES-CBC' }
      ],
      default: 'aes-256-cbc',
      showIf: { operation: ['encrypt', 'decrypt'] },
      group: 'encryption'
    },
    
    encryptionKey: {
      type: 'password',
      label: 'Encryption Key',
      placeholder: 'Secret key (hex or base64)',
      showIf: { operation: ['encrypt', 'decrypt'] },
      group: 'encryption'
    },
    
    iv: {
      type: 'string',
      label: 'IV (Initialization Vector)',
      placeholder: 'Leave empty to auto-generate',
      description: 'Hex-encoded IV (auto-generated if empty)',
      showIf: { operation: ['encrypt', 'decrypt'] },
      group: 'encryption'
    },
    
    authTag: {
      type: 'string',
      label: 'Auth Tag (GCM)',
      placeholder: 'Required for GCM decryption',
      showIf: { operation: 'decrypt' },
      group: 'encryption'
    },
    
    // Signing Options
    signAlgorithm: {
      type: 'select',
      label: 'Signing Algorithm',
      options: [
        { value: 'RSA-SHA256', label: 'RSA-SHA256' },
        { value: 'RSA-SHA384', label: 'RSA-SHA384' },
        { value: 'RSA-SHA512', label: 'RSA-SHA512' },
        { value: 'ECDSA-SHA256', label: 'ECDSA-SHA256' }
      ],
      default: 'RSA-SHA256',
      showIf: { operation: ['sign', 'verify'] },
      group: 'signing'
    },
    
    privateKey: {
      type: 'textarea',
      label: 'Private Key (PEM)',
      placeholder: '-----BEGIN PRIVATE KEY-----\n...',
      showIf: { operation: 'sign' },
      group: 'signing'
    },
    
    publicKey: {
      type: 'textarea',
      label: 'Public Key (PEM)',
      placeholder: '-----BEGIN PUBLIC KEY-----\n...',
      showIf: { operation: 'verify' },
      group: 'signing'
    },
    
    signature: {
      type: 'string',
      label: 'Signature',
      placeholder: 'Signature to verify (hex or base64)',
      showIf: { operation: 'verify' },
      group: 'signing'
    },

    // Key Generation
    keyType: {
      type: 'select',
      label: 'Key Type',
      options: [
        { value: 'random', label: 'Random Bytes' },
        { value: 'aes', label: 'AES Key' },
        { value: 'rsa', label: 'RSA Key Pair' },
        { value: 'uuid', label: 'UUID' }
      ],
      default: 'random',
      showIf: { operation: 'generateKey' },
      group: 'keyGen'
    },
    
    keyLength: {
      type: 'number',
      label: 'Key Length (bytes)',
      default: 32,
      min: 8,
      max: 512,
      showIf: { operation: 'generateKey', keyType: ['random', 'aes'] },
      group: 'keyGen'
    },
    
    rsaKeySize: {
      type: 'select',
      label: 'RSA Key Size',
      options: [
        { value: 2048, label: '2048 bits' },
        { value: 3072, label: '3072 bits' },
        { value: 4096, label: '4096 bits' }
      ],
      default: 2048,
      showIf: { operation: 'generateKey', keyType: 'rsa' },
      group: 'keyGen'
    },
    
    // Output
    outputEncoding: {
      type: 'select',
      label: 'Output Encoding',
      options: [
        { value: 'hex', label: 'Hex' },
        { value: 'base64', label: 'Base64' },
        { value: 'utf8', label: 'UTF-8' }
      ],
      default: 'hex',
      group: 'output'
    },
    
    outputField: {
      type: 'string',
      label: 'Output Field',
      default: 'result',
      group: 'output'
    },
    
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'input', label: 'Input', defaultOpen: true },
    { id: 'hash', label: 'Hash Options', defaultOpen: true },
    { id: 'encryption', label: 'Encryption Options', defaultOpen: true },
    { id: 'signing', label: 'Signing Options', defaultOpen: true },
    { id: 'keyGen', label: 'Key Generation', defaultOpen: true },
    { id: 'output', label: 'Output', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'SHA-256 Hash',
      config: { operation: 'hash', hashAlgorithm: 'sha256', inputData: 'Hello World' }
    },
    {
      name: 'AES-256 Encrypt',
      config: { operation: 'encrypt', encryptionAlgorithm: 'aes-256-cbc' }
    }
  ]
};

export default cryptoSchema;
