/**
 * Workflow Compass API Routes
 * Provides workflow analysis, health scoring, and AI-powered insights
 */

const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware');
const workflowCompass = require('../services/WorkflowCompass');
const workflowCompassChat = require('../services/WorkflowCompassChat');
const Workflow = require('../models/Workflow');
const Execution = require('../models/Execution');
const logger = require('../utils/logger');

/**
 * POST /api/compass/analyze/:workflowId
 * Full compass analysis with LLM for saved workflow
 */
router.post('/analyze/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const { config } = req.body;

    // Get workflow
    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Get execution history
    let executions = [];
    try {
      executions = await Execution.findByWorkflowId(workflowId, 20);
    } catch (e) {
      // Execution history is optional
      logger.warn('Could not fetch execution history', { error: e.message });
    }

    // Run analysis with optional LLM config
    const analysis = await workflowCompass.analyze(workflow, executions, {}, config || {});

    res.json(analysis);
  } catch (error) {
    logger.error('Compass analysis failed', { error: error.message });
    res.status(500).json({ error: 'Analysis failed', details: error.message });
  }
});

/**
 * POST /api/compass/analyze
 * Analyze workflow JSON directly (for unsaved workflows)
 * Accepts optional LLM configuration from frontend
 */
router.post('/analyze', authenticateToken, async (req, res) => {
  try {
    const { workflow, config } = req.body;

    if (!workflow) {
      return res.status(400).json({ error: 'Workflow data required' });
    }

    // Run analysis with optional LLM config
    const analysis = await workflowCompass.analyze(workflow, [], {}, config || {});

    res.json(analysis);
  } catch (error) {
    logger.error('Compass analysis failed', { error: error.message });
    res.status(500).json({ error: 'Analysis failed', details: error.message });
  }
});

/**
 * POST /api/compass/quick
 * Quick static analysis only (no LLM, fast)
 * Returns health score, issues, and basic suggestions
 */
router.post('/quick', authenticateToken, async (req, res) => {
  try {
    const { workflow } = req.body;

    if (!workflow) {
      return res.status(400).json({ error: 'Workflow data required' });
    }

    const analysis = workflowCompass.quickAnalyze(workflow);
    res.json(analysis);
  } catch (error) {
    logger.error('Quick analysis failed', { error: error.message });
    res.status(500).json({ error: 'Analysis failed', details: error.message });
  }
});

/**
 * GET /api/compass/health/:workflowId
 * Get workflow health score only (fast)
 */
router.get('/health/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;

    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const issues = workflowCompass.runStaticAnalysis(workflow);
    const healthScore = workflowCompass.calculateHealthScore(workflow, issues);
    const summary = workflowCompass.getIssueSummary(issues);

    res.json({ healthScore, summary });
  } catch (error) {
    logger.error('Health check failed', { error: error.message });
    res.status(500).json({ error: 'Health check failed' });
  }
});

/**
 * GET /api/compass/issues/:workflowId
 * Get detailed issues for a saved workflow
 */
router.get('/issues/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;

    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const issues = workflowCompass.runStaticAnalysis(workflow);
    const grouped = workflowCompass.getIssuesByCategory(issues);
    const summary = workflowCompass.getIssueSummary(issues);

    res.json({ issues, grouped, summary });
  } catch (error) {
    logger.error('Issue detection failed', { error: error.message });
    res.status(500).json({ error: 'Failed to detect issues' });
  }
});

/**
 * POST /api/compass/issues
 * Get issues for unsaved workflow JSON
 */
router.post('/issues', authenticateToken, async (req, res) => {
  try {
    const { workflow } = req.body;

    if (!workflow) {
      return res.status(400).json({ error: 'Workflow data required' });
    }

    const issues = workflowCompass.runStaticAnalysis(workflow);
    const grouped = workflowCompass.getIssuesByCategory(issues);
    const summary = workflowCompass.getIssueSummary(issues);

    res.json({ issues, grouped, summary });
  } catch (error) {
    logger.error('Issue detection failed', { error: error.message });
    res.status(500).json({ error: 'Failed to detect issues' });
  }
});

/**
 * GET /api/compass/stats/:workflowId
 * Get workflow statistics
 */
router.get('/stats/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;

    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const stats = workflowCompass.getWorkflowStats(workflow);
    res.json(stats);
  } catch (error) {
    logger.error('Stats fetch failed', { error: error.message });
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

/**
 * GET /api/compass/risks/:workflowId
 * Get workflow risk assessment
 */
router.get('/risks/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;

    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const issues = workflowCompass.runStaticAnalysis(workflow);
    const risks = workflowCompass.assessRisks(workflow, issues);

    res.json({ risks });
  } catch (error) {
    logger.error('Risk assessment failed', { error: error.message });
    res.status(500).json({ error: 'Failed to assess risks' });
  }
});

/**
 * ============================================
 * CHAT ENDPOINTS
 * ============================================
 */

/**
 * GET /api/compass/chat/stats
 * Get chat statistics (for debugging)
 * NOTE: Must be defined BEFORE parameterized /chat/:workflowId routes
 */
