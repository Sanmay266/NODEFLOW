# Node Port Architecture - n8n Inspired

## Philosophy (Based on n8n)

**Not all nodes need all ports!** Ports should be contextual based on node type and functionality.

## Port Types

### Input Ports
1. **Main Input** - Standard data flow input
2. **Trigger Input** - For trigger nodes (usually none)

### Output Ports
1. **Main Output** - Standard success output
2. **Error Output** - Only for nodes that can fail gracefully
3. **Conditional Outputs** - For branching logic (if/else, switch)
4. **Multiple Outputs** - For split/filter operations

---

## Node Categories & Port Configurations

### 1. Trigger Nodes
**Ports:** No inputs, single output

**Examples:**
- Webhook Trigger: `[] → [trigger]`
- Schedule Trigger: `[] → [trigger]`
- Manual Trigger: `[] → [trigger]`
- Email Trigger: `[] → [trigger]`

**Rationale:** Triggers start workflows, they don't receive data

---

### 2. Action Nodes (Can Fail)
**Ports:** Single input, main + error outputs

**Examples:**
- HTTP Request: `[input] → [success, error]`
- Gmail Send: `[input] → [success, error]`
- Google Sheets: `[input] → [success, error]`
- Database Query: `[input] → [success, error]`
- Slack Message: `[input] → [success, error]`

**Rationale:** External API calls can fail, need error handling

---

### 3. Data Processors (Rarely Fail)
**Ports:** Single input, single output

**Examples:**
- JSON Transform: `[input] → [output]`
- Set Variables: `[input] → [output]`
- Filter: `[input] → [output]`
- Sort: `[input] → [output]`
- Limit: `[input] → [output]`

**Rationale:** Pure data operations rarely fail, errors are exceptions

---

### 4. Flow Control Nodes
**Ports:** Single input, multiple conditional outputs

**Examples:**
- If/Else: `[input] → [true, false]`
- Switch: `[input] → [case1, case2, case3, default]`
- Router: `[input] → [route1, route2, route3]`

**Rationale:** Branching logic needs multiple paths

---

### 5. Data Manipulation Nodes
**Ports:** Single input, multiple outputs

**Examples:**
- Split: `[input] → [items]` (splits array into individual items)
- Merge: `[input1, input2] → [output]` (multiple inputs!)
- Aggregate: `[input] → [output]`

**Rationale:** Data transformation may need special handling

---

### 6. Utility Nodes
**Ports:** Single input, single output (no error port)

**Examples:**
- Wait/Delay: `[input] → [output]`
- No-Op: `[input] → [output]`
- Function: `[input] → [output]` (errors are exceptions)

**Rationale:** Simple operations, errors are rare

---

## Port Configuration System

### Default Port Definitions

```javascript
const PORT_CONFIGS = {
  // Triggers - no inputs
  'trigger': {
    inputs: [],
    outputs: [
      { id: 'trigger', name: 'Trigger', type: 'main' }
    ]
  },
  
  // Actions with error handling
  'action-with-error': {
    inputs: [
      { id: 'input', name: 'Input', type: 'main' }
    ],
    outputs: [
      { id: 'success', name: 'Success', type: 'main' },
      { id: 'error', name: 'Error', type: 'error' }
    ]
  },
  
  // Simple processors
  'processor': {
    inputs: [
      { id: 'input', name: 'Input', type: 'main' }
    ],
    outputs: [
      { id: 'output', name: 'Output', type: 'main' }
    ]
  },
  
  // Conditional branching
  'if-else': {
    inputs: [
      { id: 'input', name: 'Input', type: 'main' }
    ],
    outputs: [
      { id: 'true', name: 'True', type: 'conditional' },
      { id: 'false', name: 'False', type: 'conditional' }
    ]
  },
  
  // Switch with multiple cases
  'switch': {
    inputs: [
      { id: 'input', name: 'Input', type: 'main' }
    ],
    outputs: [
      { id: 'case1', name: 'Case 1', type: 'conditional' },
      { id: 'case2', name: 'Case 2', type: 'conditional' },
      { id: 'case3', name: 'Case 3', type: 'conditional' },
      { id: 'default', name: 'Default', type: 'conditional' }
    ]
  },
  
  // Merge with multiple inputs
  'merge': {
    inputs: [
      { id: 'input1', name: 'Input 1', type: 'main' },
      { id: 'input2', name: 'Input 2', type: 'main' }
    ],
    outputs: [
      { id: 'output', name: 'Output', type: 'main' }
    ]
  }
};
```

---

## Node Type to Port Config Mapping

