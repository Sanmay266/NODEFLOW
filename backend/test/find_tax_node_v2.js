require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY,
);

async function findTaxNode() {
    console.log('Searching for tax code node...');

    // Fetch all workflows
    const { data: workflows, error } = await supabase
        .from('workflows')
        .select('id, name, nodes');

    if (error) {
        console.error('Error fetching workflows:', error);
        return;
    }

    console.log(`Scanning ${workflows.length} workflows...`);

    for (const wf of workflows) {
        if (!wf.nodes || !Array.isArray(wf.nodes)) continue;

        const taxNode = wf.nodes.find(node => {
            // Check for type 'code' and content 'tax'
            if (node.type !== 'code') return false;
            const configStr = JSON.stringify(node.data?.config || {});
            return configStr.toLowerCase().includes('tax');
        });

        if (taxNode) {
            console.log('\n--- FOUND TARGET NODE ---');
            console.log('Workflow ID:', wf.id);
            console.log('Workflow Name:', wf.name);
            console.log('Node ID:', taxNode.id);
            console.log('Current Code:');
            console.log(taxNode.data?.config?.code);
            return;
        }
    }
    console.log('No tax node found.');
}

findTaxNode();
