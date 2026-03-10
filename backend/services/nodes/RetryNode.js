/**
 * Retry Node
 * Implements a loop/retry pattern for error handling
 */

const ProcessorNode = require('../ProcessorNode');

class RetryNode extends ProcessorNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
        this.maxRetries = config.maxRetries || 3;
        this.strategy = config.strategy || 'linear'; // linear, exponential, constant
        this.delay = config.delay || 1000;
    }

    async performExecution(inputs, context) {
        const inputData = this.sanitizeInput(inputs);

        // We need to track retries.
        // In a stateless run, we rely on the data passed through the loop to carry the retry count.
        // Or we use internal state if the engine preserves node instances (DataFlowEngine uses NodePool, so persistence isn't guaranteed across widely spaced runs unless state is passed).
        //
        // Best practice for loop/retry nodes in dataframes:
        // Look for a specific field in the input data, e.g., `_retryCount`.
        // If not present, initialize to 0.

        let currentRetryCount = 0;

        // Check if input has retry metadata
        if (inputData && typeof inputData === 'object') {
            if (inputData._retryCount !== undefined) {
                currentRetryCount = inputData._retryCount;
            } else if (inputData.json && inputData.json._retryCount !== undefined) {
                currentRetryCount = inputData.json._retryCount;
            }
        }

        this.logger.log(`Retry check: ${currentRetryCount} / ${this.maxRetries}`);

        if (currentRetryCount < this.maxRetries) {
            // Calculate delay for next retry
            let nextDelay = this.delay;
            if (this.strategy === 'exponential') {
                nextDelay = this.delay * Math.pow(2, currentRetryCount);
            } else if (this.strategy === 'linear') {
                nextDelay = this.delay * (currentRetryCount + 1);
            }

            this.logger.log(`Retrying... (Attempt ${currentRetryCount + 1})`, { nextDelay });

            // Inject wait logic? 
            // Since this is a simple processor node, it doesn't block. 
            // The user typically connects "Retry" output to a "Wait" node or directly back to the action.
            // We'll output the updated metadata.

            const outputData = {
                ...inputData,
                _retryCount: currentRetryCount + 1,
                _shouldRetry: true,
                _retryDelay: nextDelay,
            };

            return {
                retry: outputData,
            };
        } else {
            // Exhausted retries
            this.logger.log(`Retry limit exhausted (${this.maxRetries})`);

            const outputData = {
                ...inputData,
                _retryCount: currentRetryCount,
                _shouldRetry: false,
                _retryError: 'Max retries exceeded',
            };

            return {
                exhausted: outputData,
            };
        }
    }

    getNodeMetadata() {
        return {
            ...super.getNodeMetadata(),
            name: 'Retry',
            description: 'Manage retries for failing flows',
            icon: '🔄',
            color: '#F59E0B', // Amber
            category: 'flow-control',
            configSchema: {
                maxRetries: {
                    type: 'number',
                    label: 'Max Retries',
                    default: 3,
                    min: 1,
                    max: 20,
                },
                strategy: {
                    type: 'select',
                    label: 'Backoff Strategy',
                    options: [
                        { value: 'constant', label: 'Constant' },
                        { value: 'linear', label: 'Linear' },
                        { value: 'exponential', label: 'Exponential' },
                    ],
                    default: 'linear',
                },
                delay: {
                    type: 'number',
                    label: 'Base Delay (ms)',
                    default: 1000,
                    min: 0,
                },
            },
            inputs: [
                {
                    id: 'input',
                    name: 'Input',
                    type: 'any',
                    required: true,
                },
            ],
            outputs: [
                {
                    id: 'retry',
                    name: 'Retry',
                    type: 'any',
                    description: 'Connect this back to the start of the failing chain',
                },
                {
                    id: 'exhausted',
                    name: 'Give Up',
                    type: 'any',
                    description: 'Connect this to error handling or end of flow',
                },
            ],
        };
    }

    validateConfig(config) {
        // Validate maxRetries
        if (config.maxRetries !== undefined) {
            if (typeof config.maxRetries !== 'number' || isNaN(config.maxRetries)) {
                throw new Error('maxRetries must be a valid number');
            }
            if (config.maxRetries < 1) {
                throw new Error('maxRetries must be at least 1');
            }
            if (config.maxRetries > 20) {
                throw new Error('maxRetries cannot exceed 20');
            }
        }

        // Validate strategy
        const validStrategies = ['constant', 'linear', 'exponential'];
        if (config.strategy && !validStrategies.includes(config.strategy)) {
            throw new Error(`Invalid strategy: ${config.strategy}. Must be one of: ${validStrategies.join(', ')}`);
        }

        // Validate delay
        if (config.delay !== undefined) {
            if (typeof config.delay !== 'number' || isNaN(config.delay)) {
                throw new Error('delay must be a valid number');
            }
            if (config.delay < 0) {
                throw new Error('delay cannot be negative');
            }
            if (config.delay > 300000) { // 5 minutes max
                throw new Error('delay cannot exceed 300000ms (5 minutes)');
            }
        }

        return super.validateConfig(config);
    }
}

module.exports = RetryNode;
