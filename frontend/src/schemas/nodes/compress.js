/**
 * Compress Node Schema
 * Full compression: gzip, deflate, brotli, zip, tar archives
 */

import { COMMON_FIELDS } from '../common-fields.js';

const compressSchema = {
  type: 'compress',
  category: 'processors',
  name: 'Compress',
  description: 'Compress/decompress: gzip, brotli, zip, tar archives',
  icon: '🗜️',
  color: '#8B5CF6',
  hasErrorPort: true,
  credentialType: null,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Operation Type
    operationType: {
      type: 'select',
      label: 'Operation Type',
      options: [
        { value: 'stream', label: 'Stream Compression (gzip, brotli, deflate)' },
        { value: 'archive', label: 'Archive (zip, tar)' }
      ],
      default: 'stream',
      group: 'operation'
    },
    
    // Stream Operations
    streamOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'compress', label: 'Compress' },
        { value: 'decompress', label: 'Decompress' }
      ],
      default: 'compress',
      showIf: { operationType: 'stream' },
      group: 'operation'
    },
    
    // Archive Operations
    archiveOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Archive' },
        { value: 'extract', label: 'Extract Archive' },
        { value: 'list', label: 'List Contents' },
        { value: 'addFiles', label: 'Add Files to Archive' },
        { value: 'removeFiles', label: 'Remove Files from Archive' },
        { value: 'extractFile', label: 'Extract Single File' }
      ],
      default: 'create',
      showIf: { operationType: 'archive' },
      group: 'operation'
    },
    
    // Algorithm
    algorithm: {
      type: 'select',
      label: 'Algorithm',
      options: [
        { value: 'gzip', label: 'Gzip (most compatible)' },
        { value: 'deflate', label: 'Deflate (raw)' },
        { value: 'deflateRaw', label: 'Deflate Raw (no header)' },
        { value: 'brotli', label: 'Brotli (best compression)' },
        { value: 'lz4', label: 'LZ4 (fastest)' },
        { value: 'zstd', label: 'Zstandard (balanced)' }
      ],
      default: 'gzip',
      description: 'Compression algorithm',
      showIf: { operationType: 'stream' },
      group: 'algorithm'
    },
    
    // Archive Format
    archiveFormat: {
      type: 'select',
      label: 'Archive Format',
      options: [
        { value: 'zip', label: 'ZIP' },
        { value: 'tar', label: 'TAR (uncompressed)' },
        { value: 'tar.gz', label: 'TAR.GZ (gzip compressed)' },
        { value: 'tar.bz2', label: 'TAR.BZ2 (bzip2 compressed)' },
        { value: 'tar.xz', label: 'TAR.XZ (xz compressed)' },
        { value: '7z', label: '7-Zip' }
      ],
      default: 'zip',
      showIf: { operationType: 'archive' },
      group: 'algorithm'
    },
    
    // Compression Level
    compressionLevel: {
      type: 'select',
      label: 'Compression Level',
      options: [
        { value: '1', label: '1 - Fastest' },
        { value: '3', label: '3 - Fast' },
        { value: '5', label: '5 - Normal' },
        { value: '6', label: '6 - Default' },
        { value: '7', label: '7 - Better' },
        { value: '9', label: '9 - Best (slowest)' }
      ],
      default: '6',
      showIf: { streamOperation: 'compress', archiveOperation: 'create' },
      group: 'algorithm'
    },
    
    // Input/Output Fields
    inputField: {
      type: 'string',
      label: 'Input Field',
      default: 'data',
      placeholder: 'data',
      description: 'Field containing data to process',
      group: 'io'
    },
    
    outputField: {
      type: 'string',
      label: 'Output Field',
      default: 'compressed',
      placeholder: 'compressed',
      description: 'Field name for the result',
      group: 'io'
    },
    
    // Encoding
    inputEncoding: {
      type: 'select',
      label: 'Input Encoding',
      options: [
        { value: 'utf8', label: 'UTF-8 (text)' },
        { value: 'base64', label: 'Base64' },
        { value: 'hex', label: 'Hexadecimal' },
        { value: 'binary', label: 'Binary/Buffer' }
      ],
      default: 'utf8',
      group: 'io'
    },
    
    outputEncoding: {
      type: 'select',
      label: 'Output Encoding',
      options: [
        { value: 'base64', label: 'Base64 (recommended)' },
        { value: 'hex', label: 'Hexadecimal' },
        { value: 'binary', label: 'Binary/Buffer' },
        { value: 'utf8', label: 'UTF-8 (for decompressed text)' }
      ],
      default: 'base64',
      group: 'io'
    },
    
    // Archive Files
    files: {
      type: 'code',
      label: 'Files (JSON)',
      language: 'json',
      placeholder: '[{"name": "file1.txt", "content": "Hello"}, {"name": "folder/file2.txt", "content": "World"}]',
      description: 'Array of files to add to archive',
      showIf: { operationType: 'archive', archiveOperation: ['create', 'addFiles'] },
      group: 'files'
    },
    
    filePaths: {
      type: 'string',
      label: 'File Paths',
      placeholder: 'file1.txt,folder/file2.txt',
      description: 'Comma-separated paths to extract or remove',
      showIf: { operationType: 'archive', archiveOperation: ['extractFile', 'removeFiles'] },
      group: 'files'
    },
    
    extractPath: {
      type: 'string',
      label: 'Extract Path',
      placeholder: 'output/',
      description: 'Base path for extracted files',
      showIf: { operationType: 'archive', archiveOperation: ['extract', 'extractFile'] },
      group: 'files'
    },
    
    // Archive Options
    archiveComment: {
      type: 'string',
      label: 'Archive Comment',
      placeholder: 'Created by NodeFlow',
      showIf: { operationType: 'archive', archiveOperation: 'create', archiveFormat: 'zip' },
      group: 'archiveOptions'
    },
    
    password: {
      type: 'password',
      label: 'Password',
      placeholder: 'Archive password',
      description: 'Password for encrypted archives',
      showIf: { operationType: 'archive', archiveFormat: ['zip', '7z'] },
      group: 'archiveOptions'
    },
    
    encryptionMethod: {
      type: 'select',
      label: 'Encryption Method',
      options: [
        { value: 'aes256', label: 'AES-256 (recommended)' },
        { value: 'aes128', label: 'AES-128' },
        { value: 'zipcrypto', label: 'ZipCrypto (legacy)' }
      ],
      default: 'aes256',
      showIf: { operationType: 'archive', archiveFormat: 'zip' },
      group: 'archiveOptions'
    },
    
    preserveTimestamps: {
      type: 'toggle',
      label: 'Preserve Timestamps',
      default: true,
      showIf: { operationType: 'archive' },
      group: 'archiveOptions'
    },
    
    preservePermissions: {
      type: 'toggle',
      label: 'Preserve Permissions',
      default: false,
      showIf: { operationType: 'archive', archiveFormat: ['tar', 'tar.gz', 'tar.bz2', 'tar.xz'] },
      group: 'archiveOptions'
    },
    
    followSymlinks: {
      type: 'toggle',
      label: 'Follow Symlinks',
      default: false,
      showIf: { operationType: 'archive', archiveOperation: 'create' },
      group: 'archiveOptions'
    },
    
    // Filter Options
    includePattern: {
      type: 'string',
      label: 'Include Pattern',
      placeholder: '*.txt,*.json',
      description: 'Glob patterns to include (comma-separated)',
      showIf: { operationType: 'archive', archiveOperation: ['extract', 'list'] },
      group: 'filter'
    },
    
    excludePattern: {
      type: 'string',
      label: 'Exclude Pattern',
      placeholder: '*.log,node_modules/**',
      description: 'Glob patterns to exclude (comma-separated)',
      showIf: { operationType: 'archive', archiveOperation: ['create', 'extract'] },
      group: 'filter'
    },
    
    // Stream Options
    windowBits: {
      type: 'number',
      label: 'Window Bits',
      default: 15,
      min: 8,
      max: 15,
      description: 'Compression window size (8-15)',
      showIf: { operationType: 'stream', algorithm: ['gzip', 'deflate', 'deflateRaw'] },
      group: 'advanced'
    },
    
    memLevel: {
      type: 'number',
      label: 'Memory Level',
      default: 8,
      min: 1,
      max: 9,
      description: 'Memory usage level (1-9)',
      showIf: { operationType: 'stream', algorithm: ['gzip', 'deflate', 'deflateRaw'] },
      group: 'advanced'
    },
    
    strategy: {
      type: 'select',
      label: 'Strategy',
      options: [
        { value: 'default', label: 'Default' },
        { value: 'filtered', label: 'Filtered (for filtered data)' },
        { value: 'huffman', label: 'Huffman Only' },
        { value: 'rle', label: 'RLE (run-length encoding)' },
        { value: 'fixed', label: 'Fixed (prevent dynamic Huffman)' }
      ],
      default: 'default',
      showIf: { operationType: 'stream', algorithm: ['gzip', 'deflate', 'deflateRaw'] },
      group: 'advanced'
    },
    
    // Brotli Options
    brotliMode: {
      type: 'select',
      label: 'Brotli Mode',
      options: [
        { value: 'generic', label: 'Generic' },
        { value: 'text', label: 'Text (UTF-8)' },
        { value: 'font', label: 'Font (WOFF2)' }
      ],
      default: 'generic',
      showIf: { operationType: 'stream', algorithm: 'brotli' },
      group: 'advanced'
    },
    
    brotliQuality: {
      type: 'number',
      label: 'Brotli Quality',
      default: 11,
      min: 0,
      max: 11,
      description: 'Quality level (0-11)',
      showIf: { operationType: 'stream', algorithm: 'brotli', streamOperation: 'compress' },
      group: 'advanced'
    },
    
    // Checksum
    includeChecksum: {
      type: 'toggle',
      label: 'Include Checksum',
      default: true,
      description: 'Include CRC/checksum in output',
      showIf: { operationType: 'stream', streamOperation: 'compress' },
      group: 'advanced'
    },
    
    verifyChecksum: {
      type: 'toggle',
      label: 'Verify Checksum',
      default: true,
      description: 'Verify checksum on decompression',
      showIf: { operationType: 'stream', streamOperation: 'decompress' },
      group: 'advanced'
    },
    
    // Output Options
    outputFilename: {
      type: 'string',
      label: 'Output Filename',
      placeholder: 'archive.zip',
      description: 'Filename for the output archive',
      showIf: { operationType: 'archive', archiveOperation: 'create' },
      group: 'output'
    },
    
    splitSize: {
      type: 'number',
      label: 'Split Size (MB)',
      placeholder: '100',
      description: 'Split archive into parts (MB)',
      showIf: { operationType: 'archive', archiveOperation: 'create', archiveFormat: ['zip', '7z'] },
      group: 'output'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'algorithm', label: 'Algorithm', defaultOpen: true },
    { id: 'io', label: 'Input/Output', defaultOpen: true },
    { id: 'files', label: 'Files', defaultOpen: true },
    { id: 'archiveOptions', label: 'Archive Options', defaultOpen: false },
    { id: 'filter', label: 'Filter', defaultOpen: false },
    { id: 'advanced', label: 'Advanced', defaultOpen: false },
    { id: 'output', label: 'Output', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Gzip Compress',
      config: {
        operationType: 'stream',
        streamOperation: 'compress',
        algorithm: 'gzip',
        compressionLevel: '6',
        inputField: 'data',
        outputField: 'compressed',
        outputEncoding: 'base64'
      }
    },
    {
      name: 'Create ZIP Archive',
      config: {
        operationType: 'archive',
        archiveOperation: 'create',
        archiveFormat: 'zip',
        compressionLevel: '6',
        files: '[{"name": "readme.txt", "content": "Hello World"}]',
        outputFilename: 'archive.zip'
      }
    },
    {
      name: 'Extract TAR.GZ',
      config: {
        operationType: 'archive',
        archiveOperation: 'extract',
        archiveFormat: 'tar.gz',
        inputField: 'archive',
        extractPath: 'extracted/'
      }
    },
    {
      name: 'Brotli Compress (Best)',
      config: {
        operationType: 'stream',
        streamOperation: 'compress',
        algorithm: 'brotli',
        brotliQuality: 11,
        brotliMode: 'text',
        inputField: 'text',
        outputField: 'compressed'
      }
    },
    {
      name: 'Password Protected ZIP',
      config: {
        operationType: 'archive',
        archiveOperation: 'create',
        archiveFormat: 'zip',
        password: 'secret123',
        encryptionMethod: 'aes256',
        files: '[{"name": "secret.txt", "content": "Confidential data"}]'
      }
    }
  ]
};

export default compressSchema;
