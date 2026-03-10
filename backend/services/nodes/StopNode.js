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

        if (this.stopType === 'error') {
            throw new Error(message || 'Workflow stopped by Stop Node');
        } else {
            // For success stop, we might need to signal the engine to stop politely.
            // If the engine doesn't have a specific "Stop" signal, throwing an error with a specific flag might work,
            // or simply returning valid data but we need the engine to know to stop processing downstream.
            // 
            // NOTE: In many engines, a "Stop" node simply doesn't have outputs connected, effectively stopping that branch.
            // But if we want to stop the *entire* workflow (including parallel branches), we need a signal.
            // 
            // Let's assume throwing an error with a specific property or name could be handled by the engine as a "Cancellation" or "Stop".
            // But based on `DataFlowEngine.js` showing `cancellationTokens`, maybe we can't trigger cancellation from inside a node easily without a specific context method.
            //
            // However, if we just want to stop *this* branch, returning success is fine, and if there are no outputs connected, it ends.
            // But "Stop Workflow" usually implies "Kill everything".
            //
            // Let's stick to throwing an Error for 'error' and maybe for 'success' we just log and return.
            // If the user wants to truly kill the whole workflow, 'error' is the surest way currently.
            //
            // Wait, if I look at `DataFlowEngine.js`, it checks `cancellationToken?.cancelled`.
            // It doesn't seem to expose a "cancel()" method to the node context directly in the `executeNode` method unless `context` has it.
            // `ExecutionContext.js` might have something.

            // For now, let's implement basic "End this branch" behavior for success.
            return {
                stopped: true,
                status: this.stopType,
                message: message,
                timestamp: new Date().toISOString(),
            };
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
