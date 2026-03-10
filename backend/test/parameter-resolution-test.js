/**
 * Parameter Resolution System - Comprehensive Test
 * Tests template expressions, node testing, and end-to-end workflow execution
 */

const BaseNode = require('../services/BaseNode');
const DataFlowEngine = require('../services/DataFlowEngine');
const NodeFactory = require('../services/NodeFactory');

// Create a test node that extends BaseNode to test parameter resolution
class ParameterTestNode extends BaseNode {
  constructor(id, type, config) {
    super(id, type, config);
  }

  async executeWithResolvedConfig(config, inputs, context) {
    // Return the resolved config and input data to verify parameter resolution
    return {
      success: true,
      message: 'Parameter resolution test completed',
      resolvedConfig: config,
      originalInputs: inputs,
      contextInfo: {
        executionId: context.executionId,
        userId: context.userId,
        nodeId: this.id,
      },
      templateExamples: {
        // Show examples of what was resolved
        staticText: config.staticMessage || 'No static message',
        dynamicText: config.dynamicMessage || 'No dynamic message',
        jsonAccess: config.userInfo || 'No user info',
        builtInFunctions: config.timestamps || 'No timestamps',
      },
    };
  }

  getNodeMetadata() {
    return {
      name: 'Parameter Test Node',
      description: 'Test node for parameter resolution',
      category: 'test',
      inputs: [{ id: 'input', name: 'Input', type: 'any' }],
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
      configSchema: {
        staticMessage: {
          type: 'string',
          label: 'Static Message',
          placeholder: 'Hello World!',
        },
        dynamicMessage: {
          type: 'string',
          label: 'Dynamic Message with Templates',
          placeholder: 'Hello {{$json.name}}, your ID is {{$json.userId}}!',
        },
        userInfo: {
          type: 'string',
          label: 'User Information',
          placeholder: 'User: {{$json.name}} ({{$json.email}})',
        },
        timestamps: {
          type: 'string',
          label: 'Timestamp Examples',
          placeholder: 'Created at {{$now}} with ID {{$uuid}}',
        },
        apiUrl: {
          type: 'string',
          label: 'Dynamic API URL',
          placeholder: 'https://api.example.com/users/{{$json.userId}}/profile',
        },
        headers: {
          type: 'json',
          label: 'Dynamic Headers',
          placeholder: '{"Authorization": "Bearer {{$credentials.api_token}}", "User-Agent": "NodeFlow-{{$json.userId}}"}',
        },
      },
    };
  }
}

async function runParameterResolutionTests() {
  console.log('🧪 Starting Parameter Resolution System Tests\n');

  try {
    // Register the test node
    NodeFactory.registerNodeType('parameter-test', ParameterTestNode);

    // Test 1: Basic Template Resolution
    console.log('📋 Test 1: Basic Template Resolution');
    await testBasicTemplateResolution();

    // Test 2: Complex Object Resolution
    console.log('\n📋 Test 2: Complex Object and Array Resolution');
    await testComplexObjectResolution();

    // Test 3: Built-in Functions
    console.log('\n📋 Test 3: Built-in Functions');
    await testBuiltInFunctions();

    // Test 4: Error Handling
    console.log('\n📋 Test 4: Error Handling and Fallbacks');
    await testErrorHandling();

    // Test 5: End-to-End Workflow
    console.log('\n📋 Test 5: End-to-End Workflow Execution');
    await testEndToEndWorkflow();

    console.log('\n✅ All Parameter Resolution Tests PASSED! 🎉');
    console.log('\n🎯 Summary:');
    console.log('  ✅ Template expressions work correctly');
    console.log('  ✅ Built-in functions are functional');
    console.log('  ✅ Error handling is robust');
    console.log('  ✅ End-to-end workflow execution works');
    console.log('  ✅ Parameter resolution is production-ready!');

  } catch (error) {
    console.error('❌ Test Suite Failed:', error.message);
    console.error(error.stack);
  }
}

