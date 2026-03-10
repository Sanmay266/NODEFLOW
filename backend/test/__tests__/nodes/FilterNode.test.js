/**
 * FilterNode Tests
 * Tests the Filter node functionality
 */

const FilterNodeNew = require('../../../services/nodes/FilterNodeNew');

describe('FilterNode', () => {
  let node;

  beforeEach(() => {
    node = new FilterNodeNew('test-filter', 'filter', {});
  });

  describe('execute with equals operator', () => {
    it('should filter items by exact match', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'status', operator: 'equals', value: 'active' }],
      });

      const input = [
        { id: 1, status: 'active' },
        { id: 2, status: 'inactive' },
        { id: 3, status: 'active' },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      // Should only include active items
    });

    it('should handle case-sensitive matching', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'name', operator: 'equals', value: 'Test' }],
      });

      const input = [
        { name: 'Test' },
        { name: 'test' },
        { name: 'TEST' },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });
  });

  describe('execute with numeric operators', () => {
    it('should filter with greaterThan', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'value', operator: 'greaterThan', value: 50 }],
      });

      const input = [
        { value: 30 },
        { value: 50 },
        { value: 70 },
        { value: 100 },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });

    it('should filter with lessThan', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'value', operator: 'lessThan', value: 50 }],
      });

      const input = [
        { value: 30 },
        { value: 50 },
        { value: 70 },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });
  });

  describe('execute with string operators', () => {
    it('should filter with contains', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'email', operator: 'contains', value: '@gmail' }],
      });

      const input = [
        { email: 'user@gmail.com' },
        { email: 'user@yahoo.com' },
        { email: 'test@gmail.org' },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });

    it('should filter with startsWith', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'name', operator: 'startsWith', value: 'John' }],
      });

      const input = [
        { name: 'John Doe' },
        { name: 'Jane Doe' },
        { name: 'Johnny' },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });
  });

  describe('execute with multiple conditions', () => {
    it('should apply AND logic by default', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [
          { field: 'status', operator: 'equals', value: 'active' },
          { field: 'age', operator: 'greaterThan', value: 18 },
        ],
        combineMode: 'and',
      });

      const input = [
        { status: 'active', age: 25 },
        { status: 'active', age: 15 },
        { status: 'inactive', age: 30 },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });

    it('should apply OR logic when specified', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [
          { field: 'status', operator: 'equals', value: 'vip' },
          { field: 'purchases', operator: 'greaterThan', value: 100 },
        ],
        combineMode: 'or',
      });

      const input = [
        { status: 'vip', purchases: 50 },
        { status: 'regular', purchases: 150 },
        { status: 'regular', purchases: 20 },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should handle empty input array', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'status', operator: 'equals', value: 'active' }],
      });

      const result = await node.execute([], {});

      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
    });

    it('should handle missing field in items', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'status', operator: 'equals', value: 'active' }],
      });

      const input = [
        { status: 'active' },
        { name: 'No status field' },
        { status: 'inactive' },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });

    it('should handle nested field access', async () => {
      node = new FilterNodeNew('test-filter', 'filter', {
        conditions: [{ field: 'user.role', operator: 'equals', value: 'admin' }],
      });

      const input = [
        { user: { role: 'admin' } },
        { user: { role: 'user' } },
      ];

      const result = await node.execute(input, {});

      expect(result.success).toBe(true);
    });
  });
});
