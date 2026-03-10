/**
 * MetricsService - Prometheus-compatible metrics collection
 * Tracks workflow executions, node performance, queue depth, and system health
 */

const { SecureLogger } = require('../utils/securityUtils');

// Simple metric types (no external dependencies required)
class Counter {
  constructor(name, help, labels = []) {
    this.name = name;
    this.help = help;
    this.labels = labels;
    this.values = new Map();
  }

  inc(labelsObj = {}, value = 1) {
    const key = this.getKey(labelsObj);
    this.values.set(key, (this.values.get(key) || 0) + value);
  }

  get(labelsObj = {}) {
    return this.values.get(this.getKey(labelsObj)) || 0;
  }

  getKey(labelsObj) {
    return JSON.stringify(labelsObj);
  }

  toPrometheus() {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} counter`];
    for (const [key, value] of this.values.entries()) {
      const labels = JSON.parse(key);
      const labelStr = Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(',');
      lines.push(`${this.name}${labelStr ? `{${labelStr}}` : ''} ${value}`);
    }
    return lines.join('\n');
  }
}

class Gauge {
  constructor(name, help, labels = []) {
    this.name = name;
    this.help = help;
    this.labels = labels;
    this.values = new Map();
  }

  set(labelsObj = {}, value) {
    this.values.set(this.getKey(labelsObj), value);
  }

  inc(labelsObj = {}, value = 1) {
    const key = this.getKey(labelsObj);
    this.values.set(key, (this.values.get(key) || 0) + value);
  }

  dec(labelsObj = {}, value = 1) {
    const key = this.getKey(labelsObj);
    this.values.set(key, (this.values.get(key) || 0) - value);
  }

  get(labelsObj = {}) {
    return this.values.get(this.getKey(labelsObj)) || 0;
  }

  getKey(labelsObj) {
    return JSON.stringify(labelsObj);
  }

  toPrometheus() {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} gauge`];
    for (const [key, value] of this.values.entries()) {
      const labels = JSON.parse(key);
      const labelStr = Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(',');
      lines.push(`${this.name}${labelStr ? `{${labelStr}}` : ''} ${value}`);
    }
    return lines.join('\n');
  }
}