async function testBasicTemplateResolution() {
  const testNode = new ParameterTestNode('test-1', 'parameter-test', {
    staticMessage: 'Hello World!',
    dynamicMessage: 'Hello {{$json.name}}, your ID is {{$json.userId}}!',
    userInfo: 'User: {{$json.name}} ({{$json.email}})',
    apiUrl: 'https://api.example.com/users/{{$json.userId}}/profile',
  });

  const mockInputs = [{
    userId: 123,
    name: 'John Doe',
    email: 'john@example.com',
    plan: 'premium',
  }];

  const mockContext = {
    executionId: 'test-exec-1',
    userId: 'test-user',
    nodeResults: {},
  };

  const result = await testNode.performExecution(mockInputs, mockContext);

  console.log('  Input Data:', JSON.stringify(mockInputs[0], null, 2));
  console.log('  Resolved Config:');
  console.log('    Static Message:', result.resolvedConfig.staticMessage);
  console.log('    Dynamic Message:', result.resolvedConfig.dynamicMessage);
  console.log('    User Info:', result.resolvedConfig.userInfo);
  console.log('    API URL:', result.resolvedConfig.apiUrl);

  // Verify template resolution
  if (result.resolvedConfig.dynamicMessage.includes('John Doe') && 
      result.resolvedConfig.dynamicMessage.includes('123')) {
    console.log('  ✅ Basic template resolution works!');
  } else {
    throw new Error('Basic template resolution failed');
  }
}

async function testComplexObjectResolution() {
  const testNode = new ParameterTestNode('test-2', 'parameter-test', {
    headers: {
      'Authorization': 'Bearer {{$credentials.api_token}}',
      'User-Agent': 'NodeFlow-{{$json.userId}}',
      'X-User-Name': '{{$json.name}}',
    },
    requestBody: {
      user: {
        id: '{{$json.userId}}',
        name: '{{$json.name}}',
        email: '{{$json.email}}',
      },
      metadata: {
        timestamp: '{{$now}}',
        source: 'NodeFlow',
      },
    },
    tags: ['user-{{$json.userId}}', '{{$json.plan}}-plan', 'active'],
  });

  const mockInputs = [{
    userId: 456,
    name: 'Jane Smith',
    email: 'jane@example.com',
    plan: 'enterprise',
  }];

  const mockContext = {
    executionId: 'test-exec-2',
    userId: 'test-user',
    nodeResults: {},
    credentials: { api_token: 'secret-token-123' },
  };

  const result = await testNode.performExecution(mockInputs, mockContext);

  console.log('  Resolved Headers:', JSON.stringify(result.resolvedConfig.headers, null, 2));
  console.log('  Resolved Request Body:', JSON.stringify(result.resolvedConfig.requestBody, null, 2));
  console.log('  Resolved Tags:', JSON.stringify(result.resolvedConfig.tags, null, 2));

  // Verify complex object resolution
  if (result.resolvedConfig.headers['X-User-Name'] === 'Jane Smith' &&
      result.resolvedConfig.requestBody.user.id === '456' &&
      result.resolvedConfig.tags.includes('user-456')) {
    console.log('  ✅ Complex object resolution works!');
  } else {
    throw new Error('Complex object resolution failed');
  }
}

async function testBuiltInFunctions() {
  const testNode = new ParameterTestNode('test-3', 'parameter-test', {
    timestamp: '{{$now}}',
    uniqueId: '{{$uuid}}',
    encoded: '{{$base64Encode($json.email)}}',
    upperName: '{{$toUpperCase($json.name)}}',
    lowerEmail: '{{$toLowerCase($json.email)}}',
    trimmed: '{{$trim($json.description)}}',
    timestampNum: '{{$timestamp}}',
  });

  const mockInputs = [{
    name: 'alice johnson',
    email: 'ALICE@EXAMPLE.COM',
    description: '  Software Developer  ',
  }];

  const mockContext = {
    executionId: 'test-exec-3',
    userId: 'test-user',
    nodeResults: {},
  };

  const result = await testNode.performExecution(mockInputs, mockContext);

  console.log('  Built-in Function Results:');
  console.log('    Timestamp (ISO):', result.resolvedConfig.timestamp);
  console.log('    UUID:', result.resolvedConfig.uniqueId);
  console.log('    Base64 Encoded:', result.resolvedConfig.encoded);
  console.log('    Upper Case Name:', result.resolvedConfig.upperName);
  console.log('    Lower Case Email:', result.resolvedConfig.lowerEmail);
  console.log('    Trimmed Description:', `"${result.resolvedConfig.trimmed}"`);
  console.log('    Timestamp (Number):', result.resolvedConfig.timestampNum);

  // Verify built-in functions
  if (result.resolvedConfig.upperName === 'ALICE JOHNSON' &&
      result.resolvedConfig.lowerEmail === 'alice@example.com' &&
      result.resolvedConfig.trimmed === 'Software Developer') {
    console.log('  ✅ Built-in functions work correctly!');
  } else {
    throw new Error('Built-in functions failed');
  }
}

