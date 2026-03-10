
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

const nodeId = 'code-1767378964068-jowrrvizi'; // ID from recent logs
const cleanCode = `
/* 1. FIND DATA (Recursive Sort) */
const deepFlatten = (data) => {
  let results = [];
  if (!data) return results;
  if (Array.isArray(data)) {
    data.forEach(item => results.push(...deepFlatten(item)));
  } else if (typeof data === 'object') {
    const keys = Object.keys(data);
    const hasCustomer = keys.includes('customer');
    const hasValue = keys.some(k => ['total', 'value', 'analysis'].includes(k));
    if (hasCustomer && hasValue) results.push(data);
    else Object.values(data).forEach(val => results.push(...deepFlatten(val)));
  }
  return results;
};

/* 2. EXTRACT ORDERS */
const orders = deepFlatten(inputs);

/* 3. SAFE MATH (Handle $ strings and missing fields) */
const getVal = (o) => {
   const raw = o.analysis?.finalTotal ?? o.total ?? o.value;
   if (typeof raw === 'string') return parseFloat(raw.replace(/[^0-9.-]+/g, '')) || 0;
   return typeof raw === 'number' ? raw : 0;
};

/* 4. DISPLAY HELPER */
const formatDisplay = (val) => {
   if (typeof val === 'object' && val !== null) {
      return val.name || val.id || val.customer || val.title || JSON.stringify(val);
   }
   return String(val);
};

/* 5. CALCULATION & SORTING */
const totalRevenue = orders.reduce((sum, o) => sum + getVal(o), 0);
const vipOrders = orders.filter(o => o.status === 'VIP');
vipOrders.sort((a,b) => getVal(b) - getVal(a));

/* 6. GENERATE REPORT */
return {
  'Report Title': 'Daily E-Commerce Sales',
  'Generated At': new Date().toLocaleTimeString(),
  'Total Revenue': '$' + totalRevenue.toLocaleString('en-US', {minimumFractionDigits: 2}),
  'Total Orders': orders.length,
  'VIP Count': vipOrders.length,
  'Top Spender': vipOrders.length > 0 ? formatDisplay(vipOrders[0].customer) : 'None',
  'Details': orders.map(o => ({
    Customer: formatDisplay(o.customer),
    Total: '$' + getVal(o).toFixed(2),
    Status: formatDisplay(o.status)
  }))
};
`;

async function patchNode() {
    console.log(`Patching node: ${nodeId}`);

    // Fetch current state
    const { data: node, error: fetchError } = await supabase
        .from('nodes')
        .select('*')
        .eq('id', nodeId)
        .single();

    if (fetchError || !node) {
        console.error('Error fetching node (it might not be saved to DB yet?):', fetchError);
        return;
    }

    console.log('Found node. Determining field to update...');

    const updatePayload = {};
    if (node.data) {
        updatePayload.data = { ...node.data, code: cleanCode };
        console.log('Updating "data" column.');
    } else if (node.config) {
        updatePayload.config = { ...node.config, code: cleanCode };
        console.log('Updating "config" column.');
    } else {
        console.error('Node has neither data nor config column populated.');
        return;
    }

    // Update
    const { error: updateError } = await supabase
        .from('nodes')
        .update(updatePayload)
        .eq('id', nodeId);

    if (updateError) {
        console.error('Update failed:', updateError);
    } else {
        console.log('✅ SUCCESS: Node code patched in database!');
    }
}

patchNode();
