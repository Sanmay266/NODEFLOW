require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY,
);

async function listAllNodes() {
    console.log('Listing all nodes...');

    const { data: workflows, error } = await supabase
        .from('workflows')
        .select('id, name, nodes');

    if (error) {
        console.error('Error:', error);
        return;
    }

    workflows.forEach(wf => {
        console.log(`\nWorkflow: ${wf.name} (${wf.id})`);
        if (wf.nodes && Array.isArray(wf.nodes)) {
            wf.nodes.forEach(node => {
                console.log(` - [${node.type}] ID: ${node.id}, Label: ${node.data?.label || 'N/A'}`);
            });
        } else {
            console.log(' - No nodes found');
        }
    });
}

listAllNodes();
