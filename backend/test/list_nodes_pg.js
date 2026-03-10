require('dotenv').config();
const { Pool } = require('pg');

async function listNodesWithPg() {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 5000,
    });

    try {
        const client = await pool.connect();
        const res = await client.query('SELECT id, name, nodes FROM workflows');

        console.log(`Found ${res.rows.length} workflows via PG.`);

        res.rows.forEach(wf => {
            console.log(`\nWorkflow: ${wf.name} (${wf.id})`);
            const nodes = typeof wf.nodes === 'string' ? JSON.parse(wf.nodes) : wf.nodes || [];

            if (nodes.length === 0) {
                console.log(' - No nodes');
            } else {
                nodes.forEach(n => {
                    const label = n.data?.label || n.data?.name || n.type;
                    console.log(` - [${n.type}] ID: ${n.id}, Label: "${label}"`);
                    // Check if this looks like the tax node
                    if (n.type === 'code' || JSON.stringify(n).toLowerCase().includes('tax')) {
                        console.log('   *** POTENTIAL MATCH ***');
                        if (n.data?.config?.code) {
                            console.log('   Code snippet: ' + n.data.config.code.substring(0, 50).replace(/\n/g, ' '));
                        }
                    }
                });
            }
        });

        client.release();
        await pool.end();
    } catch (err) {
        console.error('PG Error:', err);
        await pool.end();
    }
}

listNodesWithPg();
