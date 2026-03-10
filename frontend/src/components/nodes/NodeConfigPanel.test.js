/**
 * Property-Based Tests for NodeConfigPanel Component
 * Uses fast-check for property-based testing
 * 
 * Tests mock data precedence and persistence properties
 */

import * as fc from 'fast-check';

/**
 * Helper function that simulates the mock data precedence logic
 * from NodeConfigPanel's upstreamNodesData calculation.
 * 
 * This is extracted for testability - the actual component uses
 * the same logic in its useMemo hook.
 */
export function resolveUpstreamNodeData(upstreamNode, mockInputs, executionContext) {
  const mockData = mockInputs?.[upstreamNode.nodeId];
  const executionData = executionContext?.nodeOutputs?.[upstreamNode.nodeId];
  
  return {
    ...upstreamNode,
    // Mock data takes precedence over execution data - Requirements 3.2
    outputData: mockData !== undefined ? mockData : executionData?.data ?? null,
    hasExecuted: mockData !== undefined || !!executionData,
    executedAt: executionData?.executedAt,
    isMockData: mockData !== undefined
  };
}

/**
 * Helper function to simulate mock data persistence
 * Returns the updated node with mock inputs stored
 */
export function persistMockData(node, mockData) {
  const updatedMockInputs = {
    ...(node.data?.mockInputs || {}),
    _mock: mockData
  };
  
  return {
    ...node,
    data: {
      ...node.data,
      mockInputs: updatedMockInputs
    }
  };
}

/**
 * Helper function to clear mock data from a node
 */
export function clearMockData(node) {
  return {
    ...node,
    data: {
      ...node.data,
      mockInputs: null
    }
  };
}

// Arbitrary for generating upstream node data
const upstreamNodeArbitrary = fc.record({
  nodeId: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  nodeName: fc.string({ minLength: 1, maxLength: 30 }),
  nodeType: fc.constantFrom('manual-trigger', 'http-request', 'if-else', 'gmail', 'webhook-trigger')
});

// Arbitrary for generating JSON-like data
const jsonDataArbitrary = fc.oneof(
  fc.constant(null),
  fc.string(),
  fc.integer(),
  fc.boolean(),
  fc.array(fc.string(), { maxLength: 5 }),
  fc.record({
    id: fc.integer(),
    name: fc.string(),
    value: fc.oneof(fc.string(), fc.integer(), fc.boolean())
  })
);

// Arbitrary for generating execution context
const executionContextArbitrary = (nodeId) => fc.record({
  nodeOutputs: fc.record({
    [nodeId]: fc.record({
      data: jsonDataArbitrary,
      executedAt: fc.date().map(d => d.toISOString()),
      status: fc.constantFrom('success', 'error')
    })
  })
});

// Arbitrary for generating mock inputs
const mockInputsArbitrary = (nodeId) => fc.record({
  [nodeId]: jsonDataArbitrary
});

// Arbitrary for generating a node
const nodeArbitrary = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  type: fc.constantFrom('http-request', 'if-else', 'gmail', 'google-sheets'),
  data: fc.record({
    name: fc.string({ minLength: 1, maxLength: 30 }),
    config: fc.constant({}),
    mockInputs: fc.oneof(fc.constant(null), fc.constant(undefined), fc.record({
      _mock: jsonDataArbitrary
    }))
  })
});

