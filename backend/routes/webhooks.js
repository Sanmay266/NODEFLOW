const express = require('express');
const DataFlowEngine = require('../services/DataFlowEngine');
const { SecureLogger } = require('../utils/securityUtils');
const supabase = require('../config/supabase');
const Workflow = require('../models/Workflow');
const webhookVerificationService = require('../services/WebhookVerificationService');
const auditService = require('../services/AuditService');
const metricsService = require('../services/MetricsService');
const webSocketService = require('../services/WebSocketService');

const router = express.Router();
const engine = new DataFlowEngine();
const logger = new SecureLogger('WebhookRoute');

// Simple in-memory idempotency cache (MVP)
// In production, use Redis with TTL
const idempotencyCache = new Set();

// Middleware for replay protection
router.use((req, res, next) => {
  const idempotencyKey = req.headers['x-idempotency-key'];
  if (idempotencyKey) {
    if (idempotencyCache.has(idempotencyKey)) {
      logger.warn(`Replay detected: ${idempotencyKey}`);
      return res.status(409).json({ error: 'Duplicate request detected' });
    }
    idempotencyCache.add(idempotencyKey);
    // Cleanup after 5 mins
    setTimeout(() => idempotencyCache.delete(idempotencyKey), 300000);
  }
  next();
});

