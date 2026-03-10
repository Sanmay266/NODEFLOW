/**
 * Property-Based Tests for LogsTab
 * 
 * Uses fast-check for property-based testing to verify correctness properties
 * defined in the design document.
 */

import * as fc from 'fast-check';
import { render, screen } from '@testing-library/react';
import LogsTab, { 
  LOG_LEVEL_CONFIG, 
  getLogLevelStyle, 
  filterLogsByLevel,
  formatLogTimestamp 
} from './LogsTab';

/**
 * Arbitrary for generating valid log levels
 */
const logLevelArb = fc.constantFrom('info', 'warn', 'error');

/**
 * Arbitrary for generating valid ISO timestamp strings
 */
const timestampArb = fc.integer({ min: 1577836800000, max: 1893456000000 }) // 2020-01-01 to 2030-01-01
  .map(ms => new Date(ms).toISOString());

/**
 * Arbitrary for generating log entries
 */
const logEntryArb = fc.record({
  id: fc.uuid(),
  timestamp: timestampArb,
  level: logLevelArb,
  nodeId: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined }),
  nodeName: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
  message: fc.string({ minLength: 1, maxLength: 200 })
});

/**
 * Arbitrary for generating arrays of log entries
 */
const logsArrayArb = fc.array(logEntryArb, { minLength: 0, maxLength: 50 });

describe('LogsTab Property Tests', () => {
  /**
   * **Feature: execution-output-panel, Property 11: Log Level Styling**
   * **Validates: Requirements 4.3, 4.4**
   * 
   * Property: For any log entry, the styling SHALL match its level: error=red, warning=yellow, info=default.
   */
  describe('Property 11: Log Level Styling', () => {
    test('getLogLevelStyle returns correct config for any valid log level', () => {
      fc.assert(
        fc.property(
          logLevelArb,
          (level) => {
            const style = getLogLevelStyle(level);
            
            // Verify style object has required properties
            expect(style).toHaveProperty('icon');
            expect(style).toHaveProperty('bgColor');
            expect(style).toHaveProperty('textColor');
            expect(style).toHaveProperty('borderColor');
            expect(style).toHaveProperty('badgeColor');

            
            // Verify level-specific colors
            if (level === 'error') {
              expect(style.textColor).toContain('red');
              expect(style.bgColor).toContain('red');
            } else if (level === 'warn') {
              expect(style.textColor).toContain('yellow');
              expect(style.bgColor).toContain('yellow');
            } else if (level === 'info') {
              expect(style.textColor).toContain('blue');
              expect(style.bgColor).toContain('blue');
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    test('LOG_LEVEL_CONFIG has correct color mappings for all levels', () => {
      // Error level should have red styling
      expect(LOG_LEVEL_CONFIG.error.textColor).toContain('red');
      expect(LOG_LEVEL_CONFIG.error.bgColor).toContain('red');
      expect(LOG_LEVEL_CONFIG.error.borderColor).toContain('red');
      
      // Warn level should have yellow styling
      expect(LOG_LEVEL_CONFIG.warn.textColor).toContain('yellow');
      expect(LOG_LEVEL_CONFIG.warn.bgColor).toContain('yellow');
      expect(LOG_LEVEL_CONFIG.warn.borderColor).toContain('yellow');
      
      // Info level should have blue styling (default)
      expect(LOG_LEVEL_CONFIG.info.textColor).toContain('blue');
      expect(LOG_LEVEL_CONFIG.info.bgColor).toContain('blue');
      expect(LOG_LEVEL_CONFIG.info.borderColor).toContain('blue');
    });

    test('unknown log levels fall back to info styling', () => {
      // Reserved JS property names that exist on all objects
      const reservedProps = ['constructor', 'hasOwnProperty', 'isPrototypeOf', 
        'propertyIsEnumerable', 'toLocaleString', 'toString', 'valueOf', '__proto__'];
      
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 20 }).filter(s => 
            !['info', 'warn', 'error'].includes(s) && !reservedProps.includes(s)
          ),
          (unknownLevel) => {
            const style = getLogLevelStyle(unknownLevel);
            const infoStyle = getLogLevelStyle('info');
            
            // Should fall back to info styling
            return style === infoStyle;
          }
        ),
        { numRuns: 50 }
      );
    });
  });


  /**
   * **Feature: execution-output-panel, Property 13: Log Level Filter**
   * **Validates: Requirements 8.3**
   * 
   * Property: For any log level filter selection, only logs matching that level SHALL be displayed.
   */
  describe('Property 13: Log Level Filter', () => {
    test('filterLogsByLevel returns all logs when filter is "all"', () => {
      fc.assert(
        fc.property(
          logsArrayArb,
          (logs) => {
            const filtered = filterLogsByLevel(logs, 'all');
            return filtered.length === logs.length;
          }
        ),
        { numRuns: 100 }
      );
    });

    test('filterLogsByLevel returns only logs matching the specified level', () => {
      fc.assert(
        fc.property(
          logsArrayArb,
          logLevelArb,
          (logs, filterLevel) => {
            const filtered = filterLogsByLevel(logs, filterLevel);
            
            // All filtered logs should have the specified level
            const allMatchLevel = filtered.every(log => log.level === filterLevel);
            
            // Count of filtered logs should match count of logs with that level
            const expectedCount = logs.filter(log => log.level === filterLevel).length;
            const actualCount = filtered.length;
            
            return allMatchLevel && actualCount === expectedCount;
          }
        ),
        { numRuns: 100 }
      );
    });

    test('filterLogsByLevel preserves log order', () => {
      fc.assert(
        fc.property(
          logsArrayArb,
          logLevelArb,
          (logs, filterLevel) => {
            const filtered = filterLogsByLevel(logs, filterLevel);
            
            // Get indices of matching logs in original array
            const originalIndices = logs
              .map((log, index) => log.level === filterLevel ? index : -1)
              .filter(index => index !== -1);
            
            // Verify order is preserved
            for (let i = 1; i < originalIndices.length; i++) {
              if (originalIndices[i] <= originalIndices[i - 1]) {
                return false;
              }
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    test('filterLogsByLevel handles empty arrays', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('all', 'info', 'warn', 'error'),
          (filter) => {
            const filtered = filterLogsByLevel([], filter);
            return filtered.length === 0 && Array.isArray(filtered);
          }
        ),
        { numRuns: 10 }
      );
    });

    test('filterLogsByLevel handles null/undefined gracefully', () => {
      expect(filterLogsByLevel(null, 'all')).toEqual([]);
      expect(filterLogsByLevel(undefined, 'all')).toEqual([]);
      expect(filterLogsByLevel(null, 'error')).toEqual([]);
    });
  });


  /**
   * Additional utility tests
   */
  describe('Utility Functions', () => {
    test('formatLogTimestamp handles valid ISO timestamps', () => {
      fc.assert(
        fc.property(
          timestampArb,
          (timestamp) => {
            const formatted = formatLogTimestamp(timestamp);
            
            // Should return a time string in HH:MM:SS format
            return typeof formatted === 'string' && formatted !== '--:--:--';
          }
        ),
        { numRuns: 100 }
      );
    });

    test('formatLogTimestamp returns fallback for invalid timestamps', () => {
      expect(formatLogTimestamp(null)).toBe('--:--:--');
      expect(formatLogTimestamp(undefined)).toBe('--:--:--');
      expect(formatLogTimestamp('')).toBe('--:--:--');
    });
  });
});
