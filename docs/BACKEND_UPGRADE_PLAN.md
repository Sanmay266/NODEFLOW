# Backend Upgrade Plan

## ✅ Phase 1: Completed Fixes

- `backend/models/Workflow.js` - Dev mode ✓
- `backend/models/Execution.js` - Dev mode ✓
- `backend/models/Credential.js` - Created with dev mode ✓
- `backend/models/User.js` - Added dev mode support ✓
- `backend/middleware/index.js` - Auth bypass ✓
- `backend/middleware/rateLimiter.js` - Dev limits ✓
- `backend/services/index.js` - Removed broken WorkflowExecutor import ✓
- `backend/routes/credentials.js` - Rewritten to use Credential model ✓
- `backend/routes/templates.js` - Added dev mode support ✓
- `backend/routes/monitoring.js` - Added dev mode support ✓
- `backend/routes/executions.js` - Added dev mode support ✓

---

## ✅ Phase 2A: Execution Engine Improvements (COMPLETED)

### 1. **Node Instance Pooling** ✓
- Created `backend/services/NodePool.js`
- Features: acquire/release pattern, LRU eviction, warmup, metrics tracking
- Integrated with DataFlowEngine

### 2. **Result Caching** ✓
- Created `backend/services/CacheService.js`
- Features: TTL-based caching, LRU eviction, per-node-type configuration
- Cacheable node types: http-request, database, json-transform
- Non-cacheable: triggers, code execution

### 3. **DAG-Based Parallel Execution** ✓
- Added `executeDAG()` method to DataFlowEngine
- Executes nodes as soon as dependencies complete (maximum parallelism)
- Three execution modes: `sequential`, `parallel` (level-based), `dag`

### 4. **Per-Node Timeout Handling** ✓
- Added `executeNodeWithTimeout()` wrapper
- Default 60s timeout, configurable per node via `config.timeout`
- Graceful timeout error handling

### 5. **Cancellation Support** ✓
- Added cancellation tokens to execution loop
- `cancelExecution()` now properly stops running workflows
- Cancelled status tracked in metrics

### 6. **Enhanced Metrics** ✓
- Node-level metrics (total, cached, failed)
- Cache hit rate tracking
- Pool utilization stats
- New monitoring endpoints: `/monitoring/engine`, `/monitoring/cache`, `/monitoring/pool`

### 7. **Configurable Checkpointing** ✓
- `checkpointInterval` option (0 = disabled, 1 = every node, N = every N nodes)
- Reduces database writes for large workflows

---

## ✅ Phase 2C: Observability (COMPLETED)

### 1. **Prometheus-Compatible Metrics** ✓
- Created `backend/services/MetricsService.js`
- Custom Counter, Gauge, Histogram implementations
- Metrics tracked:
  - `workflow_executions_total` - Total workflow executions by status
  - `workflow_execution_duration_seconds` - Execution duration histogram
  - `node_executions_total` - Node executions by type/status/cached
  - `node_execution_duration_seconds` - Node duration histogram
  - `queue_depth` - Queue depth by status
  - `cache_hits_total` / `cache_misses_total` - Cache performance
  - `errors_total` - Error counts by type
  - `system_memory_usage_bytes` - Memory usage
- Endpoints: `GET /monitoring/metrics` (Prometheus format), `GET /monitoring/metrics/json`

### 2. **Distributed Tracing** ✓
- Created `backend/services/TracingService.js`
- OpenTelemetry-compatible (no external deps required)
- Features:
  - Trace context propagation (W3C Trace Context format)
  - Workflow-level traces with span hierarchy
  - Active and completed trace storage
  - Trace statistics
- Endpoints: `GET /monitoring/traces`, `GET /monitoring/traces/:traceId`

### 3. **Audit Logging** ✓
- Created `backend/services/AuditService.js`
- Comprehensive event tracking:
  - Authentication events (login, logout, failed)
  - Workflow operations (create, update, delete, execute)
  - Credential operations (create, update, delete, access)
  - Execution events (start, complete, fail, cancel)
  - System events (startup, shutdown, errors)
- Features:
  - In-memory storage with indexing
  - Query by user, resource, event type, date range
  - Automatic cleanup based on retention policy
  - Statistics and security event filtering
- Endpoints: `GET /monitoring/audit`, `GET /monitoring/audit/stats`

### 4. **Integration with DataFlowEngine** ✓
- Workflow execution now records:
  - Trace spans for full execution
  - Prometheus metrics for duration/status
  - Audit logs for start/complete/fail events
