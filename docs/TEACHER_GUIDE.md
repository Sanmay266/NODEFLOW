# NodeFlow Project Presentation Guide

This guide is designed to help you explain the **NodeFlow** project to your teacher. It covers the what, why, and how of the system, including technical deep dives into the most impressive parts of the code.

## 1. Project Overview (The "Elevator Pitch")

**"NodeFlow is an AI-powered, low-code workflow automation platform. It allows users to visually design automation flows by connecting 'nodes' on a canvas, similar to industry tools like n8n or Zapier. Users can drag-and-drop triggers, actions, and logic blocks to automate tasks without writing complex code."**

### Key Features to Highlight:
*   **Visual Editor**: Drag-and-drop interface built with ReactFlow.
*   **Dynamic Execution Engine**: A custom-built backend engine that executes nodes sequentially, in parallel, or as a DAG (Directed Acyclic Graph).
*   **Extensible Node System**: Architecture designed to easily add new integrations (Google, Slack, etc.).
*   **Dev-Friendly**: Includes a "Code Node" that runs secure, sandboxed JavaScript for custom logic (using `isolated-vm`).

---

## 2. Technology Stack

Explain the tools you used to build this. This shows technical maturity.

### Frontend
*   **Framework**: **React** (Create React App structure).
*   **Styling**: **TailwindCSS** for modern, responsive UI.
*   **Core Library**: **ReactFlow** (crucial for the node-link diagram).
*   **Icons**: **Lucide React**.

### Backend
*   **Runtime**: **Node.js** & **Express**.
*   **Architecture**: Modular Service-Oriented Architecture (Controller -> Service -> Data Access).
*   **Security**: `helmet`, `cors`, `rate-limiter` middleware.
*   **Sandboxing**: `isolated-vm` for safely running user code.
*   **Queues**: `bull` (Redis-based) for background job processing (implied by dependencies).
*   **Validation**: `express-validator` and custom schema validation.

### Infrastructure & DevOps
*   **Docker**: Fully containerized application with `docker-compose`.
*   **Monitoring**: **Prometheus** (custom metrics exporter) & **Grafana** (visual dashboards).
*   **Reverse Proxy**: **Nginx** for SSL termination and routing.
*   **Database**: **Supabase** (PostgreSQL) for relational data.

---

## 3. Architecture Deep Dive (The "How It Works")

Draw this mental model for your teacher:

```mermaid
graph LR
    User[User / Frontend] -- HTTP/WebSocket --> API[API Gateway (Express)]
    API --> Engine[DataFlowEngine]
    Engine --> NodePool[Node Execution Pool]
    NodePool --> Ext[External APIs (Google/Slack/etc)]
    Engine -- Status Updates --> WebSocket[WebSocket Service]
    WebSocket -- Push --> User
```

### The "Brain": DataFlowEngine (`backend/services/DataFlowEngine.js`)
This is the most impressive file in your backend. It's the conductor of the orchestra.

**How it executes a flow:**
1.  **Graph Traversal**: The engine receives a workflow JSON. It uses a `ConnectionMapper` to understand which nodes connect to which.
2.  **Topological Sort / Dependency Resolution**: It figures out which nodes can run *now* vs. which must wait for data.
    *   *Show Code Check*: `executeDAG`, `executeParallel`, `executeSequential` methods in `DataFlowEngine.js`.
3.  **Note Execution**: It runs `executeNode`, which:
    *   Resolves input data from previous nodes.
    *   Injects credentials (API keys).
    *   Instantiates the specific Node class (e.g., `GmailNode`).
    *   Runs the node and captures output.
4.  **Error Handling**: If a node fails, it checks for "Retry" configuration or "Continue on Fail" flags (Circuit Breaker pattern).

### The "Face": WorkflowCanvas (`frontend/src/components/nodes/WorkflowCanvas.js`)
This is where the user interaction happens.

**Key Mechanics:**
1.  **State Management**: Uses `reactflow` hooks (`useNodesState`, `useEdgesState`) to sync the visual graph with React state.
2.  **Real-time Feedback**: Connects to WebSockets to highlight nodes in green/red as they execute in the backend.
3.  **Optimistic UI**: Updates the UI immediately while waiting for backend confirmation to feel "snappy".

