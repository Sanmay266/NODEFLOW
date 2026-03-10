/**
 * ErrorsTab Component Tests
 * Tests for the enhanced error display functionality
 */

import { categorizeError, determineSeverity, formatTimestamp, ERROR_TYPE_CONFIG, SEVERITY_CONFIG } from './ErrorsTab';

describe('ErrorsTab Utilities', () => {
  describe('categorizeError', () => {
    it('should categorize timeout errors', () => {
      expect(categorizeError({ message: 'Request timeout after 30s' })).toBe('timeout');
      expect(categorizeError({ message: 'Operation timed out' })).toBe('timeout');
      expect(categorizeError({ message: 'ETIMEDOUT error' })).toBe('timeout');
    });

    it('should categorize network errors', () => {
      expect(categorizeError({ message: 'Network error occurred' })).toBe('network');
      expect(categorizeError({ message: 'ECONNREFUSED' })).toBe('network');
      expect(categorizeError({ message: 'fetch failed' })).toBe('network');
      expect(categorizeError({ message: 'Connection refused' })).toBe('network');
    });

    it('should categorize authentication errors', () => {
      expect(categorizeError({ message: 'Unauthorized access' })).toBe('authentication');
      expect(categorizeError({ message: '401 error' })).toBe('authentication');
      expect(categorizeError({ message: 'Invalid credentials' })).toBe('authentication');
      expect(categorizeError({ message: 'Forbidden 403' })).toBe('authentication');
    });

    it('should categorize database errors', () => {
      expect(categorizeError({ message: 'Database connection failed' })).toBe('database');
      expect(categorizeError({ message: 'SQL syntax error' })).toBe('database');
      expect(categorizeError({ message: 'Query execution failed' })).toBe('database');
      expect(categorizeError({ message: 'PostgreSQL error' })).toBe('database');
    });

    it('should categorize validation errors', () => {
      expect(categorizeError({ message: 'Validation failed' })).toBe('validation');
      expect(categorizeError({ message: 'Invalid input' })).toBe('validation');
      expect(categorizeError({ message: 'Required field missing' })).toBe('validation');
      expect(categorizeError({ message: 'Schema validation error' })).toBe('validation');
    });

    it('should categorize runtime errors', () => {
      expect(categorizeError({ message: 'undefined is not a function', stack: 'TypeError: undefined' })).toBe('runtime');
      expect(categorizeError({ message: 'Cannot read property of null' })).toBe('runtime');
    });

    it('should return unknown for unrecognized errors', () => {
      expect(categorizeError({ message: 'Something went wrong' })).toBe('unknown');
      expect(categorizeError({})).toBe('unknown');
    });
  });

  describe('determineSeverity', () => {
    it('should return critical for workflow-level errors', () => {
      expect(determineSeverity({ nodeId: 'workflow', message: 'Workflow failed' })).toBe('critical');
    });

    it('should return critical for fatal errors', () => {
      expect(determineSeverity({ message: 'Fatal error occurred' })).toBe('critical');
      expect(determineSeverity({ message: 'Critical failure' })).toBe('critical');
    });

    it('should return warning for recoverable errors', () => {
      expect(determineSeverity({ message: 'Warning: deprecated API' })).toBe('warning');
      expect(determineSeverity({ recoverable: true, message: 'Some error' })).toBe('warning');
    });

    it('should return error for standard errors', () => {
      expect(determineSeverity({ message: 'Standard error' })).toBe('error');
      expect(determineSeverity({})).toBe('error');
    });
  });

  describe('formatTimestamp', () => {
    it('should format valid timestamps', () => {
      const timestamp = '2024-01-15T10:30:45.000Z';
      const result = formatTimestamp(timestamp);
      expect(result).toMatch(/\d{2}:\d{2}:\d{2}/);
    });

    it('should return empty string for invalid timestamps', () => {
      expect(formatTimestamp(null)).toBe('');
      expect(formatTimestamp(undefined)).toBe('');
      expect(formatTimestamp('')).toBe('');
    });
  });

  describe('ERROR_TYPE_CONFIG', () => {
    it('should have all required error types', () => {
      const expectedTypes = ['validation', 'runtime', 'timeout', 'network', 'authentication', 'database', 'unknown'];
      expectedTypes.forEach(type => {
        expect(ERROR_TYPE_CONFIG[type]).toBeDefined();
        expect(ERROR_TYPE_CONFIG[type].icon).toBeDefined();
        expect(ERROR_TYPE_CONFIG[type].label).toBeDefined();
        expect(ERROR_TYPE_CONFIG[type].color).toBeDefined();
      });
    });
  });

  describe('SEVERITY_CONFIG', () => {
    it('should have all required severity levels', () => {
      const expectedLevels = ['critical', 'error', 'warning'];
      expectedLevels.forEach(level => {
        expect(SEVERITY_CONFIG[level]).toBeDefined();
        expect(SEVERITY_CONFIG[level].label).toBeDefined();
        expect(SEVERITY_CONFIG[level].color).toBeDefined();
        expect(SEVERITY_CONFIG[level].dotColor).toBeDefined();
      });
    });
  });
});
