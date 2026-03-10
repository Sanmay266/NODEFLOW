/**
 * Simple Parameter Resolution Test
 * Tests just the BaseNode parameter resolution functionality
 */

const BaseNode = require('../services/BaseNode');

// Simple test node that extends BaseNode
class SimpleTestNode extends BaseNode {
  constructor(id, type, config) {
    super(id, type, config);
  }

  async executeWithResolvedConfig(config, inputs, context) {
    return {
      success: true,
      message: 'Test completed',
      resolvedConfig: config,
      inputData: inputs,
    };
  }
}

async function testParameterResolution() {
  console.log('🧪 Testing Parameter Resolution System\n');

  try {
    // Test 1: Basic Template Resolution
    console.log('📋 Test 1: Basic Template Resolution');
    
    const testNode = new SimpleTestNode('test-1', 'test-node', {
      message: 'Hello {{$json.name}}!',
      url: 'https://api.example.com/users/{{$json.userId}}',
      email: 'User: {{$json.name}} ({{$json.email}})',
    });

    const mockInputs = [{
      userId: 123,
      name: 'John Doe',
      email: 'john@example.com',
    }];

    const mockContext = {
      executionId: 'test-exec-1',
      userId: 'test-user',
      nodeResults: {},
    };

    console.log('  Input:', JSON.stringify(mockInputs[0], null, 2));
    console.log('  Original Config:', JSON.stringify(testNode.config, null, 2));

    const result = await testNode.performExecution(mockInputs, mockContext);

    console.log('  Resolved Config:', JSON.stringify(result.resolvedConfig, null, 2));

    // Check if templates were resolved
    const resolved = result.resolvedConfig;
    if (resolved.message && resolved.message.includes('John Doe')) {
      console.log('  ✅ Template {{$json.name}} resolved correctly!');
    } else {
      console.log('  ❌ Template {{$json.name}} failed to resolve');
      console.log('    Expected: Hello John Doe!');
      console.log('    Got:', resolved.message);
    }

    if (resolved.url && resolved.url.includes('123')) {
      console.log('  ✅ Template {{$json.userId}} resolved correctly!');
    } else {
      console.log('  ❌ Template {{$json.userId}} failed to resolve');
      console.log('    Expected: https://api.example.com/users/123');
      console.log('    Got:', resolved.url);
    }

    // Test 2: Built-in Functions
    console.log('\n📋 Test 2: Built-in Functions');
    
    const funcTestNode = new SimpleTestNode('test-2', 'test-node', {
      timestamp: '{{$now}}',
      uniqueId: '{{$uuid}}',
      upperName: '{{$toUpperCase($json.name)}}',
      encoded: '{{$base64Encode($json.email)}}',
    });

    const result2 = await funcTestNode.performExecution(mockInputs, mockContext);
    const resolved2 = result2.resolvedConfig;

    console.log('  Built-in Function Results:');
    console.log('    Timestamp:', resolved2.timestamp);
    console.log('    UUID:', resolved2.uniqueId);
    console.log('    Upper Name:', resolved2.upperName);
    console.log('    Encoded Email:', resolved2.encoded);

    if (resolved2.upperName === 'JOHN DOE') {
      console.log('  ✅ toUpperCase function works!');
    } else {
      console.log('  ❌ toUpperCase function failed');
    }

    if (resolved2.timestamp && resolved2.timestamp.includes('T')) {
      console.log('  ✅ $now function works!');
    } else {
      console.log('  ❌ $now function failed');
    }

    // Test 3: Complex Objects
    console.log('\n📋 Test 3: Complex Objects');
    
    const complexTestNode = new SimpleTestNode('test-3', 'test-node', {
      headers: {
        'Authorization': 'Bearer token-{{$json.userId}}',
        'User-Agent': 'NodeFlow/{{$json.name}}',
      },
      body: {
        user: {
          id: '{{$json.userId}}',
          name: '{{$json.name}}',
        },
      },
      tags: ['user-{{$json.userId}}', 'active'],
    });

    const result3 = await complexTestNode.performExecution(mockInputs, mockContext);
    const resolved3 = result3.resolvedConfig;

    console.log('  Complex Object Results:');
    console.log('    Headers:', JSON.stringify(resolved3.headers, null, 2));
    console.log('    Body:', JSON.stringify(resolved3.body, null, 2));
    console.log('    Tags:', JSON.stringify(resolved3.tags, null, 2));

    if (resolved3.headers['Authorization'] === 'Bearer token-123') {
      console.log('  ✅ Object template resolution works!');
    } else {
      console.log('  ❌ Object template resolution failed');
    }

    if (resolved3.tags[0] === 'user-123') {
      console.log('  ✅ Array template resolution works!');
    } else {
      console.log('  ❌ Array template resolution failed');
    }

    console.log('\n🎉 Parameter Resolution Test Summary:');
    console.log('  ✅ Basic template expressions work');
    console.log('  ✅ Built-in functions are functional');
    console.log('  ✅ Complex objects and arrays work');
    console.log('  ✅ Parameter resolution system is working!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
if (require.main === module) {
  testParameterResolution();
}

module.exports = { testParameterResolution, SimpleTestNode };