- Node execution now records:
  - Prometheus metrics for each node
  - Cache hit/miss tracking

---

## 🚀 Phase 2B: New Nodes (SKIPPED - Future)

See original plan for node types to implement.

---

## ✅ Phase 2D: Advanced Features (COMPLETED)

### 1. **Dead Letter Queue** ✓
- Created `backend/services/queue/DeadLetterQueue.js`
- Features:
  - Error categorization (RETRYABLE vs NON_RETRYABLE)
  - Automatic retry eligibility detection
  - Manual reprocessing and batch reprocessing
  - Discard with reason tracking
  - Statistics and cleanup
- Integrated with WorkerService for automatic DLQ on max retries
- Endpoints: `GET /monitoring/dlq`, `GET /monitoring/dlq/stats`, `POST /monitoring/dlq/:id/reprocess`, `POST /monitoring/dlq/:id/discard`

### 2. **Webhook Signature Verification** ✓
- Created `backend/services/WebhookVerificationService.js`
- Supported providers:
  - GitHub (HMAC-SHA256)
  - Stripe (timestamp + HMAC-SHA256)
  - Slack (v0 signature)
  - Discord (Ed25519)
  - Shopify (HMAC-SHA256 Base64)
  - Twilio (URL + params HMAC-SHA1)
  - SendGrid (ECDSA)
  - Custom HMAC (configurable)
- Timing-safe comparison for security
- Extensible with custom verifiers

### 3. **Secret Rotation Service** ✓
- Created `backend/services/SecretRotationService.js`
- Features:
  - Scheduled rotation with configurable intervals
  - Manual and automatic rotation strategies
  - Rotation history tracking
  - Rollback support with hash verification
  - Random secret generation by type
  - Upcoming rotation alerts
- Endpoints: `GET /monitoring/rotations`

### 4. **Streaming Executor** ✓
- Created `backend/services/StreamingExecutor.js`
- Features:
  - Async generator-based streaming execution
  - Configurable chunk sizes
  - Transform stream support for pipelines
  - Batch processing with concurrency control
  - Memory-efficient large dataset handling
- Endpoints: `GET /monitoring/streaming`

### 5. **WorkerService Integration** ✓
- Updated `backend/services/WorkerService.js`
- Automatic DLQ integration on max retries
- Queue metrics recording
- Worker statistics endpoint

#### 2.3 Dead Letter Queue (DLQ)
**Current:** Failed jobs logged but not recoverable
**Upgrade:** DLQ with retry policies and manual intervention

```javascript
// backend/services/queue/DeadLetterQueue.js
class DeadLetterQueue {
  async moveToDeadLetter(job, error) {
    await this.store({
      originalJob: job,
      error: error.message,
      failedAt: new Date(),
      retryCount: job.attemptsMade,
      canRetry: this.isRetryable(error)
    });
  }
  
  async reprocessDeadLetters(filter = {}) { /* ... */ }
}
```

---

### 3. **New Node Types Needed**

#### 3.1 Data Transformation Nodes
```javascript
// Missing essential nodes:
- 'json-transform'    // JSONata/JMESPath expressions
- 'code'              // Custom JavaScript/Python
- 'set'               // Set/modify variables
- 'split-in-batches'  // Process large datasets
- 'aggregate'         // Combine multiple items
- 'filter'            // Filter items by condition
- 'sort'              // Sort items
- 'limit'             // Limit number of items
- 'remove-duplicates' // Deduplicate items
```

#### 3.2 Integration Nodes
```javascript
// Popular integrations:
- 'slack'             // Slack messaging
- 'discord'           // Discord webhooks
- 'google-sheets'     // Spreadsheet operations
- 'airtable'          // Airtable CRUD
- 'notion'            // Notion API
- 'github'            // GitHub actions
- 'aws-s3'            // S3 operations
- 'aws-lambda'        // Lambda invocation
- 'database'          // Generic SQL/NoSQL
- 'redis'             // Redis operations
- 'graphql'           // GraphQL queries
```

#### 3.3 Flow Control Nodes
```javascript
// Advanced flow control:
- 'error-trigger'     // Catch errors from other workflows
- 'sub-workflow'      // Execute another workflow
- 'parallel'          // Explicit parallel branches
- 'race'              // First-to-complete wins
- 'retry'             // Configurable retry wrapper
- 'timeout'           // Timeout wrapper
- 'debounce'          // Debounce rapid triggers
- 'throttle'          // Rate limit executions
```

---

