const express = require('express');
const authRoutes = require('./auth');
const workflowRoutes = require('./workflows');
const executionRoutes = require('./executions');
const healthRoutes = require('./health');
const docsRoutes = require('./docs');
const templatesRoutes = require('./templates');
const monitoringRoutes = require('./monitoring');
const schedulerRoutes = require('./scheduler');
const engineRoutes = require('./engine');
const nodeRoutes = require('./nodes');
const webhookRoutes = require('./webhooks');
const credentialRoutes = require('./credentials');
const oauthRoutes = require('./oauth');
const compassRoutes = require('./compass');
const settingsRoutes = require('./settings');
const adminRoutes = require('./admin');
const workflowAdvancedRoutes = require('./workflow-advanced');
const debugRoutes = require('./debug');

const router = express.Router();

// Mount routes
router.use('/auth', authRoutes);
router.use('/workflows', workflowRoutes);
router.use('/workflow-advanced', workflowAdvancedRoutes);
router.use('/executions', executionRoutes);
router.use('/health', healthRoutes);
router.use('/docs', docsRoutes);
router.use('/templates', templatesRoutes);
router.use('/monitoring', monitoringRoutes);
router.use('/scheduler', schedulerRoutes);
router.use('/engine', engineRoutes);
router.use('/nodes', nodeRoutes);
router.use('/node-types', nodeRoutes); // Alias for backward compatibility
router.use('/webhook', webhookRoutes);
router.use('/credentials', credentialRoutes);
router.use('/oauth', oauthRoutes);
router.use('/compass', compassRoutes);
router.use('/settings', settingsRoutes);
router.use('/admin', adminRoutes);
router.use('/debug', debugRoutes);

module.exports = router;