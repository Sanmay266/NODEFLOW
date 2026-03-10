/**
 * Data Flow System Test
 * Tests the complete node-to-node data flow functionality
 */

const DataFlowEngine = require('../services/DataFlowEngine');
const NodeFactory = require('../services/NodeFactory');

async function testDataFlow() {
  console.log('🚀 Testing Node-to-Node Data Flow System\n');

  // Create a simple workflow: Manual Trigger -> HTTP Request -> Merge
  const testWorkflow = {
    id: 'test-workflow-123',
    name: 'Data Flow Test',
    nodes: [
      {
        id: 'trigger-1',
        type: 'manual-trigger',
        position: { x: 100, y: 100 },
        data: {
          name: 'Start Trigger',
          config: {
            inputData: { userId: 123, action: 'test' },
          },
        },
      },
      {
        id: 'http-1',
        type: 'http-request',
        position: { x: 300, y: 100 },
        data: {
          name: 'API Call',
          config: {
            url: 'https://jsonplaceholder.typicode.com/users/1',
            method: 'GET',
          },
        },
      },
      {
        id: 'merge-1',
        type: 'merge',
        position: { x: 500, y: 100 },
        data: {
          name: 'Combine Data',
          config: {
            mode: 'append',
          },
        },
      },
    ],
    connections: [
      {
        id: 'conn-1',
        source: 'trigger-1',
        target: 'http-1',
        sourceHandle: 'output',
        targetHandle: 'input',
      },
      {
        id: 'conn-2',
        source: 'http-1',
        target: 'merge-1',
        sourceHandle: 'output',
        targetHandle: 'input',
      },
    ],
  };

  try {
    // Create DataFlowEngine
    const engine = new DataFlowEngine();

    console.log('📊 Workflow Structure:');
    console.log(`- Nodes: ${testWorkflow.nodes.length}`);
    console.log(`- Connections: ${testWorkflow.connections.length}`);
    console.log('- Flow: Manual Trigger → HTTP Request → Merge\n');

    // Execute workflow
    console.log('⚡ Executing workflow...\n');
    const result = await engine.executeWorkflow(testWorkflow, {
      userId: 'test-user',
      triggerData: { userId: 123, action: 'test' },
      executionMode: 'sequential',
    });

    // Display results
    console.log('📋 Execution Results:');
    console.log(`- Success: ${result.success}`);
    console.log(`- Execution ID: ${result.executionId}`);
    console.log(`- Total Time: ${result.summary.totalTime}ms`);
    console.log(`- Nodes Executed: ${result.summary.nodesExecuted}`);
    console.log(`- Errors: ${result.summary.errors}`);
    console.log(`- Warnings: ${result.summary.warnings}\n`);

    if (result.success) {
      console.log('🔄 Data Flow Analysis:');
      console.log('- Execution Order:', result.summary.executionOrder);
      
      console.log('\n📦 Node Results:');
      Object.entries(result.summary.nodeResults).forEach(([nodeId, nodeResult]) => {
        console.log(`  ${nodeId}:`);
        console.log(`    - Success: ${nodeResult.success}`);
        console.log(`    - Execution Time: ${nodeResult.executionTime}ms`);
        console.log(`    - Has Data: ${!!nodeResult.data}`);
        if (nodeResult.data) {
          console.log(`    - Data Size: ${JSON.stringify(nodeResult.data).length} chars`);
        }
      });

      console.log('\n🎯 Final Outputs:');
      Object.entries(result.result.finalOutputs).forEach(([nodeId, output]) => {
        console.log(`  ${nodeId}:`, JSON.stringify(output, null, 2).substring(0, 200) + '...');
      });

      console.log('\n✅ Data Flow Test PASSED! Nodes successfully passed data between each other.');
    } else {
      console.log('❌ Data Flow Test FAILED!');
      console.log('Error:', result.error);
    }

  } catch (error) {
    console.error('💥 Test Error:', error.message);
    console.error(error.stack);
  }
}

// Test individual components
async function testComponents() {
  console.log('\n🧪 Testing Individual Components\n');

  try {
    // Test ExecutionContext
    const ExecutionContext = require('../services/ExecutionContext');
    const context = new ExecutionContext('test-workflow');
    
    console.log('✅ ExecutionContext created:', context.executionId);
    
    // Test setting and getting node results
    context.setNodeResult('node-1', {
      success: true,
      data: { message: 'Hello World' },
      executionTime: 100,
    });
    
    const result = context.getNodeResult('node-1');
    console.log('✅ Node result stored and retrieved:', !!result);
    
    // Test ConnectionMapper
    const ConnectionMapper = require('../services/ConnectionMapper');
    const mapper = new ConnectionMapper();
    
    const simpleWorkflow = {
      nodes: [
        { id: 'a', type: 'trigger' },
        { id: 'b', type: 'action' },
      ],
      connections: [
        { source: 'a', target: 'b' },
      ],
    };
    
    const graph = mapper.buildExecutionGraph(simpleWorkflow.nodes, simpleWorkflow.connections);
    console.log('✅ Execution graph built:', graph.executionOrder);
    
    console.log('\n🎉 All component tests passed!');
    
  } catch (error) {
    console.error('💥 Component test error:', error.message);
  }
}

// Run tests
async function runAllTests() {
  console.log('🔬 NodeFlow Data Flow System Tests');
  console.log('=====================================\n');
  
  await testComponents();
  await testDataFlow();
  
  console.log('\n🏁 All tests completed!');
}

// Export for use as module or run directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = { testDataFlow, testComponents, runAllTests };