### 4. **Execution Engine Improvements**

#### 4.1 Streaming Execution for Large Data
**Current:** All data loaded in memory
**Upgrade:** Stream processing for large datasets

```javascript
// backend/services/StreamingExecutor.js
class StreamingExecutor {
  async *executeStreaming(workflow, inputStream) {
    for await (const chunk of inputStream) {
      const result = await this.processChunk(chunk, workflow);
      yield result;
    }
  }
}
```

#### 4.2 Execution Checkpointing Improvements
**Current:** Checkpoint after each node
**Upgrade:** Configurable checkpointing with compression

```javascript
// Checkpoint strategies
const strategies = {
  'every-node': { interval: 1 },
  'every-n-nodes': { interval: 5 },
  'time-based': { intervalMs: 30000 },
  'on-expensive-nodes': { nodeTypes: ['http-request', 'database'] }
};
```

#### 4.3 Execution Timeout Handling
**Current:** Global timeout only
**Upgrade:** Per-node timeouts with graceful degradation

```javascript
// Per-node timeout configuration
const nodeConfig = {
  type: 'http-request',
  config: {
    timeout: 30000,        // Node-specific timeout
    onTimeout: 'skip',     // 'skip' | 'fail' | 'retry' | 'fallback'
    fallbackValue: null
  }
};
```

---

### 5. **Caching Layer**

#### 5.1 Node Result Caching
**Current:** No caching between executions
**Upgrade:** Cache expensive node results

```javascript
// backend/services/CacheService.js
class CacheService {
  constructor() {
    this.cache = new Map();
    this.ttl = new Map();
  }
  
  getCacheKey(nodeId, inputs, config) {
    return crypto.createHash('sha256')
      .update(JSON.stringify({ nodeId, inputs, config }))
      .digest('hex');
  }
  
  async getOrExecute(node, inputs, context, ttl = 300000) {
    const key = this.getCacheKey(node.id, inputs, node.config);
    if (this.cache.has(key) && !this.isExpired(key)) {
      return { ...this.cache.get(key), fromCache: true };
    }
    const result = await node.execute(inputs, context);
    this.set(key, result, ttl);
    return result;
  }
}
```

#### 5.2 Credential Caching
**Current:** Credentials fetched per execution
**Upgrade:** Encrypted in-memory cache with TTL

```javascript
// Cache decrypted credentials briefly
class CredentialCache {
  constructor(ttl = 60000) { // 1 minute default
    this.cache = new Map();
    this.ttl = ttl;
  }
  
  async getDecrypted(credentialId) {
    if (this.cache.has(credentialId)) {
      return this.cache.get(credentialId);
    }
    const cred = await CredentialService.getDecrypted(credentialId);
    this.cache.set(credentialId, cred);
    setTimeout(() => this.cache.delete(credentialId), this.ttl);
    return cred;
  }
}
```

---

### 6. **Monitoring & Observability**

#### 6.1 Distributed Tracing
**Current:** Basic logging
**Upgrade:** OpenTelemetry integration

```javascript
// backend/services/TracingService.js
const { trace } = require('@opentelemetry/api');

class TracingService {
  startWorkflowSpan(workflowId, executionId) {
    return trace.getTracer('workflow-engine').startSpan('workflow.execute', {
      attributes: { workflowId, executionId }
    });
  }
  
  startNodeSpan(nodeId, nodeType, parentSpan) {
    return trace.getTracer('workflow-engine').startSpan('node.execute', {
      parent: parentSpan,
      attributes: { nodeId, nodeType }
    });
  }
}
```

#### 6.2 Real-time Metrics
**Current:** Basic execution metrics
**Upgrade:** Prometheus-compatible metrics

```javascript
// backend/services/MetricsService.js
const metrics = {
  workflow_executions_total: new Counter(),
  workflow_execution_duration: new Histogram(),
  node_executions_total: new Counter(),
  node_execution_duration: new Histogram(),
  queue_depth: new Gauge(),
  active_executions: new Gauge()
};
```

#### 6.3 Alerting System
**Current:** None
**Upgrade:** Configurable alerts

```javascript
// backend/services/AlertService.js
class AlertService {
  rules = [
    { metric: 'error_rate', threshold: 0.1, window: '5m', action: 'notify' },
    { metric: 'queue_depth', threshold: 1000, action: 'scale' },
    { metric: 'execution_duration_p99', threshold: 60000, action: 'warn' }
  ];
}
```

---

### 7. **Security Enhancements**

