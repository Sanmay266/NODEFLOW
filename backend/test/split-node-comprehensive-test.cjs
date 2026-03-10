/**
 * Comprehensive Split Node Test
 * Tests all edge cases and scenarios for the Split node
 */

const SplitNode = require('../services/nodes/SplitNode');

// Mock context
class MockContext {
  constructor() {
    this.data = {};
  }
}

// Test logger
const testLogger = {
  log: (msg, data) => console.log(`[LOG] ${msg}`, JSON.stringify(data || {})),
  error: (msg, error) => console.error(`[ERROR] ${msg}`, error.message),
  warn: (msg, error) => console.warn(`[WARN] ${msg}`, error?.message || '')
};

// Test results
const results = {
  passed: 0,
  failed: 0,
  tests: []
};

async function test(name, fn) {
  try {
    await fn();
    results.passed++;
    results.tests.push({ name, status: 'PASS' });
    console.log(`✅ ${name}`);
  } catch (error) {
    results.failed++;
    results.tests.push({ name, status: 'FAIL', error: error.message });
    console.error(`❌ ${name}`);
    console.error(`   Error: ${error.message}`);
  }
}

(async () => {
  console.log('\n🔍 COMPREHENSIVE SPLIT NODE TESTS\n');
  console.log('='.repeat(60));

  // ============================================================================
  // TEST 1: Basic Array Splitting
  // ============================================================================
  console.log('\n📋 Test 1: Basic Array Splitting\n');

  await test('Split simple array with batchSize=1', async () => {
  const node = new SplitNode('split-1', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = [1, 2, 3, 4, 5];
  const result = await node.performExecution(input, new MockContext());
  
  if (!Array.isArray(result)) {
    throw new Error(`Expected array, got ${typeof result}`);
  }
  
  if (result.length !== 5) {
    throw new Error(`Expected 5 items, got ${result.length}`);
  }
  
  if (result[0] !== 1 || result[4] !== 5) {
    throw new Error(`Items not split correctly: ${JSON.stringify(result)}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split array with batchSize=2', async () => {
  const node = new SplitNode('split-2', 'split', { batchSize: 2 });
  node.logger = testLogger;
  
  const input = [1, 2, 3, 4, 5];
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 batches, got ${result.length}`);
  }
  
  if (!Array.isArray(result[0]) || result[0].length !== 2) {
    throw new Error(`First batch should have 2 items: ${JSON.stringify(result[0])}`);
  }
  
  if (!Array.isArray(result[2]) || result[2].length !== 1) {
    throw new Error(`Last batch should have 1 item: ${JSON.stringify(result[2])}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split array with batchSize=3', async () => {
  const node = new SplitNode('split-3', 'split', { batchSize: 3 });
  node.logger = testLogger;
  
  const input = [1, 2, 3, 4, 5, 6, 7];
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 batches, got ${result.length}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

// ============================================================================
// TEST 2: Input Format Variations
// ============================================================================
console.log('\n📋 Test 2: Input Format Variations\n');

await test('Split with input.items array', async () => {
  const node = new SplitNode('split-4', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = { items: ['a', 'b', 'c'] };
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 items, got ${result.length}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split with nested array field', async () => {
  const node = new SplitNode('split-5', 'split', {
    arrayField: 'data.users',
    batchSize: 1
  });
  node.logger = testLogger;
  
  const input = {
    data: {
      users: [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
        { id: 3, name: 'Charlie' }
      ]
    }
  };
  
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 items, got ${result.length}`);
  }
  
  if (result[0].name !== 'Alice') {
    throw new Error(`Expected first item to be Alice, got ${JSON.stringify(result[0])}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split with deep nested array field', async () => {
  const node = new SplitNode('split-6', 'split', {
    arrayField: 'response.data.items',
    batchSize: 2
  });
  node.logger = testLogger;
  
  const input = {
    response: {
      data: {
        items: [1, 2, 3, 4, 5]
      }
    }
  };
  
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 batches, got ${result.length}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

// ============================================================================
// TEST 3: Edge Cases
// ============================================================================
console.log('\n📋 Test 3: Edge Cases\n');

await test('Split empty array', async () => {
  const node = new SplitNode('split-7', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = [];
  const result = await node.performExecution(input, new MockContext());
  
  if (!Array.isArray(result) || result.length !== 0) {
    throw new Error(`Expected empty array, got ${JSON.stringify(result)}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split single item array', async () => {
  const node = new SplitNode('split-8', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = [42];
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 1 || result[0] !== 42) {
    throw new Error(`Expected [42], got ${JSON.stringify(result)}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split with batchSize larger than array', async () => {
  const node = new SplitNode('split-9', 'split', { batchSize: 10 });
  node.logger = testLogger;
  
  const input = [1, 2, 3];
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 1) {
    throw new Error(`Expected 1 batch, got ${result.length}`);
  }
  
  if (!Array.isArray(result[0]) || result[0].length !== 3) {
    throw new Error(`Expected batch with 3 items, got ${JSON.stringify(result[0])}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split with batchSize equal to array length', async () => {
  const node = new SplitNode('split-10', 'split', { batchSize: 5 });
  node.logger = testLogger;
  
  const input = [1, 2, 3, 4, 5];
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 1) {
    throw new Error(`Expected 1 batch, got ${result.length}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

// ============================================================================
// TEST 4: Complex Data Types
// ============================================================================
console.log('\n📋 Test 4: Complex Data Types\n');

await test('Split array of objects', async () => {
  const node = new SplitNode('split-11', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = [
    { id: 1, name: 'Alice', age: 30 },
    { id: 2, name: 'Bob', age: 25 },
    { id: 3, name: 'Charlie', age: 35 }
  ];
  
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 items, got ${result.length}`);
  }
  
  if (result[0].name !== 'Alice' || result[1].name !== 'Bob') {
    throw new Error(`Objects not split correctly`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

await test('Split array of nested objects', async () => {
  const node = new SplitNode('split-12', 'split', { batchSize: 2 });
  node.logger = testLogger;
  
  const input = [
    { user: { name: 'Alice', address: { city: 'NYC' } } },
    { user: { name: 'Bob', address: { city: 'LA' } } },
    { user: { name: 'Charlie', address: { city: 'SF' } } }
  ];
  
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 2) {
    throw new Error(`Expected 2 batches, got ${result.length}`);
  }
  
  console.log(`   Result: ${JSON.stringify(result)}`);
});

// ============================================================================
// TEST 5: Error Handling
// ============================================================================
console.log('\n📋 Test 5: Error Handling\n');

await test('Error on non-array input without items field', async () => {
  const node = new SplitNode('split-13', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = { notAnArray: 'value' };
  
  try {
    await node.performExecution(input, new MockContext());
    throw new Error('Should have thrown an error');
  } catch (error) {
    if (!error.message.includes('must be an array')) {
      throw new Error(`Wrong error message: ${error.message}`);
    }
  }
  
  console.log(`   Correctly threw error`);
});

await test('Error on invalid arrayField path', async () => {
  const node = new SplitNode('split-14', 'split', {
    arrayField: 'nonexistent.field',
    batchSize: 1
  });
  node.logger = testLogger;
  
  const input = { data: [1, 2, 3] };
  
  try {
    await node.performExecution(input, new MockContext());
    throw new Error('Should have thrown an error');
  } catch (error) {
    if (!error.message.includes('not an array')) {
      throw new Error(`Wrong error message: ${error.message}`);
    }
  }
  
  console.log(`   Correctly threw error`);
});

// ============================================================================
// TEST 6: Statistics Tracking
// ============================================================================
console.log('\n📋 Test 6: Statistics Tracking\n');

await test('Statistics are tracked correctly', async () => {
  const node = new SplitNode('split-15', 'split', { batchSize: 2 });
  node.logger = testLogger;
  
  const input = [1, 2, 3, 4, 5];
  await node.performExecution(input, new MockContext());
  
  const status = node.getStatus();
  
  if (status.itemsSplit !== 5) {
    throw new Error(`Expected itemsSplit=5, got ${status.itemsSplit}`);
  }
  
  if (status.batchesCreated !== 3) {
    throw new Error(`Expected batchesCreated=3, got ${status.batchesCreated}`);
  }
  
  console.log(`   Status: ${JSON.stringify(status)}`);
});

// ============================================================================
// TEST 7: Real-World Scenarios
// ============================================================================
console.log('\n📋 Test 7: Real-World Scenarios\n');

await test('Split API response for batch processing', async () => {
  const node = new SplitNode('split-16', 'split', {
    arrayField: 'data',
    batchSize: 10
  });
  node.logger = testLogger;
  
  const input = {
    status: 'success',
    data: Array.from({ length: 25 }, (_, i) => ({ id: i + 1, value: `item-${i + 1}` }))
  };
  
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 batches (10+10+5), got ${result.length}`);
  }
  
  if (result[0].length !== 10 || result[1].length !== 10 || result[2].length !== 5) {
    throw new Error(`Batch sizes incorrect: ${result.map(b => b.length).join(', ')}`);
  }
  
  console.log(`   Split 25 items into 3 batches: [10, 10, 5]`);
});

await test('Split user list for individual processing', async () => {
  const node = new SplitNode('split-17', 'split', { batchSize: 1 });
  node.logger = testLogger;
  
  const input = {
    items: [
      { email: 'alice@example.com', name: 'Alice' },
      { email: 'bob@example.com', name: 'Bob' },
      { email: 'charlie@example.com', name: 'Charlie' }
    ]
  };
  
  const result = await node.performExecution(input, new MockContext());
  
  if (result.length !== 3) {
    throw new Error(`Expected 3 individual users, got ${result.length}`);
  }
  
  if (result[0].email !== 'alice@example.com') {
    throw new Error(`First user incorrect`);
  }
  
  console.log(`   Split 3 users for individual email sending`);
});

// ============================================================================
// PRINT RESULTS
// ============================================================================
console.log('\n' + '='.repeat(60));
console.log('COMPREHENSIVE TEST RESULTS');
console.log('='.repeat(60));
console.log(`✅ Passed: ${results.passed}`);
console.log(`❌ Failed: ${results.failed}`);
console.log(`📊 Total: ${results.passed + results.failed}`);
console.log(`📈 Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
console.log('='.repeat(60));

if (results.failed > 0) {
  console.log('\n❌ Failed Tests:');
  results.tests
    .filter(t => t.status === 'FAIL')
    .forEach(t => console.log(`  • ${t.name}: ${t.error}`));
}

  console.log('\n✨ Comprehensive test suite completed!\n');

  // Exit with appropriate code
  process.exit(results.failed > 0 ? 1 : 0);
})();
