require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { v5: uuidv5 } = require('uuid');
const fs = require('fs');
const path = require('path');

const NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Supabase URL or Key is missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function syncTemplates() {
    try {
        const templatesPath = path.join(__dirname, 'templates', 'workflow-templates.json');
        const templatesData = JSON.parse(fs.readFileSync(templatesPath, 'utf8'));

        for (const template of templatesData.templates) {
            console.log(`Syncing template: ${template.name}`);

            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const templateId = uuidRegex.test(template.id) ? template.id : uuidv5(template.id, NAMESPACE);

            const { error } = await supabase
                .from('workflow_templates')
                .upsert({
                    id: templateId,
                    name: template.name,
                    description: template.description,
                    category: template.category,
                    icon: template.icon,
                    difficulty: template.difficulty,
                    estimated_time: template.estimatedTime,
                    tags: template.tags,
                    use_cases: template.useCases,
                    features: template.features,
                    nodes: template.workflow?.nodes || template.nodes || [],
                    connections: template.workflow?.connections || template.connections || [],
                    is_public: true,
                    created_by: null
                });

            if (error) {
                console.error(`Error syncing template ${template.name}:`, error);
            } else {
                console.log(`Success: ${template.name}`);
            }
        }
    } catch (err) {
        console.error("Failed to sync templates:", err);
    }
}

syncTemplates();
