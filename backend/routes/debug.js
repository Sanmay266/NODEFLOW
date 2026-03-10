const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware');
const debugService = require('../services/DebugService');
const logger = require('../utils/logger');

// Middleware to ensure user is authenticated
router.use(authenticateToken);

// Get breakpoints for a workflow
router.get('/breakpoints/:workflowId', async (req, res) => {
    try {
        const { workflowId } = req.params;
        const breakpoints = debugService.getBreakpoints(workflowId);
        res.json({ breakpoints });
    } catch (error) {
        logger.error('Error fetching breakpoints:', { error: error.message, workflowId: req.params.workflowId });
        res.status(500).json({ error: error.message });
    }
});

// Set a breakpoint
router.post('/breakpoints/:workflowId/:nodeId', async (req, res) => {
    try {
        const { workflowId, nodeId } = req.params;
        debugService.setBreakpoint(workflowId, nodeId);
        res.json({ success: true, message: 'Breakpoint set' });
    } catch (error) {
        logger.error('Error setting breakpoint:', { error: error.message, workflowId: req.params.workflowId });
        res.status(500).json({ error: error.message });
    }
});

// Remove a breakpoint
router.delete('/breakpoints/:workflowId/:nodeId', async (req, res) => {
    try {
        const { workflowId, nodeId } = req.params;
        debugService.removeBreakpoint(workflowId, nodeId);
        res.json({ success: true, message: 'Breakpoint removed' });
    } catch (error) {
        logger.error('Error removing breakpoint:', { error: error.message, workflowId: req.params.workflowId });
        res.status(500).json({ error: error.message });
    }
});

// Clear all breakpoints for a workflow
router.delete('/breakpoints/:workflowId', async (req, res) => {
    try {
        const { workflowId } = req.params;
        debugService.clearBreakpoints(workflowId);
        res.json({ success: true, message: 'Breakpoints cleared' });
    } catch (error) {
        logger.error('Error clearing breakpoints:', { error: error.message, workflowId: req.params.workflowId });
        res.status(500).json({ error: error.message });
    }
});

// Get debug session state
router.get('/session/:executionId', async (req, res) => {
    try {
        const { executionId } = req.params;
        const state = debugService.getExecutionState(executionId);
        res.json(state);
    } catch (error) {
        // If session not found, it might be completed or never existed
        // We return 404 but also a proper JSON error
        res.status(404).json({ error: error.message });
    }
});

// Resume execution
router.post('/session/:executionId/resume', async (req, res) => {
    try {
        const { executionId } = req.params;
        const result = debugService.resumeExecution(executionId);
        res.json(result);
    } catch (error) {
        logger.error('Error resuming execution:', { error: error.message, executionId: req.params.executionId });
        res.status(400).json({ error: error.message });
    }
});

// Step forward
router.post('/session/:executionId/step-forward', async (req, res) => {
    try {
        const { executionId } = req.params;
        const result = debugService.stepForward(executionId);
        res.json(result);
    } catch (error) {
        logger.error('Error stepping forward:', { error: error.message, executionId: req.params.executionId });
        res.status(400).json({ error: error.message });
    }
});

// Step backward
router.post('/session/:executionId/step-backward', async (req, res) => {
    try {
        const { executionId } = req.params;
        const result = debugService.stepBackward(executionId);
        res.json(result);
    } catch (error) {
        logger.error('Error stepping backward:', { error: error.message, executionId: req.params.executionId });
        res.status(400).json({ error: error.message });
    }
});

// Modify node data
router.post('/session/:executionId/modify/:nodeId', async (req, res) => {
    try {
        const { executionId, nodeId } = req.params;
        const { data } = req.body;
        const result = debugService.modifyNodeData(executionId, nodeId, data);
        res.json(result);
    } catch (error) {
        logger.error('Error modifying node data:', { error: error.message, executionId: req.params.executionId, nodeId: req.params.nodeId });
        res.status(400).json({ error: error.message });
    }
});

module.exports = router;
