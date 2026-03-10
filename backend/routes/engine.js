/**
 * Engine Routes
 * Provides endpoints for monitoring and managing the workflow engine
 */

const express = require('express');
const router = express.Router();
const DataFlowEngine = require('../services/DataFlowEngine');
const { SecureLogger } = require('../utils/securityUtils');

const logger = new SecureLogger('EngineRoutes');
const engine = new DataFlowEngine(); // This should ideally be a singleton shared across the app

/**
 * @swagger
 * /engine/metrics:
 *   get:
 *     summary: Get engine execution metrics
 *     tags: [Engine]
 *     responses:
 *       200:
 *         description: Engine metrics
 */
router.get('/metrics', (req, res) => {
  try {
    const metrics = engine.getExecutionMetrics();
    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    logger.error('Failed to get engine metrics', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve engine metrics',
    });
  }
});

/**
 * @swagger
 * /engine/reset:
 *   post:
 *     summary: Reset engine state (clear node pool)
 *     tags: [Engine]
 *     responses:
 *       200:
 *         description: Engine reset successful
 */
router.post('/reset', (req, res) => {
  try {
    engine.clearNodePool();
    logger.log('Engine node pool cleared via API');
    res.json({
      success: true,
      message: 'Engine node pool cleared',
    });
  } catch (error) {
    logger.error('Failed to reset engine', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reset engine',
    });
  }
});

/**
 * @swagger
 * /engine/health:
 *   get:
 *     summary: Get engine health status
 *     tags: [Engine]
 *     responses:
 *       200:
 *         description: Engine health status
 */
router.get('/health', (req, res) => {
  try {
    const activeExecutions = engine.getActiveExecutions();
    const metrics = engine.getExecutionMetrics();

    res.json({
      success: true,
      data: {
        status: 'healthy',
        activeExecutions: activeExecutions.length,
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage(),
        metrics,
      },
    });
  } catch (error) {
    logger.error('Failed to get engine health', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve engine health',
    });
  }
});

module.exports = router;
