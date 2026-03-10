/**
 * Settings Routes
 * Handles user settings, API keys, sessions, and security features
 */

const express = require('express');
const router = express.Router();
const settingsService = require('../services/SettingsService');
const { authenticateToken } = require('../middleware');
const logger = require('../utils/logger');
const path = require('path');
const fs = require('fs').promises;
const crypto = require('crypto');

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads', 'avatars');

// ============================================================================
// PUBLIC ROUTES (no auth required)
// ============================================================================

/**
 * GET /api/settings/avatar/:filename
 * Serve avatar image (public - browser <img> tags can't send auth headers)
 */
router.get('/avatar/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    
    // Sanitize filename to prevent directory traversal
    const sanitizedFilename = path.basename(filename);
    const filePath = path.join(UPLOADS_DIR, sanitizedFilename);

    // Check if file exists
    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({ error: 'Avatar not found' });
    }

    // Determine content type
    const ext = path.extname(sanitizedFilename).toLowerCase();
    const contentTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
    };
    
    const contentType = contentTypes[ext] || 'application/octet-stream';
    
    // Set cache headers
    res.set({
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400', // Cache for 1 day
    });

    // Stream the file
    const fileBuffer = await fs.readFile(filePath);
    res.send(fileBuffer);
  } catch (error) {
    logger.error('Failed to serve avatar', { filename: req.params.filename, error: error.message });
    res.status(500).json({ error: 'Failed to serve avatar' });
  }
});

// ============================================================================
// AUTHENTICATED ROUTES
// ============================================================================
router.use(authenticateToken);

// ============================================================================
// AVATAR UPLOAD
// ============================================================================

/**
 * POST /api/settings/avatar
 * Upload user avatar
 * Accepts base64 encoded image or multipart form data
 */
router.post('/avatar', express.json({ limit: '5mb' }), async (req, res) => {
  try {
    const { image, imageType } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'Image data is required' });
    }

    // Validate image type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const mimeType = imageType || 'image/png';
    
    if (!allowedTypes.includes(mimeType)) {
      return res.status(400).json({ error: 'Invalid image type. Allowed: JPEG, PNG, GIF, WebP' });
    }

    // Decode base64 image
    let imageBuffer;
    try {
      // Remove data URL prefix if present
      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      imageBuffer = Buffer.from(base64Data, 'base64');
    } catch (e) {
      return res.status(400).json({ error: 'Invalid base64 image data' });
    }

    // Validate image size (max 2MB)
    if (imageBuffer.length > 2 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image too large. Maximum size is 2MB' });
    }

    // Generate unique filename
    const fileExtension = mimeType.split('/')[1];
    const filename = `${req.user.id}-${crypto.randomBytes(8).toString('hex')}.${fileExtension}`;
    
    // Ensure uploads directory exists
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    
    // Delete old avatar if exists
    try {
      const oldAvatar = await settingsService.getAvatarPath(req.user.id);
      if (oldAvatar) {
        const oldPath = path.join(UPLOADS_DIR, path.basename(oldAvatar));
        await fs.unlink(oldPath).catch(() => {}); // Ignore if file doesn't exist
      }
    } catch (e) {
      // Ignore errors when deleting old avatar
    }

    // Save new avatar
    const filePath = path.join(UPLOADS_DIR, filename);
    await fs.writeFile(filePath, imageBuffer);

    // Update user settings with avatar URL
    const avatarUrl = `/api/settings/avatar/${filename}`;
    await settingsService.updateAvatar(req.user.id, avatarUrl);

    logger.info('Avatar uploaded', { userId: req.user.id, filename });

    res.json({
      success: true,
      avatarUrl,
      message: 'Avatar uploaded successfully',
    });
  } catch (error) {
    logger.error('Failed to upload avatar', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to upload avatar' });
  }
});

/**
 * DELETE /api/settings/avatar
 * Delete user avatar
 */