---

## 4. Code Walkthrough Script

If your teacher asks "Show me the code", follow this path:

### Step 1: The Entry Point (`backend/server.js`)
*   **Goal**: Show that you know how to set up a production-ready server.
*   **Point out**:
    *   Middleware setup (lines 38-80): Compression, Security headers, CORS.
    *   Graceful Shutdown (lines 179-209): Ensures database connections close properly when the server stops.

### Step 2: The Core Logic (`backend/services/DataFlowEngine.js`)
*   **Goal**: Show complexity and algorithmic thinking.
*   **Point out**:
    *   `executeWorkflow` (line 104): The main entry point. Mention how it supports `resumeExecutionId` for fault tolerance (stopping and restarting workflows).
    *   `executeDAG` (line 545): Explain that this runs nodes *as efficiently as possible* (parallelizing independent branches).
    *   `executeNode` (line 642): Show how it validates inputs (`validateInputs`) before running to prevent crashes.

### Step 3: The Nodes (`backend/services/nodes/`)
*   **Goal**: Show Object-Oriented Programming (OOP) and Inheritance.
*   **Open**: `backend/services/nodes/HttpNode.js` or `GoogleSheetsNode.js`.
*   **Point out**:
    *   These likely extend a base `Node` class.
    *   They encapsulate specific logic (Calling an API, parsing data) away from the main engine.

### Step 4: The Frontend Canvas (`frontend/src/components/nodes/WorkflowCanvas.js`)
*   **Goal**: Show React proficiency.
*   **Point out**:
    *   `useLayoutEffect` (line 150) and `isMountedRef`: Implementation of safe async operations to prevent memory leaks when navigating away.
    *   `handleRunSingleNode` (line 297): How you trigger a single node test from the UI.

---

## 5. anticipated Q&A

**Q: How do you handle security if users can run code?**
A: "We use `isolated-vm` in the `CodeNode`. It runs JavaScript in a completely separate V8 isolate (memory space) with no access to the host system's file system or environment variables, preventing malicious attacks."

**Q: What happens if the internet cuts out?**
A: "The frontend has offline detection. The backend `DataFlowEngine` has a `CircuitBreakerService` that detects failures and prevents cascading errors."

**Q: Why a DAG (Directed Acyclic Graph)?**
A: "Because simple sequential execution is too slow. A DAG allows independent branches (e.g., sending an Email AND saving to Database) to happen at the same time."

**Q: If 100 users run workflows at the same time, won't it lag?**
A: "That’s why we have the `QueueService`. The API accepts the request instantly and puts it in a Redis queue. Background 'Workers' (`WorkerService.js`) pick up jobs one by one. If we need more power, we just spin up more Worker servers."

**Q: How is this different from n8n?**
A: "n8n defaults to a single process. My architecture is closer to n8n's 'Enterprise Queue Mode' out of the box. I separated the 'Producer' (API) from the 'Consumer' (Worker), which is a more scalable design for high loads."

**Q: How do you know if the system is healthy?**
A: "I built a custom `MetricsService` that tracks CPU, memory, and workflow success rates. Prometheus scrapes this data every 15 seconds, and I can visualize it on Grafana dashboards. I also have `CircuitBreakerService` to stop calling external APIs if they are down."

**Q: How does your 'Output/Log/Error' panel compare to n8n?**
A: "**Output Tab:** NodeFlow uses a `SmartDataViewer` that automatically switches between JSON, Table, and Card views depending on the data shape. n8n separates these manually.
**Logs Tab:** NodeFlow logs *system events* (Node Started/Finished). n8n captures *user console logs*. **Improvement Opportunity:** I should upgrade `CodeNode.js` to inject a custom `console` object into the sandbox to capture user print statements.
**Error Tab:** NodeFlow centralizes errors in a tab with stack traces. n8n typically shows errors in a modal. My approach is better for debugging complex flows with multiple parallel failures."

---

## 6. Advanced System Walkthrough (For Extra Testing)

If your teacher probes deeper, use these components to show mastery of distributed systems concepts.

