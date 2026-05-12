/**
 * Stop Node
 * Stops the workflow execution immediately
 */

const ActionNode = require('../ActionNode');

class StopNode extends ActionNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
        this.stopType = config.stopType || 'success'; // 'success' or 'error'
        this.message = config.message || 'Workflow stopped by Stop Node';
    }

    async performExecution(inputs, context) {
        const inputData = this.extractInputData(inputs);
        const message = this.processTemplate(this.message, inputs, context);

        this.logger.log(`Stopping workflow execution: ${this.stopType}`, { message });

        // The logic to actually stop the workflow depends on the engine catching a specific error type or signal
        // For now, we'll throw a specific error type that the engine should handle, 
        // or return a special status if the engine supports it.

        // Since we don't have a "StopSignal" class visible here, check if we can return a specific structure
        // Looking at DataFlowEngine.js, it handles errors.

        const stopData = {
            stopped: true,
            status: this.stopType,
            message,
            timestamp: new Date().toISOString(),
        };

        if (this.stopType === 'error') {
            throw new Error(message || 'Workflow stopped by Stop Node');
        } else {
            // Throw a stop signal that DataFlowEngine recognises as a clean,
            // successful workflow termination (not a failure).
            const stopSignal = new Error(message || 'Workflow stopped by Stop Node');
            stopSignal.isWorkflowStopSignal = true;
            stopSignal.stopData = stopData;
            throw stopSignal;
        }
    }

    getNodeMetadata() {
        return {
            ...super.getNodeMetadata(),
            name: 'Stop',
            description: 'Stop workflow execution',
            icon: '🛑',
            color: '#EE4B2B', // Red
            category: 'flow-control',
            configSchema: {
                stopType: {
                    type: 'select',
                    label: 'Stop Type',
                    options: [
                        { value: 'success', label: 'Success (Stop Branch)' },
                        { value: 'error', label: 'Error (Fail Workflow)' },
                    ],
                    default: 'success',
                    description: 'Success stops this branch. Error fails the entire workflow.',
                },
                message: {
                    type: 'textarea',
                    label: 'Message',
                    placeholder: 'Reason for stopping...',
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
            outputs: [], // No outputs for a stop node
        };
    }

    validateConfig(config) {
        // Validate stopType
        const validStopTypes = ['success', 'error'];
        if (config.stopType && !validStopTypes.includes(config.stopType)) {
            throw new Error(`Invalid stopType: ${config.stopType}. Must be one of: ${validStopTypes.join(', ')}`);
        }

        // Validate message
        if (config.message !== undefined) {
            if (typeof config.message !== 'string') {
                throw new Error('Message must be a string');
            }
            if (config.message.length > 1000) {
                throw new Error('Message cannot exceed 1000 characters');
            }
        }

        return super.validateConfig(config);
    }
}

module.exports = StopNode;