router.delete('/avatar', async (req, res) => {
  try {
    // Get current avatar path
    const avatarUrl = await settingsService.getAvatarPath(req.user.id);
    
    if (avatarUrl) {
      // Delete file
      const filename = path.basename(avatarUrl);
      const filePath = path.join(UPLOADS_DIR, filename);
      await fs.unlink(filePath).catch(() => {}); // Ignore if file doesn't exist
    }

    // Clear avatar in settings
    await settingsService.updateAvatar(req.user.id, null);

    logger.info('Avatar deleted', { userId: req.user.id });

    res.json({
      success: true,
      message: 'Avatar deleted successfully',
    });
  } catch (error) {
    logger.error('Failed to delete avatar', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to delete avatar' });
  }
});

// ============================================================================
// SETTINGS CRUD
// ============================================================================

/**
 * GET /api/settings
 * Get all settings for the authenticated user
 */
router.get('/', async (req, res) => {
  try {
    const settings = await settingsService.getSettings(req.user.id);
    res.json(settings);
  } catch (error) {
    logger.error('Failed to get settings', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to get settings' });
  }
});

/**
 * PUT /api/settings
 * Update settings for the authenticated user
 */
router.put('/', async (req, res) => {
  try {
    const settings = await settingsService.updateSettings(req.user.id, req.body);
    res.json(settings);
  } catch (error) {
    logger.error('Failed to update settings', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// ============================================================================
// PASSWORD
// ============================================================================

/**
 * POST /api/settings/password
 * Change user password
 */
router.post('/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const result = await settingsService.changePassword(req.user.id, currentPassword, newPassword);
    res.json(result);
  } catch (error) {
    logger.error('Failed to change password', { userId: req.user.id, error: error.message });
    
    if (error.message === 'Current password is incorrect') {
      return res.status(401).json({ error: error.message });
    }
    
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// ============================================================================
// API KEYS
// ============================================================================

/**
 * GET /api/settings/api-keys
 * List all API keys for the user
 */
router.get('/api-keys', async (req, res) => {
  try {
    const keys = await settingsService.listApiKeys(req.user.id);
    res.json(keys);
  } catch (error) {
    logger.error('Failed to list API keys', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to list API keys' });
  }
});

/**
 * POST /api/settings/api-keys
 * Generate a new API key
 */
router.post('/api-keys', async (req, res) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Key name is required' });
    }

    const key = await settingsService.generateApiKey(req.user.id, name);
    res.status(201).json(key);
  } catch (error) {
    logger.error('Failed to generate API key', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to generate API key' });
  }
});

/**
 * DELETE /api/settings/api-keys/:keyId
 * Revoke an API key
 */
router.delete('/api-keys/:keyId', async (req, res) => {
  try {
    const result = await settingsService.revokeApiKey(req.user.id, req.params.keyId);
    res.json(result);
  } catch (error) {
    logger.error('Failed to revoke API key', { userId: req.user.id, keyId: req.params.keyId, error: error.message });
    res.status(500).json({ error: 'Failed to revoke API key' });
  }
});

// ============================================================================
// SESSIONS
// ============================================================================

/**
 * GET /api/settings/sessions
 * Get active sessions for the user
 */
router.get('/sessions', async (req, res) => {
  try {
    const sessions = await settingsService.getSessions(req.user.id);
    res.json(sessions);
  } catch (error) {
    logger.error('Failed to get sessions', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to get sessions' });
  }
});

/**
 * DELETE /api/settings/sessions/:sessionId
 * Revoke a specific session
 */
router.delete('/sessions/:sessionId', async (req, res) => {
  try {
    const result = await settingsService.revokeSession(req.user.id, req.params.sessionId);
    res.json(result);
  } catch (error) {
    logger.error('Failed to revoke session', { userId: req.user.id, sessionId: req.params.sessionId, error: error.message });
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

/**
 * DELETE /api/settings/sessions
 * Revoke all sessions except current
 */
router.delete('/sessions', async (req, res) => {
  try {
    const currentSessionId = req.headers['x-session-id'] || null;
    const result = await settingsService.revokeAllSessions(req.user.id, currentSessionId);
    res.json(result);
  } catch (error) {
    logger.error('Failed to revoke all sessions', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to revoke all sessions' });
  }
});

// ============================================================================
// IP ALLOWLIST
// ============================================================================

/**
 * GET /api/settings/ip-allowlist
 * Get IP allowlist for the user
 */
router.get('/ip-allowlist', async (req, res) => {
  try {
    const allowlist = await settingsService.getIpAllowlist(req.user.id);
    res.json(allowlist);
  } catch (error) {
    logger.error('Failed to get IP allowlist', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to get IP allowlist' });
  }
});

/**
 * POST /api/settings/ip-allowlist
 * Add IP to allowlist
 */
router.post('/ip-allowlist', async (req, res) => {
  try {
    const { ipAddress, description } = req.body;

    if (!ipAddress) {
      return res.status(400).json({ error: 'IP address is required' });
    }

    // Basic IP validation
    const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    if (!ipRegex.test(ipAddress)) {
      return res.status(400).json({ error: 'Invalid IP address format' });
    }

    const result = await settingsService.addIpToAllowlist(req.user.id, ipAddress, description);
    res.status(201).json(result);
  } catch (error) {
    logger.error('Failed to add IP to allowlist', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to add IP to allowlist' });
  }
});

/**
 * DELETE /api/settings/ip-allowlist/:ipId
 * Remove IP from allowlist
 */
router.delete('/ip-allowlist/:ipId', async (req, res) => {
  try {
    const result = await settingsService.removeIpFromAllowlist(req.user.id, req.params.ipId);
    res.json(result);
  } catch (error) {
    logger.error('Failed to remove IP from allowlist', { userId: req.user.id, ipId: req.params.ipId, error: error.message });
    res.status(500).json({ error: 'Failed to remove IP from allowlist' });
  }
});

// ============================================================================
// AUDIT LOGS
// ============================================================================

/**
 * GET /api/settings/audit-logs
 * Get audit logs for the user
 */
router.get('/audit-logs', async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const result = await settingsService.getAuditLogs(req.user.id, {
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    res.json(result);
  } catch (error) {
    logger.error('Failed to get audit logs', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to get audit logs' });
  }
});

// ============================================================================
// CONNECTED ACCOUNTS
// ============================================================================

/**
 * GET /api/settings/connected-accounts
 * Get connected accounts for the user
 */
router.get('/connected-accounts', async (req, res) => {
  try {
    const accounts = await settingsService.getConnectedAccounts(req.user.id);
    res.json(accounts);
  } catch (error) {
    logger.error('Failed to get connected accounts', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to get connected accounts' });
  }
});

/**
 * DELETE /api/settings/connected-accounts/:provider
 * Disconnect an account
 */
router.delete('/connected-accounts/:provider', async (req, res) => {
  try {
    const result = await settingsService.disconnectAccount(req.user.id, req.params.provider);
    res.json(result);
  } catch (error) {
    logger.error('Failed to disconnect account', { userId: req.user.id, provider: req.params.provider, error: error.message });
    res.status(500).json({ error: 'Failed to disconnect account' });
  }
});

// ============================================================================
// DATA EXPORT & ACCOUNT DELETION
// ============================================================================

/**
 * POST /api/settings/export
 * Export all user data
 */
router.post('/export', async (req, res) => {
  try {
    const data = await settingsService.exportUserData(req.user.id);
    res.json(data);
  } catch (error) {
    logger.error('Failed to export user data', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to export user data' });
  }
});

/**
 * DELETE /api/settings/account
 * Delete user account
 */
router.delete('/account', async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ error: 'Password is required to delete account' });
    }

    const result = await settingsService.deleteAccount(req.user.id, password);
    res.json(result);
  } catch (error) {
    logger.error('Failed to delete account', { userId: req.user.id, error: error.message });
    
    if (error.message === 'Invalid password') {
      return res.status(401).json({ error: error.message });
    }
    
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

// ============================================================================
// TWO-FACTOR AUTHENTICATION
// ============================================================================

/**
 * POST /api/settings/2fa/enable
 * Enable 2FA
 */
router.post('/2fa/enable', async (req, res) => {
  try {
    const result = await settingsService.enable2FA(req.user.id);
    res.json(result);
  } catch (error) {
    logger.error('Failed to enable 2FA', { userId: req.user.id, error: error.message });
    res.status(500).json({ error: 'Failed to enable 2FA' });
  }
});

/**
 * POST /api/settings/2fa/disable
 * Disable 2FA
 */
router.post('/2fa/disable', async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ error: 'Password is required to disable 2FA' });
    }

    const result = await settingsService.disable2FA(req.user.id, password);
    res.json(result);
  } catch (error) {
    logger.error('Failed to disable 2FA', { userId: req.user.id, error: error.message });
    
    if (error.message === 'Invalid password') {
      return res.status(401).json({ error: error.message });
    }
    
    res.status(500).json({ error: 'Failed to disable 2FA' });
  }
});

module.exports = router;
