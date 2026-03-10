/**
 * TracingService - Distributed tracing for workflow execution
 * Provides OpenTelemetry-compatible tracing without requiring external dependencies
 * Can be upgraded to use @opentelemetry/api when needed
 */

const { v4: uuidv4 } = require('uuid');
const { SecureLogger } = require('../utils/securityUtils');

// Span status codes
const SpanStatus = {
  UNSET: 0,
  OK: 1,
  ERROR: 2,
};

// Simple Span implementation
class Span {
  constructor(name, options = {}) {
    this.traceId = options.traceId || uuidv4().replace(/-/g, '');
    this.spanId = uuidv4().replace(/-/g, '').substring(0, 16);
    this.parentSpanId = options.parentSpanId || null;
    this.name = name;
    this.startTime = Date.now();
    this.endTime = null;
    this.status = SpanStatus.UNSET;
    this.statusMessage = null;
    this.attributes = options.attributes || {};
    this.events = [];
    this.links = [];
  }

  setAttribute(key, value) {
    this.attributes[key] = value;
    return this;
  }

  setAttributes(attributes) {
    Object.assign(this.attributes, attributes);
    return this;
  }

  addEvent(name, attributes = {}) {
    this.events.push({
      name,
      timestamp: Date.now(),
      attributes,
    });
    return this;
  }

  setStatus(status, message = null) {
    this.status = status;
    this.statusMessage = message;
    return this;
  }

  end() {
    this.endTime = Date.now();
    return this;
  }

  getDuration() {
    return (this.endTime || Date.now()) - this.startTime;
  }

  toJSON() {
    return {
      traceId: this.traceId,
      spanId: this.spanId,
      parentSpanId: this.parentSpanId,
      name: this.name,
      startTime: this.startTime,
      endTime: this.endTime,
      duration: this.getDuration(),
      status: this.status,
      statusMessage: this.statusMessage,
      attributes: this.attributes,
      events: this.events,
    };
  }
}

class TracingService {
  constructor(options = {}) {
    this.serviceName = options.serviceName || 'workflow-engine';
    this.logger = new SecureLogger('TracingService');
    this.enabled = options.enabled !== false;
    
    // Active traces storage
    this.activeTraces = new Map(); // traceId -> { rootSpan, spans: Map }
    this.completedTraces = []; // Recent completed traces for debugging
    this.maxCompletedTraces = options.maxCompletedTraces || 100;
    
    // Exporters (can be extended)
    this.exporters = [];
    
    this.logger.log('TracingService initialized', { serviceName: this.serviceName });
  }

  /**
   * Start a new trace for a workflow execution
   */
  startWorkflowTrace(workflowId, executionId, attributes = {}) {
    if (!this.enabled) return null;

    const span = new Span('workflow.execute', {
      attributes: {
        'workflow.id': workflowId,
        'execution.id': executionId,
        'service.name': this.serviceName,
        ...attributes,
      },
    });

    this.activeTraces.set(span.traceId, {
      rootSpan: span,
      spans: new Map([[span.spanId, span]]),
      workflowId,
      executionId,
    });

    this.logger.log('Started workflow trace', { traceId: span.traceId, workflowId, executionId });
    return span;
  }

  /**
   * Start a span for node execution
   */
  startNodeSpan(parentSpan, nodeId, nodeType, attributes = {}) {
    if (!this.enabled || !parentSpan) return null;

    const span = new Span('node.execute', {
      traceId: parentSpan.traceId,
      parentSpanId: parentSpan.spanId,
      attributes: {
        'node.id': nodeId,
        'node.type': nodeType,
        ...attributes,
      },
    });

    const trace = this.activeTraces.get(parentSpan.traceId);
    if (trace) {
      trace.spans.set(span.spanId, span);
    }

    return span;
  }

  /**
   * Start a generic child span
   */
  startSpan(name, parentSpan, attributes = {}) {
    if (!this.enabled) return null;

    const span = new Span(name, {
      traceId: parentSpan?.traceId,
      parentSpanId: parentSpan?.spanId,
      attributes,
    });

    if (parentSpan) {
      const trace = this.activeTraces.get(parentSpan.traceId);
      if (trace) {
        trace.spans.set(span.spanId, span);
      }
    }

    return span;
  }

  /**
   * End a span
   */
  endSpan(span, status = SpanStatus.OK, message = null) {
    if (!span) return;

    span.setStatus(status, message);
    span.end();

    // Export span
    this.exportSpan(span);
  }

