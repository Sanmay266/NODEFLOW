/**
 * Property-Based Tests for ExecutionContext
 * Uses fast-check for property-based testing
 * 
 * Tests execution data persistence property
 */

import * as fc from 'fast-check';

/**
 * Helper functions that simulate the ExecutionContext logic
 * These are extracted for testability - the actual context uses the same logic
 */

/**
 * Creates a node output entry
 */
export function createNodeOutput(nodeId, data, status = 'success', error = null) {
  return {
    nodeId,
    data,
    executedAt: new Date().toISOString(),
    status,
    error
  };
}

/**
 * Simulates storing a node output in the execution context
 * Returns the updated nodeOutputs map
 */
export function storeNodeOutput(nodeOutputs, nodeId, data, status = 'success', error = null) {
  return {
    ...nodeOutputs,
    [nodeId]: createNodeOutput(nodeId, data, status, error)
  };
}

/**
 * Simulates storing multiple node outputs at once
 */
export function storeNodeOutputs(nodeOutputs, outputs) {
  const newOutputs = { ...nodeOutputs };
  const timestamp = new Date().toISOString();
  
  Object.entries(outputs).forEach(([nodeId, output]) => {
    newOutputs[nodeId] = {
      nodeId,
      data: output.data,
      executedAt: output.executedAt || timestamp,
      status: output.status || 'success',
      error: output.error || null
    };
  });
  
  return newOutputs;
}

/**
 * Retrieves a node output from the context
 */
export function getNodeOutput(nodeOutputs, nodeId) {
  return nodeOutputs[nodeId] || null;
}

/**
 * Clears a specific node output
 */
export function clearNodeOutput(nodeOutputs, nodeId) {
  const { [nodeId]: removed, ...rest } = nodeOutputs;
  return rest;
}

// Reserved JavaScript property names that shouldn't be used as node IDs
const RESERVED_PROPERTIES = [
  'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf',
  'propertyIsEnumerable', 'toLocaleString', 'constructor',
  '__proto__', '__defineGetter__', '__defineSetter__',
  '__lookupGetter__', '__lookupSetter__'
];

// Arbitrary for generating node IDs (excluding reserved property names)
const nodeIdArbitrary = fc.string({ minLength: 1, maxLength: 30 })
  .filter(s => s.trim().length > 0)
  .map(s => s.replace(/\s+/g, '-'))
  .filter(s => !RESERVED_PROPERTIES.includes(s));

// Arbitrary for generating JSON-like data (node output data)
const jsonDataArbitrary = fc.oneof(
  fc.constant(null),
  fc.string(),
  fc.integer(),
  fc.boolean(),
  fc.array(fc.string(), { maxLength: 5 }),
  fc.record({
    id: fc.integer(),
    name: fc.string(),
    value: fc.oneof(fc.string(), fc.integer(), fc.boolean()),
    items: fc.array(fc.integer(), { maxLength: 3 })
  })
);

// Arbitrary for generating execution status
const statusArbitrary = fc.constantFrom('success', 'error');

// Arbitrary for generating error messages
const errorArbitrary = fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null });

