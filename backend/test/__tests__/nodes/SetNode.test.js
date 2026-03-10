/**
 * SetNode Tests
 * Tests the Set node functionality and validation
 */

const SetNode = require('../../../services/nodes/SetNode');

describe('SetNode', () => {
  let node;

  beforeEach(() => {
    node = new SetNode('test-set', 'set', {});
  });

  describe('validateConfig', () => {
    it('should accept valid set mode config', () => {
      expect(() => {
        node.validateConfig({ mode: 'set', fields: { name: 'test' } });
      }).not.toThrow();
    });

    it('should accept valid add mode config', () => {
      expect(() => {
        node.validateConfig({ mode: 'add', fields: { newField: 'value' } });
      }).not.toThrow();
    });

    it('should accept statistics mode without fields', () => {
      expect(() => {
        node.validateConfig({ mode: 'statistics' });
      }).not.toThrow();
    });

    it('should reject invalid mode', () => {
      expect(() => {
        node.validateConfig({ mode: 'invalid' });
      }).toThrow(/Invalid mode/);
    });

    it('should reject set mode without fields', () => {
      expect(() => {
        node.validateConfig({ mode: 'set' });
      }).toThrow(/Fields.*required/);
    });

    it('should reject non-object fields', () => {
      expect(() => {
        node.validateConfig({ mode: 'set', fields: 'not-an-object' });
      }).toThrow(/Fields must be an object/);
    });

    it('should reject array fields for set mode', () => {
      expect(() => {
        node.validateConfig({ mode: 'set', fields: ['a', 'b'] });
      }).toThrow(/Fields must be an object/);
    });
  });

  describe('execute', () => {
    it('should set fields on input data', async () => {
      node = new SetNode('test-set', 'set', {
        mode: 'set',
        fields: { newField: 'newValue' },
      });

      const result = await node.execute([{ existing: 'data' }], {});

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should add fields to existing data', async () => {
      node = new SetNode('test-set', 'set', {
        mode: 'add',
        fields: { added: 'field' },
      });

      const result = await node.execute([{ existing: 'data' }], {});

      expect(result.success).toBe(true);
    });

    it('should handle empty input array', async () => {
      node = new SetNode('test-set', 'set', {
        mode: 'set',
        fields: { field: 'value' },
      });

      const result = await node.execute([], {});

      expect(result.success).toBe(true);
    });

    it('should handle multiple items', async () => {
      node = new SetNode('test-set', 'set', {
        mode: 'set',
        fields: { processed: true },
      });

      const input = [
        { id: 1, name: 'Item 1' },
        { id: 2, name: 'Item 2' },
        { id: 3, name: 'Item 3' },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });
  });
});