### The "Nervous System": Queueing & Background Workers
*   **Files**: `backend/services/QueueService.js` and `WorkerService.js`
*   **Concept**: Scalability. Instead of running heavy workflows in the main API thread (which would block other users), we push them to a queue.
*   **Code Spotlight**: `WorkerService.js` (line 35) `handleWorkflowExecution`. This function picks up jobs from the queue and hands them to the engine. It handles retries (line 61) and pushes failed jobs to a "Dead Letter Queue" (DLQ) if they fail too many times.

### The "Memory": Execution Context
*   **Files**: `backend/services/ExecutionContext.js`
*   **Concept**: State Management. As the workflow runs, this class tracks every piece of data.
*   **Code Spotlight**: `setNodeResult` (line 45) and `getNodeInputs` (line 83). This mechanism allows Node C to read the output of Node A, even if they ran minutes apart. It also handles mapping connections where one node's output connects to another node's specific input handle.

### The "Node Registry": Factory Pattern
*   **Files**: `backend/services/NodeFactory.js`
*   **Concept**: Dynamic Loading & Factory Design Pattern.
*   **Code Spotlight**: `tryLoadNodeClass` (line 165). This method automatically discovers new node types by filename (e.g., `MyCustomNodeNode.js`), allowing you to add new features without restarting the server or changing the core engine code.

### The "Pulse": Custom Metrics System
*   **Files**: `backend/services/MetricsService.js`
*   **Concept**: Observability. You didn't just use a library; you built a custom Prometheus exporter.
*   **Code Spotlight**: `MetricsService.js` (line 132). Show how you manually track `workflow_execution_duration` and `queue_depth`. The `toPrometheus()` method (line 263) formats this data so Prometheus can scrape it. This powers the Grafana dashboards defined in `docker-compose.yml`.

### The "Clock": Cron Scheduler
*   **Files**: `backend/services/SchedulerService.js`
*   **Concept**: Automation.
*   **Code Spotlight**: `scheduleWorkflow` (line 72). Uses `node-cron` to trigger workflows automatically based on database-stored cron expressions. It ensures workflows run even when no one is looking at the screen.

---

## 8. Detailed File Dictionary

Use this as a cheat sheet if you are asked "What does *this* file do?"

### Infrastructure (`/` root)
| File | Responsibility |
|------|----------------|
| **docker-compose.yml** | **The Blueprint.** Defines the 5 services: App, Redis, Nginx, Prometheus, Grafana. |
| **Dockerfile** | **The Recipe.** Instructions for building the Node.js application image. |

### Backend (`/backend/services`)
| File | Responsibility |
|------|----------------|
| **DataFlowEngine.js** | **The Core Brain.** Orchestrates the entire workflow execution. |
| **NodeFactory.js** | **The Registry.** Creates instances of nodes (Factory Pattern). |
| **ExecutionContext.js** | **The State.** Stores data, errors, and logs for a single execution run. |
| **QueueService.js** | **The Postman.** Manages Redis/Memory queues for background jobs. |
| **WorkerService.js** | **The Worker.** Consumes jobs from the queue and triggers the Engine. |
| **WebSocketService.js** | **The Messenger.** Pushes real-time updates to the frontend (green/red highlights). |
| **CircuitBreakerService.js** | **The Safety Fuse.** Prevents cascading failures when external APIs are down. |
| **SecureLogger** | **The Black Box.** Logs events while scrubbing sensitive data (passwords/keys). |
| **AdminService.js** | **The Gatekeeper.** Manages system-wide settings, user quotas, and administrative tasks. |

### Frontend (`/frontend/src/components`)
| Component | Responsibility |
|-----------|----------------|
| **WorkflowCanvas.js** | **The Main Stage.** The interactive drag-and-drop editor (ReactFlow). |
| **NodeConfigPanel.js** | **The Control Panel.** The sidebar for editing node settings (Inputs/Parameters). |
| **Sidebar.js** | **The Menu.** Navigation for the app. |
| **InputDataPanel.js** | **The Testing Tool.** Allows mocking data to test nodes in isolation. |
| **ExpressionEditor** | **The Power Tool.** The text area that supports variables like `{{ $json.data }}`. |
