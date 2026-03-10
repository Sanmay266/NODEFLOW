const { executeInSandbox } = require('../utils/sandboxExecutor');

async function test() {
    // Case 1: Normal code with real newlines (Should work)
    const codeNormal = `
    // This is a comment
    const a = 10;
    return a * 2;
  `;

    // Case 2: Code with escaped newlines (Simulating the potential bug)
    // If \n is escaped to \\n, it becomes a literal sequence of characters, not a line break.
    // Then "// This is a comment \\n const a = 10; ..." is ALL a comment.
    const codeEscaped = '// This is a comment \\n const a = 10; \\n return a * 2;';

    const context = {
        inputs: [],
        context: {},
    };

    console.log('--- Case 1: Normal Newlines ---');
    try {
        const res1 = await executeInSandbox(codeNormal, context, { timeout: 1000 });
        console.log('Result:', res1); // Expected: 20
    } catch (e) {
        console.error('Error:', e.message);
    }

    console.log('\n--- Case 2: Escaped Newlines ---');
    try {
        const res2 = await executeInSandbox(codeEscaped, context, { timeout: 1000 });
        console.log('Result:', res2); // Expected: undefined (if hypothesis is correct)
    } catch (e) {
        console.error('Error:', e.message);
    }
}

test();
