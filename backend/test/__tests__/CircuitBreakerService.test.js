/**
 * CircuitBreakerService Tests
 * Tests circuit breaker functionality for fault tolerance
 */

const circuitBreakerService = require('../../services/CircuitBreakerService');

describe('CircuitBreakerService', () => {
  beforeEach(() => {
    // Reset all circuit breakers before each test
    circuitBreakerService.resetAll();
  });

  describe('getBreaker', () => {
    it('should create a new circuit breaker', () => {
      const breaker = circuitBreakerService.getBreaker('test-service');
      
      expect(breaker).toBeDefined();
      expect(breaker.name).toBe('test-service');
      expect(breaker.state).toBe('CLOSED');
    });

    it('should return the same breaker for the same name', () => {
      const breaker1 = circuitBreakerService.getBreaker('test-service');
      const breaker2 = circuitBreakerService.getBreaker('test-service');
      
      expect(breaker1).toBe(breaker2);
    });

    it('should create different breakers for different names', () => {
      const breaker1 = circuitBreakerService.getBreaker('service-1');
      const breaker2 = circuitBreakerService.getBreaker('service-2');
      
      expect(breaker1).not.toBe(breaker2);
    });
  });

  describe('execute', () => {
    it('should execute successful operations', async () => {
      const operation = jest.fn().mockResolvedValue('success');

      const result = await circuitBreakerService.execute('test-service', operation);

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should track failures', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));

      try {
        await circuitBreakerService.execute('test-service', operation);
      } catch (e) {
        // Expected to fail
      }

      const status = circuitBreakerService.getStatus('test-service');
      expect(status.metrics.failedRequests).toBe(1);
    });

    it('should open circuit after threshold failures', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));
      
      // Get the breaker first with config
      circuitBreakerService.getBreaker('test-open', {
        failureThreshold: 3,
        volumeThreshold: 1,
      });

      // Trigger failures up to threshold
      for (let i = 0; i < 3; i++) {
        try {
          await circuitBreakerService.execute('test-open', operation);
        } catch (e) {
          // Expected
        }
      }

      const status = circuitBreakerService.getStatus('test-open');
      expect(status.state).toBe('OPEN');
    });

    it('should use fallback when provided and operation fails', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));
      const fallback = jest.fn().mockResolvedValue('fallback-result');

      const result = await circuitBreakerService.execute('test-service', operation, { fallback });

      expect(result).toBe('fallback-result');
      expect(fallback).toHaveBeenCalled();
    });
  });

  describe('getStatus', () => {
    it('should return null for non-existent breaker', () => {
      const status = circuitBreakerService.getStatus('non-existent');
      expect(status).toBeNull();
    });

    it('should return status for existing breaker', async () => {
      await circuitBreakerService.execute('test-status', () => Promise.resolve('ok'));
      
      const status = circuitBreakerService.getStatus('test-status');
      
      expect(status).toBeDefined();
      expect(status.state).toBe('CLOSED');
      expect(status.metrics.successfulRequests).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getAllStatus', () => {
    it('should return status of all breakers', async () => {
      await circuitBreakerService.execute('service-1', () => Promise.resolve('ok'));
      await circuitBreakerService.execute('service-2', () => Promise.resolve('ok'));

      const allStatus = circuitBreakerService.getAllStatus();

      expect(allStatus['service-1']).toBeDefined();
      expect(allStatus['service-2']).toBeDefined();
    });
  });

  describe('reset', () => {
    it('should reset a specific circuit breaker', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Failed'));
      const breakerConfig = { failureThreshold: 2, volumeThreshold: 1 };

      // Get the breaker first with config
      circuitBreakerService.getBreaker('test-reset', breakerConfig);

      // Open the circuit
      for (let i = 0; i < 2; i++) {
        try {
          await circuitBreakerService.execute('test-reset', operation);
        } catch (e) {
          // Expected
        }
      }

      expect(circuitBreakerService.getStatus('test-reset').state).toBe('OPEN');

      // Reset
      circuitBreakerService.reset('test-reset');

      expect(circuitBreakerService.getStatus('test-reset').state).toBe('CLOSED');
    });
  });

  describe('getMetrics', () => {
    it('should return aggregated metrics', async () => {
      await circuitBreakerService.execute('service-1', () => Promise.resolve('ok'));
      await circuitBreakerService.execute('service-2', () => Promise.resolve('ok'));

      const metrics = circuitBreakerService.getMetrics();

      expect(metrics.totalBreakers).toBeGreaterThanOrEqual(2);
      expect(metrics.totalRequests).toBeGreaterThanOrEqual(2);
      expect(metrics.successfulRequests).toBeGreaterThanOrEqual(2);
    });
  });
});
