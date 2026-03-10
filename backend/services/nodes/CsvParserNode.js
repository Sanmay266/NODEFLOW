/**
 * CSV Parser Node - Enhanced
 * n8n-style CSV/spreadsheet operations with advanced features
 * 
 * Operations:
 * - parse: CSV/TSV to JSON with encoding support
 * - stringify: JSON to CSV with column selection
 * - transform: Filter/map rows during conversion
 */

const BaseNode = require('../BaseNode');

class CsvParserNode extends BaseNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
    }

    async executeWithResolvedConfig(config, inputs, context) {
        const operation = config.operation || 'parse';
        let data = config.data;

        if (!data || data === '') {
            data = inputs.data || inputs.csv || inputs.text || inputs.content || inputs;
        }

        if (!data) throw new Error('No data provided to CSV Parser');

        const options = {
            delimiter: config.delimiter || ',',
            hasHeader: config.hasHeader !== false,
            skipRows: config.skipRows || 0,
            maxRows: config.maxRows || 0,
            trimValues: config.trimValues !== false,
            includeColumns: config.includeColumns ? config.includeColumns.split(',').map(c => c.trim()) : null,
            excludeColumns: config.excludeColumns ? config.excludeColumns.split(',').map(c => c.trim()) : null,
            columnMapping: config.columnMapping || null,
            quoteChar: config.quoteChar || '"',
            escapeChar: config.escapeChar || '"',
            nullValue: config.nullValue || '',
            booleanValues: config.booleanValues !== false,
            numberValues: config.numberValues !== false,
        };

        switch (operation) {
            case 'parse': return this.parseCsv(data, options);
            case 'stringify': return this.jsonToCsv(data, options);
            case 'getHeaders': return this.getHeaders(data, options);
            case 'getRowCount': return this.getRowCount(data, options);
            default: throw new Error(`Unknown operation: ${operation}`);
        }
    }

    parseCsv(csvString, options) {
        if (typeof csvString !== 'string') {
            if (typeof csvString === 'object') return csvString;
            throw new Error('Input must be a string');
        }

        const lines = this.parseLines(csvString, options);
        if (lines.length === 0) return [];

        let startIndex = options.skipRows;
        let headers = [];

        if (options.hasHeader) {
            headers = this.parseLine(lines[startIndex] || '', options);
            startIndex++;
        } else {
            const firstLine = this.parseLine(lines[startIndex] || '', options);
            headers = firstLine.map((_, i) => `column_${i + 1}`);
        }

        // Apply column mapping
        if (options.columnMapping) {
            try {
                const mapping = typeof options.columnMapping === 'string' 
                    ? JSON.parse(options.columnMapping) 
                    : options.columnMapping;
                headers = headers.map(h => mapping[h] || h);
            } catch (e) { /* ignore invalid mapping */ }
        }

        const result = [];
        const maxRows = options.maxRows > 0 ? options.maxRows : lines.length;

        for (let i = startIndex; i < lines.length && result.length < maxRows; i++) {
            const line = lines[i];
            if (!line.trim()) continue;

            const values = this.parseLine(line, options);
            const obj = {};

            headers.forEach((header, idx) => {
                // Skip excluded columns
                if (options.excludeColumns && options.excludeColumns.includes(header)) return;
                // Only include specified columns
                if (options.includeColumns && !options.includeColumns.includes(header)) return;

                let value = values[idx];
                if (value === undefined) value = options.nullValue;
                
                // Type conversion
                if (options.trimValues && typeof value === 'string') value = value.trim();
                if (value === '' || value === options.nullValue) value = null;
                else if (options.booleanValues && (value === 'true' || value === 'false')) value = value === 'true';
                else if (options.numberValues && !isNaN(value) && value !== '') value = parseFloat(value);

                obj[header] = value;
            });

            result.push(obj);
        }

        return result;
    }

    parseLines(csvString, options) {
        // Handle different line endings
        return csvString.split(/\r\n|\r|\n/);
    }

    parseLine(line, options) {
        const result = [];
        let current = '';
        let inQuotes = false;
        const { delimiter, quoteChar, escapeChar, trimValues } = options;

        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];

            if (inQuotes) {
                if (char === escapeChar && nextChar === quoteChar) {
                    current += quoteChar;
                    i++; // Skip next char
                } else if (char === quoteChar) {
                    inQuotes = false;
                } else {
                    current += char;
                }
            } else {
                if (char === quoteChar) {
                    inQuotes = true;
                } else if (char === delimiter) {
                    result.push(trimValues ? current.trim() : current);
                    current = '';
                } else {
                    current += char;
                }
            }
        }

        result.push(trimValues ? current.trim() : current);
        return result;
    }

    jsonToCsv(jsonData, options) {
        let arrayData = Array.isArray(jsonData) ? jsonData : 
                        jsonData.items ? jsonData.items :
                        jsonData.data ? jsonData.data : [jsonData];

        if (arrayData.length === 0) return '';

        // Get all unique keys
        let keys = [...new Set(arrayData.flatMap(Object.keys))];

        // Apply column filters
        if (options.includeColumns) {
            keys = keys.filter(k => options.includeColumns.includes(k));
        }
        if (options.excludeColumns) {
            keys = keys.filter(k => !options.excludeColumns.includes(k));
        }

        const lines = [];
        const { delimiter, quoteChar } = options;

        // Header row
        if (options.hasHeader) {
            lines.push(keys.map(k => this.escapeValue(k, delimiter, quoteChar)).join(delimiter));
        }

        // Data rows
        const maxRows = options.maxRows > 0 ? options.maxRows : arrayData.length;
        for (let i = 0; i < Math.min(arrayData.length, maxRows); i++) {
            const item = arrayData[i];
            const row = keys.map(key => {
                let val = item[key];
                if (val === null || val === undefined) val = options.nullValue;
                else if (typeof val === 'object') val = JSON.stringify(val);
                else val = String(val);
                return this.escapeValue(val, delimiter, quoteChar);
            });
            lines.push(row.join(delimiter));
        }

        return lines.join('\n');
    }

    escapeValue(value, delimiter, quoteChar) {
        if (value.includes(delimiter) || value.includes(quoteChar) || value.includes('\n')) {
            return `${quoteChar}${value.replace(new RegExp(quoteChar, 'g'), quoteChar + quoteChar)}${quoteChar}`;
        }
        return value;
    }

    getHeaders(csvString, options) {
        if (typeof csvString !== 'string') return [];
        const lines = this.parseLines(csvString, options);
        if (lines.length <= options.skipRows) return [];
        return this.parseLine(lines[options.skipRows], options);
    }

    getRowCount(csvString, options) {
        if (typeof csvString !== 'string') return 0;
        const lines = this.parseLines(csvString, options).filter(l => l.trim());
        const dataRows = lines.length - options.skipRows - (options.hasHeader ? 1 : 0);
        return Math.max(0, dataRows);
    }

    getNodeMetadata() {
        return {
            id: this.id, type: 'csv-parser', category: 'processors',
            name: 'Spreadsheet / CSV', description: 'Parse and convert CSV/TSV data with advanced options',
            icon: 'file-spreadsheet', color: '#F59E0B',
            inputs: [{ id: 'input', name: 'Input', type: 'any' }],
            outputs: [{ id: 'output', name: 'Output', type: 'json' }],
            configSchema: {
                operation: {
                    type: 'select', label: 'Operation', default: 'parse',
                    options: [
                        { value: 'parse', label: 'CSV to JSON' },
                        { value: 'stringify', label: 'JSON to CSV' },
                        { value: 'getHeaders', label: 'Get Headers Only' },
                        { value: 'getRowCount', label: 'Get Row Count' },
                    ],
                },
                delimiter: { type: 'string', label: 'Delimiter', default: ',', description: 'Use \\t for tab' },
                hasHeader: { type: 'boolean', label: 'Has Header Row', default: true },
                skipRows: { type: 'number', label: 'Skip Rows', default: 0, description: 'Skip N rows before header' },
                maxRows: { type: 'number', label: 'Max Rows', default: 0, description: '0 = unlimited' },
                trimValues: { type: 'boolean', label: 'Trim Values', default: true },
                numberValues: { type: 'boolean', label: 'Convert Numbers', default: true },
                booleanValues: { type: 'boolean', label: 'Convert Booleans', default: true },
                includeColumns: { type: 'string', label: 'Include Columns', description: 'Comma-separated column names' },
                excludeColumns: { type: 'string', label: 'Exclude Columns', description: 'Comma-separated column names' },
                columnMapping: { type: 'string', label: 'Column Mapping', description: 'JSON: {"oldName": "newName"}' },
                quoteChar: { type: 'string', label: 'Quote Character', default: '"' },
                nullValue: { type: 'string', label: 'Null Value', default: '', description: 'Value to use for empty cells' },
                data: { type: 'string', label: 'Data Field', description: 'Optional: field path to data' },
            },
        };
    }

    validateConfig(config) {
        const validOps = ['parse', 'stringify', 'getHeaders', 'getRowCount'];
        if (config.operation && !validOps.includes(config.operation)) {
            throw new Error(`Invalid operation: ${config.operation}`);
        }
        if (config.delimiter !== undefined && typeof config.delimiter !== 'string') {
            throw new Error('Delimiter must be a string');
        }
        if (config.skipRows !== undefined && (typeof config.skipRows !== 'number' || config.skipRows < 0)) {
            throw new Error('skipRows must be a non-negative number');
        }
        return true;
    }
}

module.exports = CsvParserNode;
