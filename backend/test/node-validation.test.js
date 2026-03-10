/**
 * Node Input Validation Tests
 * Testing 2 key nodes: RetryNode (new validation) and SetNode (enhanced validation)
 */

const RetryNode = require('../services/nodes/RetryNode');
const SetNode = require('../services/nodes/SetNode');

describe('Node input validation', () => {
  describe('RetryNode', () => {
    it('accepts valid config', () => {
      const node = new RetryNode('test-retry', 'retry', {});
      expect(() => node.validateConfig({ maxRetries: 3, strategy: 'constant', delay: 1000 })).not.toThrow();
    });

    it('rejects maxRetries=0', () => {
      const node = new RetryNode('test-retry', 'retry', {});
      expect(() => node.validateConfig({ maxRetries: 0 })).toThrow(/maxRetries must be at least 1/i);
    });

    it('rejects maxRetries=25', () => {
      const node = new RetryNode('test-retry', 'retry', {});
      expect(() => node.validateConfig({ maxRetries: 25 })).toThrow(/maxRetries cannot exceed 20/i);
    });

    it('rejects invalid strategy', () => {
      const node = new RetryNode('test-retry', 'retry', {});
      expect(() => node.validateConfig({ maxRetries: 3, strategy: 'invalid' })).toThrow(/invalid strategy/i);
    });

    it('rejects negative delay', () => {
      const node = new RetryNode('test-retry', 'retry', {});
      expect(() => node.validateConfig({ maxRetries: 3, delay: -100 })).toThrow(/delay cannot be negative/i);
    });

    it('rejects delay=500000', () => {
      const node = new RetryNode('test-retry', 'retry', {});
      expect(() => node.validateConfig({ maxRetries: 3, delay: 500000 })).toThrow(/delay cannot exceed 300000/i);
    });
  });

  describe('SetNode', () => {
    it('accepts valid set mode config', () => {
      const node = new SetNode('test-set', 'set', {});
      expect(() => node.validateConfig({ mode: 'set', fields: { name: 'test' } })).not.toThrow();
    });

    it('rejects invalid mode', () => {
      const node = new SetNode('test-set', 'set', {});
      expect(() => node.validateConfig({ mode: 'invalid' })).toThrow(/invalid mode/i);
    });

    it('rejects set mode without fields', () => {
      const node = new SetNode('test-set', 'set', {});
      expect(() => node.validateConfig({ mode: 'set' })).toThrow(/fields.*required/i);
    });

    it('rejects non-object fields in set mode', () => {
      const node = new SetNode('test-set', 'set', {});
      expect(() => node.validateConfig({ mode: 'set', fields: 'not-an-object' })).toThrow(/fields must be an object/i);
    });

    it('accepts statistics mode without fields', () => {
      const node = new SetNode('test-set', 'set', {});
      expect(() => node.validateConfig({ mode: 'statistics' })).not.toThrow();
    });

    it('accepts add mode with fields', () => {
      const node = new SetNode('test-set', 'set', {});
      expect(() => node.validateConfig({ mode: 'add', fields: { newField: 'value' } })).not.toThrow();
    });
  });
});
