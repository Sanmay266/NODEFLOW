require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY,
);

async function listAllNodesSupabase() {
    console.log('Listing all nodes (Supabase)...');

    const { data: workflows, error } = await supabase
        .from('workflows')
        .select('id, name, nodes');

    if (error) {
        console.error('Error:', error);
        return;
    }

    console.log(`Found ${workflows.length} workflows.`);

    workflows.forEach(wf => {
        console.log(`\nWorkflow: ${wf.name} (${wf.id})`);
        if (wf.nodes && Array.isArray(wf.nodes)) {
            wf.nodes.forEach(node => {
                const label = node.data?.label || node.data?.name || node.type;
                console.log(` - [${node.id}] Type: ${node.type}, Label: "${label}"`);
                // Print code snippet if it's a code node
                if (node.type === 'code' && node.data?.config?.code) {
                    const snippet = node.data.config.code.replace(/\n/g, '\\n').substring(0, 50);
                    console.log(`   Code: ${snippet}...`);
                }
            });
        } else {
            console.log(' - No nodes found');
        }
    });
}

listAllNodesSupabase();
