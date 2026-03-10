/**
 * Filter Node Output Test
 * Test what the Filter node actually outputs
 */

const NodeFactory = require('../services/NodeFactory');

async function testFilterOutput() {
  console.log('🔍 Testing Filter Node Output\n');
  console.log('='.repeat(60));

  try {
    // Create sample students (after Split node)
    const students = [
      { name: 'Alice Johnson', score: 85, subject: 'Mathematics' },
      { name: 'Bob Smith', score: 42, subject: 'Mathematics' },
      { name: 'Charlie Brown', score: 91, subject: 'Mathematics' },
      { name: 'Diana Prince', score: 67, subject: 'Mathematics' },
      { name: 'Eve Wilson', score: 38, subject: 'Mathematics' },
      { name: 'Frank Miller', score: 78, subject: 'Mathematics' },
      { name: 'Grace Lee', score: 95, subject: 'Mathematics' },
    ];

    console.log('\n📥 INPUT to Filter Node:');
    console.log('Array of', students.length, 'students');
    students.forEach(s => console.log(`  - ${s.name}: ${s.score}`));

    // Create Filter node
    const filterNode = NodeFactory.createNode('filter-1', 'filter', {
      filterType: 'condition',
      condition: 'item.score >= 50',
    });

    // Execute with proper input format
    const result = await filterNode.execute({ main: students }, { executionId: 'test-1' });

    console.log('\n📤 OUTPUT from Filter Node:');
    console.log('Full result structure:');
    console.log(JSON.stringify(result, null, 2));

    console.log('\n📊 Analysis:');
    console.log('- success:', result.success);
    console.log('- data type:', Array.isArray(result.data) ? 'Array' : typeof result.data);
    console.log('- data length:', Array.isArray(result.data) ? result.data.length : 'N/A');
    
    if (Array.isArray(result.data)) {
      console.log('\n✅ Filtered Students (score >= 50):');
      result.data.forEach(s => {
        console.log(`  - ${s.name}: ${s.score}`);
      });
      
      console.log('\n❌ Filtered OUT (score < 50):');
      const filteredOut = students.filter(s => s.score < 50);
      filteredOut.forEach(s => {
        console.log(`  - ${s.name}: ${s.score}`);
      });
      
      console.log('\n📈 Statistics:');
      console.log(`  Input: ${students.length} students`);
      console.log(`  Output: ${result.data.length} students`);
      console.log(`  Filtered out: ${students.length - result.data.length} students`);
      console.log(`  Filter rate: ${((result.data.length / students.length) * 100).toFixed(1)}%`);
    }

    console.log('\n' + '='.repeat(60));
    
    // Check if output is correct
    const expectedCount = 5; // Alice, Charlie, Diana, Frank, Grace
    if (result.data.length === expectedCount) {
      console.log('✅ CORRECT: Filter node output has', expectedCount, 'students');
    } else {
      console.log('❌ INCORRECT: Expected', expectedCount, 'students, got', result.data.length);
    }

    // Check specific students
    const expectedNames = ['Alice Johnson', 'Charlie Brown', 'Diana Prince', 'Frank Miller', 'Grace Lee'];
    const actualNames = result.data.map(s => s.name);
    
    console.log('\n🔍 Expected students:', expectedNames.join(', '));
    console.log('🔍 Actual students:', actualNames.join(', '));
    
    const allCorrect = expectedNames.every(name => actualNames.includes(name));
    if (allCorrect) {
      console.log('✅ All expected students are present!');
    } else {
      console.log('❌ Some students are missing or incorrect!');
    }

  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error(error.stack);
  }
}

// Run test
if (require.main === module) {
  testFilterOutput().catch(console.error);
}

module.exports = { testFilterOutput };