```javascript
const NODE_PORT_MAPPING = {
  // Triggers
  'webhook-trigger': 'trigger',
  'schedule-trigger': 'trigger',
  'manual-trigger': 'trigger',
  'email-trigger': 'trigger',
  
  // Actions with error handling
  'http-request': 'action-with-error',
  'gmail': 'action-with-error',
  'google-sheets': 'action-with-error',
  'google-drive': 'action-with-error',
  'google-calendar': 'action-with-error',
  'slack': 'action-with-error',
  'discord': 'action-with-error',
  'database': 'action-with-error',
  'airtable': 'action-with-error',
  'notion': 'action-with-error',
  'github': 'action-with-error',
  'stripe': 'action-with-error',
  'twilio': 'action-with-error',
  'sendgrid': 'action-with-error',
  
  // Processors (no error port)
  'json-transform': 'processor',
  'set': 'processor',
  'filter': 'processor',
  'sort': 'processor',
  'limit': 'processor',
  'aggregate': 'processor',
  'code': 'processor',
  
  // Flow control
  'if-else': 'if-else',
  'switch': 'switch',
  
  // Special
  'merge': 'merge',
  'wait': 'processor',
  'loop': 'processor'
};
```

---

## Visual Design (n8n Style)

### Port Styling by Type

```css
/* Main ports - neutral gray */
.port-main {
  background: #94a3b8;
  border: 2px solid #64748b;
}

/* Error ports - red */
.port-error {
  background: #ef4444;
  border: 2px solid #dc2626;
}

/* Conditional ports - blue */
.port-conditional {
  background: #3b82f6;
  border: 2px solid #2563eb;
}

/* Trigger ports - green */
.port-trigger {
  background: #10b981;
  border: 2px solid #059669;
}
```

### Port Labels

```javascript
// Show labels on hover or always for conditional ports
<div className="port-label">
  {port.name}
</div>
```

---

## Implementation Plan

### Phase 1: Update Port System (2 hours)

1. **Create `NodePortConfig.js`**
   - Define PORT_CONFIGS
   - Define NODE_PORT_MAPPING
   - Export getPortConfig(nodeType) function

2. **Update `NodeTypes.js`**
   - Import port configs
   - Use dynamic port configuration
   - Style ports by type
   - Add port labels

3. **Update `DEFAULT_NODE_IO`**
   - Replace with smart port configs
   - Remove unnecessary error ports

### Phase 2: Add 10 New Nodes (3 hours)

#### New Nodes to Add:

1. **Slack** (action-with-error)
   - Send message
   - Post to channel
   - Update message

2. **Discord** (action-with-error)
   - Send webhook
   - Post message
   - Create embed

3. **Airtable** (action-with-error)
   - Create record
   - Update record
   - List records

4. **Notion** (action-with-error)
   - Create page
   - Update page
   - Query database

5. **GitHub** (action-with-error)
   - Create issue
   - Create PR
   - Add comment

6. **JSON Transform** (processor)
   - JSONata expressions
   - JMESPath queries
   - Custom transforms

7. **Code** (processor)
   - JavaScript execution
   - Python execution (future)
   - Custom logic

8. **Set Variables** (processor)
   - Set values
   - Modify data
   - Add fields

9. **Filter** (processor)
   - Filter by condition
   - Remove items
   - Keep matching

10. **Split/Aggregate** (special)
    - Split array to items
    - Aggregate items to array
    - Batch processing

### Phase 3: Backend Implementation (4 hours)

Create backend node classes for each new node:
- `backend/services/nodes/SlackNode.js`
- `backend/services/nodes/DiscordNode.js`
- `backend/services/nodes/AirtableNode.js`
- `backend/services/nodes/NotionNode.js`
- `backend/services/nodes/GitHubNode.js`
- `backend/services/nodes/JsonTransformNode.js`
- `backend/services/nodes/CodeNode.js`
- `backend/services/nodes/SetNode.js`
- `backend/services/nodes/FilterNode.js`
- `backend/services/nodes/SplitAggregateNode.js`

### Phase 4: Add Logos (30 min)

Add SVG logos to `NodeLogos.js` for:
- Slack
- Discord
- Airtable
- Notion
- GitHub
- (Others use generic icons)

---

## Benefits of This Approach

1. **Cleaner Canvas** - No unnecessary error ports cluttering the view
2. **Better UX** - Users understand which nodes can fail
3. **n8n Compatibility** - Similar mental model to n8n
4. **Flexible** - Easy to add custom port configurations
5. **Visual Clarity** - Color-coded ports by type
6. **Scalable** - Easy to add new node types

---

## Example: Before vs After

### Before (All nodes have error ports)
```
[Trigger] → [Output]
[HTTP] → [Success, Error]
[Transform] → [Success, Error]  ❌ Unnecessary!
[If/Else] → [Success, Error]    ❌ Wrong!
```

### After (Smart port configuration)
```
[Trigger] → [Trigger]
[HTTP] → [Success, Error]       ✅ Can fail
[Transform] → [Output]          ✅ Simple
[If/Else] → [True, False]       ✅ Conditional
```

---

## Next Steps

1. ✅ Review this architecture
2. Create `NodePortConfig.js`
3. Update `NodeTypes.js` with dynamic ports
4. Add 10 new nodes (backend + frontend)
5. Add logos for new nodes
6. Test port connections
7. Update documentation

**Estimated Total Time: 9-10 hours**

Ready to implement? Let's start with the port configuration system!
