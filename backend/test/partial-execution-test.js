const axios = require('axios');
const assert = require('assert');

const API_URL = 'http://localhost:4000/api';
let token;
let workflowId;

async function runTest() {
    try {
        console.log('Starting Partial Execution Test...');

        // 1. Login (using dev bypass if available, or register/login)
        // Assuming dev token bypass works as per api.js
        // Or just try to get a token via login
        try {
            const loginRes = await axios.post(`${API_URL}/auth/login`, {
                email: 'test@example.com',
                password: 'password123',
            });
            token = loginRes.data.token;
        } catch (e) {
            // If login fails, try to register
            try {
                const regRes = await axios.post(`${API_URL}/auth/register`, {
                    email: 'test@example.com',
                    password: 'password123',
                });
                token = regRes.data.token;
            } catch (regErr) {
                console.log('Login/Register failed, trying dev token');
                token = 'dev-token-bypass-auth';
            }
        }

        console.log('Token obtained/set.');

        // 2. Create a workflow
        const workflowRes = await axios.post(`${API_URL}/workflows`, {
            name: 'Partial Exec Test Workflow',
            description: 'Testing unsaved code execution',
        }, { headers: { Authorization: `Bearer ${token}` } });

        workflowId = workflowRes.data.id;
        console.log(`Workflow created: ${workflowId}`);

        // Default Code Node
        const codeNodeId = 'code-1';
        const originalCode = 'return { value: "original" };';
        const newCode = 'return { value: "modified" };';

        const nodes = [
            {
                id: codeNodeId,
                type: 'code',
                position: { x: 100, y: 100 },
                data: {
                    config: {
                        code: originalCode,
                    },
                },
            },
        ];

        // Update workflow with original code
        await axios.put(`${API_URL}/workflows/${workflowId}`, {
            nodes,
            connections: [],
        }, { headers: { Authorization: `Bearer ${token}` } });
        console.log('Workflow saved with ORIGINAL code.');

        // 3. Execute Upstream with OVERRIDE
        // We send local nodes with NEW code
        const overrideNodes = [
            {
                id: codeNodeId,
                type: 'code',
                position: { x: 100, y: 100 },
                data: {
                    config: {
                        code: newCode,
                    }, // Unsaved change!
                },
            },
        ];

        console.log('Executing upstream with CODE OVERRIDE...');
        const execRes = await axios.post(`${API_URL}/workflows/${workflowId}/execute-upstream`, {
            targetNodeId: codeNodeId, // Execute up to (and including for tests usually?)
            // In my implementation, execute-upstream executes the subgraph defined by nodeIds. 
            // We usually include the target node in nodeIds if we want to run it.
            // Frontend logic includes target in executionOrder if we want to run it.
            nodeIds: [codeNodeId],
            nodes: overrideNodes,
            connections: [],
        }, { headers: { Authorization: `Bearer ${token}` } });

        // 4. Verify Output
        const result = execRes.data;
        console.log('Execution Result:', JSON.stringify(result, null, 2));

        const outputData = result.nodeResults[codeNodeId].data;
        console.log('Node Output:', outputData);

        if (outputData.value === 'modified') {
            console.log('✅ TEST PASSED: Executed MODIFIED (unsaved) code!');
        } else if (outputData.value === 'original') {
            console.error('❌ TEST FAILED: Executed ORIGINAL (saved) code. Override failed.');
            process.exit(1);
        } else {
            console.error('❌ TEST FAILED: Unexpected output.');
            process.exit(1);
        }

    } catch (error) {
        console.error('Test Error:', error.response ? error.response.data : error.message);
        process.exit(1);
    }
}

runTest();
