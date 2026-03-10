/**
 * Property-Based Tests for Workflow Graph Utilities
 * Uses fast-check for property-based testing
 */

import * as fc from 'fast-check';
import { getUpstreamNodes, getTopologicalOrder } from './workflowGraph';

// Arbitrary for generating workflow nodes
const nodeArbitrary = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
  type: fc.constantFrom('manual-trigger', 'http-request', 'if-else', 'gmail', 'webhook-trigger'),
  data: fc.record({
    name: fc.string({ minLength: 1, maxLength: 30 })
  })
});

// Generate a valid DAG (no cycles) with connections
const workflowArbitrary = fc.integer({ min: 1, max: 10 }).chain(nodeCount => {
  // Generate unique node IDs
  return fc.array(
    fc.string({ minLength: 1, maxLength: 15 }).filter(s => /^[a-zA-Z]/.test(s)),
    { minLength: nodeCount, maxLength: nodeCount }
  ).chain(ids => {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length < 2) {
      // Need at least 2 nodes for meaningful tests
      return fc.constant({
        nodes: [
          { id: 'node-1', type: 'manual-trigger', data: { name: 'Node 1' } },
          { id: 'node-2', type: 'http-request', data: { name: 'Node 2' } }
        ],
        connections: [{ id: 'e1', source: 'node-1', target: 'node-2' }]
      });
    }

    const nodes = uniqueIds.map((id, idx) => ({
      id,
      type: idx === 0 ? 'manual-trigger' : 'http-request',
      data: { name: `Node ${idx + 1}` }
    }));

    // Generate DAG connections (only forward edges to avoid cycles)
    return fc.array(
      fc.tuple(
        fc.integer({ min: 0, max: uniqueIds.length - 2 }),
        fc.integer({ min: 1, max: uniqueIds.length - 1 })
      ).filter(([from, to]) => from < to),
      { minLength: 0, maxLength: uniqueIds.length * 2 }
    ).map(edgePairs => {
      const connections = edgePairs
        .filter(([from, to]) => from < to && from < uniqueIds.length && to < uniqueIds.length)
        .map(([from, to], idx) => ({
          id: `edge-${idx}`,
          source: uniqueIds[from],
          target: uniqueIds[to]
        }));
      
      return { nodes, connections };
    });
  });
});

