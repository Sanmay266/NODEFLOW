/**
 * Test Split Node with n8n-style input format
 */

const SplitNode = require('../services/nodes/SplitNode');

async function testSplitNode() {
  console.log('Testing Split Node with n8n-style input...\n');

  // Create Split node configured to extract "students" array
  const splitNode = new SplitNode('test-split', 'split', {
    arrayField: 'students',
    batchSize: 1,
  });

  // Simulate input from Set node (n8n-style format)
  const inputs = {
    main: [
      {
        json: {
          students: [
            { name: 'Alice', score: 85 },
            { name: 'Bob', score: 42 },
            { name: 'Charlie', score: 91 },
          ],
        },
      },
    ],
  };

  try {
    const result = await splitNode.performExecution(inputs, {});
    
    console.log('✅ SUCCESS!');
    console.log('Input students:', inputs.main[0].json.students.length);
    console.log('Output items:', result.length);
    console.log('First item:', JSON.stringify(result[0], null, 2));
    console.log('\nAll items:');
    result.forEach((item, i) => {
      console.log(`  ${i + 1}. ${item.name} - ${item.score}`);
    });
    
  } catch (error) {
    console.log('❌ FAILED!');
    console.log('Error:', error.message);
    console.log('Stack:', error.stack);
  }
}

testSplitNode();
