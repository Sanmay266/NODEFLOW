const BaseNode = require('../BaseNode');
const crypto = require('crypto');

class TextTransformNode extends BaseNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
    }

    async executeWithResolvedConfig(config, inputs, context) {
        const operation = config.operation || 'upper';

        // Get text from resolved config or inputs
        let text = config.text;

        // Auto-detect input text from previous node if not configured
        if (text === undefined || text === null || text === '') {
            if (typeof inputs === 'string') {
                text = inputs;
            } else if (inputs.data && typeof inputs.data === 'string') {
                text = inputs.data;
            } else if (inputs.text) {
                text = inputs.text;
            } else if (inputs.result) {
                text = inputs.result;
            }
        }

        if (text === undefined || text === null) {
            // For array operations like join, input might be an array
            if (operation === 'join' && Array.isArray(inputs)) {
                text = inputs;
            } else if (['isEmpty', 'isNotEmpty'].includes(operation)) {
                text = '';
            } else {
                throw new Error('No input text provided');
            }
        }

        const separator = config.separator || ',';
        const searchValue = config.searchValue || '';
        const replaceValue = config.replaceValue || '';
        const start = config.start !== undefined ? Number(config.start) : 0;
        const end = config.end !== undefined ? Number(config.end) : undefined;
        const count = config.count !== undefined ? Number(config.count) : 2;
        const maxLength = config.maxLength !== undefined ? Number(config.maxLength) : 100;
        const suffix = config.suffix !== undefined ? config.suffix : '...';
        const algorithm = config.algorithm || 'md5';

        // Helper: split string into words for case conversions
        const toWords = (str) => {
            return String(str)
                .replace(/([a-z])([A-Z])/g, '$1 $2')
                .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
                .replace(/[-_./\\]+/g, ' ')
                .trim()
                .split(/\s+/)
                .filter(Boolean);
        };

        // Process function to handle array mapping automatically
        const process = (item) => {
            if (Array.isArray(item) && !['join', 'extractWords'].includes(operation)) {
                return item.map(i => process(i));
            }

            const str = String(item);

            switch (operation) {
                // ===== CASE CONVERSIONS =====
                case 'upper':
                    return str.toUpperCase();
                case 'lower':
                    return str.toLowerCase();
                case 'title':
                    return str.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
                case 'sentence':
                    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
                case 'camel': {
                    const words = toWords(str);
                    return words.map((w, i) => i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
                }
                case 'snake':
                    return toWords(str).map(w => w.toLowerCase()).join('_');
                case 'kebab':
                    return toWords(str).map(w => w.toLowerCase()).join('-');
                case 'pascal': {
                    const words = toWords(str);
                    return words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
                }

                // ===== TRIMMING =====
                case 'trim':
                    return str.trim();
                case 'trimStart':
                    return str.trimStart();
                case 'trimEnd':
                    return str.trimEnd();

                // ===== SPLIT / JOIN =====
                case 'split':
                    return str.split(separator);
                case 'join':
                    if (Array.isArray(item)) return item.join(separator);
                    return str;

                // ===== REPLACE =====
                case 'replace':
                    return str.replace(searchValue, replaceValue);
                case 'replaceAll':
                    return str.split(searchValue).join(replaceValue);

                // ===== MANIPULATION =====
                case 'slice':
                    return end !== undefined ? str.slice(start, end) : str.slice(start);
                case 'reverse':
                    return [...str].reverse().join('');
                case 'repeat':
                    return str.repeat(Math.min(Math.max(count, 1), 100));
                case 'truncate':
                    if (str.length <= maxLength) return str;
                    return str.slice(0, maxLength - suffix.length) + suffix;

                // ===== EXTRACTION =====
                case 'extractEmail': {
                    const emails = str.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g);
                    return emails || [];
                }
                case 'extractUrl': {
                    const urls = str.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/g);
                    return urls || [];
                }
                case 'extractDomain': {
                    const domainMatch = str.match(/https?:\/\/([^/\s]+)/);
                    if (domainMatch) return domainMatch[1];
                    const emailMatch = str.match(/@([a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/);
                    if (emailMatch) return emailMatch[1];
                    return null;
                }
                case 'extractNumbers': {
                    const numbers = str.match(/-?\d+\.?\d*/g);
                    return numbers ? numbers.map(Number) : [];
                }
                case 'extractWords':
                    return str.match(/\b[a-zA-Z]+\b/g) || [];

                // ===== ENCODING =====
                case 'base64Encode':
                    return Buffer.from(str, 'utf-8').toString('base64');
                case 'base64Decode':
                    return Buffer.from(str, 'base64').toString('utf-8');
                case 'urlEncode':
                    return encodeURIComponent(str);
                case 'urlDecode':
                    return decodeURIComponent(str);

                // ===== HASH =====
                case 'hash':
                    return crypto.createHash(algorithm).update(str).digest('hex');

                // ===== FORMATTING =====
                case 'slug':
                    return str
                        .toLowerCase()
                        .trim()
                        .replace(/[^\w\s-]/g, '')
                        .replace(/[\s_]+/g, '-')
                        .replace(/-+/g, '-')
                        .replace(/^-+|-+$/g, '');
                case 'removeMarkdown':
                    return str
                        .replace(/#{1,6}\s?/g, '')
                        .replace(/[*_~`]{1,3}(.*?)[*_~`]{1,3}/g, '$1')
                        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
                        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
                        .replace(/^>\s?/gm, '')
                        .replace(/^[-*+]\s/gm, '')
                        .replace(/^\d+\.\s/gm, '')
                        .replace(/---+/g, '')
                        .replace(/\n{3,}/g, '\n\n')
                        .trim();
                case 'removeTags':
                    return str.replace(/<[^>]*>/g, '');

                // ===== VALIDATION =====
                case 'isEmpty':
                    return str.trim().length === 0;
                case 'isNotEmpty':
                    return str.trim().length > 0;
                case 'isEmail':
                    return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(str.trim());
                case 'isUrl':
                    return /^https?:\/\/[^\s]+$/.test(str.trim());
                case 'isNumeric':
                    return !isNaN(str) && !isNaN(parseFloat(str));

                // ===== COUNTING =====
                case 'wordCount':
                    return (str.trim().match(/\S+/g) || []).length;
                case 'charCount':
                    return str.length;

                default:
                    return item;
            }
        };

        const result = process(text);

        return {
            original: text,
            operation: operation,
            result: result,
            ...inputs,
            transformedText: result,
        };
    }

    getNodeMetadata() {
        return {
            id: this.id,
            type: 'text-transform',
            category: 'processors',
            name: 'Text Operations',
            description: 'Transform, extract, encode, and validate text',
            icon: 'type',
            color: '#6366F1',
            inputs: [{ id: 'input', name: 'Input', type: 'string' }],
            outputs: [{ id: 'output', name: 'Result', type: 'any' }],
            configSchema: {
                operation: {
                    type: 'select',
                    label: 'Operation',
                    options: [
                        { value: 'upper', label: 'Uppercase' },
                        { value: 'lower', label: 'Lowercase' },
                        { value: 'title', label: 'Title Case' },
                        { value: 'sentence', label: 'Sentence Case' },
                        { value: 'camel', label: 'camelCase' },
                        { value: 'snake', label: 'snake_case' },
                        { value: 'kebab', label: 'kebab-case' },
                        { value: 'pascal', label: 'PascalCase' },
                        { value: 'trim', label: 'Trim Whitespace' },
                        { value: 'trimStart', label: 'Trim Start' },
                        { value: 'trimEnd', label: 'Trim End' },
                        { value: 'split', label: 'Split String' },
                        { value: 'join', label: 'Join Array' },
                        { value: 'replace', label: 'Replace First' },
                        { value: 'replaceAll', label: 'Replace All' },
                        { value: 'slice', label: 'Slice/Substring' },
                        { value: 'reverse', label: 'Reverse' },
                        { value: 'repeat', label: 'Repeat' },
                        { value: 'truncate', label: 'Truncate' },
                        { value: 'extractEmail', label: 'Extract Email' },
                        { value: 'extractUrl', label: 'Extract URL' },
                        { value: 'extractDomain', label: 'Extract Domain' },
                        { value: 'extractNumbers', label: 'Extract Numbers' },
                        { value: 'extractWords', label: 'Extract Words' },
                        { value: 'base64Encode', label: 'Base64 Encode' },
                        { value: 'base64Decode', label: 'Base64 Decode' },
                        { value: 'urlEncode', label: 'URL Encode' },
                        { value: 'urlDecode', label: 'URL Decode' },
                        { value: 'hash', label: 'Hash (MD5/SHA)' },
                        { value: 'slug', label: 'Generate Slug' },
                        { value: 'removeMarkdown', label: 'Remove Markdown' },
                        { value: 'removeTags', label: 'Remove HTML Tags' },
                        { value: 'isEmpty', label: 'Is Empty?' },
                        { value: 'isNotEmpty', label: 'Is Not Empty?' },
                        { value: 'isEmail', label: 'Is Email?' },
                        { value: 'isUrl', label: 'Is URL?' },
                        { value: 'isNumeric', label: 'Is Numeric?' },
                        { value: 'wordCount', label: 'Word Count' },
                        { value: 'charCount', label: 'Character Count' },
                    ],
                    default: 'upper',
                },
                text: {
                    type: 'string',
                    label: 'Text Input',
                    description: 'Text to transform (optional, uses input if not specified)',
                },
                separator: {
                    type: 'string',
                    label: 'Separator',
                    default: ',',
                    showIf: { operation: ['split', 'join'] },
                },
                searchValue: {
                    type: 'string',
                    label: 'Search Value',
                    showIf: { operation: ['replace', 'replaceAll'] },
                },
                replaceValue: {
                    type: 'string',
                    label: 'Replace Value',
                    showIf: { operation: ['replace', 'replaceAll'] },
                },
                start: {
                    type: 'number',
                    label: 'Start Position',
                    default: 0,
                    showIf: { operation: 'slice' },
                },
                end: {
                    type: 'number',
                    label: 'End Position',
                    showIf: { operation: 'slice' },
                },
                count: {
                    type: 'number',
                    label: 'Repeat Count',
                    default: 2,
                    showIf: { operation: 'repeat' },
                },
                maxLength: {
                    type: 'number',
                    label: 'Max Length',
                    default: 100,
                    showIf: { operation: 'truncate' },
                },
                suffix: {
                    type: 'string',
                    label: 'Truncate Suffix',
                    default: '...',
                    showIf: { operation: 'truncate' },
                },
                algorithm: {
                    type: 'select',
                    label: 'Hash Algorithm',
                    options: [
                        { value: 'md5', label: 'MD5' },
                        { value: 'sha1', label: 'SHA-1' },
                        { value: 'sha256', label: 'SHA-256' },
                        { value: 'sha512', label: 'SHA-512' },
                    ],
                    default: 'md5',
                    showIf: { operation: 'hash' },
                },
            },
        };
    }

    validateConfig(config) {
        const validOperations = [
            'upper', 'lower', 'title', 'sentence', 'camel', 'snake', 'kebab', 'pascal',
            'trim', 'trimStart', 'trimEnd', 'split', 'join',
            'replace', 'replaceAll', 'slice', 'reverse', 'repeat', 'truncate',
            'extractEmail', 'extractUrl', 'extractDomain', 'extractNumbers', 'extractWords',
            'base64Encode', 'base64Decode', 'urlEncode', 'urlDecode', 'hash',
            'slug', 'removeMarkdown', 'removeTags',
            'isEmpty', 'isNotEmpty', 'isEmail', 'isUrl', 'isNumeric',
            'wordCount', 'charCount',
        ];

        if (config.operation && !validOperations.includes(config.operation)) {
            throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
        }

        if ((config.operation === 'replace' || config.operation === 'replaceAll')) {
            if (config.searchValue === undefined || config.searchValue === null || config.searchValue === '') {
                throw new Error('Search value is required for replace operations');
            }
        }

        if ((config.operation === 'split' || config.operation === 'join')) {
            if (config.separator !== undefined && typeof config.separator !== 'string') {
                throw new Error('Separator must be a string');
            }
        }

        if (config.operation === 'hash') {
            const validAlgorithms = ['md5', 'sha1', 'sha256', 'sha512'];
            if (config.algorithm && !validAlgorithms.includes(config.algorithm)) {
                throw new Error(`Invalid hash algorithm: ${config.algorithm}`);
            }
        }

        return true;
    }
}

module.exports = TextTransformNode;
