const express = require('express');
const router = express.Router();
const adminService = require('../services/AdminService');
const { authenticateToken } = require('../middleware');
const { requireAdmin } = require('../middleware/adminAuth');

// All admin routes require login AND admin role
router.use(authenticateToken, requireAdmin);

// ============================================
// DASHBOARD & STATS
// ============================================

// Get system statistics (aggregate counts only, no workflow content)
router.get('/stats', async (req, res) => {
    try {
        const stats = await adminService.getSystemStats();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get system health
router.get('/health', async (req, res) => {
    try {
        const health = await adminService.getSystemHealth();
        res.json(health);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// USER MANAGEMENT
// ============================================

// Get Users (Paginated)
router.get('/users', async (req, res) => {
    try {
        const { page, limit, search } = req.query;
        const result = await adminService.getUsers(
            parseInt(page) || 1,
            parseInt(limit) || 10,
            search,
        );
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update User Role
router.patch('/users/:id/role', async (req, res) => {
    try {
        const { role } = req.body;
        const result = await adminService.updateUserRole(req.params.id, role, req.currentUser);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Delete User
router.delete('/users/:id', async (req, res) => {
    try {
        const result = await adminService.deleteUser(req.params.id, req.currentUser);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// AUDIT LOGS
// ============================================

// Get audit logs (paginated)
router.get('/audit', async (req, res) => {
    try {
        const { page, limit, event, userId, startDate, endDate } = req.query;
        const result = await adminService.getAuditLogs({
            page: parseInt(page) || 1,
            limit: parseInt(limit) || 20,
            event,
            userId,
            startDate,
            endDate,
        });
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// SYSTEM SETTINGS
// ============================================

// Get System Settings
router.get('/settings', (req, res) => {
    try {
        const settings = adminService.getSystemSettings();
        res.json(settings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update System Settings
router.patch('/settings', async (req, res) => {
    try {
        const result = await adminService.updateSystemSettings(req.body, req.currentUser);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// ============================================
// GLOBAL VARIABLES
// ============================================

// Get all global variables
router.get('/variables', async (req, res) => {
    try {
        const variables = await adminService.getVariables();
        res.json({ variables });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create a new global variable
router.post('/variables', async (req, res) => {
    try {
        const variable = await adminService.createVariable(req.body, req.currentUser);
        res.status(201).json(variable);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Update a global variable
router.put('/variables/:id', async (req, res) => {
    try {
        const variable = await adminService.updateVariable(req.params.id, req.body, req.currentUser);
        res.json(variable);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Delete a global variable
router.delete('/variables/:id', async (req, res) => {
    try {
        const result = await adminService.deleteVariable(req.params.id, req.currentUser);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

module.exports = router;
