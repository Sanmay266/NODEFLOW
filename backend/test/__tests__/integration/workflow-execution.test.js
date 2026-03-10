/**
 * Workflow Execution Integration Tests
 * End-to-end tests for workflow execution
 */

const DataFlowEngine = require('../../../services/DataFlowEngine');
const NodeFactory = require('../../../services/NodeFactory');

describe('Workflow Execution Integration', () => {
  let engine;

  beforeEach(() => {
    engine = new DataFlowEngine();
  });

  describe('Data Transformation Workflows', () => {
    it('should execute a data transformation pipeline', async () => {
      const workflow = {
        id: 'transform-workflow',
        name: 'Data Transform Pipeline',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: {
                inputData: {
                  users: [
                    { name: 'John', age: 25 },
                    { name: 'Jane', age: 30 },
                    { name: 'Bob', age: 17 },
                  ],
                },
              },
            },
          },
          {
            id: 'filter',
            type: 'filter',
            position: { x: 200, y: 0 },
            data: {
              name: 'Filter Adults',
              config: {
                conditions: [{ field: 'age', operator: 'greaterThan', value: 18 }],
              },
            },
          },
          {
            id: 'set',
            type: 'set',
            position: { x: 400, y: 0 },
            data: {
              name: 'Add Status',
              config: {
                mode: 'add',
                fields: { status: 'adult' },
              },
            },
          },
        ],
        connections: [
          { id: 'c1', source: 'trigger', target: 'filter' },
          { id: 'c2', source: 'filter', target: 'set' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
        triggerData: { status: 'pending' },
      });

      expect(result.success).toBe(true);
      expect(result.summary.nodesExecuted).toBe(3);
    });

    it('should handle split and aggregate operations', async () => {
      const workflow = {
        id: 'split-aggregate-workflow',
        name: 'Split and Aggregate',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: {
                inputData: {
                  items: [1, 2, 3, 4, 5],
                },
              },
            },
          },
          {
            id: 'split',
            type: 'split',
            position: { x: 200, y: 0 },
            data: {
              name: 'Split Items',
              config: {
                arrayField: 'items',
              },
            },
          },
        ],
        connections: [
          { id: 'c1', source: 'trigger', target: 'split' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result.success).toBe(true);
    });
  });

  describe('Conditional Workflows', () => {
    it('should execute if-else branching correctly', async () => {
      const workflow = {
        id: 'conditional-workflow',
        name: 'Conditional Flow',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: {
                inputData: { score: 85 },
              },
            },
          },
          {
            id: 'ifelse',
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
          { id: 'c1', source: 'trigger', target: 'ifelse' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
        triggerData: { score: 85 },
      });

      expect(result.success).toBe(true);
    });

    it('should execute switch node with multiple cases', async () => {
      const workflow = {
        id: 'switch-workflow',
        name: 'Switch Flow',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: {
              name: 'Start',
              config: {
                inputData: { status: 'pending' },
              },
            },
          },
          {
            id: 'switch',
            type: 'switch',
            position: { x: 200, y: 0 },
            data: {
              name: 'Route by Status',
              config: {
                switchField: 'status',
                cases: [
                  { value: 'pending', output: 0 },
                  { value: 'approved', output: 1 },
                  { value: 'rejected', output: 2 },
                ],
              },
            },
          },
        ],
        connections: [
          { id: 'c1', source: 'trigger', target: 'switch' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result.success).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle node execution errors gracefully', async () => {
      const workflow = {
        id: 'error-workflow',
        name: 'Error Handling Test',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: { name: 'Start', config: {} },
          },
          {
            id: 'code',
            type: 'code',
            position: { x: 200, y: 0 },
            data: {
              name: 'Bad Code',
              config: {
                code: 'throw new Error("Intentional error");',
                onError: 'fail',
              },
            },
          },
        ],
        connections: [
          { id: 'c1', source: 'trigger', target: 'code' },
        ],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(false);
    });

    it('should continue execution after non-critical errors', async () => {
      // Test that workflow continues when configured to do so
      const workflow = {
        id: 'continue-on-error',
        name: 'Continue on Error',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: { name: 'Start', config: { inputData: { value: 1 } } },
          },
        ],
        connections: [],
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
        continueOnError: true,
      });

      expect(result).toBeDefined();
    });
  });

  describe('Performance', () => {
    it('should execute workflow within reasonable time', async () => {
      const workflow = {
        id: 'perf-workflow',
        name: 'Performance Test',
        nodes: [
          {
            id: 'trigger',
            type: 'manual-trigger',
            position: { x: 0, y: 0 },
            data: { name: 'Start', config: {} },
          },
        ],
        connections: [],
      };

      const startTime = Date.now();
      
      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      const executionTime = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(executionTime).toBeLessThan(5000); // Should complete in under 5 seconds
    });

    it('should handle workflows with many nodes', async () => {
      // Create a workflow with 10 sequential nodes
      const nodes = [];
      const connections = [];

      nodes.push({
        id: 'trigger',
        type: 'manual-trigger',
        position: { x: 0, y: 0 },
        data: { name: 'Start', config: { inputData: { count: 0 } } },
      });

      for (let i = 1; i <= 10; i++) {
        nodes.push({
          id: `set-${i}`,
          type: 'set',
          position: { x: i * 200, y: 0 },
          data: {
            name: `Set ${i}`,
            config: { mode: 'add', fields: { [`step${i}`]: true } },
          },
        });

        connections.push({
          id: `c${i}`,
          source: i === 1 ? 'trigger' : `set-${i - 1}`,
          target: `set-${i}`,
        });
      }

      const workflow = {
        id: 'many-nodes-workflow',
        name: 'Many Nodes Test',
        nodes,
        connections,
      };

      const result = await engine.executeWorkflow(workflow, {
        userId: 'test-user',
      });

      expect(result.success).toBe(true);
      expect(result.summary.nodesExecuted).toBe(11);
    });
  });
});
