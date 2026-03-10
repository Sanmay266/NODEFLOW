/**
 * NodeFactory Tests
 * Tests node creation and registration
 */

const NodeFactory = require('../../services/NodeFactory');

describe('NodeFactory', () => {
  describe('createNode', () => {
    it('should create a manual-trigger node', () => {
      const node = NodeFactory.createNode('node-1', 'manual-trigger', {});
      expect(node).toBeDefined();
      expect(node.id).toBe('node-1');
      expect(node.type).toBe('manual-trigger');
    });

    it('should create an http-request node', () => {
      const node = NodeFactory.createNode('node-2', 'http-request', {
        url: 'https://api.example.com',
        method: 'GET',
      });
      expect(node).toBeDefined();
      expect(node.type).toBe('http-request');
    });

    it('should create a set node', () => {
      const node = NodeFactory.createNode('node-3', 'set', {
        mode: 'set',
        fields: { name: 'test' },
      });
      expect(node).toBeDefined();
      expect(node.type).toBe('set');
    });

    it('should create a filter node', () => {
      const node = NodeFactory.createNode('node-4', 'filter', {
        conditions: [{ field: 'status', operator: 'equals', value: 'active' }],
      });
      expect(node).toBeDefined();
      expect(node.type).toBe('filter');
    });

    it('should create an if-else node', () => {
      const node = NodeFactory.createNode('node-5', 'if-else', {
        conditions: [{ field: 'value', operator: 'greaterThan', value: 10 }],
      });
      expect(node).toBeDefined();
      expect(node.type).toBe('if-else');
    });

    it('should create a code node', () => {
      const node = NodeFactory.createNode('node-6', 'code', {
        code: 'return items;',
      });
      expect(node).toBeDefined();
      expect(node.type).toBe('code');
    });

    it('should handle unknown node types gracefully', () => {
      const node = NodeFactory.createNode('node-7', 'unknown-type', {});
      expect(node).toBeDefined();
      // Should create a generic node or throw
    });
  });

  describe('getAvailableNodeTypes', () => {
    it('should return a list of available node types', () => {
      const types = NodeFactory.getAvailableNodeTypes();
      expect(Array.isArray(types)).toBe(true);
      expect(types.length).toBeGreaterThan(0);
    });

    it('should include common node types', () => {
      const types = NodeFactory.getAvailableNodeTypes();
      expect(types).toContain('manual-trigger');
      expect(types).toContain('http-request');
      expect(types).toContain('set');
      expect(types).toContain('filter');
    });
  });

  describe('node execution', () => {
    it('should execute manual-trigger node', async () => {
      const node = NodeFactory.createNode('trigger-1', 'manual-trigger', {
        inputData: { test: 'data' },
      });
      
      const result = await node.execute([{ test: 'input' }], {});
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
    });

    it('should execute set node with set mode', async () => {
      const node = NodeFactory.createNode('set-1', 'set', {
        mode: 'set',
        fields: { newField: 'newValue' },
      });
      
      const result = await node.execute([{ existing: 'data' }], {});
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
    });

    it('should execute filter node', async () => {
      const node = NodeFactory.createNode('filter-1', 'filter', {
        conditions: [{ field: 'status', operator: 'equals', value: 'active' }],
      });
      
      const input = [
        { status: 'active', name: 'Item 1' },
        { status: 'inactive', name: 'Item 2' },
        { status: 'active', name: 'Item 3' },
      ];
      
      const result = await node.execute(input, {});
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
    });
  });
});