class Histogram {
  constructor(name, help, labels = [], buckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]) {
    this.name = name;
    this.help = help;
    this.labels = labels;
    this.buckets = buckets;
    this.observations = new Map();
  }

  observe(labelsObj = {}, value) {
    const key = this.getKey(labelsObj);
    if (!this.observations.has(key)) {
      this.observations.set(key, { sum: 0, count: 0, buckets: new Array(this.buckets.length).fill(0) });
    }
    const obs = this.observations.get(key);
    obs.sum += value;
    obs.count++;
    for (let i = 0; i < this.buckets.length; i++) {
      if (value <= this.buckets[i]) {
        obs.buckets[i]++;
      }
    }
  }

  getKey(labelsObj) {
    return JSON.stringify(labelsObj);
  }

  toPrometheus() {
    const lines = [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} histogram`];
    for (const [key, obs] of this.observations.entries()) {
      const labels = JSON.parse(key);
      const labelStr = Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(',');
      const baseLabel = labelStr ? `{${labelStr}}` : '';
      
      let cumulative = 0;
      for (let i = 0; i < this.buckets.length; i++) {
        cumulative += obs.buckets[i];
        const bucketLabel = labelStr ? `{${labelStr},le="${this.buckets[i]}"}` : `{le="${this.buckets[i]}"}`;
        lines.push(`${this.name}_bucket${bucketLabel} ${cumulative}`);
      }
      const infLabel = labelStr ? `{${labelStr},le="+Inf"}` : '{le="+Inf"}';
      lines.push(`${this.name}_bucket${infLabel} ${obs.count}`);
      lines.push(`${this.name}_sum${baseLabel} ${obs.sum}`);
      lines.push(`${this.name}_count${baseLabel} ${obs.count}`);
    }
    return lines.join('\n');
  }
}

class MetricsService {
  constructor() {
    this.logger = new SecureLogger('MetricsService');
    
    // Workflow metrics
    this.workflowExecutionsTotal = new Counter(
      'workflow_executions_total',
      'Total number of workflow executions',
      ['status', 'workflow_id'],
    );
    
    this.workflowExecutionDuration = new Histogram(
      'workflow_execution_duration_seconds',
      'Workflow execution duration in seconds',
      ['workflow_id'],
      [0.1, 0.5, 1, 2, 5, 10, 30, 60, 120, 300],
    );
    
    // Node metrics
    this.nodeExecutionsTotal = new Counter(
      'node_executions_total',
      'Total number of node executions',
      ['status', 'node_type', 'cached'],
    );
    
    this.nodeExecutionDuration = new Histogram(
      'node_execution_duration_seconds',
      'Node execution duration in seconds',
      ['node_type'],
      [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    );
    
    // Queue metrics
    this.queueDepth = new Gauge(
      'queue_depth',
      'Current number of jobs in queue',
      ['queue_name', 'status'],
    );
    
    this.queueJobDuration = new Histogram(
      'queue_job_duration_seconds',
      'Queue job processing duration',
      ['queue_name'],
      [0.1, 0.5, 1, 5, 10, 30, 60],
    );
    
    // Active executions
    this.activeExecutions = new Gauge(
      'active_executions',
      'Number of currently running executions',
      [],
    );
    
    // Cache metrics
    this.cacheHits = new Counter('cache_hits_total', 'Total cache hits', ['cache_type']);
    this.cacheMisses = new Counter('cache_misses_total', 'Total cache misses', ['cache_type']);
    
    // Error metrics
    this.errorsTotal = new Counter(
      'errors_total',
      'Total number of errors',
      ['type', 'component'],
    );
    
    // System metrics
    this.systemMemoryUsage = new Gauge('system_memory_usage_bytes', 'System memory usage', ['type']);
    this.systemCpuUsage = new Gauge('system_cpu_usage_percent', 'System CPU usage', []);
    
    this.logger.log('MetricsService initialized');
  }

  // Workflow tracking
  recordWorkflowStart(workflowId) {
    this.activeExecutions.inc();
  }

  recordWorkflowComplete(workflowId, durationMs, status = 'completed') {
    this.workflowExecutionsTotal.inc({ status, workflow_id: workflowId });
    this.workflowExecutionDuration.observe({ workflow_id: workflowId }, durationMs / 1000);
    this.activeExecutions.dec();
  }

  recordWorkflowError(workflowId, durationMs, errorType = 'unknown') {
    this.workflowExecutionsTotal.inc({ status: 'failed', workflow_id: workflowId });
    this.workflowExecutionDuration.observe({ workflow_id: workflowId }, durationMs / 1000);
    this.errorsTotal.inc({ type: errorType, component: 'workflow' });
    this.activeExecutions.dec();
  }

  // Node tracking
  recordNodeExecution(nodeType, durationMs, status = 'success', cached = false) {
    this.nodeExecutionsTotal.inc({ status, node_type: nodeType, cached: String(cached) });
    this.nodeExecutionDuration.observe({ node_type: nodeType }, durationMs / 1000);
  }

  recordNodeError(nodeType, errorType = 'unknown') {
    this.nodeExecutionsTotal.inc({ status: 'failed', node_type: nodeType, cached: 'false' });
    this.errorsTotal.inc({ type: errorType, component: 'node' });
  }

  // Queue tracking
  updateQueueDepth(queueName, waiting, active, completed, failed) {
    this.queueDepth.set({ queue_name: queueName, status: 'waiting' }, waiting);
    this.queueDepth.set({ queue_name: queueName, status: 'active' }, active);
    this.queueDepth.set({ queue_name: queueName, status: 'completed' }, completed);
    this.queueDepth.set({ queue_name: queueName, status: 'failed' }, failed);
  }

  recordQueueJobComplete(queueName, durationMs) {
    this.queueJobDuration.observe({ queue_name: queueName }, durationMs / 1000);
  }

  // Cache tracking
  recordCacheHit(cacheType = 'node') {
    this.cacheHits.inc({ cache_type: cacheType });
  }

  recordCacheMiss(cacheType = 'node') {
    this.cacheMisses.inc({ cache_type: cacheType });
  }

  // System metrics
  updateSystemMetrics() {
    const memUsage = process.memoryUsage();
    this.systemMemoryUsage.set({ type: 'heapUsed' }, memUsage.heapUsed);
    this.systemMemoryUsage.set({ type: 'heapTotal' }, memUsage.heapTotal);
    this.systemMemoryUsage.set({ type: 'rss' }, memUsage.rss);
    this.systemMemoryUsage.set({ type: 'external' }, memUsage.external);
  }

  // Export metrics in Prometheus format
  toPrometheus() {
    this.updateSystemMetrics();
    
    const metrics = [
      this.workflowExecutionsTotal,
      this.workflowExecutionDuration,
      this.nodeExecutionsTotal,
      this.nodeExecutionDuration,
      this.queueDepth,
      this.queueJobDuration,
      this.activeExecutions,
      this.cacheHits,
      this.cacheMisses,
      this.errorsTotal,
      this.systemMemoryUsage,
      this.systemCpuUsage,
    ];
    
    return metrics.map(m => m.toPrometheus()).join('\n\n');
  }

  // Get metrics as JSON
  toJSON() {
    this.updateSystemMetrics();
    
    return {
      workflows: {
        total: this.workflowExecutionsTotal.values,
        activeExecutions: this.activeExecutions.get(),
      },
      nodes: {
        total: this.nodeExecutionsTotal.values,
      },
      queue: {
        depth: Object.fromEntries(this.queueDepth.values),
      },
      cache: {
        hits: this.cacheHits.values,
        misses: this.cacheMisses.values,
      },
      errors: this.errorsTotal.values,
      system: {
        memory: Object.fromEntries(this.systemMemoryUsage.values),
      },
    };
  }
}

// Singleton instance
const metricsService = new MetricsService();

module.exports = metricsService;
