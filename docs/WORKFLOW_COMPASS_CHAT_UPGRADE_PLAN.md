# Workflow Compass Chat Interface - Upgrade Plan

## Overview
Upgrade the existing Workflow Compass from a static analysis panel to an interactive chat interface while maintaining all existing functionality.

## Current State Analysis

### Backend (✅ Well Implemented)
- **Location**: `backend/services/WorkflowCompass.js`
- **Features**:
  - Static analysis (graph, config, types, security)
  - LLM integration (OpenAI, Anthropic, Google, Ollama)
  - Health scoring
  - Issue detection with categories
  - Risk assessment
  - Node suggestions

### Frontend (✅ Well Implemented)
- **Location**: `frontend/src/components/CompassPanel.js`
- **Features**:
  - Health score display
  - Issues grouped by category
  - Suggestions and risks tabs
  - LLM provider configuration
  - Node highlighting

## Upgrade Requirements

### 1. Chat Interface Features
- **Conversational AI**: Users can ask questions about their workflow
- **Context Awareness**: Full workflow JSON sent with each message
- **Persistent History**: Conversation history stored per workflow
- **Smart Responses**: 
  - Explain workflow functionality
  - Debug errors and issues
  - Suggest improvements
  - Recommend nodes and connections
  - Answer "what does this workflow do?" even for old workflows

### 2. Example User Queries
```
- "What does this workflow do?"
- "Why am I getting this error in the HTTP Request node?"
- "How can I make this workflow more efficient?"
- "What node should I add next?"
- "Explain the data flow in this workflow"
- "How do I handle errors better?"
- "What's the best way to process multiple items?"
- "Why is this node not executing?"
```

### 3. Technical Requirements
- ✅ Don't break existing code
- ✅ Keep all current analysis features
- ✅ Add chat as a new tab (not replace existing tabs)
- ✅ Send full workflow JSON for context
- ✅ Support conversation history
- ✅ Maintain LLM provider flexibility

## Implementation Plan

### Phase 1: Backend Chat Service (Week 1)

#### 1.1 Create Chat Service
**File**: `backend/services/WorkflowCompassChat.js`

Features:
- Conversation management
- Context building (workflow + history)
- LLM prompt engineering for chat
- Response streaming support
- Conversation history storage

#### 1.2 Create Chat API Routes
**File**: `backend/routes/compass.js` (extend existing)

New endpoints:
```
POST /api/compass/chat/:workflowId
  - Send a chat message
  Body: { message, conversationId? }
  Response: { reply, conversationId, suggestions? }

GET /api/compass/chat/:workflowId/history
  - Get conversation history
  Response: { conversations: [...] }

DELETE /api/compass/chat/:workflowId/:conversationId
  - Clear conversation history
```

#### 1.3 Conversation Storage
**Options**:
- In-memory (simple, for MVP)
- Database (Supabase - for persistence)
- Redis (for production scale)

**Structure**:
```javascript
{
  workflowId: string,
  conversationId: string,
  messages: [
    { role: 'user', content: string, timestamp: Date },
    { role: 'assistant', content: string, timestamp: Date }
  ],
  workflowSnapshot: { nodes, connections }, // Workflow state at conversation start
  createdAt: Date,
  updatedAt: Date
}
```

### Phase 2: Frontend Chat Interface (Week 1-2)

#### 2.1 Create Chat Component
**File**: `frontend/src/components/CompassChat.js`

Features:
- Chat message list with scrolling
- Message input with send button
- Typing indicator
- Message formatting (markdown support)
- Code block highlighting
- Node reference links (clickable)
- Suggested follow-up questions

#### 2.2 Update CompassPanel
**File**: `frontend/src/components/CompassPanel.js` (modify)

Changes:
- Add "Chat" tab alongside Issues/Tips/Risks
- Integrate CompassChat component
- Pass workflow context to chat
- Handle node highlighting from chat responses

#### 2.3 Chat UI Design
```
┌─────────────────────────────────────┐
│ Compass                    [⚙] [×] │
├─────────────────────────────────────┤
│ Health Score: A (92/100)            │
├─────────────────────────────────────┤
│ [Issues] [Tips] [Risks] [💬 Chat]  │
├─────────────────────────────────────┤
│                                     │
│ 🤖 Hi! I'm your workflow assistant. │
│    Ask me anything about your       │
│    workflow.                        │
│                                     │
│ 👤 What does this workflow do?     │
│                                     │
│ 🤖 This workflow is triggered by a │
│    webhook and processes incoming   │
│    data through 3 steps:            │
│    1. HTTP Request to fetch data    │
│    2. Code node to transform it     │
│    3. Telegram to send notification │
│                                     │
│    [View HTTP Request Node →]       │
│                                     │
│ 👤 How can I make it faster?       │
│                                     │
│ 🤖 ...                              │
│                                     │
├─────────────────────────────────────┤
│ [Type your question...]      [Send]│
└─────────────────────────────────────┘
```

### Phase 3: LLM Prompt Engineering (Week 2)

#### 3.1 System Prompt for Chat
```
You are an expert workflow automation assistant for NodeFlow, a visual workflow automation platform similar to n8n. You help users understand, debug, and improve their workflows.

CONTEXT:
- You have access to the complete workflow JSON including all nodes, connections, and configurations
- You can see the workflow's execution history and any errors
- You understand all node types and their capabilities

YOUR CAPABILITIES:
1. Explain what workflows do in plain English
2. Debug errors and suggest fixes
3. Recommend nodes and connections
4. Suggest performance improvements
5. Identify security and reliability issues
6. Answer questions about workflow logic

RESPONSE STYLE:
- Be conversational and helpful
- Use emojis sparingly for clarity (✅ ❌ 💡 ⚠️)
- Reference specific nodes by name when relevant
- Provide actionable suggestions
- Keep responses concise but complete
- Use markdown for formatting
- Highlight code with backticks

When referencing nodes, use this format: `[NodeName]` so the UI can make them clickable.
```

