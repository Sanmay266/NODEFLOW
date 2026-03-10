const express = require('express');
const { authenticateToken } = require('../middleware');
const supabase = require('../config/supabase');
const Workflow = require('../models/Workflow');
const Execution = require('../models/Execution');

const router = express.Router();

/**
 * @swagger
 * /monitoring/dashboard:
 *   get:
 *     summary: Get monitoring dashboard data
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard metrics and statistics
 */
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get workflow statistics
    const { count: totalWorkflows } = await supabase
      .from('workflows')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    // Get execution statistics
    // Supabase doesn't support complex aggregation in one query easily without RPC.
    // We'll fetch counts for each status.
    const [
      { count: totalExecutions },
      { count: completedExecutions },
      { count: failedExecutions },
      { count: runningExecutions },
    ] = await Promise.all([
      supabase.from('executions').select('*', { count: 'exact', head: true }).eq('workflows.user_id', userId).not('workflows', 'is', null), // This join filter is tricky in simple client without !inner
      // Actually, we need to join workflows.
      // Let's use !inner join to filter by user_id
      supabase.from('executions').select('id, workflows!inner(user_id)', { count: 'exact', head: true }).eq('workflows.user_id', userId),
      supabase.from('executions').select('id, workflows!inner(user_id)', { count: 'exact', head: true }).eq('workflows.user_id', userId).eq('status', 'completed'),
      supabase.from('executions').select('id, workflows!inner(user_id)', { count: 'exact', head: true }).eq('workflows.user_id', userId).eq('status', 'failed'),
      supabase.from('executions').select('id, workflows!inner(user_id)', { count: 'exact', head: true }).eq('workflows.user_id', userId).eq('status', 'running'),
    ]);

    // Get recent executions
    const { data: recentExecutions } = await supabase
      .from('executions')
      .select(`
        *,
        workflows!inner (
          name,
          user_id
        )
      `)
      .eq('workflows.user_id', userId)
      .order('started_at', { ascending: false })
      .limit(10);

    const formattedRecentExecutions = (recentExecutions || []).map(row => ({
      ...row,
      workflow_name: row.workflows?.name,
      logs: typeof row.logs === 'string' ? JSON.parse(row.logs) : row.logs || [],
    }));

    // Get execution trends (last 7 days)
    // This requires aggregation which is hard with simple client.
    // We can fetch last 7 days executions and aggregate in JS.
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: trendExecutions } = await supabase
      .from('executions')
      .select(`
        started_at,
        status,
        workflows!inner (
          user_id
        )
      `)
      .eq('workflows.user_id', userId)
      .gte('started_at', sevenDaysAgo.toISOString());

    const trendsMap = {};
    (trendExecutions || []).forEach(exec => {
      const date = exec.started_at.split('T')[0];
      if (!trendsMap[date]) {
        trendsMap[date] = { date, total: 0, completed: 0, failed: 0 };
      }
      trendsMap[date].total++;
      if (exec.status === 'completed') trendsMap[date].completed++;
      if (exec.status === 'failed') trendsMap[date].failed++;
    });

    const executionTrends = Object.values(trendsMap).sort((a, b) => b.date.localeCompare(a.date));

    // Get most active workflows
    // Also hard to aggregate. Fetch all workflows and their execution counts? No, too heavy.
    // Maybe just fetch all executions for user and aggregate? If user has many executions, this is bad.
    // For MVP, let's skip complex aggregation or do it in JS if volume is low.
    // Or we can use a view or RPC in Supabase.
    // Let's try to do it in JS with the trend data (limited to 7 days might be too short for "most active").
    // Let's fetch all executions id and workflow_id for the user.

    const { data: allUserExecutions } = await supabase
      .from('executions')
      .select(`
        id,
        started_at,
        workflows!inner (
          id,
          name,
          user_id
        )
      `)
      .eq('workflows.user_id', userId);

    const workflowCounts = {};
    (allUserExecutions || []).forEach(exec => {
      const wId = exec.workflows.id;
      if (!workflowCounts[wId]) {
        workflowCounts[wId] = {
          id: wId,
          name: exec.workflows.name,
          execution_count: 0,
          last_execution: exec.started_at,
        };
      }
      workflowCounts[wId].execution_count++;
      if (new Date(exec.started_at) > new Date(workflowCounts[wId].last_execution)) {
        workflowCounts[wId].last_execution = exec.started_at;
      }
    });

    const activeWorkflows = Object.values(workflowCounts)
      .sort((a, b) => b.execution_count - a.execution_count)
      .slice(0, 5);

    res.json({
      overview: {
        totalWorkflows: totalWorkflows || 0,
        totalExecutions: totalExecutions || 0,
        completedExecutions: completedExecutions || 0,
        failedExecutions: failedExecutions || 0,
        runningExecutions: runningExecutions || 0,
        successRate: totalExecutions > 0
          ? ((completedExecutions / totalExecutions) * 100).toFixed(1)
          : 0,
      },
      recentExecutions: formattedRecentExecutions,
      executionTrends,
      activeWorkflows,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

/**
 * @swagger
 * /monitoring/system:
 *   get:
 *     summary: Get system monitoring data
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System performance metrics
 */
router.get('/system', authenticateToken, async (req, res) => {
  try {
    const systemMetrics = {
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: {
        ...process.memoryUsage(),
        usage: Math.round((process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100),
      },
      cpu: process.cpuUsage(),
      platform: {
        os: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
      },
    };

    // Get database size (Not applicable for Supabase via API easily, so we skip or mock)
    // We can show table counts instead.

    res.json(systemMetrics);
  } catch (error) {
    console.error('Error fetching system metrics:', error);
    res.status(500).json({ error: 'Failed to fetch system metrics' });
  }
});

/**
 * @swagger
 * /monitoring/workflows/{id}/analytics:
 *   get:
 *     summary: Get workflow analytics
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Workflow performance analytics
 */
router.get('/workflows/:id/analytics', authenticateToken, async (req, res) => {
  try {
    const workflowId = req.params.id;
    const userId = req.user.id;

    // Verify workflow ownership
    const { data: workflow, error: wfError } = await supabase
      .from('workflows')
      .select('*')
      .eq('id', workflowId)
      .eq('user_id', userId)
      .single();

    if (wfError || !workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Get execution analytics
    const { data: executions, error: execError } = await supabase
      .from('executions')
      .select('*')
      .eq('workflow_id', workflowId);

    if (execError) throw execError;

    const total_executions = executions.length;
    const successful = executions.filter(e => e.status === 'completed').length;
    const failed = executions.filter(e => e.status === 'failed').length;

    // Calculate avg duration
    const completedExecs = executions.filter(e => e.status === 'completed' && e.completed_at && e.started_at);
    const totalDuration = completedExecs.reduce((sum, e) => {
      return sum + (new Date(e.completed_at) - new Date(e.started_at));
    }, 0);
    const avg_duration_ms = completedExecs.length > 0 ? totalDuration / completedExecs.length : 0;

    const dates = executions.map(e => new Date(e.started_at));
    const first_execution = dates.length > 0 ? new Date(Math.min(...dates)).toISOString() : null;
    const last_execution = dates.length > 0 ? new Date(Math.max(...dates)).toISOString() : null;

    // Execution history (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const historyMap = {};
    executions.forEach(e => {
      if (new Date(e.started_at) >= thirtyDaysAgo) {
        const date = e.started_at.split('T')[0];
        if (!historyMap[date]) historyMap[date] = { date, executions: 0, successful: 0 };
        historyMap[date].executions++;
        if (e.status === 'completed') historyMap[date].successful++;
      }
    });
    const executionHistory = Object.values(historyMap).sort((a, b) => a.date.localeCompare(b.date));

    // Failure patterns (group by logs/error message)
    // This is hard if logs are JSON. Assuming logs might contain error message.
    // For now, let's skip complex log analysis or just return failed executions with logs.
    const failedExecs = executions.filter(e => e.status === 'failed').slice(0, 5);
    const failurePatterns = failedExecs.map(e => ({
      logs: typeof e.logs === 'string' ? JSON.parse(e.logs) : e.logs || [],
      count: 1, // Simplified
    }));

    res.json({
      workflow: {
        id: workflow.id,
        name: workflow.name,
        nodes: typeof workflow.nodes === 'string' ? JSON.parse(workflow.nodes).length : (workflow.nodes || []).length,
        connections: typeof workflow.connections === 'string' ? JSON.parse(workflow.connections).length : (workflow.connections || []).length,
      },
      performance: {
        totalExecutions: total_executions,
        successfulExecutions: successful,
        failedExecutions: failed,
        successRate: total_executions > 0
          ? ((successful / total_executions) * 100).toFixed(1)
          : 0,
        averageDuration: Math.round(avg_duration_ms),
        firstExecution: first_execution,
        lastExecution: last_execution,
      },
      executionHistory,
      failurePatterns,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error fetching workflow analytics:', error);
    res.status(500).json({ error: 'Failed to fetch workflow analytics' });
  }
});

/**
 * @swagger
 * /monitoring/engine:
 *   get:
 *     summary: Get execution engine status
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Engine status including cache and pool stats
 */
router.get('/engine', authenticateToken, async (req, res) => {
  try {
    const DataFlowEngine = require('../services/DataFlowEngine');
    const engine = new DataFlowEngine();

    const status = engine.getEngineStatus();

    res.json({
      ...status,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching engine status:', error);
    res.status(500).json({ error: 'Failed to fetch engine status' });
  }
});

/**
 * @swagger
 * /monitoring/cache:
 *   get:
 *     summary: Get cache statistics
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cache statistics
 */
router.get('/cache', authenticateToken, async (req, res) => {
  try {
    const cacheService = require('../services/CacheService');
    res.json(cacheService.getStats());
  } catch (error) {
    console.error('Error fetching cache stats:', error);
    res.status(500).json({ error: 'Failed to fetch cache stats' });
  }
});

/**
 * @swagger
 * /monitoring/cache:
 *   delete:
 *     summary: Clear cache
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cache cleared
 */
router.delete('/cache', authenticateToken, async (req, res) => {
  try {
    const cacheService = require('../services/CacheService');
    cacheService.clear();
    res.json({ success: true, message: 'Cache cleared' });
  } catch (error) {
    console.error('Error clearing cache:', error);
    res.status(500).json({ error: 'Failed to clear cache' });
  }
});

/**
 * @swagger
 * /monitoring/pool:
 *   get:
 *     summary: Get node pool statistics
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Node pool statistics
 */
router.get('/pool', authenticateToken, async (req, res) => {
  try {
    const nodePool = require('../services/NodePool');
    res.json(nodePool.getStats());
  } catch (error) {
    console.error('Error fetching pool stats:', error);
    res.status(500).json({ error: 'Failed to fetch pool stats' });
  }
});

/**
 * @swagger
 * /monitoring/metrics:
 *   get:
 *     summary: Get Prometheus-compatible metrics
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Metrics in Prometheus format
 *         content:
 *           text/plain:
 *             schema:
 *               type: string
 */
router.get('/metrics', async (req, res) => {
  try {
    const metricsService = require('../services/MetricsService');
    res.set('Content-Type', 'text/plain');
    res.send(metricsService.toPrometheus());
  } catch (error) {
    console.error('Error fetching metrics:', error);
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

/**
 * @swagger
 * /monitoring/metrics/json:
 *   get:
 *     summary: Get metrics as JSON
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Metrics in JSON format
 */
router.get('/metrics/json', authenticateToken, async (req, res) => {
  try {
    const metricsService = require('../services/MetricsService');
    res.json(metricsService.toJSON());
  } catch (error) {
    console.error('Error fetching metrics:', error);
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

/**
 * @swagger
 * /monitoring/audit:
 *   get:
 *     summary: Get audit logs
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: eventType
 *         schema:
 *           type: string
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *     responses:
 *       200:
 *         description: Audit logs
 */
router.get('/audit', authenticateToken, async (req, res) => {
  try {
    const auditService = require('../services/AuditService');
    const { userId, eventType, resource, resourceId, startDate, endDate, limit, offset } = req.query;

    const result = await auditService.query({
      userId,
      eventType,
      resource,
      resourceId,
      startDate,
      endDate,
      limit: parseInt(limit) || 100,
      offset: parseInt(offset) || 0,
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

/**
 * @swagger
 * /monitoring/audit/stats:
 *   get:
 *     summary: Get audit statistics
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Audit statistics
 */
router.get('/audit/stats', authenticateToken, async (req, res) => {
  try {
    const auditService = require('../services/AuditService');
    res.json(auditService.getStats());
  } catch (error) {
    console.error('Error fetching audit stats:', error);
    res.status(500).json({ error: 'Failed to fetch audit stats' });
  }
});

/**
 * @swagger
 * /monitoring/traces:
 *   get:
 *     summary: Get recent traces
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Recent traces
 */
router.get('/traces', authenticateToken, async (req, res) => {
  try {
    const tracingService = require('../services/TracingService');
    const limit = parseInt(req.query.limit) || 20;

    res.json({
      active: tracingService.getActiveTraces(),
      recent: tracingService.getRecentTraces(limit),
      stats: tracingService.getStats(),
    });
  } catch (error) {
    console.error('Error fetching traces:', error);
    res.status(500).json({ error: 'Failed to fetch traces' });
  }
});

/**
 * @swagger
 * /monitoring/traces/{traceId}:
 *   get:
 *     summary: Get trace by ID
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: traceId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trace details
 *       404:
 *         description: Trace not found
 */
router.get('/traces/:traceId', authenticateToken, async (req, res) => {
  try {
    const tracingService = require('../services/TracingService');
    const trace = tracingService.getTrace(req.params.traceId);

    if (!trace) {
      return res.status(404).json({ error: 'Trace not found' });
    }

    res.json(trace);
  } catch (error) {
    console.error('Error fetching trace:', error);
    res.status(500).json({ error: 'Failed to fetch trace' });
  }
});

/**
 * @swagger
 * /monitoring/dlq:
 *   get:
 *     summary: Get dead letter queue entries
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, reprocessing, resolved, discarded]
 *       - in: query
 *         name: canRetry
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *     responses:
 *       200:
 *         description: Dead letter queue entries
 */
router.get('/dlq', authenticateToken, async (req, res) => {
  try {
    const deadLetterQueue = require('../services/queue/DeadLetterQueue');
    const { status, canRetry, queueName, workflowId, limit, offset } = req.query;

    const result = deadLetterQueue.query({
      status,
      canRetry: canRetry === 'true' ? true : canRetry === 'false' ? false : undefined,
      queueName,
      workflowId,
      limit: parseInt(limit) || 100,
      offset: parseInt(offset) || 0,
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching DLQ:', error);
    res.status(500).json({ error: 'Failed to fetch dead letter queue' });
  }
});

/**
 * @swagger
 * /monitoring/dlq/stats:
 *   get:
 *     summary: Get dead letter queue statistics
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: DLQ statistics
 */
router.get('/dlq/stats', authenticateToken, async (req, res) => {
  try {
    const deadLetterQueue = require('../services/queue/DeadLetterQueue');
    res.json(deadLetterQueue.getStats());
  } catch (error) {
    console.error('Error fetching DLQ stats:', error);
    res.status(500).json({ error: 'Failed to fetch DLQ stats' });
  }
});

/**
 * @swagger
 * /monitoring/dlq/{id}/reprocess:
 *   post:
 *     summary: Reprocess a dead letter entry
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Reprocess result
 */
router.post('/dlq/:id/reprocess', authenticateToken, async (req, res) => {
  try {
    const deadLetterQueue = require('../services/queue/DeadLetterQueue');
    const QueueService = require('../services/QueueService');

    const result = await deadLetterQueue.reprocess(req.params.id, QueueService);
    res.json(result);
  } catch (error) {
    console.error('Error reprocessing DLQ entry:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /monitoring/dlq/{id}/discard:
 *   post:
 *     summary: Discard a dead letter entry
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Entry discarded
 */
router.post('/dlq/:id/discard', authenticateToken, async (req, res) => {
  try {
    const deadLetterQueue = require('../services/queue/DeadLetterQueue');
    const { reason } = req.body;

    const entry = deadLetterQueue.discard(req.params.id, reason);
    res.json(entry);
  } catch (error) {
    console.error('Error discarding DLQ entry:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /monitoring/rotations:
 *   get:
 *     summary: Get credential rotation schedules
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Rotation schedules
 */
router.get('/rotations', authenticateToken, async (req, res) => {
  try {
    const secretRotationService = require('../services/SecretRotationService');

    res.json({
      schedules: secretRotationService.getAllSchedules(),
      upcoming: secretRotationService.getUpcomingRotations(7),
      stats: secretRotationService.getStats(),
    });
  } catch (error) {
    console.error('Error fetching rotations:', error);
    res.status(500).json({ error: 'Failed to fetch rotation schedules' });
  }
});

/**
 * @swagger
 * /monitoring/streaming:
 *   get:
 *     summary: Get streaming executor status
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Streaming executor status
 */
router.get('/streaming', authenticateToken, async (req, res) => {
  try {
    const streamingExecutor = require('../services/StreamingExecutor');

    res.json({
      activeStreams: streamingExecutor.getActiveStreams(),
      stats: streamingExecutor.getStats(),
    });
  } catch (error) {
    console.error('Error fetching streaming status:', error);
    res.status(500).json({ error: 'Failed to fetch streaming status' });
  }
});

/**
 * @swagger
 * /monitoring/circuit-breakers:
 *   get:
 *     summary: Get all circuit breaker statuses
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Circuit breaker statuses
 */
router.get('/circuit-breakers', authenticateToken, async (req, res) => {
  try {
    const circuitBreakerService = require('../services/CircuitBreakerService');

    res.json({
      breakers: circuitBreakerService.getAllStatus(),
      metrics: circuitBreakerService.getMetrics(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching circuit breaker status:', error);
    res.status(500).json({ error: 'Failed to fetch circuit breaker status' });
  }
});

/**
 * @swagger
 * /monitoring/circuit-breakers/{name}:
 *   get:
 *     summary: Get specific circuit breaker status
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Circuit breaker status
 *       404:
 *         description: Circuit breaker not found
 */
router.get('/circuit-breakers/:name', authenticateToken, async (req, res) => {
  try {
    const circuitBreakerService = require('../services/CircuitBreakerService');
    const status = circuitBreakerService.getStatus(req.params.name);

    if (!status) {
      return res.status(404).json({ error: 'Circuit breaker not found' });
    }

    res.json(status);
  } catch (error) {
    console.error('Error fetching circuit breaker:', error);
    res.status(500).json({ error: 'Failed to fetch circuit breaker' });
  }
});

/**
 * @swagger
 * /monitoring/circuit-breakers/{name}/reset:
 *   post:
 *     summary: Reset a circuit breaker
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Circuit breaker reset
 */
router.post('/circuit-breakers/:name/reset', authenticateToken, async (req, res) => {
  try {
    const circuitBreakerService = require('../services/CircuitBreakerService');
    circuitBreakerService.reset(req.params.name);

    res.json({
      success: true,
      message: `Circuit breaker ${req.params.name} reset`,
      status: circuitBreakerService.getStatus(req.params.name),
    });
  } catch (error) {
    console.error('Error resetting circuit breaker:', error);
    res.status(500).json({ error: 'Failed to reset circuit breaker' });
  }
});

/**
 * @swagger
 * /monitoring/circuit-breakers/reset-all:
 *   post:
 *     summary: Reset all circuit breakers
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All circuit breakers reset
 */
router.post('/circuit-breakers/reset-all', authenticateToken, async (req, res) => {
  try {
    const circuitBreakerService = require('../services/CircuitBreakerService');
    circuitBreakerService.resetAll();

    res.json({
      success: true,
      message: 'All circuit breakers reset',
      breakers: circuitBreakerService.getAllStatus(),
    });
  } catch (error) {
    console.error('Error resetting circuit breakers:', error);
    res.status(500).json({ error: 'Failed to reset circuit breakers' });
  }
});

/**
 * @swagger
 * /monitoring/error-metrics:
 *   get:
 *     summary: Get error handling metrics
 *     tags: [Monitoring]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Error handling metrics
 */
router.get('/error-metrics', authenticateToken, async (req, res) => {
  try {
    const errorHandlingService = require('../services/ErrorHandlingService');

    res.json({
      metrics: errorHandlingService.getErrorMetrics(),
      circuitBreakers: errorHandlingService.getCircuitBreakerStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching error metrics:', error);
    res.status(500).json({ error: 'Failed to fetch error metrics' });
  }
});

module.exports = router;
