require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY,
);

async function findAndUpdateNode() {
    console.log('Searching for node enrich-1...');

    // Fetch all workflows
    const { data: workflows, error } = await supabase
        .from('workflows')
        .select('id, name, nodes');

    if (error) {
        console.error('Error fetching workflows:', error);
        return;
    }

    let targetWf = null;
    let targetNodeIndex = -1;

    for (const wf of workflows) {
        if (!wf.nodes || !Array.isArray(wf.nodes)) continue;

        const idx = wf.nodes.findIndex(n => n.id === 'enrich-1');
        if (idx !== -1) {
            targetWf = wf;
            targetNodeIndex = idx;
            console.log(`Found node enrich-1 in workflow: ${wf.name} (${wf.id})`);
            break;
        }
    }

    if (!targetWf) {
        console.error('Node enrich-1 not found in any workflow.');
        return;
    }

    // Define new code
    const newCode = `// Validation: Check if we have inputs
if (!inputs || inputs.length === 0) {
  throw new Error("No input data received from previous node");
}

const results = [];

// Process each input item
for (const item of inputs) {
  // Validation: Check for required amount field
  if (item.amount === undefined || item.amount === null) {
    throw new Error("Input item is missing required 'amount' field");
  }

  const amount = Number(item.amount);
  if (isNaN(amount)) {
    throw new Error("Input 'amount' is not a valid number");
  }

  // Calculate Tax (20%)
  const taxRate = 0.20;
  const tax = amount * taxRate;
  const total = amount + tax;

  // Correct Output Format: Append tax info to item
  results.push({
    ...item,
    tax_calculation: {
      original_amount: amount,
      tax_rate: "20%",
      tax_value: tax,
      total_with_tax: total
    },
    // Top level for convenience if needed
    tax: tax,
    total: total
  });
}

// Return the correctly formatted array of items
return results;`;

    // Update the node's config
    targetWf.nodes[targetNodeIndex].data = targetWf.nodes[targetNodeIndex].data || {};
    targetWf.nodes[targetNodeIndex].data.config = targetWf.nodes[targetNodeIndex].data.config || {};
    targetWf.nodes[targetNodeIndex].data.config.code = newCode;

    // Save back to DB
    const { error: updateError } = await supabase
        .from('workflows')
        .update({ nodes: targetWf.nodes })
        .eq('id', targetWf.id);

    if (updateError) {
        console.error('Failed to update workflow:', updateError);
    } else {
        console.log('Successfully updated node enrich-1 code!');
        console.log('New Code Preview:\n', newCode.split('\n')[0], '...');
    }
}

findAndUpdateNode();