#### 3.2 Context Building
For each chat message, include:
```javascript
{
  workflow: {
    name, description,
    nodes: [...], // Full node details
    connections: [...],
    metadata: { created, updated, version }
  },
  analysis: {
    issues: [...], // Current issues
    healthScore: {...},
    stats: {...}
  },
  conversationHistory: [
    { role, content, timestamp }
  ],
  userQuestion: "..."
}
```

#### 3.3 Response Format
```javascript
{
  reply: "Main response text with markdown",
  suggestions: [
    { type: 'node', nodeType: 'error-trigger', reason: '...' },
    { type: 'action', action: 'highlight', nodeId: 'node-123' }
  ],
  followUpQuestions: [
    "Would you like me to explain the data flow?",
    "Should I suggest error handling improvements?"
  ]
}
```

### Phase 4: Advanced Features (Week 3)

#### 4.1 Smart Node References
- Parse LLM responses for node mentions
- Make node names clickable
- Highlight referenced nodes on canvas
- Show node details in tooltip

#### 4.2 Suggested Actions
- "Add this node" buttons in chat
- "Fix this issue" quick actions
- "Apply suggestion" one-click fixes

#### 4.3 Conversation Management
- Multiple conversation threads per workflow
- Conversation naming/labeling
- Search within conversations
- Export conversation history

#### 4.4 Workflow Snapshots
- Store workflow state at conversation start
- Compare current vs. snapshot
- "What changed since we last talked?"

### Phase 5: Testing & Polish (Week 3)

#### 5.1 Test Scenarios
- [ ] Empty workflow chat
- [ ] Complex workflow explanation
- [ ] Error debugging
- [ ] Node suggestions
- [ ] Old workflow explanation (created days ago)
- [ ] Multi-turn conversations
- [ ] Different LLM providers
- [ ] Conversation history persistence

#### 5.2 Performance Optimization
- Debounce typing indicators
- Lazy load conversation history
- Cache workflow analysis
- Stream LLM responses

#### 5.3 Error Handling
- LLM API failures
- Rate limiting
- Invalid responses
- Network errors

## File Structure

```
backend/
├── services/
│   ├── WorkflowCompass.js (existing - keep as is)
│   └── WorkflowCompassChat.js (new)
├── routes/
│   └── compass.js (extend with chat endpoints)
└── models/
    └── CompassConversation.js (new - optional)

frontend/
└── src/
    └── components/
        ├── CompassPanel.js (modify - add chat tab)
        ├── CompassChat.js (new)
        └── CompassChatMessage.js (new)
```

## API Specification

### POST /api/compass/chat/:workflowId
Send a chat message and get AI response.

**Request**:
```json
{
  "message": "What does this workflow do?",
  "conversationId": "conv-123" // optional, for continuing conversation
}
```

**Response**:
```json
{
  "conversationId": "conv-123",
  "reply": "This workflow is triggered by a webhook...",
  "suggestions": [
    {
      "type": "node",
      "nodeType": "error-trigger",
      "reason": "Add error handling"
    }
  ],
  "followUpQuestions": [
    "Would you like me to explain the data flow?",
    "Should I suggest improvements?"
  ],
  "referencedNodes": ["node-1", "node-3"],
  "timestamp": "2024-01-03T10:30:00Z"
}
```

### GET /api/compass/chat/:workflowId/history
Get conversation history for a workflow.

**Response**:
```json
{
  "conversations": [
    {
      "id": "conv-123",
      "title": "Workflow explanation",
      "messages": [
        {
          "role": "user",
          "content": "What does this workflow do?",
          "timestamp": "2024-01-03T10:30:00Z"
        },
        {
          "role": "assistant",
          "content": "This workflow...",
          "timestamp": "2024-01-03T10:30:05Z"
        }
      ],
      "createdAt": "2024-01-03T10:30:00Z",
      "updatedAt": "2024-01-03T10:35:00Z"
    }
  ]
}
```

## Prompt Examples

### Example 1: Workflow Explanation
**User**: "What does this workflow do?"

**System Context**:
```json
{
  "workflow": {
    "name": "Customer Onboarding",
    "nodes": [
      { "id": "1", "type": "webhook-trigger", "name": "New Customer" },
      { "id": "2", "type": "http-request", "name": "Fetch User Data" },
      { "id": "3", "type": "code", "name": "Transform Data" },
      { "id": "4", "type": "telegram", "name": "Send Welcome" }
    ]
  }
}
```

**AI Response**:
```
This workflow handles customer onboarding:

1. **Triggered by**: `[New Customer]` webhook when a new customer signs up
2. **Fetches data**: `[Fetch User Data]` makes an HTTP request to get customer details
3. **Transforms**: `[Transform Data]` processes and formats the customer information
4. **Notifies**: `[Send Welcome]` sends a welcome message via Telegram

The workflow runs automatically whenever a new customer is added to your system. ✅
```

### Example 2: Error Debugging
**User**: "Why is my HTTP Request node failing?"

**System Context**:
```json
{
  "workflow": {...},
  "analysis": {
    "issues": [
      {
        "nodeId": "node-2",
        "type": "error",
        "message": "HTTP Request has no timeout configured"
      }
    ]
  },
  "executionHistory": [
    {
      "status<search_files>
<path>.</path>
<regex>chat|Chat|conversation|Conversation</regex>
<file_pattern>*.{js,jsx,ts,tsx}</file_pattern>
</search_files>
