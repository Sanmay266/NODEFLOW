/**
 * Test for Set Node fixes
 * Tests statistics mode and proper data unwrapping
 */

const SetNode = require('../services/nodes/SetNode');
const AggregateNode = require('../services/nodes/AggregateNode');
const FilterNode = require('../services/nodes/FilterNode');
const SplitNode = require('../services/nodes/SplitNode');

async function testSetNodeStatistics() {
  console.log('\n🧪 Testing Set Node - Statistics Mode');
  console.log('=====================================');

  const setNode = new SetNode('set-1', 'set', {
    mode: 'statistics',
  });

  // Test with array data
  const arrayInput = [
    { json: { id: 1, name: 'Item 1' } },
    { json: { id: 2, name: 'Item 2' } },
    { json: { id: 3, name: 'Item 3' } },
  ];

  try {
    const result = await setNode.performExecution(arrayInput, {});
    console.log('✅ Statistics on array:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Statistics test failed:', error.message);
  }

  // Test with object data
  const objectInput = { json: { users: ['Alice', 'Bob'], count: 2 } };

  try {
    const result = await setNode.performExecution(objectInput, {});
    console.log('✅ Statistics on object:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Statistics test failed:', error.message);
  }
}

async function testSetNodeModes() {
  console.log('\n🧪 Testing Set Node - All Modes');
  console.log('================================');

  // Test SET mode
  const setNode = new SetNode('set-1', 'set', {
    mode: 'set',
    fields: { newField: 'test', count: 42 },
  });

  const input = { json: { oldField: 'old' } };

  try {
    const result = await setNode.performExecution(input, {});
    console.log('✅ Set mode result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Set mode failed:', error.message);
  }

  // Test ADD mode
  const addNode = new SetNode('set-2', 'set', {
    mode: 'add',
    fields: { addedField: 'added' },
  });

  try {
    const result = await addNode.performExecution(input, {});
    console.log('✅ Add mode result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Add mode failed:', error.message);
  }

  // Test REMOVE mode
  const removeNode = new SetNode('set-3', 'set', {
    mode: 'remove',
    fields: { oldField: true },
  });

  try {
    const result = await removeNode.performExecution(input, {});
    console.log('✅ Remove mode result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Remove mode failed:', error.message);
  }
}

async function testDataUnwrapping() {
  console.log('\n🧪 Testing Data Unwrapping Across Nodes');
  console.log('========================================');

  // Test Aggregate Node
  const aggregateNode = new AggregateNode('agg-1', 'aggregate', {
    aggregateMode: 'count',
  });

  const wrappedInput = [
    { json: { value: 10 } },
    { json: { value: 20 } },
    { json: { value: 30 } },
  ];

  try {
    const result = await aggregateNode.performExecution(wrappedInput, {});
    console.log('✅ Aggregate count:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Aggregate test failed:', error.message);
  }

  // Test Filter Node
  const filterNode = new FilterNode('filter-1', 'filter', {
    filterType: 'field',
    field: 'value',
    value: '20',
  });

  try {
    const result = await filterNode.performExecution(wrappedInput, {});
    console.log('✅ Filter result count:', result.length);
    console.log('   Filtered items:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Filter test failed:', error.message);
  }

  // Test Split Node
  const splitNode = new SplitNode('split-1', 'split', {
    arrayField: 'items',
    batchSize: 1,
  });

  const splitInput = {
    json: {
      items: ['a', 'b', 'c', 'd'],
    },
  };

  try {
    const result = await splitNode.performExecution(splitInput, {});
    console.log('✅ Split result count:', result.length);
    console.log('   Split items:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Split test failed:', error.message);
  }
}

