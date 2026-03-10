require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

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
            const { error } = await supabase
                .from('workflow_templates')
                .upsert({
                    id: template.id,
                    name: template.name,
                    description: template.description,
                    category: template.category,
                    icon: template.icon,
                    difficulty: template.difficulty,
                    estimated_time: template.estimatedTime,
                    tags: template.tags,
                    use_cases: template.useCases,
                    workflow: template.workflow,
                    is_active: true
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
