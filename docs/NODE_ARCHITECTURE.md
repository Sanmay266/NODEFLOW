# NodeFlow Architecture - Node System

## Overview

NodeFlow's node system is designed similar to n8n, where:
- **Backend** handles all node execution logic
- **Frontend** only handles UI rendering and user interaction

## Architecture

### Backend (Execution Logic)

**Location**: `backend/services/nodes/`

**Node Types** (13 total):
1. **Triggers** (4 nodes)
   - `WebhookTriggerNode` - HTTP webhook triggers
   - `ManualTriggerNode` - Manual execution
   - `ScheduleTriggerNode` - Cron-based scheduling
   - `EmailTriggerNode` - Email-based triggers

2. **Actions** (3 nodes)
   - `HttpRequestNode` - HTTP API calls
   - `TelegramNode` - Telegram messaging
   - `WhatsAppNode` - WhatsApp messaging

3. **Flow Control** (4 nodes)
   - `IfElseNode` - Conditional branching
   - `SwitchNode` - Multi-way branching
   - `LoopNode` - Iteration
   - `WaitNode` - Delays

4. **Processors** (2 nodes)
   - `MergeNode` - Data merging

**Base Classes**:
- `BaseNode` - Abstract base for all nodes
- `TriggerNode` - Base for trigger nodes
- `ActionNode` - Base for action nodes
- `ProcessorNode` - Base for processor nodes

**Node Factory**: `backend/services/NodeFactory.js`
- Creates node instances
- Provides metadata for UI
- Validates configurations

**API Routes**: `backend/routes/nodes.js`
- `GET /api/nodes/types` - List all node types
- `GET /api/nodes/metadata` - Get all node metadata
- `GET /api/nodes/metadata/:type` - Get specific node metadata
- `GET /api/nodes/categories` - Get nodes by category
- `POST /api/nodes/validate/:type` - Validate node config

### Frontend (UI Only)

**Location**: `frontend/src/components/nodes/`

**Components**:
- `NodeTypes.js` - React components for rendering nodes
- `NodePalette.js` - Node selection panel
- `NodeConfigPanel.js` - Node configuration UI

**Service**: `frontend/src/services/nodeService.js`
- Fetches node metadata from backend
- Has comprehensive mock data as fallback
- Handles API errors gracefully

## How It Works

1. **Node Discovery**:
   - Frontend calls `/api/nodes/categories`
   - Backend returns node metadata from NodeFactory
   - Frontend displays nodes in palette

2. **Node Addition**:
   - User drags node from palette to canvas
   - Frontend creates visual representation
   - Node data stored in workflow

3. **Node Execution**:
   - Workflow sent to backend for execution
   - Backend uses NodeFactory to create node instances
   - Each node executes its `performExecution()` method
   - Results returned to frontend

## Current Status

✅ **Backend**: Fully implemented with 13 node types
✅ **Frontend**: UI components and service layer complete
✅ **API Routes**: Registered and accessible
✅ **Fallback**: Mock data available if API fails

## Potential Issues

The frontend NodePalette has error handling that falls back to mock data if the API call fails. This means:

1. **If you see nodes**: The system is working (either from API or mock data)
2. **If you see no nodes**: Check browser console for errors
3. **If API fails**: Nodes will still appear (from mock data)

## Testing

To verify the node system:

```bash
# Test node API endpoints
curl http://localhost:4000/api/nodes/types -H "Authorization: Bearer YOUR_TOKEN"
curl http://localhost:4000/api/nodes/categories -H "Authorization: Bearer YOUR_TOKEN"
```

## Next Steps

If you're seeing errors:
1. Check browser console (F12) for specific error messages
2. Verify backend is running on port 4000
3. Ensure you're logged in (token in localStorage)
4. Check network tab for failed API calls

The architecture is solid and follows n8n's pattern - backend handles logic, frontend handles UI.