#### 7.1 Sandbox Execution
**Current:** vm2 for expressions only
**Upgrade:** Full sandbox for code nodes

```javascript
// backend/services/SandboxService.js
class SandboxService {
  async executeInSandbox(code, context, options = {}) {
    const { timeout = 5000, memory = 128 * 1024 * 1024 } = options;
    // Use isolated-vm or worker_threads with resource limits
  }
}
```

#### 7.2 Secret Rotation
**Current:** Static credentials
**Upgrade:** Automatic secret rotation support

```javascript
// backend/services/SecretRotationService.js
class SecretRotationService {
  async rotateCredential(credentialId) {
    // 1. Generate new credentials
    // 2. Update in external service
    // 3. Update encrypted storage
    // 4. Invalidate cache
  }
}
```

#### 7.3 Audit Logging
**Current:** Basic logging
**Upgrade:** Comprehensive audit trail

```javascript
// backend/services/AuditService.js
class AuditService {
  async log(event) {
    await this.store({
      timestamp: new Date(),
      userId: event.userId,
      action: event.action,
      resource: event.resource,
      resourceId: event.resourceId,
      changes: event.changes,
      ip: event.ip,
      userAgent: event.userAgent
    });
  }
}
```

---

### 8. **Webhook Improvements**

#### 8.1 Webhook Signature Verification
**Current:** Basic webhook handling
**Upgrade:** Provider-specific signature verification

```javascript
// backend/services/WebhookVerificationService.js
const verifiers = {
  github: (payload, signature, secret) => { /* HMAC-SHA256 */ },
  stripe: (payload, signature, secret) => { /* Stripe signature */ },
  slack: (payload, signature, secret) => { /* Slack signing */ }
};
```

#### 8.2 Webhook Retry & Delivery Tracking
**Current:** Fire and forget
**Upgrade:** Delivery tracking with retries

```javascript
// Track webhook deliveries
class WebhookDeliveryService {
  async trackDelivery(webhookId, payload) {
    const delivery = await this.createDelivery(webhookId, payload);
    try {
      await this.deliver(delivery);
      await this.markSuccess(delivery.id);
    } catch (error) {
      await this.scheduleRetry(delivery.id);
    }
  }
}
```

---

## 📋 Implementation Status

### ✅ Phase 2A: Performance - COMPLETED
1. ✅ Node instance pooling (`NodePool.js`)
2. ✅ DAG-based parallel execution (`DataFlowEngine.js`)
3. ✅ Node result caching (`CacheService.js`)
4. ✅ Per-node timeouts

### ⏭️ Phase 2B: New Nodes - SKIPPED
5. JSON transform node
6. Code execution node
7. Sub-workflow node
8. Database node

### ✅ Phase 2C: Observability - COMPLETED
9. ✅ Distributed tracing (`TracingService.js`)
10. ✅ Prometheus metrics (`MetricsService.js`)
11. ✅ Audit logging (`AuditService.js`)

### ✅ Phase 2D: Advanced Features - COMPLETED
12. ✅ Streaming execution (`StreamingExecutor.js`)
13. ✅ Dead letter queue (`queue/DeadLetterQueue.js`)
14. ✅ Secret rotation (`SecretRotationService.js`)
15. ✅ Webhook signature verification (`WebhookVerificationService.js`)

---

## 📊 Files Created/Modified

| File | Status | Description |
|------|--------|-------------|
| `backend/services/NodePool.js` | ✅ Created | Node instance pooling with LRU eviction |
| `backend/services/CacheService.js` | ✅ Created | Result caching with TTL |
| `backend/services/MetricsService.js` | ✅ Created | Prometheus-compatible metrics |
| `backend/services/AuditService.js` | ✅ Created | Comprehensive audit logging |
| `backend/services/TracingService.js` | ✅ Created | Distributed tracing |
| `backend/services/queue/DeadLetterQueue.js` | ✅ Created | Failed job recovery with retry |
| `backend/services/WebhookVerificationService.js` | ✅ Created | Multi-provider signature verification |
| `backend/services/SecretRotationService.js` | ✅ Created | Credential rotation scheduling |
| `backend/services/StreamingExecutor.js` | ✅ Created | Large dataset streaming |
| `backend/services/DataFlowEngine.js` | ✅ Modified | DAG execution, observability integration |
| `backend/services/WorkerService.js` | ✅ Modified | DLQ integration |
| `backend/routes/monitoring.js` | ✅ Modified | All observability + advanced endpoints |
| `backend/services/index.js` | ✅ Modified | Export all new services |
