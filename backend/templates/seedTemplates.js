const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const { v5: uuidv5, v4: uuidv4 } = require('uuid');

// A constant namespace for generating deterministic UUIDs from template slugs
const NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials in .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const templatesPath = path.join(__dirname, 'workflow-templates.json');

async function seedTemplates() {
    try {
        console.log(`Reading templates from ${templatesPath}...`);
        const data = JSON.parse(fs.readFileSync(templatesPath, 'utf8'));
        const templates = data.templates || [];

        if (templates.length === 0) {
            console.log('No templates found in the file.');
            return;
        }

        console.log(`Found ${templates.length} templates. Generating SQL script...`);

        const formattedTemplates = templates.map(t => {
            // Validate or create a UUID for the template id
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const validId = uuidRegex.test(t.id) ? t.id : uuidv5(t.id, NAMESPACE);

            return {
                id: validId,
                name: t.name,
                description: t.description,
                category: t.category,
                icon: t.icon,
                difficulty: t.difficulty,
                estimated_time: t.estimatedTime,
                tags: t.tags || [],
                use_cases: t.useCases || [],
                features: t.features || [],
                nodes: t.workflow?.nodes || t.nodes || [],
                connections: t.workflow?.connections || t.connections || [],
            };
        });

        // Generate SQL
        let sqlContent = '-- Supabase SQL Database Seed for Workflow Templates\n\n';

        for (const t of formattedTemplates) {
            const escapeSql = (str) => {
                if (!str) return 'NULL';
                return "'" + str.replace(/'/g, "''") + "'";
            };

            const jsonStr = (obj) => {
                if (!obj) return "'[]'::jsonb";
                return "'" + JSON.stringify(obj).replace(/'/g, "''") + "'::jsonb";
            };

            sqlContent += `INSERT INTO public.workflow_templates (id, name, description, category, icon, difficulty, estimated_time, tags, use_cases, features, nodes, connections, is_public, created_by)
VALUES (${escapeSql(t.id)}, ${escapeSql(t.name)}, ${escapeSql(t.description)}, ${escapeSql(t.category)}, ${escapeSql(t.icon)}, ${escapeSql(t.difficulty)}, ${escapeSql(t.estimated_time)}, ${jsonStr(t.tags)}, ${jsonStr(t.use_cases)}, ${jsonStr(t.features)}, ${jsonStr(t.nodes)}, ${jsonStr(t.connections)}, true, null)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name, description = EXCLUDED.description, category = EXCLUDED.category, icon = EXCLUDED.icon, difficulty = EXCLUDED.difficulty, estimated_time = EXCLUDED.estimated_time, tags = EXCLUDED.tags, use_cases = EXCLUDED.use_cases, features = EXCLUDED.features, nodes = EXCLUDED.nodes, connections = EXCLUDED.connections;
\n`;
        }

        const outPath = path.join(__dirname, 'seed_templates.sql');
        fs.writeFileSync(outPath, sqlContent);

        console.log(`Successfully generated SQL script at: ${outPath}`);

        // Also upsert directly via Supabase client
        console.log('Upserting templates directly into Supabase...');
        for (const t of formattedTemplates) {
            const { error: upsertError } = await supabase
                .from('workflow_templates')
                .upsert({
                    id: t.id,
                    name: t.name,
                    description: t.description,
                    category: t.category,
                    icon: t.icon,
                    difficulty: t.difficulty,
                    estimated_time: t.estimated_time,
                    tags: t.tags,
                    use_cases: t.use_cases,
                    features: t.features,
                    nodes: t.nodes,
                    connections: t.connections,
                    is_public: true,
                    created_by: null,
                }, { onConflict: 'id' });

            if (upsertError) {
                console.error(`Failed to upsert template "${t.name}":`, upsertError.message);
            } else {
                console.log(`  ✅ ${t.name}`);
            }
        }

        console.log('Done! All templates seeded.');
    } catch (error) {
        console.error('Script failed:', error);
    }
}

seedTemplates();