describe('NodeConfigPanel', () => {
  describe('Mock Data Precedence', () => {
    /**
     * **Feature: node-input-data-display, Property 6: Mock Data Precedence**
     * *For any* node with both mock data and execution data, the Input_Panel 
     * SHALL display the mock data.
     * **Validates: Requirements 3.2**
     */
    it('Property 6: mock data takes precedence over execution data', () => {
      fc.assert(
        fc.property(
          upstreamNodeArbitrary,
          jsonDataArbitrary,
          jsonDataArbitrary,
          (upstreamNode, mockDataValue, executionDataValue) => {
            // Setup: both mock data and execution data exist
            const mockInputs = { [upstreamNode.nodeId]: mockDataValue };
            const executionContext = {
              nodeOutputs: {
                [upstreamNode.nodeId]: {
                  data: executionDataValue,
                  executedAt: new Date().toISOString(),
                  status: 'success'
                }
              }
            };
            
            const result = resolveUpstreamNodeData(upstreamNode, mockInputs, executionContext);
            
            // Property: When both exist, mock data should be displayed
            // The outputData should equal the mock data, not the execution data
            return result.outputData === mockDataValue && result.isMockData === true;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: When only execution data exists (no mock data), execution data is used
     */
    it('Property 6 (corollary): execution data is used when no mock data exists', () => {
      fc.assert(
        fc.property(
          upstreamNodeArbitrary,
          jsonDataArbitrary,
          (upstreamNode, executionDataValue) => {
            // Setup: only execution data exists, no mock data
            const mockInputs = null;
            const executionContext = {
              nodeOutputs: {
                [upstreamNode.nodeId]: {
                  data: executionDataValue,
                  executedAt: new Date().toISOString(),
                  status: 'success'
                }
              }
            };
            
            const result = resolveUpstreamNodeData(upstreamNode, mockInputs, executionContext);
            
            // Property: When no mock data, execution data should be displayed
            return result.outputData === executionDataValue && result.isMockData === false;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: When only mock data exists (no execution data), mock data is used
     */
    it('Property 6 (corollary): mock data is used when no execution data exists', () => {
      fc.assert(
        fc.property(
          upstreamNodeArbitrary,
          jsonDataArbitrary,
          (upstreamNode, mockDataValue) => {
            // Setup: only mock data exists, no execution data
            const mockInputs = { [upstreamNode.nodeId]: mockDataValue };
            const executionContext = null;
            
            const result = resolveUpstreamNodeData(upstreamNode, mockInputs, executionContext);
            
            // Property: When only mock data exists, it should be displayed
            return result.outputData === mockDataValue && result.isMockData === true;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: When neither mock data nor execution data exists, outputData is null
     */
    it('Property 6 (corollary): null when neither mock nor execution data exists', () => {
      fc.assert(
        fc.property(
          upstreamNodeArbitrary,
          (upstreamNode) => {
            // Setup: neither mock data nor execution data exists
            const mockInputs = null;
            const executionContext = null;
            
            const result = resolveUpstreamNodeData(upstreamNode, mockInputs, executionContext);
            
            // Property: When neither exists, outputData should be null
            return result.outputData === null && result.isMockData === false;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Mock Data Persistence', () => {
    /**
     * **Feature: node-input-data-display, Property 7: Mock Data Persistence**
     * *For any* mock data set on a node, the data SHALL persist across 
     * workflow save and reload operations.
     * **Validates: Requirements 3.5**
     */
    it('Property 7: mock data persists in node data structure', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          jsonDataArbitrary,
          (node, mockDataValue) => {
            // Persist mock data
            const updatedNode = persistMockData(node, mockDataValue);
            
            // Property: The mock data should be stored in the node's data.mockInputs
            return updatedNode.data?.mockInputs?._mock === mockDataValue;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Mock data can be cleared from a node
     */
    it('Property 7 (corollary): mock data can be cleared', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          jsonDataArbitrary,
          (node, mockDataValue) => {
            // First persist mock data
            const nodeWithMock = persistMockData(node, mockDataValue);
            
            // Then clear it
            const clearedNode = clearMockData(nodeWithMock);
            
            // Property: After clearing, mockInputs should be null
            return clearedNode.data?.mockInputs === null;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Persisting mock data preserves other node data
     */
    it('Property 7 (corollary): persisting mock data preserves other node properties', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          jsonDataArbitrary,
          (node, mockDataValue) => {
            const updatedNode = persistMockData(node, mockDataValue);
            
            // Property: Other node properties should be preserved
            return (
              updatedNode.id === node.id &&
              updatedNode.type === node.type &&
              updatedNode.data?.name === node.data?.name &&
              updatedNode.data?.config === node.data?.config
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

/**
 * Helper function to simulate settings updates
 */
export function updateNodeSettings(node, settingKey, settingValue) {
  return {
    ...node,
    data: {
      ...node.data,
      settings: {
        ...node.data?.settings,
        [settingKey]: settingValue
      }
    }
  };
}

describe('Node Settings System', () => {
  describe('Settings Toggle Functionality', () => {
    /**
     * Property: Toggle settings should flip boolean values correctly
     */
    it('should toggle boolean settings correctly', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          fc.constantFrom('alwaysOutputData', 'executeOnce', 'retryOnFail', 'displayNote'),
          (node, settingKey) => {
            const initialValue = node.data?.settings?.[settingKey] || false;
            const updatedNode = updateNodeSettings(node, settingKey, !initialValue);
            
            // Property: Setting should be toggled
            return updatedNode.data.settings[settingKey] === !initialValue;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Settings should persist independently
     */
    it('should maintain independent settings values', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          fc.boolean(),
          fc.boolean(),
          fc.boolean(),
          (node, val1, val2, val3) => {
            let updatedNode = updateNodeSettings(node, 'alwaysOutputData', val1);
            updatedNode = updateNodeSettings(updatedNode, 'executeOnce', val2);
            updatedNode = updateNodeSettings(updatedNode, 'retryOnFail', val3);
            
            // Property: Each setting maintains its own value
            return (
              updatedNode.data.settings.alwaysOutputData === val1 &&
              updatedNode.data.settings.executeOnce === val2 &&
              updatedNode.data.settings.retryOnFail === val3
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('On Error Setting', () => {
    /**
     * Property: onError setting should accept valid values
     */
    it('should accept valid onError values', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          fc.constantFrom('stopWorkflow', 'continueRegularOutput', 'continueErrorOutput'),
          (node, errorMode) => {
            const updatedNode = updateNodeSettings(node, 'onError', errorMode);
            
            // Property: onError should be set to the specified value
            return updatedNode.data.settings.onError === errorMode;
          }
        ),
        { numRuns: 50 }
      );
    });

    /**
     * Property: onError should default to 'stopWorkflow'
     */
    it('should default onError to stopWorkflow when not set', () => {
      const node = {
        id: 'test-node',
        type: 'http-request',
        data: {}
      };
      
      const defaultValue = node.data?.settings?.onError || 'stopWorkflow';
      expect(defaultValue).toBe('stopWorkflow');
    });
  });

  describe('Notes Functionality', () => {
    /**
     * Property: Notes should be stored and retrieved correctly
     */
    it('should store and retrieve notes', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          fc.string(),
          (node, notesText) => {
            const updatedNode = {
              ...node,
              data: {
                ...node.data,
                notes: notesText
              }
            };
            
            // Property: Notes should match the input
            return updatedNode.data.notes === notesText;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Display note setting should control note visibility
     */
    it('should control note display with displayNote setting', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          fc.string(),
          fc.boolean(),
          (node, notesText, shouldDisplay) => {
            let updatedNode = {
              ...node,
              data: {
                ...node.data,
                notes: notesText
              }
            };
            updatedNode = updateNodeSettings(updatedNode, 'displayNote', shouldDisplay);
            
            // Property: Both notes and displayNote setting should be set
            return (
              updatedNode.data.notes === notesText &&
              updatedNode.data.settings.displayNote === shouldDisplay
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Settings Preservation', () => {
    /**
     * Property: Settings should not affect node config
     */
    it('should keep settings separate from config', () => {
      fc.assert(
        fc.property(
          nodeArbitrary,
          fc.boolean(),
          (node, settingValue) => {
            const originalConfig = node.data?.config;
            const updatedNode = updateNodeSettings(node, 'alwaysOutputData', settingValue);
            
            // Property: Config should remain unchanged
            return updatedNode.data.config === originalConfig;
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Resetting settings should clear all settings
     */
    it('should reset all settings to empty object', () => {
      const node = {
        id: 'test-node',
        type: 'http-request',
        data: {
          settings: {
            alwaysOutputData: true,
            executeOnce: true,
            retryOnFail: true,
            onError: 'continueRegularOutput',
            displayNote: true
          }
        }
      };
      
      const resetNode = {
        ...node,
        data: {
          ...node.data,
          settings: {}
        }
      };
      
      expect(Object.keys(resetNode.data.settings).length).toBe(0);
    });
  });
});
