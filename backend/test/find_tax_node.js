require('dotenv').config();
const { Pool } = require('pg');

const findTaxNode = async () => {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 5000,
    });

    try {
        const client = await pool.connect();

        // Search for 'tax' in node configuration (assuming 'code' or 'name' is stored in config column)
        // Schema is unknown, so first we check tables
        const tablesRes = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
        `);
        // console.log('Tables:', tablesRes.rows.map(r => r.table_name).join(', '));

        // Assuming 'nodes' table exists, or maybe 'workflows'
        // Let's try to guess the structure or just search common tables

        // If there is a 'nodes' table
        if (tablesRes.rows.some(r => r.table_name === 'nodes')) {
            const res = await client.query(`
                SELECT id, type, config 
                FROM nodes 
                WHERE config::text ILIKE '%tax%' OR type = 'code'
                LIMIT 5
            `);
            console.log('--- Found Nodes ---');
            res.rows.forEach(row => {
                if (JSON.stringify(row.config).toLowerCase().includes('tax')) {
                    console.log(`Node ID: ${row.id}`);
                    console.log(`Type: ${row.type}`);
                    console.log('Config:', JSON.stringify(row.config, null, 2));
                }
            });
        }

        client.release();
        await pool.end();
    } catch (err) {
        console.error('Error:', err.message);
        await pool.end();
    }
};

findTaxNode();
