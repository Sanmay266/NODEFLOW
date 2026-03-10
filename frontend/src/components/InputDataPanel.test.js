/**
 * Property-Based Tests for InputDataPanel Component
 * Uses fast-check for property-based testing
 */

import * as fc from 'fast-check';
import { isTriggerNode } from './InputDataPanel';

// Arbitrary for generating upstream node data
const upstreamNodeArbitrary = fc.record({
  nodeId: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  nodeName: fc.string({ minLength: 1, maxLength: 30 }),
  nodeType: fc.constantFrom('manual-trigger', 'http-request', 'if-else', 'gmail', 'webhook-trigger'),
  outputData: fc.oneof(
    fc.constant(null),
    fc.constant(undefined),
    fc.jsonValue()
  ),
  hasExecuted: fc.boolean()
});

// Arbitrary for generating arrays of upstream nodes
const upstreamNodesArrayArbitrary = fc.array(upstreamNodeArbitrary, { minLength: 0, maxLength: 10 });

describe('InputDataPanel', () => {
  describe('isTriggerNode', () => {
    /**
     * **Feature: node-input-data-display, Property 13: Trigger Node Detection**
     * *For any* trigger node (node with no upstream connections), the Input_Panel 
     * SHALL display trigger-specific information instead of upstream data.
     * **Validates: Requirements 1.6**
     */
    it('Property 13: correctly identifies trigger nodes (empty or no upstream connections)', () => {
      fc.assert(
        fc.property(upstreamNodesArrayArbitrary, (upstreamNodes) => {
          const result = isTriggerNode(upstreamNodes);
          
          // Property: isTriggerNode returns true if and only if 
          // upstreamNodes is empty, null, undefined, or not an array
          const expectedIsTrigger = !Array.isArray(upstreamNodes) || upstreamNodes.length === 0;
          
          return result === expectedIsTrigger;
        }),
        { numRuns: 100 }
      );
    });

    it('returns true for empty array', () => {
      expect(isTriggerNode([])).toBe(true);
    });

    it('returns true for null', () => {
      expect(isTriggerNode(null)).toBe(true);
    });

    it('returns true for undefined', () => {
      expect(isTriggerNode(undefined)).toBe(true);
    });

    it('returns false for non-empty array', () => {
      const upstreamNodes = [
        { nodeId: 'node-1', nodeName: 'Test Node', nodeType: 'http-request', outputData: null, hasExecuted: false }
      ];
      expect(isTriggerNode(upstreamNodes)).toBe(false);
    });

    it('returns false for array with multiple nodes', () => {
      const upstreamNodes = [
        { nodeId: 'node-1', nodeName: 'Node 1', nodeType: 'http-request', outputData: null, hasExecuted: false },
        { nodeId: 'node-2', nodeName: 'Node 2', nodeType: 'gmail', outputData: { data: 'test' }, hasExecuted: true }
      ];
      expect(isTriggerNode(upstreamNodes)).toBe(false);
    });

    /**
     * Property: For any non-empty array of upstream nodes, isTriggerNode returns false
     */
    it('Property: returns false for any non-empty upstream nodes array', () => {
      fc.assert(
        fc.property(
          fc.array(upstreamNodeArbitrary, { minLength: 1, maxLength: 10 }),
          (upstreamNodes) => {
            return isTriggerNode(upstreamNodes) === false;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
