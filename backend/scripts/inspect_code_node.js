
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { createClient } = require('@supabase/supabase-js');

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY) {
    console.error('Missing Supabase credentials');
    process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

async function inspectNode() {
    console.log('Inspecting node: code-1767375846092-5rkaydxtn');

    // Try finding it in 'nodes' table first
    const { data: nodes, error } = await supabase
        .from('nodes')
        .select('*')
        .eq('id', 'code-1767375846092-5rkaydxtn');

    if (error) {
        console.error('Error fetching node:', error);
    } else if (nodes && nodes.length > 0) {
        const node = nodes[0];
        console.log('--- NODE FOUND ---');
        console.log('ID:', node.id);
        console.log('Type:', node.type);
        console.log('Config Code:', node.data?.code || node.config?.code || 'N/A');

        // Check for specific problematic string
        const code = node.data?.code || node.config?.code || '';
        if (code.includes('analysis.finalTotal')) {
            console.log('⚠️ DANGER: Node still contains OLD unsafe code!');
        } else {
            console.log('✅ Node seems to have NEW/SAFE code.');
        }
    } else {
        console.log('Node not found in DB.');
    }
}

inspectNode();
