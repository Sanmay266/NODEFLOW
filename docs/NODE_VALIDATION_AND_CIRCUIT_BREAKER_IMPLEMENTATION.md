# Node Validation & Circuit Breaker Implementation

## Overview

Implemented comprehensive input/output validation and circuit breaker pattern for robust workflow execution.

---

## 1. Node Input/Output Validator

**File**: `backend/services/NodeInputOutputValidator.js`

### Features

✅ **Input Validation**
- Validates required fields before node execution
- Type checking (string, number, boolean, array, object, etc.)
- Custom validation rules per node type
- Sanitization to remove dangerous data (functions, etc.)
- Type coercion (auto-convert compatible types)

✅ **Output Validation**
- Validates node outputs match expected schema
- Ensures data integrity between nodes
- Warns about missing or invalid outputs

✅ **Data Flow Validation**
- Validates data compatibility between connected nodes
- Checks source outputs match target inputs
- Provides detailed error messages

### Supported Node Types

- `http-request` - HTTP API calls
- `if-else` - Conditional branching
- `switch` - Multi-way branching
- `merge` - Data merging
- `loop` - Iteration
- `google-sheets` - Google Sheets operations
- `gmail` - Gmail operations
- `telegram` - Telegram messaging
- `webhook-trigger` - Webhook triggers
- `manual-trigger` - Manual triggers

### Usage Example

```javascript
const nodeInputOutputValidator = require('./services/NodeInputOutputValidator');

// Validate inputs before execution
const validation = nodeInputOutputValidator.validateInputs('http-request', {
  url: 'https://api.example.com',
  method: 'GET'
});

if (!validation.valid) {
  console.error('Validation errors:', validation.errors);
}

// Sanitize and transform inputs
const sanitized = nodeInputOutputValidator.sanitizeInputs(inputs);
const transformed = nodeInputOutputValidator.transformInputs('http-request', sanitized);
```

---

## 2. Circuit Breaker Service

**File**: `backend/services/CircuitBreakerService.js`

### Features

✅ **Circuit Breaker Pattern**
- Three states: CLOSED, OPEN, HALF_OPEN
- Automatic state transitions based on failure/success thresholds
- Configurable timeout and recovery periods
- Volume threshold (minimum requests before opening)

✅ **Failure Protection**
- Prevents cascading failures
- Fast-fail when service is down
- Automatic recovery attempts
- Fallback support

✅ **Metrics & Monitoring**
- Total requests, successes, failures
- Success/failure rates
- State change history
- Timeout tracking

### Default Circuit Breakers

| Service | Failure Threshold | Success Threshold | Timeout | Reset Timeout |
|---------|-------------------|-------------------|---------|---------------|
| http-request | 5 | 2 | 30s | 60s |
| google-api | 3 | 2 | 20s | 30s |
| database | 3 | 2 | 10s | 20s |
| email | 5 | 2 | 30s | 60s |
| telegram | 5 | 2 | 15s | 30s |
| whatsapp | 5 | 2 | 15s | 30s |

### Usage Example

```javascript
const circuitBreakerService = require('./services/CircuitBreakerService');

// Execute with circuit breaker protection
const result = await circuitBreakerService.execute(
  'http-request',
  async () => {
    return await makeApiCall();
  },
  {
    timeout: 30000,
    fallback: async () => {
      // Return cached data or default value
      return getCachedData();
    }
  }
);

// Check circuit breaker status
const status = circuitBreakerService.getStatus('http-request');
console.log('State:', status.state); // CLOSED, OPEN, or HALF_OPEN
console.log('Failure count:', status.failureCount);
console.log('Success rate:', status.metrics.successRate);

// Reset circuit breaker manually
circuitBreakerService.reset('http-request');
```

---

## 3. DataFlowEngine Integration

### Changes Made

**Input Validation**:
- Validates inputs before node execution
- Sanitizes and transforms data
- Logs validation warnings

**Circuit Breaker Integration**:
- Wraps node execution with circuit breaker
- Maps node types to appropriate circuit breakers
- Provides fallback to cached data

**Error Handling**:
- Integrates with ErrorHandlingService for retry logic
- Combines circuit breaker + retry for maximum resilience
- Detailed error logging

### Execution Flow

```
1. Get node inputs from connected nodes
2. Validate inputs (NodeInputOutputValidator)
3. Sanitize and transform inputs
4. Get node instance from pool
5. Execute with circuit breaker + retry:
   a. Check circuit breaker state
   b. Execute node with timeout
   c. On failure: retry with exponential backoff
   d. On circuit open: use fallback (cached data)
6. Validate outputs
7. Store result in context
```

---

## 4. Monitoring Endpoints

### New API Endpoints

**Circuit Breakers**:
- `GET /api/monitoring/circuit-breakers` - Get all circuit breaker statuses
- `GET /api/monitoring/circuit-breakers/:name` - Get specific circuit breaker
- `POST /api/monitoring/circuit-breakers/:name/reset` - Reset circuit breaker
- `POST /api/monitoring/circuit-breakers/reset-all` - Reset all circuit breakers

