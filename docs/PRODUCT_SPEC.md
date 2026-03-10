# NodeFlow - Product Specification

## 1. Product Overview

**NodeFlow** is an AI-powered visual workflow automation platform that enables users to design, execute, and monitor complex automated workflows through an intuitive drag-and-drop interface. It combines a modern React frontend with a robust Node.js backend to provide real-time workflow execution, credential management, and AI-powered suggestions.

## 2. Core Features

### 2.1 Visual Workflow Designer
- **Infinite Canvas**: ReactFlow-based canvas for unlimited workflow design
- **Drag & Drop Interface**: Drag nodes from palette onto canvas
- **Node Connections**: Connect nodes via input/output handles
- **Real-time Validation**: Validate connections and configurations
- **Keyboard Shortcuts**: Ctrl+S (save), Ctrl+Z (undo), Ctrl+Y (redo), Delete (remove)
- **Undo/Redo**: Full undo/redo history with debouncing

### 2.2 Node Types
**Triggers:**
- Manual trigger
- Webhook trigger
- Schedule trigger (cron)
- Email trigger

**Actions:**
- HTTP Request
- Database Query
- Code Execution
- Email Send

**Flow Control:**
- If-Else conditional
- Switch statement
- Loop (for each)
- Wait/Delay
- Merge

**Integrations:**
- Google Sheets
- Gmail
- Google Drive
- Google Calendar
- Slack
- Discord
- Telegram
- WhatsApp
- Notion
- GitHub
- Airtable

**Data Processing:**
- Set Variable
- Filter
- Split
- Aggregate
- JSON Transform

### 2.3 Workflow Execution
- **Real-time Execution**: Execute workflows with live status updates
- **Node Status Tracking**: Visual indicators (idle, running, success, error)
- **Data Flow**: Pass data between connected nodes
- **Error Handling**: Catch and display node errors
- **Execution History**: Store and replay past executions
- **WebSocket Updates**: Real-time execution progress via WebSocket

### 2.4 Execution Panel
- **Output Tab**: View node outputs and input data
- **Logs Tab**: Real-time execution logs with filtering
- **Errors Tab**: Detailed error messages and stack traces
- **JSON Viewer**: Syntax-highlighted JSON with collapsible sections
- **Search & Filter**: Search logs and outputs
- **Export**: Download execution data as JSON

### 2.5 Dashboard
- **Workflow List**: View all workflows with status and last updated time
- **Statistics**: 
  - Production executions (last 7 days)
  - Failed executions
  - Failure rate percentage
  - Time saved (hours)
  - Average run time (seconds)
- **Quick Actions**: Create, edit, execute, toggle workflows
- **Search & Sort**: Filter workflows by name, sort by updated/created/name

### 2.6 Credential Management
- **Secure Storage**: Encrypted credential storage in database
- **OAuth Support**: Google OAuth 2.0 integration
- **API Keys**: Store and manage API keys for integrations
- **Credential Types**: Support for different credential formats
- **Revocation**: Ability to revoke and update credentials

### 2.7 Workflow Compass (AI)
- **Health Score**: Analyze workflow quality (0-100)
- **Issue Detection**: Identify configuration problems
  - Connectivity issues
  - Missing credentials
  - Configuration errors
  - Data flow problems
- **Suggestions**: Recommend improvements and missing nodes
- **Risk Assessment**: Identify potential failures
- **LLM Integration**: Support for OpenAI, Anthropic, Google Gemini, Ollama
- **Real-time Analysis**: Quick analysis without AI, detailed with AI

### 2.8 Templates
- **Pre-built Templates**: Common workflow templates
- **Quick Start**: Create workflows from templates
- **Custom Templates**: Save workflows as templates

## 3. User Flows

### 3.1 Create Workflow
1. Click "Create Workflow" on dashboard
2. Enter workflow name and description
3. Drag nodes from palette to canvas
4. Connect nodes by dragging handles
5. Configure each node with parameters
6. Save workflow (Ctrl+S)