// Test webhook endpoint - GET /api/webhook/:webhookId/test
router.get('/:webhookId/test', async (req, res) => {
  const { webhookId } = req.params;

  try {
    const testPayload = {
      test: true,
      timestamp: new Date().toISOString(),
      message: 'This is a test webhook payload',
    };

    let workflow;
    const { data, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('is_active', true);

    if (error) throw error;
    workflow = data.find(w => {
      const nodesStr = typeof w.nodes === 'string' ? w.nodes : JSON.stringify(w.nodes);
      return nodesStr.includes(webhookId);
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    res.json({
      success: true,
      message: 'Webhook test successful',
      webhookId,
      workflowId: workflow.id,
      workflowName: workflow.name,
      testPayload,
      url: `${req.protocol}://${req.get('host')}/api/webhook/${webhookId}`,
    });
  } catch (error) {
    logger.error('Webhook test failed', error);
    res.status(500).json({ error: 'Webhook test failed' });
  }
});

// Get webhook history - GET /api/webhook/:webhookId/history
router.get('/:webhookId/history', async (req, res) => {
  const { webhookId } = req.params;
  const limit = parseInt(req.query.limit) || 10;

  try {
    // In production, fetch from database
    // For now, return empty array as history is stored in memory
    res.json({
      success: true,
      webhookId,
      history: [],
      message: 'Webhook history (stored in memory, not persisted)',
    });
  } catch (error) {
    logger.error('Failed to fetch webhook history', error);
    res.status(500).json({ error: 'Failed to fetch webhook history' });
  }
});

// Handle all HTTP methods for a webhook
router.all('/:webhookId', async (req, res) => {
  const { webhookId } = req.params;
  const method = req.method;

  try {
    let workflow;

    // 1. Find workflow containing this webhook
    const { data, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('is_active', true);

    if (error) throw error;

    workflow = data.find(w => {
      const nodesStr = typeof w.nodes === 'string' ? w.nodes : JSON.stringify(w.nodes);
      return nodesStr.includes(webhookId);
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Webhook not found or workflow inactive' });
    }

    // 2. Parse nodes to find the specific WebhookTriggerNode
    let nodes = [];
    try {
      nodes = typeof workflow.nodes === 'string' ? JSON.parse(workflow.nodes) : workflow.nodes || [];
    } catch (e) {
      logger.error('Failed to parse workflow nodes', e);
      return res.status(500).json({ error: 'Internal server error' });
    }

    const webhookNode = nodes.find(n =>
      n.type === 'webhook-trigger' &&
      (
        (n.data && n.data.config && n.data.config.webhookId === webhookId) ||
        n.id === webhookId
      )
    );

    if (!webhookNode) {
      return res.status(404).json({ error: 'Webhook node configuration not found' });
    }

    const config = webhookNode.data.config || {};

    // 3. Validate Method
    const allowedMethods = config.allowedMethods || ['POST', 'GET'];
    if (!allowedMethods.includes(method)) {
      return res.status(405).json({ error: 'Method not allowed', allowed: allowedMethods });
    }

    // 4. Validate Authentication
    const authType = config.authentication || 'none';

    if (authType !== 'none') {
      let isAuthenticated = false;
      let authError = 'Unauthorized';

      switch (authType) {
        case 'header':
          // Bearer token authentication
          const authHeader = req.headers.authorization;
          const token = authHeader && authHeader.split(' ')[1];
          isAuthenticated = token && token === config.authToken;
          if (!isAuthenticated) authError = 'Invalid or missing auth token';
          break;

        case 'basic':
          // Basic authentication
          const basicAuth = req.headers.authorization;
          if (basicAuth && basicAuth.startsWith('Basic ')) {
            const credentials = Buffer.from(basicAuth.slice(6), 'base64').toString();
            const [username, password] = credentials.split(':');
            isAuthenticated =
              username === config.basicUsername &&
              password === config.basicPassword;
            if (!isAuthenticated) authError = 'Invalid username or password';
          } else {
            authError = 'Missing Basic auth header';
          }
          break;

        case 'signature':
          // Signature verification handled below
          isAuthenticated = true;
          break;

        default:
          authError = 'Unknown authentication type';
      }

      if (!isAuthenticated) {
        await auditService.log({
          eventType: 'auth.failed',
          resource: 'webhook',
          resourceId: webhookId,
          metadata: { reason: authError, authType, ip: req.ip },
          success: false,
        });
        return res.status(401).json({ error: authError });
      }
    }

    // 4.5 Verify webhook signature if authentication type is 'signature'
    if (authType === 'signature' && config.signatureProvider && config.signatureSecret) {
      try {
        const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
        const isValid = await webhookVerificationService.verify(
          config.signatureProvider,
          rawBody,
          req.headers,
          config.signatureSecret,
          { url: `${req.protocol}://${req.get('host')}${req.originalUrl}` },
        );

        if (!isValid) {
          await auditService.log({
            eventType: 'auth.failed',
            resource: 'webhook',
            resourceId: webhookId,
            metadata: { reason: 'Invalid signature', provider: config.signatureProvider },
            success: false,
          });
          return res.status(401).json({ error: 'Invalid webhook signature' });
        }
      } catch (verifyError) {
        logger.error('Webhook signature verification failed', verifyError);
        return res.status(401).json({ error: 'Signature verification failed' });
      }
    }

    // 5. Prepare Trigger Data
    const webhookData = {
      method,
      headers: req.headers,
      query: req.query,
      body: req.body,
      params: req.params,
      ip: req.ip,
      timestamp: new Date().toISOString(),
    };

    // 6. Trigger Workflow
    const responseMode = config.responseMode || 'immediate';

    const executionId = require('uuid').v4();
    const parsedConnections = typeof workflow.connections === 'string'
      ? JSON.parse(workflow.connections || '[]')
      : workflow.connections || [];
    const parsedWorkflow = { id: workflow.id, nodes, connections: parsedConnections };
    const triggerPayload = { ...webhookData, source: 'webhook', webhookId };
    const userId = workflow.user_id || 'dev-user-123';

    // 6a. responseNode mode: run synchronously so HttpResponseNode can send the reply
    if (responseMode === 'responseNode') {
      // Set a timeout to avoid hanging the connection if the workflow never calls HttpResponseNode
      const responseTimeout = setTimeout(() => {
        if (!res.headersSent) {
          res.status(504).json({ error: 'Workflow did not respond within the allowed time' });
        }
      }, 30000);

      engine.executeWorkflow(parsedWorkflow, {
        executionId,
        userId,
        triggerData: triggerPayload,
        webhookResponse: res, // <-- passed through to HttpResponseNode via ExecutionContext
      }).then(async (result) => {
        clearTimeout(responseTimeout);
        if (!res.headersSent) {
          // Workflow completed but HttpResponseNode never sent a response — fallback
          res.json({ success: result.success, executionId, message: 'Workflow completed' });
        }
      }).catch((err) => {
        clearTimeout(responseTimeout);
        logger.error('responseNode workflow failed', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Workflow execution failed', message: err.message });
        }
      });

      // Audit + WS notification fire in background, response handled by node
      await auditService.log({
        eventType: 'workflow.execute',
        resource: 'webhook',
        resourceId: webhookId,
        metadata: { workflowId: workflow.id, method, ip: req.ip, executionId, responseMode },
      });
      webSocketService.notifyWorkflowStarted(userId, executionId, workflow.id);
      return; // response will be sent by HttpResponseNode or the timeout fallback
    }

    // Insert execution record so it appears in the dashboard
    const { error: insertError } = await supabase
      .from('executions')
      .insert([{
        id: executionId,
        workflow_id: workflow.id,
        status: 'queued',
        started_at: new Date().toISOString(),
      }]);
      
    if (insertError) {
      logger.error('Failed to create execution record', insertError);
    }

    const result = await engine.executeBackground(parsedWorkflow, {
      executionId,
      userId,
      triggerData: triggerPayload,
    });

    // 7. Audit log the webhook trigger
    await auditService.log({
      eventType: 'workflow.execute',
      resource: 'webhook',
      resourceId: webhookId,
      metadata: {
        workflowId: workflow.id,
        method,
        ip: req.ip,
        executionId: executionId,
        responseMode,
      },
    });

    // 8. Send real-time WebSocket notification
    webSocketService.sendToUser(userId, {
      type: 'webhook_triggered',
      webhookId,
      workflowId: workflow.id,
      workflowName: workflow.name,
      executionId: executionId,
      method,
      timestamp: new Date().toISOString(),
      data: {
        headers: Object.keys(req.headers),
        hasBody: !!req.body && Object.keys(req.body).length > 0,
        queryParams: Object.keys(req.query),
      },
    });

    webSocketService.notifyWorkflowStarted(userId, executionId, workflow.id);

    // 9. Return Response based on response mode
    if (responseMode === 'lastNode') {
      // Wait for workflow completion and return results
      try {
        const maxWaitTime = 30000; // 30 seconds
        const pollInterval = 500; // 500ms
        let elapsed = 0;

        while (elapsed < maxWaitTime) {
          const execution = await engine.getExecutionStatus(executionId);

          if (execution && (execution.status === 'completed' || execution.status === 'failed')) {
            return res.json({
              success: execution.status === 'completed',
              executionId: executionId,
              status: execution.status,
              result: execution.result,
              error: execution.error,
              message: execution.status === 'completed'
                ? 'Workflow completed successfully'
                : 'Workflow execution failed',
            });
          }

          await new Promise(resolve => setTimeout(resolve, pollInterval));
          elapsed += pollInterval;
        }

        // Timeout - return partial response
        return res.json({
          success: true,
          executionId: executionId,
          status: 'running',
          message: 'Workflow execution in progress (timeout reached)',
        });
      } catch (waitError) {
        logger.error('Error waiting for workflow completion', waitError);
        // Fall back to immediate response
      }
    }

    // Immediate response (default)
    res.json({
      success: true,
      executionId: executionId,
      jobId: result.jobId,
      message: 'Workflow triggered successfully',
    });

  } catch (error) {
    logger.error(`Webhook processing failed: ${webhookId}`, error);
    metricsService.errorsTotal.inc({ type: 'webhook', component: 'routes' });
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

module.exports = router;