**Error Metrics**:
- `GET /api/monitoring/error-metrics` - Get error handling metrics

**Engine Status** (updated):
- `GET /api/monitoring/engine` - Now includes circuit breaker and error metrics

### Example Response

```json
{
  "breakers": {
    "http-request": {
      "name": "http-request",
      "state": "CLOSED",
      "failureCount": 0,
      "successCount": 15,
      "metrics": {
        "totalRequests": 150,
        "successfulRequests": 145,
        "failedRequests": 5,
        "rejectedRequests": 0,
        "successRate": "96.67%",
        "failureRate": "3.33%"
      }
    },
    "google-api": {
      "name": "google-api",
      "state": "HALF_OPEN",
      "failureCount": 0,
      "successCount": 1,
      "metrics": {
        "totalRequests": 50,
        "successfulRequests": 45,
        "failedRequests": 5,
        "rejectedRequests": 2,
        "successRate": "90.00%",
        "failureRate": "10.00%"
      }
    }
  },
  "metrics": {
    "totalBreakers": 6,
    "byState": {
      "CLOSED": 4,
      "OPEN": 1,
      "HALF_OPEN": 1
    },
    "totalRequests": 500,
    "successfulRequests": 475,
    "failedRequests": 25,
    "rejectedRequests": 5
  }
}
```

---

## 5. Benefits

### Reliability
- ✅ Prevents invalid data from causing node failures
- ✅ Protects against cascading failures
- ✅ Automatic recovery from transient errors
- ✅ Fast-fail when services are down

### Performance
- ✅ Reduces unnecessary retries when circuit is open
- ✅ Fallback to cached data when available
- ✅ Type coercion reduces validation errors

### Observability
- ✅ Detailed validation error messages
- ✅ Circuit breaker state monitoring
- ✅ Success/failure rate tracking
- ✅ State change history

### Developer Experience
- ✅ Clear error messages for debugging
- ✅ Easy to add new node schemas
- ✅ Configurable circuit breaker thresholds
- ✅ Manual circuit breaker reset for testing

---

## 6. Configuration

### Adding Custom Node Schema

```javascript
const nodeInputOutputValidator = require('./services/NodeInputOutputValidator');

nodeInputOutputValidator.registerSchema('my-custom-node', {
  inputs: {
    required: ['apiKey', 'endpoint'],
    optional: ['timeout'],
    types: {
      apiKey: 'string',
      endpoint: 'string',
      timeout: 'number'
    }
  },
  outputs: {
    required: ['data', 'status'],
    types: {
      data: 'any',
      status: 'number'
    }
  }
});
```

### Creating Custom Circuit Breaker

```javascript
const circuitBreakerService = require('./services/CircuitBreakerService');

const breaker = circuitBreakerService.getBreaker('my-service', {
  failureThreshold: 3,
  successThreshold: 2,
  timeout: 15000,
  resetTimeout: 30000,
  volumeThreshold: 5
});
```

---

## 7. Testing

### Test Input Validation

```bash
# Start backend
npm run dev

# Test validation endpoint (if you add one)
curl -X POST http://localhost:4000/api/nodes/validate/http-request \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"url": "invalid-url", "method": "INVALID"}'
```

### Monitor Circuit Breakers

```bash
# Get all circuit breaker statuses
curl http://localhost:4000/api/monitoring/circuit-breakers \
  -H "Authorization: Bearer YOUR_TOKEN"

# Reset a circuit breaker
curl -X POST http://localhost:4000/api/monitoring/circuit-breakers/http-request/reset \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Simulate Circuit Breaker Opening

1. Create a workflow with an HTTP node pointing to a non-existent URL
2. Execute the workflow multiple times (5+ times)
3. Check circuit breaker status - should be OPEN
4. Wait for reset timeout (60 seconds)
5. Circuit breaker should transition to HALF_OPEN
6. Next successful request will close the circuit

---

## 8. Next Steps

### Recommended Enhancements

1. **Add validation endpoint**:
   ```javascript
   // backend/routes/nodes.js
   router.post('/validate/:type', authenticateToken, async (req, res) => {
     const validation = nodeInputOutputValidator.validateInputs(
       req.params.type,
       req.body
     );
     res.json(validation);
   });
   ```

2. **Frontend validation**:
   - Show validation errors in node config panel
   - Real-time validation as user types
   - Visual indicators for invalid configurations

3. **Circuit breaker UI**:
   - Dashboard showing circuit breaker states
   - Visual alerts when circuits open
   - Manual reset buttons

4. **Metrics dashboard**:
   - Success/failure rate charts
   - Circuit breaker state timeline
   - Error pattern analysis

---

## Summary

✅ **Input/Output Validation** - Ensures data integrity throughout workflow execution
✅ **Circuit Breaker Pattern** - Prevents cascading failures and provides graceful degradation
✅ **Retry Logic** - Automatic retry with exponential backoff for transient errors
✅ **Monitoring** - Comprehensive metrics and status endpoints
✅ **Fallback Support** - Uses cached data when services are unavailable

Your workflow execution is now significantly more robust and production-ready!