async function testOutputFormat() {
  console.log('\n🧪 Testing Output Format (No Double Wrapping)');
  console.log('==============================================');

  const setNode = new SetNode('set-1', 'set', {
    mode: 'set',
    fields: { result: 'success', data: [1, 2, 3] },
  });

  const input = { json: { original: 'data' } };

  try {
    const result = await setNode.performExecution(input, {});
    
    // Check if result is NOT double-wrapped
    const hasDoubleWrap = result.json && result.json.json;
    
    if (hasDoubleWrap) {
      console.error('❌ Output is double-wrapped!');
      console.log('   Result:', JSON.stringify(result, null, 2));
    } else {
      console.log('✅ Output is properly formatted (not double-wrapped)');
      console.log('   Result:', JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.error('❌ Output format test failed:', error.message);
  }
}

async function testEmptyInputHandling() {
  console.log('\n🧪 Testing Empty Input Handling');
  console.log('================================');

  // Test statistics mode with empty object
  const statsNode = new SetNode('set-1', 'set', {
    mode: 'statistics',
  });

  const emptyInput = {};

  try {
    const result = await statsNode.performExecution(emptyInput, {});
    console.log('✅ Statistics with empty object:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Empty input test failed:', error.message);
  }

  // Test statistics mode with null
  try {
    const result = await statsNode.performExecution(null, {});
    console.log('✅ Statistics with null:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Null input test failed:', error.message);
  }

  // Test statistics mode with wrapped empty object
  const wrappedEmpty = { json: {} };
  try {
    const result = await statsNode.performExecution(wrappedEmpty, {});
    console.log('✅ Statistics with wrapped empty:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Wrapped empty test failed:', error.message);
  }
}

async function testDifferentConfigsProduceDifferentOutputs() {
  console.log('\n🧪 Testing Different Configs Produce Different Outputs');
  console.log('=======================================================');

  // Create multiple Set nodes with different configs
  const setNode1 = new SetNode('set-1', 'set', {
    mode: 'set',
    fields: { name: 'Alice', role: 'admin' },
  });

  const setNode2 = new SetNode('set-2', 'set', {
    mode: 'set',
    fields: { name: 'Bob', role: 'user' },
  });

  const setNode3 = new SetNode('set-3', 'set', {
    mode: 'statistics',
  });

  const input = { json: { original: 'data' } };

  try {
    const result1 = await setNode1.performExecution(input, {});
    const result2 = await setNode2.performExecution(input, {});
    const result3 = await setNode3.performExecution(input, {});

    console.log('Node 1 (Alice/admin):', JSON.stringify(result1));
    console.log('Node 2 (Bob/user):', JSON.stringify(result2));
    console.log('Node 3 (statistics):', JSON.stringify(result3));

    // Verify they're different
    const allDifferent = 
      JSON.stringify(result1) !== JSON.stringify(result2) &&
      JSON.stringify(result2) !== JSON.stringify(result3) &&
      JSON.stringify(result1) !== JSON.stringify(result3);

    if (allDifferent) {
      console.log('✅ All nodes produced different outputs as expected!');
    } else {
      console.error('❌ Some nodes produced the same output - config not being applied correctly!');
    }

    // Test updateConfig method
    console.log('\nTesting updateConfig method:');
    setNode1.updateConfig({ mode: 'set', fields: { updated: true, value: 999 } });
    const result1Updated = await setNode1.performExecution(input, {});
    console.log('Node 1 after updateConfig:', JSON.stringify(result1Updated));

    if (result1Updated.updated === true && result1Updated.value === 999) {
      console.log('✅ updateConfig correctly updated the node configuration!');
    } else {
      console.error('❌ updateConfig did not update the node configuration correctly!');
    }

  } catch (error) {
    console.error('❌ Different configs test failed:', error.message);
  }
}

async function runAllTests() {
  console.log('🔬 Set Node and Data Format Fix Tests');
  console.log('======================================\n');

  await testSetNodeStatistics();
  await testSetNodeModes();
  await testDataUnwrapping();
  await testOutputFormat();
  await testEmptyInputHandling();
  await testDifferentConfigsProduceDifferentOutputs();

  console.log('\n🏁 All tests completed!');
}

// Run tests
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = { runAllTests };
