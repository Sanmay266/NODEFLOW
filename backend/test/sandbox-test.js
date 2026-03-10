const ivm = require('isolated-vm');

async function test() {
  const isolate = new ivm.Isolate({ memoryLimit: 128 });
  const context = await isolate.createContext();
  
  // Test 1: Simple expression
  console.log('Test 1: Simple expression');
  const script1 = await isolate.compileScript('5 + 3');
  const result1 = await script1.run(context);
  console.log('Result:', result1); // Should be 8
  
  // Test 2: Function with return
  console.log('\nTest 2: Function with return');
  const script2 = await isolate.compileScript('(function() { return 42; })()');
  const result2 = await script2.run(context);
  console.log('Result:', result2);
  
  // Test 3: Object return with JSON
  console.log('\nTest 3: Object return with JSON');
  await context.global.set('_result', new ivm.Reference(function(value) {
    this._resultValue = value;
  }));
  
  const script3 = await isolate.compileScript(`
    const result = { value: 42 };
    JSON.stringify(result);
  `);
  const result3 = await script3.run(context);
  console.log('Result (JSON string):', result3);
  if (result3) {
    console.log('Parsed:', JSON.parse(result3));
  }
  
  isolate.dispose();
}

test().catch(console.error);
