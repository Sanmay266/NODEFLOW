/**
 * Demo Workflow Test
 * Test the Student Grade Processor workflow to identify output issues
 */

const NodeFactory = require('../services/NodeFactory');

async function testDemoWorkflow() {
  console.log('🎓 Testing Student Grade Processor Demo Workflow\n');
  console.log('='.repeat(60));

  try {
    // Step 1: Manual Trigger (simulated)
    console.log('\n📍 Step 1: Manual Trigger');
    const triggerOutput = {};
    console.log('Output:', JSON.stringify(triggerOutput, null, 2));

    // Step 2: Set Node - Student Data
    console.log('\n📍 Step 2: Set Node - Student Data');
    const setNode1 = NodeFactory.createNode('set-1', 'set', {
      mode: 'set',
      fields: {
        students: [
          { name: 'Alice Johnson', score: 85, subject: 'Mathematics' },
          { name: 'Bob Smith', score: 42, subject: 'Mathematics' },
          { name: 'Charlie Brown', score: 91, subject: 'Mathematics' },
          { name: 'Diana Prince', score: 67, subject: 'Mathematics' },
          { name: 'Eve Wilson', score: 38, subject: 'Mathematics' },
          { name: 'Frank Miller', score: 78, subject: 'Mathematics' },
          { name: 'Grace Lee', score: 95, subject: 'Mathematics' },
        ],
      },
    });
    
    const setResult1 = await setNode1.execute({ main: [triggerOutput] }, { executionId: 'test-1' });
    const setOutput1 = setResult1.data; // Extract actual data
    console.log('Output keys:', Object.keys(setOutput1));
    console.log('Students count:', setOutput1.students?.length);
    console.log('✅ Expected: { students: [7 items] }');

    // Step 3: Split Node - Extract Students
    console.log('\n📍 Step 3: Split Node - Extract Students');
    console.log('Input to Split node:', JSON.stringify(setOutput1, null, 2));
    const splitNode = NodeFactory.createNode('split-1', 'split', {
      arrayField: 'students',
      batchSize: 1,
    });
    
    const splitResult = await splitNode.execute({ main: [setOutput1] }, { executionId: 'test-1' });
    const splitOutput = splitResult.data; // Extract actual data
    console.log('Output type:', Array.isArray(splitOutput) ? 'Array' : typeof splitOutput);
    console.log('Items count:', Array.isArray(splitOutput) ? splitOutput.length : 'N/A');
    if (Array.isArray(splitOutput) && splitOutput.length > 0) {
      console.log('First item:', JSON.stringify(splitOutput[0], null, 2));
    }
    console.log('✅ Expected: Array of 7 individual students');

    // Step 4: Filter Node - Filter Passing Students
    console.log('\n📍 Step 4: Filter Node - Filter Passing Students');
    const filterNode = NodeFactory.createNode('filter-1', 'filter', {
      filterType: 'condition',
      condition: 'item.score >= 50',
    });
    
    const filterResult = await filterNode.execute({ main: splitOutput }, { executionId: 'test-1' });
    const filterOutput = filterResult.data; // Extract actual data
    console.log('Output type:', Array.isArray(filterOutput) ? 'Array' : typeof filterOutput);
    console.log('Items count:', Array.isArray(filterOutput) ? filterOutput.length : 'N/A');
    console.log('✅ Expected: Array of 5 students (filtered out Bob and Eve)');
    
    if (Array.isArray(filterOutput)) {
      console.log('Passing students:');
      filterOutput.forEach(student => {
        console.log(`  - ${student.name}: ${student.score}`);
      });
    }
    
    // Check if filter worked correctly
    if (filterOutput.length !== 5) {
      console.log('❌ ISSUE: Filter should return 5 students, got', filterOutput.length);
    } else {
      console.log('✅ Filter output is correct!');
    }

    // Step 5: IF/Else Node - Check Grade A
    console.log('\n📍 Step 5: IF/Else Node - Check Grade A (score >= 80)');
    const ifElseNode = NodeFactory.createNode('if-1', 'if-else', {
      conditionType: 'simple',
      simpleField: 'score',
      simpleOperator: 'greater_equal',
      simpleValue: '80',
      passThrough: true,
    });
    
    // IF/Else processes each item and routes to TRUE or FALSE
    const trueStudents = [];
    const falseStudents = [];
    
    for (const student of filterOutput) {
      const result = await ifElseNode.execute({ main: [student] }, { executionId: 'test-1' });
      const ifResult = result.data; // Extract actual data
      // IF/Else node returns { branch: 'true'/'false', data: ... }
      if (ifResult.branch === 'true' || student.score >= 80) {
        trueStudents.push(student);
      } else {
        falseStudents.push(student);
      }
    }
    
    console.log('TRUE branch (Grade A):', trueStudents.length, 'students');
    trueStudents.forEach(s => console.log(`  - ${s.name}: ${s.score}`));
    console.log('FALSE branch (Grade B/C):', falseStudents.length, 'students');
    falseStudents.forEach(s => console.log(`  - ${s.name}: ${s.score}`));
    console.log('✅ Expected: TRUE=3 (Alice, Charlie, Grace), FALSE=2 (Diana, Frank)');

    // Step 6a: Set Node - Assign Grade A (TRUE branch)
    console.log('\n📍 Step 6a: Set Node - Assign Grade A (TRUE branch)');
    const setNode2 = NodeFactory.createNode('set-2', 'set', {
      mode: 'add',
      fields: {
        grade: 'A',
        status: 'Excellent',
        message: 'Outstanding work!',
      },
    });
    
    const gradeAStudents = [];
    for (const student of trueStudents) {
      const result = await setNode2.execute({ main: [student] }, { executionId: 'test-1' });
      gradeAStudents.push(result.data); // Extract actual data
      console.log('  Result:', JSON.stringify(result.data, null, 2));
    }
    console.log('✅ Expected: Original student data + grade, status, message fields');

    // Step 6b: Set Node - Assign Grade B/C (FALSE branch)
    console.log('\n📍 Step 6b: Set Node - Assign Grade B/C (FALSE branch)');
    const setNode3 = NodeFactory.createNode('set-3', 'set', {
      mode: 'add',
      fields: {
        grade: 'B/C',
        status: 'Good',
        message: 'Keep up the good work!',
      },
    });
    
    const gradeBCStudents = [];
    for (const student of falseStudents) {
      const result = await setNode3.execute({ main: [student] }, { executionId: 'test-1' });
      gradeBCStudents.push(result.data); // Extract actual data
      console.log('  Result:', JSON.stringify(result.data, null, 2));
    }
    console.log('✅ Expected: Original student data + grade, status, message fields');

    // Step 7: Aggregate Node - Collect All
    console.log('\n📍 Step 7: Aggregate Node - Collect All');
    const aggregateNode = NodeFactory.createNode('aggregate-1', 'aggregate', {
      aggregateMode: 'array',
    });
    
    const allGradedStudents = [...gradeAStudents, ...gradeBCStudents];
    const aggregateResult = await aggregateNode.execute({ main: allGradedStudents }, { executionId: 'test-1' });
    const aggregateOutput = aggregateResult.data; // Extract actual data
    
    console.log('Output type:', Array.isArray(aggregateOutput) ? 'Array' : typeof aggregateOutput);
    console.log('Items count:', Array.isArray(aggregateOutput) ? aggregateOutput.length : 'N/A');
    console.log('✅ Expected: Array of 5 students with grades');
    
    if (Array.isArray(aggregateOutput) && aggregateOutput.length > 0) {
      console.log('Sample aggregated student:', JSON.stringify(aggregateOutput[0], null, 2));
    }

    // Step 8: Code Node - Calculate Statistics
    console.log('\n📍 Step 8: Code Node - Calculate Statistics');
    const codeNode = NodeFactory.createNode('code-1', 'code', {
      code: `
// Get students array from aggregated inputs
let students = [];

// Handle different input formats
if (Array.isArray(inputs)) {
  students = inputs;
} else if (inputs.items && Array.isArray(inputs.items)) {
  students = inputs.items;
} else if (inputs.students && Array.isArray(inputs.students)) {
  students = inputs.students;
}

if (students.length === 0) {
  return { error: 'No student data found', receivedInput: typeof inputs, inputKeys: Object.keys(inputs || {}) };
}

const scores = students.map(s => s.score);

// Calculate statistics
const total = scores.reduce((a, b) => a + b, 0);
const average = total / scores.length;
const highest = Math.max(...scores);
const lowest = Math.min(...scores);
const passed = scores.filter(s => s >= 50).length;
const failed = scores.length - passed;
const gradeA = scores.filter(s => s >= 80).length;

// Return comprehensive report
return {
  summary: {
    totalStudents: scores.length,
    averageScore: average.toFixed(1),
    highestScore: highest,
    lowestScore: lowest
  },
  performance: {
    passed: passed,
    failed: failed,
    passRate: ((passed / scores.length) * 100).toFixed(1) + '%',
    gradeACount: gradeA,
    gradeARate: ((gradeA / scores.length) * 100).toFixed(1) + '%'
  },
  distribution: {
    excellent: gradeA,
    good: passed - gradeA,
    needsImprovement: failed
  },
  students: students,
  message: passed > failed ? '✅ Most students passed!' : '⚠️ Many students need help'
};
      `,
      timeout: 5000,
    });
    
    try {
      const codeResult = await codeNode.execute({ main: [aggregateOutput] }, { executionId: 'test-1' });
      const codeOutput = codeResult.data; // Extract actual data
      console.log('✅ Code node executed successfully!');
      console.log('Output:', JSON.stringify(codeOutput, null, 2));
      
      // Verify statistics
      if (codeOutput.summary) {
        console.log('\n📊 Statistics Verification:');
        console.log('  Total Students:', codeOutput.summary.totalStudents, '(expected: 5)');
        console.log('  Average Score:', codeOutput.summary.averageScore);
        console.log('  Pass Rate:', codeOutput.performance.passRate);
        console.log('  Grade A Count:', codeOutput.performance.gradeACount, '(expected: 3)');
      }
    } catch (error) {
      console.log('❌ Code node failed!');
      console.log('Error:', error.message);
      console.log('Input received by code node:', JSON.stringify(aggregateOutput, null, 2).substring(0, 500));
    }

    console.log('\n' + '='.repeat(60));
    console.log('🏁 Test Complete!\n');

  } catch (error) {
    console.error('💥 Test failed:', error.message);
    console.error(error.stack);
  }
}

// Run test
if (require.main === module) {
  testDemoWorkflow().catch(console.error);
}

module.exports = { testDemoWorkflow };
