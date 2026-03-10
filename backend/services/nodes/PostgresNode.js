/**
 * Postgres Node
 * Execute SQL queries against a PostgreSQL database
 */

const ActionNode = require('../ActionNode');

// Dynamic import for pg (CommonJS compatible)
let Pool;
try {
    const pg = require('pg');
    Pool = pg.Pool;
} catch (e) {
    // Will be handled in execution
}

class PostgresNode extends ActionNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
        this.connectionString = config.connectionString || '';
        this.operation = config.operation || 'executeQuery'; // executeQuery, insert, update, delete
        this.query = config.query || '';
        this.parameters = config.parameters || [];

        // Statistics
        this.queriesCount = 0;
        this.queriesSuccessful = 0;
        this.queriesFailed = 0;
    }

    async performExecution(inputs, context) {
        // Extract input data
        const inputData = this.extractInputData(inputs);

        // Get credentials
        let connectionString = this.connectionString;
        const credentials = context.getNodeCredentials?.(this.id);
        if (credentials?.data?.connectionString) {
            connectionString = credentials.data.connectionString;
        }

        if (!connectionString) {
            throw new Error('Postgres connection string is required');
        }

        if (!Pool) {
            try {
                const pg = require('pg');
                Pool = pg.Pool;
            } catch (e) {
                throw new Error('pg module is not installed. Please install it with: npm install pg');
            }
        }

        // Process query and parameters
        const processedQuery = this.processTemplate(this.query, inputs, context);
        const processedParams = Array.isArray(this.parameters)
            ? this.parameters.map(p => this.processTemplate(p, inputs, context))
            : [];

        // Use a temporary pool for standalone execution
        // In a production env, you might want to manage a shared pool
        const pool = new Pool({
            connectionString,
            connectionTimeoutMillis: 5000,
        });

        try {
            const client = await pool.connect();

            try {
                const result = await client.query(processedQuery, processedParams);

                this.queriesCount++;
                this.queriesSuccessful++;

                return {
                    success: true,
                    command: result.command,
                    rowCount: result.rowCount,
                    rows: result.rows,
                    fields: result.fields?.map(f => f.name),
                };
            } finally {
                client.release();
                await pool.end(); // Close pool to prevent hanging
            }

        } catch (error) {
            this.queriesCount++;
            this.queriesFailed++;
            this.logger.error('Postgres query failed', error);
            throw new Error(`Postgres query failed: ${error.message}`);
        }
    }

    getNodeMetadata() {
        return {
            ...super.getNodeMetadata(),
            name: 'PostgreSQL',
            description: 'Execute SQL queries',
            icon: '🐘',
            color: '#336791',
            category: 'actions',
            outputs: [
                { id: 'success', name: 'Success', type: 'object' },
                { id: 'error', name: 'Error', type: 'error' },
            ],
            configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'postgres',
          label: 'Connect Credential',
          description: 'Select your saved postgres credential',
          required: false
        },
                connectionString: {
                    type: 'password',
                    label: 'Connection String',
                    required: true,
                    placeholder: 'postgresql://user:password@localhost:5432/mydb',
                },
                operation: {
                    type: 'select',
                    label: 'Operation',
                    options: [
                        { value: 'executeQuery', label: 'Execute Query' },
                    ],
                    default: 'executeQuery',
                },
                query: {
                    type: 'code',
                    label: 'SQL Query',
                    required: true,
                    placeholder: 'SELECT * FROM users WHERE id = $1',
                    description: 'Use $1, $2 for parameters',
                },
                parameters: {
                    type: 'json',
                    label: 'Parameters',
                    description: 'JSON array of parameter values',
                    placeholder: '[123, "active"]',
                },
            },
        };
    }
}

module.exports = PostgresNode;