  /**
   * End workflow trace
   */
  endWorkflowTrace(rootSpan, success = true, error = null) {
    if (!rootSpan) return;

    rootSpan.setStatus(success ? SpanStatus.OK : SpanStatus.ERROR, error?.message);
    rootSpan.end();

    const trace = this.activeTraces.get(rootSpan.traceId);
    if (trace) {
      // End any remaining open spans
      for (const span of trace.spans.values()) {
        if (!span.endTime) {
          span.setStatus(SpanStatus.ERROR, 'Trace ended before span completed');
          span.end();
        }
      }

      // Store completed trace
      this.completedTraces.push({
        traceId: rootSpan.traceId,
        workflowId: trace.workflowId,
        executionId: trace.executionId,
        duration: rootSpan.getDuration(),
        spanCount: trace.spans.size,
        success,
        completedAt: new Date().toISOString(),
      });

      // Trim completed traces
      if (this.completedTraces.length > this.maxCompletedTraces) {
        this.completedTraces.shift();
      }

      // Export full trace
      this.exportTrace(trace);

      // Remove from active
      this.activeTraces.delete(rootSpan.traceId);
    }

    this.logger.log('Ended workflow trace', { 
      traceId: rootSpan.traceId, 
      duration: rootSpan.getDuration(),
      success, 
    });
  }

  /**
   * Add event to span
   */
  addSpanEvent(span, name, attributes = {}) {
    if (span) {
      span.addEvent(name, attributes);
    }
  }

  /**
   * Set span attributes
   */
  setSpanAttributes(span, attributes) {
    if (span) {
      span.setAttributes(attributes);
    }
  }

  /**
   * Export span (to console, file, or external service)
   */
  exportSpan(span) {
    for (const exporter of this.exporters) {
      try {
        exporter.exportSpan(span);
      } catch (error) {
        this.logger.error('Span export failed', error);
      }
    }
  }

  /**
   * Export full trace
   */
  exportTrace(trace) {
    for (const exporter of this.exporters) {
      try {
        exporter.exportTrace(trace);
      } catch (error) {
        this.logger.error('Trace export failed', error);
      }
    }
  }

  /**
   * Add an exporter
   */
  addExporter(exporter) {
    this.exporters.push(exporter);
  }

  /**
   * Get trace by ID
   */
  getTrace(traceId) {
    const active = this.activeTraces.get(traceId);
    if (active) {
      return {
        ...active,
        spans: Array.from(active.spans.values()).map(s => s.toJSON()),
      };
    }
    return this.completedTraces.find(t => t.traceId === traceId);
  }

  /**
   * Get active traces
   */
  getActiveTraces() {
    return Array.from(this.activeTraces.entries()).map(([traceId, trace]) => ({
      traceId,
      workflowId: trace.workflowId,
      executionId: trace.executionId,
      spanCount: trace.spans.size,
      duration: trace.rootSpan.getDuration(),
    }));
  }

  /**
   * Get recent completed traces
   */
  getRecentTraces(limit = 20) {
    return this.completedTraces.slice(-limit).reverse();
  }

  /**
   * Get tracing statistics
   */
  getStats() {
    const totalDuration = this.completedTraces.reduce((sum, t) => sum + t.duration, 0);
    const successCount = this.completedTraces.filter(t => t.success).length;

    return {
      activeTraces: this.activeTraces.size,
      completedTraces: this.completedTraces.length,
      averageDuration: this.completedTraces.length > 0 
        ? Math.round(totalDuration / this.completedTraces.length) 
        : 0,
      successRate: this.completedTraces.length > 0
        ? ((successCount / this.completedTraces.length) * 100).toFixed(1) + '%'
        : '0%',
    };
  }

  /**
   * Create trace context for propagation
   */
  createTraceContext(span) {
    if (!span) return null;
    return {
      traceId: span.traceId,
      spanId: span.spanId,
      traceFlags: '01', // Sampled
    };
  }

  /**
   * Extract trace context from headers
   */
  extractTraceContext(headers) {
    // Support W3C Trace Context format
    const traceparent = headers['traceparent'] || headers['Traceparent'];
    if (traceparent) {
      const parts = traceparent.split('-');
      if (parts.length === 4) {
        return {
          traceId: parts[1],
          parentSpanId: parts[2],
          traceFlags: parts[3],
        };
      }
    }
    return null;
  }

  /**
   * Inject trace context into headers
   */
  injectTraceContext(span, headers = {}) {
    if (span) {
      headers['traceparent'] = `00-${span.traceId}-${span.spanId}-01`;
    }
    return headers;
  }

  /**
   * Shutdown service
   */
  shutdown() {
    // End all active traces
    for (const [traceId, trace] of this.activeTraces.entries()) {
      this.endWorkflowTrace(trace.rootSpan, false, new Error('Service shutdown'));
    }
    this.logger.log('TracingService shutdown');
  }
}

// Singleton instance
const tracingService = new TracingService();

// Export service and constants
module.exports = tracingService;
module.exports.SpanStatus = SpanStatus;
module.exports.Span = Span;
