# NodeFlow vs. n8n: Deep Dive Comparison & Upgrade Guide

This document analyzes how **NodeFlow** compares to the industry standard **n8n**, specifically focusing on the Execution Panels (Output/Logs/Errors) and System Architecture. It also provides a technical "Upgrade Path" to make NodeFlow even better.

---

## 1. System Architecture

| Feature | NodeFlow | n8n | Winner |
| :--- | :--- | :--- | :--- |
| **Default Execution** | **Queue-Based (Worker)**. All workflows are pushed to Redis and processed by background workers. | **Direct/Process-Based**. Defaults to running in the main Node.js process. | **NodeFlow** (for scalability) |
| **Scaling** | **Horizontal**. Just add more `WorkerService` instances. | **Vertical** (initially). Requires "Queue Mode" (Enterprise) for horizontal scaling. | **NodeFlow** (Architecture-wise) |
| **Sandboxing** | **`isolated-vm`**. Deep isolation for untrusted code. | **`vm2`** (historically) or separate process. | **Tie** (Both use standard best practices) |

---

## 2. Execution Tabs (Output / Logs / Errors)

### The Output Tab
*   **NodeFlow**: Automatically detects data shape using `SmartDataViewer`.
    *   *Arrays* → **Table View**
    *   *Single Objects* → **Card View**
    *   *Complex Nested Data* → **JSON View**
*   **n8n**: Manual toggle between "JSON" and "Table".
*   **Verdict**: **NodeFlow is snappier**. The auto-switching reduces clicks during debugging.

### The Logs Tab
*   **NodeFlow**: Logs **System Events** (e.g., "Node A started", "Node A finished 200ms").
*   **n8n**: Captures **User Console Logs** (e.g., `console.log("Hello")` inside a Code Node).
*   **Verdict**: **n8n is better for developers**. NodeFlow is missing the ability to see what the *user* prints inside their custom code.
*   **Fix**: See "Upgrade Path" below.

### The Error Tab
*   **NodeFlow**: **Centralized Tab**. Shows a list of ALL errors in the execution, with input data snapshots for each.
*   **n8n**: **Modal/Overlay**. You usually click a red node to see its specific error.
*   **Verdict**: **NodeFlow is better for complex debugging**. If a parallel execution fails 10 times, NodeFlow shows a list of 10 errors. n8n requires clicking 10 different nodes.

---

## 3. Upgrade Path: Implementing `console.log` Capture

To reach feature parity with n8n's logging, you need to capture logs from inside the sandboxed `CodeNode` and send them to the frontend.

### Backend Changes (`backend/services/nodes/CodeNode.js`)

**Current State**: The sandbox has no access to the real system console.
**Upgrade**: Inject a custom console object into the sandbox context.

```javascript
// INSIDE: performExecution(inputs, context)

// 1. Create a log buffer
const logBuffer = [];

// 2. Define a custom console interceptor
const sandboxConsole = {
  log: (...args) => logBuffer.push({ level: 'info', message: args.join(' '), timestamp: Date.now() }),
  warn: (...args) => logBuffer.push({ level: 'warn', message: args.join(' '), timestamp: Date.now() }),
  error: (...args) => logBuffer.push({ level: 'error', message: args.join(' '), timestamp: Date.now() }),
};

// 3. Inject into Execution Context
const executionContext = {
  ...existingContext,
  console: sandboxConsole // <--- GIVE USER CODE ACCESS TO THIS
};

// 4. After execution, return logs with the result
const result = await executeInSandbox(code, executionContext);
return {
  output: result,
  capturedLogs: logBuffer // <--- SEND THIS TO ENGINE
};
```

### Engine Changes (`backend/services/DataFlowEngine.js`)

**Current State**: The engine only looks for `output` data.
**Upgrade**: Check for `capturedLogs` and emit them via WebSocket.

```javascript
// INSIDE: executeNode(...)
const result = await nodeInstance.execute(inputs, context);

// Check if node returned logs
if (result.capturedLogs && result.capturedLogs.length > 0) {
  result.capturedLogs.forEach(log => {
    // Send to frontend via WebSocket
    this.webSocketService.emit('workflowLog', {
      executionId,
      nodeId: node.id,
      level: log.level,
      message: `[Console] ${log.message}`,
      timestamp: log.timestamp
    });
  });
}
```

This upgrade would allow users to write `console.log("Processing item", $json.id)` and see it instantly in your Logs tab!