describe('workflowGraph utilities', () => {
  describe('getUpstreamNodes', () => {
    /**
     * **Feature: node-input-data-display, Property 1: Upstream Node Completeness**
     * *For any* node with N upstream connections, the Input_Panel SHALL display 
     * exactly N upstream node sections (no more, no less).
     * **Validates: Requirements 1.1, 1.2**
     */
    it('Property 1: returns exactly the number of upstream connections for any node', () => {
      fc.assert(
        fc.property(workflowArbitrary, ({ nodes, connections }) => {
          // Pick a random target node (not the first one, which is typically a trigger)
          if (nodes.length < 2) return true;
          
          const targetNode = nodes[nodes.length - 1];
          const targetId = targetNode.id;
          
          // Count actual upstream connections to this node
          const expectedUpstreamCount = connections.filter(c => c.target === targetId).length;
          
          // Get upstream nodes using our function
          const upstreamNodes = getUpstreamNodes(targetId, nodes, connections);
          
          // Property: count must match exactly
          return upstreamNodes.length === expectedUpstreamCount;
        }),
        { numRuns: 100 }
      );
    });

    it('returns empty array for trigger nodes (no upstream connections)', () => {
      const nodes = [
        { id: 'trigger-1', type: 'manual-trigger', data: { name: 'Manual Trigger' } },
        { id: 'action-1', type: 'http-request', data: { name: 'HTTP Request' } }
      ];
      const connections = [
        { id: 'e1', source: 'trigger-1', target: 'action-1' }
      ];

      const upstreamNodes = getUpstreamNodes('trigger-1', nodes, connections);
      expect(upstreamNodes).toEqual([]);
    });

    it('returns correct upstream node data structure', () => {
      const nodes = [
        { id: 'node-a', type: 'manual-trigger', data: { name: 'Trigger A' } },
        { id: 'node-b', type: 'http-request', data: { name: 'HTTP B' } }
      ];
      const connections = [
        { id: 'e1', source: 'node-a', target: 'node-b' }
      ];

      const upstreamNodes = getUpstreamNodes('node-b', nodes, connections);
      
      expect(upstreamNodes).toHaveLength(1);
      expect(upstreamNodes[0]).toEqual({
        nodeId: 'node-a',
        nodeName: 'Trigger A',
        nodeType: 'manual-trigger'
      });
    });

    it('handles multiple upstream nodes correctly', () => {
      const nodes = [
        { id: 'node-a', type: 'manual-trigger', data: { name: 'Trigger A' } },
        { id: 'node-b', type: 'http-request', data: { name: 'HTTP B' } },
        { id: 'node-c', type: 'gmail', data: { name: 'Gmail C' } }
      ];
      const connections = [
        { id: 'e1', source: 'node-a', target: 'node-c' },
        { id: 'e2', source: 'node-b', target: 'node-c' }
      ];

      const upstreamNodes = getUpstreamNodes('node-c', nodes, connections);
      
      expect(upstreamNodes).toHaveLength(2);
      expect(upstreamNodes.map(n => n.nodeId).sort()).toEqual(['node-a', 'node-b']);
    });

    it('handles invalid inputs gracefully', () => {
      expect(getUpstreamNodes(null, [], [])).toEqual([]);
      expect(getUpstreamNodes('node-1', null, [])).toEqual([]);
      expect(getUpstreamNodes('node-1', [], null)).toEqual([]);
    });
  });

  describe('getTopologicalOrder', () => {
    /**
     * **Feature: node-input-data-display, Property 4: Topological Execution Order**
     * *For any* workflow DAG, executing previous nodes SHALL process them in 
     * topological order where no node executes before its dependencies.
     * **Validates: Requirements 2.1**
     */
    it('Property 4: returns nodes in valid topological order (no node before its dependencies)', () => {
      fc.assert(
        fc.property(workflowArbitrary, ({ nodes, connections }) => {
          if (nodes.length < 2) return true;
          
          const targetNode = nodes[nodes.length - 1];
          const targetId = targetNode.id;
          
          try {
            const order = getTopologicalOrder(targetId, nodes, connections);
            
            // Verify topological property: for each node in the result,
            // all its dependencies must appear before it
            const positionMap = new Map();
            order.forEach((nodeId, idx) => positionMap.set(nodeId, idx));
            
            for (const nodeId of order) {
              // Find all dependencies (upstream nodes) of this node
              const dependencies = connections
                .filter(c => c.target === nodeId)
                .map(c => c.source)
                .filter(srcId => positionMap.has(srcId)); // Only check nodes in our result
              
              const nodePosition = positionMap.get(nodeId);
              
              // All dependencies must come before this node
              for (const depId of dependencies) {
                const depPosition = positionMap.get(depId);
                if (depPosition >= nodePosition) {
                  return false; // Dependency appears after or at same position
                }
              }
            }
            
            return true;
          } catch (e) {
            // Cycle detection is valid behavior
            return e.message === 'Cycle detected in workflow graph';
          }
        }),
        { numRuns: 100 }
      );
    });

    it('excludes target node from result', () => {
      const nodes = [
        { id: 'node-a', type: 'manual-trigger', data: { name: 'Trigger' } },
        { id: 'node-b', type: 'http-request', data: { name: 'HTTP' } },
        { id: 'node-c', type: 'gmail', data: { name: 'Gmail' } }
      ];
      const connections = [
        { id: 'e1', source: 'node-a', target: 'node-b' },
        { id: 'e2', source: 'node-b', target: 'node-c' }
      ];

      const order = getTopologicalOrder('node-c', nodes, connections);
      
      expect(order).not.toContain('node-c');
      expect(order).toContain('node-a');
      expect(order).toContain('node-b');
    });

    it('returns nodes in correct execution order for linear chain', () => {
      const nodes = [
        { id: 'node-a', type: 'manual-trigger', data: { name: 'Trigger' } },
        { id: 'node-b', type: 'http-request', data: { name: 'HTTP' } },
        { id: 'node-c', type: 'gmail', data: { name: 'Gmail' } }
      ];
      const connections = [
        { id: 'e1', source: 'node-a', target: 'node-b' },
        { id: 'e2', source: 'node-b', target: 'node-c' }
      ];

      const order = getTopologicalOrder('node-c', nodes, connections);
      
      // node-a must come before node-b
      expect(order.indexOf('node-a')).toBeLessThan(order.indexOf('node-b'));
    });

    it('throws error when cycle is detected', () => {
      const nodes = [
        { id: 'node-a', type: 'http-request', data: { name: 'A' } },
        { id: 'node-b', type: 'http-request', data: { name: 'B' } }
      ];
      const connections = [
        { id: 'e1', source: 'node-a', target: 'node-b' },
        { id: 'e2', source: 'node-b', target: 'node-a' } // Creates cycle
      ];

      expect(() => getTopologicalOrder('node-a', nodes, connections))
        .toThrow('Cycle detected in workflow graph');
    });

    it('returns empty array for trigger nodes (no upstream)', () => {
      const nodes = [
        { id: 'trigger-1', type: 'manual-trigger', data: { name: 'Trigger' } }
      ];
      const connections = [];

      const order = getTopologicalOrder('trigger-1', nodes, connections);
      expect(order).toEqual([]);
    });

    it('handles diamond dependency pattern', () => {
      // A -> B -> D
      // A -> C -> D
      const nodes = [
        { id: 'A', type: 'manual-trigger', data: { name: 'A' } },
        { id: 'B', type: 'http-request', data: { name: 'B' } },
        { id: 'C', type: 'http-request', data: { name: 'C' } },
        { id: 'D', type: 'gmail', data: { name: 'D' } }
      ];
      const connections = [
        { id: 'e1', source: 'A', target: 'B' },
        { id: 'e2', source: 'A', target: 'C' },
        { id: 'e3', source: 'B', target: 'D' },
        { id: 'e4', source: 'C', target: 'D' }
      ];

      const order = getTopologicalOrder('D', nodes, connections);
      
      // A must come before B and C
      expect(order.indexOf('A')).toBeLessThan(order.indexOf('B'));
      expect(order.indexOf('A')).toBeLessThan(order.indexOf('C'));
      // B and C must both be present
      expect(order).toContain('B');
      expect(order).toContain('C');
      // D should not be in the result
      expect(order).not.toContain('D');
    });

    it('handles invalid inputs gracefully', () => {
      expect(getTopologicalOrder(null, [], [])).toEqual([]);
      expect(getTopologicalOrder('node-1', null, [])).toEqual([]);
      expect(getTopologicalOrder('node-1', [], null)).toEqual([]);
    });
  });
});