router.get('/chat/stats', authenticateToken, async (req, res) => {
  try {
    const stats = workflowCompassChat.getStats();
    res.json(stats);
  } catch (error) {
    logger.error('Failed to get chat stats', { error: error.message });
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

/**
 * GET /api/compass/chat/conversation/:conversationId
 * Get specific conversation details
 * NOTE: Must be defined BEFORE parameterized /chat/:workflowId routes
 */
router.get('/chat/conversation/:conversationId', authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = workflowCompassChat.getConversationHistory(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json(conversation);
  } catch (error) {
    logger.error('Failed to get conversation', { error: error.message });
    res.status(500).json({ error: 'Failed to get conversation' });
  }
});

/**
 * POST /api/compass/chat/:workflowId
 * Send a chat message and get AI response
 */
router.post('/chat/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;
    const { message, conversationId, config } = req.body;

    if (!message || typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Get workflow
    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // If no conversation ID, create new conversation with workflow snapshot
    let convId = conversationId;
    if (!convId) {
      const conversation = workflowCompassChat.createConversation(workflowId, workflow);
      convId = conversation.id;
    } else {
      // Update workflow snapshot in existing conversation
      const conversation = workflowCompassChat.getConversation(convId);
      if (conversation) {
        conversation.workflowSnapshot = workflow;
      }
    }

    // Set headers for streaming
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Content-Type-Options': 'nosniff',
    });

    // Send message and get response
    const response = await workflowCompassChat.sendMessage(
      workflowId,
      message,
      convId,
      config || {},
      (chunk) => {
        res.write(chunk);
      }
    );

    // Send final metadata
    res.write('\n---METADATA---\n');
    res.write(JSON.stringify({
      conversationId: response.conversationId,
      suggestions: response.suggestions,
      followUpQuestions: response.followUpQuestions,
      referencedNodes: response.referencedNodes,
      rateLimitInfo: response.rateLimitInfo,
      timestamp: response.timestamp,
    }));

    res.end();
  } catch (error) {
    logger.error('Chat message failed', { error: error.message });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Chat failed', details: error.message });
    } else {
      // Headers already sent (streaming started) — write a friendly error + metadata
      try {
        res.write(`\n\nSorry, I encountered an issue: ${error.message || 'Unknown error'}\n\n💡 **Tip**: Check your AI provider settings in Compass.`);
        res.write('\n---METADATA---\n');
        res.write(JSON.stringify({
          conversationId: null,
          suggestions: [],
          followUpQuestions: [],
          referencedNodes: [],
          timestamp: new Date().toISOString(),
        }));
      } catch (_) { /* ignore write errors */ }
      res.end();
    }
  }
});

/**
 * POST /api/compass/chat
 * Send a chat message for unsaved workflow
 */
router.post('/chat', authenticateToken, async (req, res) => {
  try {
    const { workflow, message, conversationId, config } = req.body;

    if (!workflow) {
      return res.status(400).json({ error: 'Workflow data required' });
    }

    if (!message || typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Use temporary workflow ID for unsaved workflows
    const tempWorkflowId = `temp-${Date.now()}`;

    // If no conversation ID, create new conversation
    let convId = conversationId;
    if (!convId) {
      const conversation = workflowCompassChat.createConversation(tempWorkflowId, workflow);
      convId = conversation.id;
    } else {
      // Update workflow snapshot in existing conversation
      const conversation = workflowCompassChat.getConversation(convId);
      if (conversation) {
        conversation.workflowSnapshot = workflow;
      }
    }

    // Set headers for streaming
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Content-Type-Options': 'nosniff',
    });

    // Send message and get response
    const response = await workflowCompassChat.sendMessage(
      tempWorkflowId,
      message,
      convId,
      config || {},
      (chunk) => {
        res.write(chunk);
      }
    );

    // Send final metadata
    res.write('\n---METADATA---\n');
    res.write(JSON.stringify({
      conversationId: response.conversationId,
      suggestions: response.suggestions,
      followUpQuestions: response.followUpQuestions,
      referencedNodes: response.referencedNodes,
      rateLimitInfo: response.rateLimitInfo,
      timestamp: response.timestamp,
    }));

    res.end();
  } catch (error) {
    logger.error('Chat message failed', { error: error.message });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Chat failed', details: error.message });
    } else {
      // Headers already sent (streaming started) — write a friendly error + metadata
      try {
        res.write(`\n\nSorry, I encountered an issue: ${error.message || 'Unknown error'}\n\n💡 **Tip**: Check your AI provider settings in Compass.`);
        res.write('\n---METADATA---\n');
        res.write(JSON.stringify({
          conversationId: null,
          suggestions: [],
          followUpQuestions: [],
          referencedNodes: [],
          timestamp: new Date().toISOString(),
        }));
      } catch (_) { /* ignore write errors */ }
      res.end();
    }
  }
});

/**
 * GET /api/compass/chat/:workflowId/history
 * Get all conversations for a workflow
 */
router.get('/chat/:workflowId/history', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;

    const conversations = workflowCompassChat.getWorkflowConversations(workflowId);
    res.json({ conversations });
  } catch (error) {
    logger.error('Failed to get conversation history', { error: error.message });
    res.status(500).json({ error: 'Failed to get history' });
  }
});

/**
 * DELETE /api/compass/chat/:workflowId/:conversationId
 * Delete a specific conversation
 */
router.delete('/chat/:workflowId/:conversationId', authenticateToken, async (req, res) => {
  try {
    const { conversationId } = req.params;

    const deleted = workflowCompassChat.deleteConversation(conversationId);
    if (!deleted) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({ success: true, message: 'Conversation deleted' });
  } catch (error) {
    logger.error('Failed to delete conversation', { error: error.message });
    res.status(500).json({ error: 'Failed to delete conversation' });
  }
});

/**
 * DELETE /api/compass/chat/:workflowId
 * Clear all conversations for a workflow
 */
router.delete('/chat/:workflowId', authenticateToken, async (req, res) => {
  try {
    const { workflowId } = req.params;

    const deleted = workflowCompassChat.clearWorkflowConversations(workflowId);
    res.json({ success: true, message: `Deleted ${deleted} conversation(s)` });
  } catch (error) {
    logger.error('Failed to clear conversations', { error: error.message });
    res.status(500).json({ error: 'Failed to clear conversations' });
  }
});

module.exports = router;
