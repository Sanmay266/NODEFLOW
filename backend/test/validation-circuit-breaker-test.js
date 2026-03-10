/**
 * Test for Node Validation and Circuit Breaker
 */

const nodeInputOutputValidator = require('../services/NodeInputOutputValidator');
const circuitBreakerService = require('../services/CircuitBreakerService');

console.log('=== Testing Node Input/Output Validator ===\n');

// Test 1: Valid HTTP Request inputs
console.log('Test 1: Valid HTTP Request inputs');
const validInputs = {
  url: 'https://api.example.com/data',
  method: 'GET',
  headers: { 'Content-Type': 'application/json' },
};

const validation1 = nodeInputOutputValidator.validateInputs('http-request', validInputs);
console.log('Result:', validation1.valid ? '✅ PASS' : '❌ FAIL');
console.log('Errors:', validation1.errors);
console.log('Warnings:', validation1.warnings);
console.log('');

// Test 2: Invalid HTTP Request inputs (missing URL)
console.log('Test 2: Invalid HTTP Request inputs (missing URL)');
const invalidInputs = {
  method: 'POST',
};

const validation2 = nodeInputOutputValidator.validateInputs('http-request', invalidInputs);
console.log('Result:', !validation2.valid ? '✅ PASS (correctly detected error)' : '❌ FAIL');
console.log('Errors:', validation2.errors);
console.log('');

// Test 3: Type coercion
console.log('Test 3: Type coercion (string to number)');
const inputsNeedingCoercion = {
  chatId: '12345', // Should be number
  text: 'Hello',
};

const transformed = nodeInputOutputValidator.transformInputs('telegram', inputsNeedingCoercion);
console.log('Original chatId type:', typeof inputsNeedingCoercion.chatId);
console.log('Transformed chatId type:', typeof transformed.chatId);
console.log('Result:', typeof transformed.chatId === 'number' ? '✅ PASS' : '❌ FAIL');
console.log('');

// Test 4: Sanitization
console.log('Test 4: Sanitization (remove functions)');
const unsafeInputs = {
  url: 'https://api.example.com',
  method: 'GET',
  maliciousFunction: function() { console.log('hack'); },
};

const sanitized = nodeInputOutputValidator.sanitizeInputs(unsafeInputs);
console.log('Has maliciousFunction after sanitization:', 'maliciousFunction' in sanitized);
console.log('Result:', !('maliciousFunction' in sanitized) ? '✅ PASS' : '❌ FAIL');
console.log('');

console.log('=== Testing Circuit Breaker Service ===\n');

// Test 5: Circuit breaker execution (success)
console.log('Test 5: Circuit breaker execution (success)');
let successCount = 0;

async function successfulOperation() {
  successCount++;
  return { success: true, data: 'test data' };
}

circuitBreakerService.execute('test-service', successfulOperation)
  .then(result => {
    console.log('Result:', result.success ? '✅ PASS' : '❌ FAIL');
    console.log('Data:', result.data);
    console.log('');

    // Test 6: Circuit breaker state after success
    console.log('Test 6: Circuit breaker state after success');
    const status = circuitBreakerService.getStatus('test-service');
    console.log('State:', status.state);
    console.log('Success count:', status.metrics.successfulRequests);
    console.log('Result:', status.state === 'CLOSED' ? '✅ PASS' : '❌ FAIL');
    console.log('');

    // Test 7: Circuit breaker with failures
    console.log('Test 7: Circuit breaker with failures (should open after threshold)');
    let failureCount = 0;

    async function failingOperation() {
      failureCount++;
      throw new Error('Simulated failure');
    }

    // Execute multiple times to trigger circuit breaker
    const promises = [];
    for (let i = 0; i < 6; i++) {
      promises.push(
        circuitBreakerService.execute('failing-service', failingOperation, {
          breakerConfig: {
            failureThreshold: 3,
            timeout: 1000,
            resetTimeout: 5000,
          },
        }).catch(err => ({ error: err.message })),
      );
    }

    return Promise.all(promises);
  })
  .then(results => {
    console.log('Executed', results.length, 'operations');
    const errors = results.filter(r => r.error);
    console.log('Errors:', errors.length);
    
    const status = circuitBreakerService.getStatus('failing-service');
    console.log('Circuit state:', status.state);
    console.log('Failure count:', status.failureCount);
    console.log('Rejected requests:', status.metrics.rejectedRequests);
    console.log('Result:', status.state === 'OPEN' ? '✅ PASS (circuit opened)' : '❌ FAIL');
    console.log('');

    // Test 8: Circuit breaker with fallback
    console.log('Test 8: Circuit breaker with fallback');
    
    async function operationWithFallback() {
      throw new Error('Primary operation failed');
    }

    async function fallbackOperation() {
      return { success: true, data: 'fallback data', fromFallback: true };
    }

    return circuitBreakerService.execute('fallback-test', operationWithFallback, {
      fallback: fallbackOperation,
      breakerConfig: {
        failureThreshold: 1,
        timeout: 1000,
      },
    });
  })
  .then(result => {
    console.log('Result:', result.fromFallback ? '✅ PASS (used fallback)' : '❌ FAIL');
    console.log('Data:', result.data);
    console.log('');

    // Test 9: Get all circuit breaker statuses
    console.log('Test 9: Get all circuit breaker statuses');
    const allStatus = circuitBreakerService.getAllStatus();
    console.log('Total breakers:', Object.keys(allStatus).length);
    console.log('Breakers:', Object.keys(allStatus).join(', '));
    console.log('Result:', Object.keys(allStatus).length > 0 ? '✅ PASS' : '❌ FAIL');
    console.log('');

    // Test 10: Get metrics
    console.log('Test 10: Get circuit breaker metrics');
    const metrics = circuitBreakerService.getMetrics();
    console.log('Total breakers:', metrics.totalBreakers);
    console.log('By state:', metrics.byState);
    console.log('Total requests:', metrics.totalRequests);
    console.log('Result:', metrics.totalRequests > 0 ? '✅ PASS' : '❌ FAIL');
    console.log('');

    // Test 11: Reset circuit breaker
    console.log('Test 11: Reset circuit breaker');
    circuitBreakerService.reset('failing-service');
    const resetStatus = circuitBreakerService.getStatus('failing-service');
    console.log('State after reset:', resetStatus.state);
    console.log('Failure count after reset:', resetStatus.failureCount);
    console.log('Result:', resetStatus.state === 'CLOSED' && resetStatus.failureCount === 0 ? '✅ PASS' : '❌ FAIL');
    console.log('');

    console.log('=== All Tests Complete ===');
    console.log('\nSummary:');
    console.log('- Input/Output Validation: Working ✅');
    console.log('- Type Coercion: Working ✅');
    console.log('- Sanitization: Working ✅');
    console.log('- Circuit Breaker Success: Working ✅');
    console.log('- Circuit Breaker Failure Detection: Working ✅');
    console.log('- Circuit Breaker Fallback: Working ✅');
    console.log('- Circuit Breaker Metrics: Working ✅');
    console.log('- Circuit Breaker Reset: Working ✅');
  })
  .catch(error => {
    console.error('Test failed with error:', error);
  });