### 3.2 Execute Workflow
1. Open workflow in designer
2. Click "Execute" button
3. View real-time execution in panel
4. Check outputs and logs per node
5. Handle any errors
6. View execution history

### 3.3 Manage Credentials
1. Navigate to Credentials page
2. Click "Add Credential"
3. Select credential type
4. Enter API key or connect OAuth
5. Save credential
6. Use in workflow nodes

### 3.4 Use Workflow Compass
1. Open workflow in designer
2. Click Compass button
3. View health score and issues
4. Review suggestions
5. Click to add suggested nodes
6. Configure and save

## 4. Technical Architecture

### 4.1 Frontend Stack
- **Framework**: React 18
- **UI Library**: ReactFlow (workflow canvas), Lucide React (icons), TailwindCSS (styling)
- **State Management**: React Context API
- **Routing**: React Router DOM v6
- **HTTP Client**: Axios
- **Testing**: Jest, React Testing Library
- **Build Tool**: Create React App

### 4.2 Backend Stack
- **Runtime**: Node.js 16+
- **Framework**: Express 5
- **Database**: PostgreSQL (via Supabase)
- **Queue**: Bull (Redis-backed)
- **Authentication**: JWT
- **API Documentation**: Swagger/OpenAPI
- **Logging**: Winston
- **Real-time**: WebSocket (ws)

### 4.3 Key Services
- **DataFlowEngine**: Workflow execution engine
- **NodeFactory**: Node type registry and creation
- **WorkflowCompass**: AI-powered workflow analysis
- **ExecutionLogService**: Execution logging and retrieval
- **CircuitBreakerService**: Fault tolerance
- **CacheService**: Performance caching
- **QueueService**: Background job processing

## 5. API Endpoints

### Workflows
- `GET /api/workflows` - List workflows
- `POST /api/workflows` - Create workflow
- `GET /api/workflows/:id` - Get workflow
- `PUT /api/workflows/:id` - Update workflow
- `DELETE /api/workflows/:id` - Delete workflow
- `POST /api/workflows/:id/execute` - Execute workflow

### Executions
- `GET /api/executions` - List executions
- `GET /api/executions/:id` - Get execution details
- `GET /api/executions/:id/summary` - Get execution summary
- `POST /api/executions/:id/replay` - Replay execution

### Credentials
- `GET /api/credentials` - List credentials
- `POST /api/credentials` - Create credential
- `PUT /api/credentials/:id` - Update credential
- `DELETE /api/credentials/:id` - Delete credential

### Compass
- `POST /api/compass/quick` - Quick analysis
- `POST /api/compass/analyze` - AI analysis

### Templates
- `GET /api/templates` - List templates
- `POST /api/templates` - Create template

## 6. Data Models

### Workflow
```
{
  id: UUID,
  name: string,
  description: string,
  nodes: Node[],
  connections: Connection[],
  is_active: boolean,
  created_at: timestamp,
  updated_at: timestamp,
  user_id: UUID
}
```

### Execution
```
{
  id: UUID,
  workflow_id: UUID,
  status: 'running' | 'success' | 'error' | 'cancelled',
  node_outputs: { [nodeId]: any },
  errors: Error[],
  started_at: timestamp,
  completed_at: timestamp,
  duration_ms: number
}
```

### Credential
```
{
  id: UUID,
  name: string,
  type: string,
  encrypted_value: string,
  user_id: UUID,
  created_at: timestamp,
  updated_at: timestamp
}
```

## 7. Performance Requirements
- Dashboard load: < 2 seconds
- Workflow save: < 500ms
- Execution start: < 1 second
- Real-time updates: < 100ms latency
- Support 1000+ nodes in workflow

## 8. Security Requirements
- JWT authentication
- Encrypted credential storage
- CORS protection
- Rate limiting
- Input validation
- SQL injection prevention
- XSS protection

## 9. Browser Support
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## 10. Deployment
- Docker containerization
- Environment-based configuration
- Database migrations
- Health check endpoints
