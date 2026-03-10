const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

// Health check endpoint with comprehensive system status
router.get('/', async (req, res) => {
  const startTime = Date.now();

  try {
    const healthStatus = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      checks: {},
    };

    // Database connectivity check
    try {
      const { error } = await supabase.from('users').select('count').limit(1).single();
      if (error && error.code !== 'PGRST116') throw error;

      healthStatus.checks.database = { status: 'healthy', message: 'Database connection successful' };
    } catch (error) {
      healthStatus.checks.database = { status: 'unhealthy', message: error.message };
      healthStatus.status = 'degraded';
    }

    // Memory usage check
    const memUsage = process.memoryUsage();
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024),
    };

    healthStatus.checks.memory = {
      status: memUsageMB.heapUsed < 512 ? 'healthy' : 'warning',
      usage: memUsageMB,
      message: `Heap usage: ${memUsageMB.heapUsed} MB`,
    };

    // Environment configuration check
    const requiredEnvVars = ['SUPABASE_URL', 'SUPABASE_KEY'];
    const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

    healthStatus.checks.configuration = {
      status: missingEnvVars.length === 0 ? 'healthy' : 'warning',
      message: missingEnvVars.length === 0
        ? 'All required environment variables are set'
        : `Missing environment variables: ${missingEnvVars.join(', ')} `,
      missingVars: missingEnvVars,
    };

    // Response time
    healthStatus.responseTime = `${Date.now() - startTime} ms`;

    // Overall status determination
    const unhealthyChecks = Object.values(healthStatus.checks).filter(check => check.status === 'unhealthy');
    if (unhealthyChecks.length > 0) {
      healthStatus.status = 'unhealthy';
    }

    // Set appropriate HTTP status code
    const httpStatus = healthStatus.status === 'ok' ? 200 :
      healthStatus.status === 'degraded' ? 200 : 503;

    res.status(httpStatus).json(healthStatus);

  } catch (error) {
    console.error('Health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
      responseTime: `${Date.now() - startTime} ms`,
    });
  }
});

// Detailed system metrics endpoint
router.get('/metrics', async (req, res) => {
  try {
    // Get service metrics
    const metricsService = require('../services/MetricsService');
    const cacheService = require('../services/CacheService');
    const nodePool = require('../services/NodePool');
    const deadLetterQueue = require('../services/queue/DeadLetterQueue');

    const metrics = {
      timestamp: new Date().toISOString(),
      system: {
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
        uptime: process.uptime(),
        pid: process.pid,
      },
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      environment: {
        nodeEnv: process.env.NODE_ENV,
        port: process.env.PORT,
        frontendUrl: process.env.FRONTEND_URL,
      },
      services: {
        cache: cacheService.getStats(),
        nodePool: nodePool.getStats(),
        dlq: deadLetterQueue.getStats(),
        metrics: metricsService.toJSON(),
      },
    };

    // Database metrics
    try {
      const [
        { count: userCount },
        { count: workflowCount },
        { count: executionCount },
      ] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }).then(r => ({ count: r.count })),
        supabase.from('workflows').select('*', { count: 'exact', head: true }).then(r => ({ count: r.count })),
        supabase.from('executions').select('*', { count: 'exact', head: true }).then(r => ({ count: r.count })),
      ]);

      metrics.database = {
        tables: [
          { table: 'users', count: userCount },
          { table: 'workflows', count: workflowCount },
          { table: 'executions', count: executionCount },
        ],
        totalRecords: (userCount || 0) + (workflowCount || 0) + (executionCount || 0),
      };
    } catch (error) {
      metrics.database = { error: error.message };
    }

    res.json(metrics);
  } catch (error) {
    console.error('Metrics collection failed:', error);
    res.status(500).json({ error: error.message });
  }
});

// Readiness probe (for Kubernetes/Docker)
router.get('/ready', async (req, res) => {
  // Check if the application is ready to serve traffic
  try {
    const { error } = await supabase.from('users').select('count').limit(1).single();
    if (error && error.code !== 'PGRST116') {
      res.status(503).json({ status: 'not ready', reason: 'database not accessible' });
    } else {
      res.json({ status: 'ready' });
    }
  } catch (error) {
    res.status(503).json({ status: 'not ready', reason: error.message });
  }
});

// Liveness probe (for Kubernetes/Docker)
router.get('/live', (req, res) => {
  // Simple liveness check - if this endpoint responds, the app is alive
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

module.exports = router;
