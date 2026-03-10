# Node Output Formats Reference

This document describes the expected output format for each node type in NodeFlow.

## Output Format Convention

All nodes return data in a **clean, unwrapped format** - NOT wrapped in `{ json: data }`. The wrapping is handled internally by the execution engine for data flow between nodes.

---

## Trigger Nodes

### Manual Trigger
**Output Format:**
```json
{
  "triggeredAt": "2025-12-30T15:00:00.000Z",
  "userId": "user-123",
  "triggerType": "manual"
}
```

### Webhook Trigger
**Output Format:**
```json
{
  "method": "POST",
  "path": "/webhook/abc123",
  "headers": {
    "content-type": "application/json"
  },
  "body": {
    "event": "user.created",
    "data": { ... }
  },
  "query": {},
  "receivedAt": "2025-12-30T15:00:00.000Z"
}
```

### Schedule Trigger
**Output Format:**
```json
{
  "scheduledTime": "2025-12-30T15:00:00.000Z",
  "executionTime": "2025-12-30T15:00:01.234Z",
  "cronExpression": "0 */5 * * *",
  "triggerType": "schedule"
}
```

---

## Processor Nodes

### Set Node

#### Mode: Set Values
**Input:** Any data
**Output:** New object with specified fields
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "role": "admin"
}
```

#### Mode: Add Fields
**Input:** `{ "id": 123 }`
**Output:** Original data + new fields
```json
{
  "id": 123,
  "timestamp": "2025-12-30T15:00:00.000Z",
  "processed": true
}
```

#### Mode: Remove Fields
**Input:** `{ "id": 123, "password": "secret", "name": "John" }`
**Output:** Original data without specified fields
```json
{
  "id": 123,
  "name": "John"
}
```

#### Mode: Calculate Statistics
**Input:** Array or Object
**Output for Array:**
```json
{
  "count": 5,
  "type": "array",
  "isEmpty": false,
  "firstItem": { "id": 1 },
  "lastItem": { "id": 5 },
  "sum": 150,
  "average": 30,
  "min": 10,
  "max": 50
}
```

**Output for Object:**
```json
{
  "count": 3,
  "type": "object",
  "keys": ["name", "email", "age"],
  "isEmpty": false,
  "sample": {
    "name": "John",
    "email": "john@example.com",
    "age": 30
  }
}
```

**Output for Empty/Null:**
```json
{
  "count": 0,
  "type": "null",
  "isEmpty": true,
  "message": "No input data received"
}
```

### Filter Node

#### Mode: By Condition
**Input:** Array of items
**Output:** Filtered array
```json
[
  { "id": 1, "status": "active", "score": 85 },
  { "id": 3, "status": "active", "score": 92 }
]
```

#### Mode: By Field Value
**Input:** Array of items
**Output:** Items matching field value
```json
[
  { "id": 2, "category": "electronics", "price": 299 },
  { "id": 5, "category": "electronics", "price": 499 }
]
```

### Split Node

**Input:** Object with array field
```json
{
  "users": ["Alice", "Bob", "Charlie"],
  "total": 3
}
```

**Output:** Array of individual items (batch size = 1)
```json
["Alice", "Bob", "Charlie"]
```

**Output:** Array of batches (batch size = 2)
```json
[
  ["Alice", "Bob"],
  ["Charlie"]
]
```

### Aggregate Node

#### Mode: Collect as Array
**Input:** Multiple items
**Output:** Array of all items
```json
[
  { "id": 1, "value": 10 },
  { "id": 2, "value": 20 },
  { "id": 3, "value": 30 }
]
```

#### Mode: Sum Values
**Input:** Array with numeric field
**Output:** Sum result
```json
{
  "sum": 150,
  "count": 5,
  "field": "amount"
}
```

#### Mode: Average Values
**Input:** Array with numeric field
**Output:** Average result
```json
{
  "average": 30,
  "sum": 150,
  "count": 5,
  "field": "score"
}
```

#### Mode: Count Items
**Input:** Array of items
**Output:** Count result
```json
{
  "count": 42,
  "countedAt": "2025-12-30T15:00:00.000Z"
}
```

### Merge Node

#### Mode: Append
**Input:** Multiple arrays
**Output:** Combined array
```json
[
  { "id": 1, "name": "Alice" },
  { "id": 2, "name": "Bob" },
  { "id": 3, "name": "Charlie" }
]
```

#### Mode: Merge Objects
**Input:** Multiple objects
**Output:** Merged object
```json
{
  "id": 1,
  "name": "Alice",
  "email": "alice@example.com",
  "role": "admin"
}
```

---

## Flow Control Nodes

### If-Else Node

**Output (True Branch):**
```json
{
  "condition": true,
  "branch": "true",
  "originalData": { ... }
}
```

**Output (False Branch):**
```json
{
  "condition": false,
  "branch": "false",
  "originalData": { ... }
}
```

### Switch Node

**Output (Matched Route):**
```json
{
  "matchedRoute": "route1",
  "matchedValue": "premium",
  "originalData": { ... }
}
```

**Output (Default Route):**
```json
{
  "matchedRoute": "default",
  "originalData": { ... }
}
```

### Loop Node

**Output:** Array of results from each iteration
```json
[
  { "iteration": 0, "result": { ... } },
  { "iteration": 1, "result": { ... } },
  { "iteration": 2, "result": { ... } }
]
```

---

## Transform Nodes

### JSON Transform Node

**Input:** Any data
**Output:** Transformed data based on mapping
```json
{
  "fullName": "John Doe",
  "contactEmail": "john@example.com",
  "userAge": 30,
  "isActive": true
}
```

### Code Node

**Input:** Any data
**Output:** Result from code execution
```json
{
  "processed": true,
  "result": "Custom processing complete",
  "data": { ... }
}
```

---

## Action Nodes

### HTTP Request Node

**Output:**
```json
{
  "statusCode": 200,
  "headers": {
    "content-type": "application/json",
    "date": "Mon, 30 Dec 2025 15:00:00 GMT"
  },
  "body": {
    "id": 123,
    "name": "John Doe",
    "email": "john@example.com"
  },
  "responseTime": 245
}
```

**Output (Error):**
```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Resource not found",
  "responseTime": 123
}
```

### Slack Node

**Output (Send Message):**
```json
{
  "success": true,
  "channel": "C123456",
  "ts": "1703952000.123456",
  "message": "Message sent successfully"
}
```

### Discord Node

**Output (Send Message):**
```json
{
  "success": true,
  "messageId": "123456789012345678",
  "channelId": "987654321098765432",
  "timestamp": "2025-12-30T15:00:00.000Z"
}
```

### Telegram Node

**Output (Send Message):**
```json
{
  "success": true,
  "messageId": 12345,
  "chatId": 67890,
  "date": 1703952000
}
```

### WhatsApp Node

**Output (Send Message):**
```json
{
  "success": true,
  "messageId": "wamid.ABC123...",
  "to": "+1234567890",
  "timestamp": "2025-12-30T15:00:00.000Z"
}
```

---

## Google Workspace Nodes

### Google Sheets Node

**Output (Read):**
```json
{
  "spreadsheetId": "abc123",
  "range": "Sheet1!A1:C10",
  "values": [
    ["Name", "Email", "Age"],
    ["Alice", "alice@example.com", "30"],
    ["Bob", "bob@example.com", "25"]
  ],
  "rowCount": 3
}
```

**Output (Write):**
```json
{
  "success": true,
  "spreadsheetId": "abc123",
  "updatedRange": "Sheet1!A1:C3",
  "updatedRows": 3,
  "updatedColumns": 3,
  "updatedCells": 9
}
```

### Gmail Node

**Output (Send Email):**
```json
{
  "success": true,
  "messageId": "abc123def456",
  "threadId": "thread789",
  "labelIds": ["SENT"]
}
```

**Output (Read Emails):**
```json
{
  "messages": [
    {
      "id": "msg123",
      "threadId": "thread456",
      "from": "sender@example.com",
      "to": "recipient@example.com",
      "subject": "Hello",
      "date": "2025-12-30T15:00:00.000Z",
      "snippet": "Email preview text..."
    }
  ],
  "resultSizeEstimate": 1
}
```

### Google Drive Node

**Output (Upload File):**
```json
{
  "success": true,
  "fileId": "1abc123def456",
  "name": "document.pdf",
  "mimeType": "application/pdf",
  "size": 1024000,
  "webViewLink": "https://drive.google.com/file/d/..."
}
```

**Output (List Files):**
```json
{
  "files": [
    {
      "id": "1abc123",
      "name": "document.pdf",
      "mimeType": "application/pdf",
      "size": 1024000,
      "createdTime": "2025-12-30T15:00:00.000Z"
    }
  ],
  "nextPageToken": null
}
```

### Google Calendar Node

**Output (Create Event):**
```json
{
  "success": true,
  "eventId": "event123",
  "summary": "Team Meeting",
  "start": "2025-12-30T15:00:00.000Z",
  "end": "2025-12-30T16:00:00.000Z",
  "htmlLink": "https://calendar.google.com/event?eid=..."
}
```

### Google Docs Node

**Output (Create Document):**
```json
{
  "success": true,
  "documentId": "doc123",
  "title": "New Document",
  "revisionId": "rev456",
  "documentUrl": "https://docs.google.com/document/d/..."
}
```

---

## Integration Nodes

### GitHub Node

**Output (Create Issue):**
```json
{
  "success": true,
  "issueNumber": 42,
  "title": "Bug Report",
  "state": "open",
  "url": "https://github.com/owner/repo/issues/42",
  "createdAt": "2025-12-30T15:00:00.000Z"
}
```

### Notion Node

**Output (Create Page):**
```json
{
  "success": true,
  "pageId": "page-123-abc",
  "url": "https://notion.so/page-123-abc",
  "title": "New Page",
  "createdTime": "2025-12-30T15:00:00.000Z"
}
```

### Airtable Node

**Output (Create Record):**
```json
{
  "success": true,
  "recordId": "rec123ABC",
  "fields": {
    "Name": "John Doe",
    "Email": "john@example.com",
    "Status": "Active"
  },
  "createdTime": "2025-12-30T15:00:00.000Z"
}
```

---

## Important Notes

### Data Flow Between Nodes

1. **Node Output**: Nodes return clean data (e.g., `{ name: "John", age: 30 }`)
2. **Internal Wrapping**: The execution engine wraps it as `{ json: { name: "John", age: 30 } }`
3. **Next Node Input**: The next node receives the wrapped format
4. **Automatic Unwrapping**: Nodes automatically unwrap `{ json: data }` to access the actual data

### Error Outputs

When a node fails, it returns:
```json
{
  "success": false,
  "error": "Error message",
  "nodeId": "node-123",
  "executionTime": 123,
  "timestamp": "2025-12-30T15:00:00.000Z"
}
```

### Empty/No Data Outputs

When a node has no data to return:
```json
{}
```

Or for array-based nodes:
```json
[]
```

---

## Testing Node Outputs

To test node outputs, use the test file:
```bash
node backend/test/set-node-fix-test.js
```

Or create custom tests following the pattern in `backend/test/set-node-fix-test.js`.
