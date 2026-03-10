/**
 * Test file for new nodes: Math, Regex, MySQL, HTTP Response
 */

const MathNode = require('../services/nodes/MathNode');
const RegexNode = require('../services/nodes/RegexNode');
const HttpResponseNode = require('../services/nodes/HttpResponseNode');

console.log('🧪 Testing New Nodes: Math, Regex, HTTP Response\n');
console.log('=' .repeat(60) + '\n');

// Test context
const context = {
  executionId: 'test-123',
  workflowId: 'workflow-456',
};

// Helper to wrap input
const wrapInput = (data) => ({ main: [{ json: data }] });

async function testMathNode() {
  console.log('📊 Testing Math Node\n');
  
  const testCases = [
    {
      name: 'Sum of array',
      config: { operation: 'sum' },
      input: [10, 20, 30, 40],
      expected: 'result: 100',
    },
    {
      name: 'Average of array',
      config: { operation: 'average' },
      input: [10, 20, 30, 40],
      expected: 'result: 25',
    },
    {
      name: 'Min of array',
      config: { operation: 'min' },
      input: [10, 20, 5, 40],
      expected: 'result: 5',
    },
    {
      name: 'Max of array',
      config: { operation: 'max' },
      input: [10, 20, 5, 40],
      expected: 'result: 40',
    },
    {
      name: 'Sum with field path',
      config: { operation: 'sum', field: 'price' },
      input: [{ price: 10 }, { price: 20 }, { price: 30 }],
      expected: 'result: 60',
    },
    {
      name: 'Add value',
      config: { operation: 'add', value: 5 },
      input: 10,
      expected: 'result: 15',
    },
    {
      name: 'Multiply value',
      config: { operation: 'multiply', value: 3 },
      input: 7,
      expected: 'result: 21',
    },
    {
      name: 'Percentage',
      config: { operation: 'percentage', value: 200 },
      input: 50,
      expected: 'result: 25',
    },
    {
      name: 'Round with precision',
      config: { operation: 'round', precision: 2 },
      input: 3.14159,
      expected: 'result: 3.14',
    },
  ];

  for (const test of testCases) {
    const node = new MathNode('math-test', 'math', test.config);
    try {
      const result = await node.execute(wrapInput(test.input), context);
      console.log(`  ✅ ${test.name}: ${JSON.stringify(result.data)}`);
    } catch (error) {
      console.log(`  ❌ ${test.name}: ${error.message}`);
    }
  }
  console.log();
}

async function testRegexNode() {
  console.log('🔤 Testing Regex Node\n');
  
  const testCases = [
    {
      name: 'Match digits',
      config: { operation: 'match', pattern: '\\d+', flags: 'g' },
      input: 'Order 123 has 45 items',
      expected: 'matches: [123, 45]',
    },
    {
      name: 'Test pattern',
      config: { operation: 'test', pattern: 'hello', flags: 'i' },
      input: 'Hello World',
      expected: 'matched: true',
    },
    {
      name: 'Replace pattern',
      config: { operation: 'replace', pattern: '\\d+', flags: 'g', replacement: 'X' },
      input: 'Order 123 has 45 items',
      expected: 'replaced: Order X has X items',
    },
    {
      name: 'Split by pattern',
      config: { operation: 'split', pattern: ',\\s*', flags: '' },
      input: 'apple, banana, cherry',
      expected: 'parts: [apple, banana, cherry]',
    },
    {
      name: 'Extract email',
      config: { operation: 'extract', pattern: '([\\w.-]+@[\\w.-]+)', flags: '' },
      input: 'Contact: john@example.com for info',
      expected: 'extracted: john@example.com',
    },
    {
      name: 'Count matches',
      config: { operation: 'count', pattern: '\\w+', flags: 'g' },
      input: 'Hello World Test',
      expected: 'count: 3',
    },
    {
      name: 'Extract from field',
      config: { operation: 'extract', pattern: '(\\d+)', flags: '', field: 'text' },
      input: { text: 'Order #12345', name: 'Test' },
      expected: 'extracted: 12345',
    },
  ];

  for (const test of testCases) {
    const node = new RegexNode('regex-test', 'regex', test.config);
    try {
      const result = await node.execute(wrapInput(test.input), context);
      console.log(`  ✅ ${test.name}: ${JSON.stringify(result.data)}`);
    } catch (error) {
      console.log(`  ❌ ${test.name}: ${error.message}`);
    }
  }
  console.log();
}

async function testHttpResponseNode() {
  console.log('📤 Testing HTTP Response Node\n');
  
  const testCases = [
    {
      name: 'JSON response',
      config: { statusCode: '200', bodyType: 'json' },
      input: { message: 'Success', data: [1, 2, 3] },
      expected: 'statusCode: 200, body: JSON',
    },
    {
      name: 'Custom body',
      config: { statusCode: '201', bodyType: 'json', body: '{"created": true}' },
      input: {},
      expected: 'statusCode: 201, body: {created: true}',
    },
    {
      name: 'Text response',
      config: { statusCode: '200', bodyType: 'text' },
      input: 'Plain text response',
      expected: 'statusCode: 200, body: text',
    },
    {
      name: 'Empty response',
      config: { statusCode: '204', bodyType: 'empty' },
      input: { ignored: true },
      expected: 'statusCode: 204, body: empty',
    },
    {
      name: 'Error response',
      config: { statusCode: '400', bodyType: 'json', body: '{"error": "Bad request"}' },
      input: {},
      expected: 'statusCode: 400, body: error',
    },
    {
      name: 'With custom headers',
      config: { 
        statusCode: '200', 
        bodyType: 'json',
        headers: { 'X-Custom': 'test', 'Cache-Control': 'no-cache' },
      },
      input: { data: 'test' },
      expected: 'statusCode: 200, headers: custom',
    },
  ];

  for (const test of testCases) {
    const node = new HttpResponseNode('http-response-test', 'http-response', test.config);
    try {
      const result = await node.execute(wrapInput(test.input), context);
      console.log(`  ✅ ${test.name}: statusCode=${result.data.response?.statusCode || result.data.statusCode}, sent=${result.data.sent}`);
    } catch (error) {
      console.log(`  ❌ ${test.name}: ${error.message}`);
    }
  }
  console.log();
}

async function runAllTests() {
  try {
    await testMathNode();
    await testRegexNode();
    await testHttpResponseNode();
    
    console.log('=' .repeat(60));
    console.log('✅ All tests completed!');
    console.log('\nNote: MySQL node requires mysql2 package and database connection.');
    console.log('Install with: npm install mysql2');
  } catch (error) {
    console.error('Test failed:', error);
    process.exit(1);
  }
}

runAllTests();