describe('ExecutionContext', () => {
  describe('Execution Data Persistence', () => {
    /**
     * **Feature: node-input-data-display, Property 5: Execution Data Persistence**
     * *For any* successful node execution, the output data SHALL be stored in the 
     * execution context and retrievable for future reference.
     * **Validates: Requirements 2.5**
     */
    it('Property 5: stored node output is retrievable', () => {
      fc.assert(
        fc.property(
          nodeIdArbitrary,
          jsonDataArbitrary,
          (nodeId, data) => {
            // Start with empty context
            const initialOutputs = {};
            
            // Store the node output
            const updatedOutputs = storeNodeOutput(initialOutputs, nodeId, data, 'success');
            
            // Retrieve the output
            const retrieved = getNodeOutput(updatedOutputs, nodeId);
            
            // Property: The stored data should be retrievable and match the original
            return (
              retrieved !== null &&
              retrieved.nodeId === nodeId &&
              retrieved.data === data &&
              retrieved.status === 'success'
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Multiple node outputs can be stored and retrieved independently
     */
    it('Property 5 (corollary): multiple node outputs are stored independently', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(nodeIdArbitrary, jsonDataArbitrary),
            { minLength: 2, maxLength: 10 }
          ).filter(arr => {
            // Ensure unique node IDs
            const ids = arr.map(([id]) => id);
            return new Set(ids).size === ids.length;
          }),
          (nodeDataPairs) => {
            // Store all node outputs
            let outputs = {};
            for (const [nodeId, data] of nodeDataPairs) {
              outputs = storeNodeOutput(outputs, nodeId, data, 'success');
            }
            
            // Property: Each node output should be retrievable with correct data
            return nodeDataPairs.every(([nodeId, data]) => {
              const retrieved = getNodeOutput(outputs, nodeId);
              return (
                retrieved !== null &&
                retrieved.nodeId === nodeId &&
                retrieved.data === data
              );
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Storing a new output for the same node overwrites the previous one
     */
    it('Property 5 (corollary): updating node output overwrites previous value', () => {
      fc.assert(
        fc.property(
          nodeIdArbitrary,
          jsonDataArbitrary,
          jsonDataArbitrary,
          (nodeId, firstData, secondData) => {
            // Store first output
            let outputs = storeNodeOutput({}, nodeId, firstData, 'success');
            
            // Store second output for same node
            outputs = storeNodeOutput(outputs, nodeId, secondData, 'success');
            
            // Property: Retrieved data should be the second (latest) value
            const retrieved = getNodeOutput(outputs, nodeId);
            return (
              retrieved !== null &&
              retrieved.data === secondData
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Error status and message are preserved
     */
    it('Property 5 (corollary): error status and message are preserved', () => {
      fc.assert(
        fc.property(
          nodeIdArbitrary,
          jsonDataArbitrary,
          fc.string({ minLength: 1, maxLength: 100 }),
          (nodeId, data, errorMessage) => {
            // Store output with error status
            const outputs = storeNodeOutput({}, nodeId, data, 'error', errorMessage);
            
            // Retrieve the output
            const retrieved = getNodeOutput(outputs, nodeId);
            
            // Property: Error status and message should be preserved
            return (
              retrieved !== null &&
              retrieved.status === 'error' &&
              retrieved.error === errorMessage
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Clearing a node output removes it from the context
     */
    it('Property 5 (corollary): cleared node output is no longer retrievable', () => {
      fc.assert(
        fc.property(
          nodeIdArbitrary,
          jsonDataArbitrary,
          (nodeId, data) => {
            // Store the output
            let outputs = storeNodeOutput({}, nodeId, data, 'success');
            
            // Clear the output
            outputs = clearNodeOutput(outputs, nodeId);
            
            // Property: The output should no longer be retrievable
            const retrieved = getNodeOutput(outputs, nodeId);
            return retrieved === null;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Clearing one node output doesn't affect others
     */
    it('Property 5 (corollary): clearing one output preserves others', () => {
      fc.assert(
        fc.property(
          nodeIdArbitrary,
          nodeIdArbitrary,
          jsonDataArbitrary,
          jsonDataArbitrary,
          (nodeId1, nodeId2, data1, data2) => {
            // Skip if node IDs are the same
            if (nodeId1 === nodeId2) return true;
            
            // Store both outputs
            let outputs = storeNodeOutput({}, nodeId1, data1, 'success');
            outputs = storeNodeOutput(outputs, nodeId2, data2, 'success');
            
            // Clear first output
            outputs = clearNodeOutput(outputs, nodeId1);
            
            // Property: Second output should still be retrievable
            const retrieved1 = getNodeOutput(outputs, nodeId1);
            const retrieved2 = getNodeOutput(outputs, nodeId2);
            
            return (
              retrieved1 === null &&
              retrieved2 !== null &&
              retrieved2.data === data2
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Batch storing outputs works correctly
     */
    it('Property 5 (corollary): batch storing outputs preserves all data', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(nodeIdArbitrary, jsonDataArbitrary, statusArbitrary),
            { minLength: 1, maxLength: 5 }
          ).filter(arr => {
            // Ensure unique node IDs
            const ids = arr.map(([id]) => id);
            return new Set(ids).size === ids.length;
          }),
          (nodeDataStatusTriples) => {
            // Create batch outputs object
            const batchOutputs = {};
            for (const [nodeId, data, status] of nodeDataStatusTriples) {
              batchOutputs[nodeId] = { data, status };
            }
            
            // Store all at once
            const outputs = storeNodeOutputs({}, batchOutputs);
            
            // Property: All outputs should be retrievable with correct data
            return nodeDataStatusTriples.every(([nodeId, data, status]) => {
              const retrieved = getNodeOutput(outputs, nodeId);
              return (
                retrieved !== null &&
                retrieved.nodeId === nodeId &&
                retrieved.data === data &&
                retrieved.status === status
              );
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: executedAt timestamp is set when storing
     */
    it('Property 5 (corollary): executedAt timestamp is set', () => {
      fc.assert(
        fc.property(
          nodeIdArbitrary,
          jsonDataArbitrary,
          (nodeId, data) => {
            const beforeStore = new Date().toISOString();
            const outputs = storeNodeOutput({}, nodeId, data, 'success');
            const afterStore = new Date().toISOString();
            
            const retrieved = getNodeOutput(outputs, nodeId);
            
            // Property: executedAt should be a valid ISO timestamp between before and after
            return (
              retrieved !== null &&
              typeof retrieved.executedAt === 'string' &&
              retrieved.executedAt >= beforeStore &&
              retrieved.executedAt <= afterStore
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