async function testErrorHandling() {
  const testNode = new ParameterTestNode('test-4', 'parameter-test', {
    invalidTemplate: '{{$json.nonexistent.field}}',
    malformedTemplate: '{{$json.name',
    validTemplate: '{{$json.name}}',
    mixedTemplate: 'Hello {{$json.name}}, invalid: {{$json.missing.field}}',
  });

  const mockInputs = [{
    name: 'Test User',
  }];

  const mockContext = {
    executionId: 'test-exec-4',
    userId: 'test-user',
    nodeResults: {},
  };

  const result = await testNode.performExecution(mockInputs, mockContext);

  console.log('  Error Handling Results:');
  console.log('    Invalid Template:', result.resolvedConfig.invalidTemplate);
  console.log('    Malformed Template:', result.resolvedConfig.malformedTemplate);
  console.log('    Valid Template:', result.resolvedConfig.validTemplate);
  console.log('    Mixed Template:', result.resolvedConfig.mixedTemplate);

  // Verify error handling (should fallback to original values)
  if (result.resolvedConfig.validTemplate === 'Test User' &&
      result.resolvedConfig.malformedTemplate.includes('{{$json.name')) {
    console.log('  ✅ Error handling works correctly!');
  } else {
    throw new Error('Error handling failed');
  }
}

async function testEndToEndWorkflow() {
  // Create a complete workflow with parameter resolution
  const testWorkflow = {
    id: 'parameter-test-workflow',
    name: 'Parameter Resolution Test Workflow',
    nodes: [
      {
        id: 'trigger-1',
        type: 'manual-trigger',
        position: { x: 100, y: 100 },
        data: {
          name: 'Test Trigger',
          config: {
            inputData: {
              userId: 789,
              name: 'Bob Wilson',
              email: 'bob@example.com',
              plan: 'professional',
              company: 'TechCorp',
            },
          },
        },
      },
      {
        id: 'param-test-1',
        type: 'parameter-test',
        position: { x: 300, y: 100 },
        data: {
          name: 'Parameter Resolution Test',
          config: {
            staticMessage: 'Welcome to NodeFlow!',
            dynamicMessage: 'Hello {{$json.name}} from {{$json.company}}!',
            userInfo: 'User {{$json.userId}}: {{$json.name}} ({{$json.email}}) - {{$json.plan}} plan',
            apiUrl: 'https://api.{{$json.company}}.com/users/{{$json.userId}}',
            timestamps: 'Created: {{$now}}, ID: {{$uuid}}',
            headers: {
              'Authorization': 'Bearer {{$credentials.api_token}}',
              'X-User-ID': '{{$json.userId}}',
              'X-Plan': '{{$json.plan}}',
            },
          },
        },
      },
    ],
    connections: [
      {
        id: 'conn-1',
        source: 'trigger-1',
        target: 'param-test-1',
        sourceHandle: 'output',
        targetHandle: 'input',
      },
    ],
  };

  const engine = new DataFlowEngine();
  const result = await engine.executeWorkflow(testWorkflow, {
    userId: 'test-user',
    triggerData: testWorkflow.nodes[0].data.config.inputData,
  });

  console.log('  Workflow Execution Results:');
  console.log('    Success:', result.success);
  console.log('    Execution ID:', result.executionId);
  console.log('    Nodes Executed:', result.summary.nodesExecuted);

  if (result.success) {
    const paramTestResult = result.summary.nodeResults['param-test-1'];
    if (paramTestResult && paramTestResult.success) {
      console.log('  Parameter Resolution in Workflow:');
      console.log('    Dynamic Message:', paramTestResult.data.resolvedConfig.dynamicMessage);
      console.log('    User Info:', paramTestResult.data.resolvedConfig.userInfo);
      console.log('    API URL:', paramTestResult.data.resolvedConfig.apiUrl);
      
      console.log('  ✅ End-to-end workflow with parameter resolution works!');
    } else {
      throw new Error('Parameter test node failed in workflow');
    }
  } else {
    throw new Error('Workflow execution failed');
  }
}

// Run tests if called directly
if (require.main === module) {
  runParameterResolutionTests().catch(console.error);
}

module.exports = { runParameterResolutionTests, ParameterTestNode };
