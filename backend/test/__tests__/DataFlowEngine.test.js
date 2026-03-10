/**
 * DataFlowEngine Tests
 * Tests workflow execution and data flow between nodes
 */

const DataFlowEngine = require('../../services/DataFlowEngine');

describe('DataFlowEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new DataFlowEngine();
  });

  describe('executeWorkflow', () => {
    it('should execute a simple single-node workflow', async () => {
      const workflow = {
        id: 'test-workflow-1',
        name: 'Simple Workflow',
        nodes: [
          {
            id: 'trigger-1',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: { inputData: { message: 'Hello' } },
            },
          },
        ],
        connections: [],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
        triggerData: { message: 'Hello' },
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.executionId).toBeDefined();
    });

    it('should execute a two-node workflow with data flow', async () => {
      const workflow = {
        id: 'test-workflow-2',
        name: 'Two Node Workflow',
        nodes: [
          {
            id: 'trigger-1',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: { inputData: { value: 10 } },
            },
          },
          {
            id: 'set-1',
            type: 'set',
            position: { x: 200, y: 0 },
            data: {
              name: 'Set Data',
              config: {
                mode: 'set',
                fields: { doubled: '{{$input.value * 2}}' },
              },
            },
          },
        ],
        connections: [
          {
            id: 'conn-1',
            source: 'trigger-1',
            target: 'set-1',
          },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
        triggerData: { value: 10 },
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.summary.nodesExecuted).toBe(2);
    });

    it('should handle workflow with branching (if-else)', async () => {
      const workflow = {
        id: 'test-workflow-3',
        name: 'Branching Workflow',
        nodes: [
          {
            id: 'trigger-1',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: { inputData: { score: 85 } },
            },
          },
          {
            id: 'ifelse-1',
            type: 'if-else',
            position: { x: 200, y: 0 },
            data: {
              name: 'Check Score',
              config: {
                conditions: [
                  { field: 'score', operator: 'greaterThan', value: 70 },
                ],
              },
            },
          },
        ],
        connections: [
          {
            id: 'conn-1',
            source: 'trigger-1',
            target: 'ifelse-1',
          },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
        triggerData: { score: 85 },
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
    });

    it('should handle empty workflow', async () => {
      const workflow = {
        id: 'test-workflow-empty',
        name: 'Empty Workflow',
        nodes: [],
        connections: [],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result).toBeDefined();
      // Should either succeed with no nodes or fail gracefully
    });

    it('should handle workflow execution errors gracefully', async () => {
      const fetch = require('node-fetch');
      fetch.mockImplementationOnce(() => Promise.reject(new Error('Network error')));

      const workflow = {
        id: 'test-workflow-error',
        name: 'Error Workflow',
        nodes: [
          {
            id: 'trigger-1',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: { name: 'Start', config: {} },
          },
          {
            id: 'http-1',
            type: 'http-request',
            position: { x: 200, y: 0 },
            data: {
              name: 'Bad Request',
              config: {
                url: 'http://invalid-url-that-does-not-exist.local',
                method: 'GET',
                timeout: 1000,
              },
            },
          },
        ],
        connections: [
          { id: 'conn-1', source: 'trigger-1', target: 'http-1' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(false);
    });
  });

  describe('execution context', () => {
    it('should track execution time', async () => {
      const workflow = {
        id: 'test-workflow-time',
        name: 'Timing Test',
        nodes: [
          {
            id: 'trigger-1',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: { name: 'Start', config: {} },
          },
        ],
        connections: [],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result.summary).toBeDefined();
      expect(result.summary.totalTime).toBeGreaterThanOrEqual(0);
    });

    it('should track node execution order', async () => {
      const workflow = {
        id: 'test-workflow-order',
        name: 'Order Test',
        nodes: [
          {
            id: 'trigger-1',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: { name: 'Start', config: {} },
          },
          {
            id: 'set-1',
            type: 'set',
            position: { x: 200, y: 0 },
            data: { name: 'Set', config: { mode: 'set', fields: { a: 1 } } },
          },
        ],
        connections: [
          { id: 'conn-1', source: 'trigger-1', target: 'set-1' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result.summary.executionOrder).toBeDefined();
      expect(Array.isArray(result.summary.executionOrder)).toBe(true);
    });
  });
});
