const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware');
const Credential = require('../models/Credential');
const logger = require('../utils/logger');
const auditService = require('../services/AuditService');
const secretRotationService = require('../services/SecretRotationService');

const router = express.Router();

// Get all credentials for user (metadata only, no sensitive data)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const credentials = await Credential.findByUserId(req.user.id);
    res.json(credentials.map(c => c.toJSON({ includeMetadata: true })));
  } catch (error) {
    logger.error('Error fetching credentials:', { error: error.message, userId: req.user.id });
    res.status(500).json({ error: 'Failed to fetch credentials' });
  }
});

// Get single credential (metadata only)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const credential = await Credential.findById(req.params.id, req.user.id);

    if (!credential) {
      return res.status(404).json({ error: 'Credential not found' });
    }

    res.json(credential.toJSON({ includeMetadata: true }));
  } catch (error) {
    logger.error('Error fetching credential:', { error: error.message, credentialId: req.params.id });
    res.status(500).json({ error: 'Failed to fetch credential' });
  }
});

// Allowed credential types
const ALLOWED_TYPES = [
  'google', 'instagram', 'whatsapp', 'telegram', 'stripe', 'notion',
  'airtable', 'discord', 'slack', 'github', 'gitlab', 'jira', 'linear',
  'hubspot', 'mysql', 'mongodb', 'postgres', 'oauth2', 'api_key',
  'webhook_secret', 'oauth_token',
];

// Create new credential
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, type, provider, data } = req.body;

    if (!name || !type || !data) {
      return res.status(400).json({ error: 'Name, type, and data are required' });
    }

    // Validate name length
    if (typeof name !== 'string' || name.length > 255) {
      return res.status(400).json({ error: 'Name must be a string of 255 characters or fewer' });
    }

    // Validate type
    if (!ALLOWED_TYPES.includes(type)) {
      return res.status(400).json({ error: `Invalid credential type: ${type}` });
    }

    // Validate data is an object
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return res.status(400).json({ error: 'Credential data must be a JSON object' });
    }

    const id = uuidv4();
    // For API key credentials, provider defaults to type (e.g. 'telegram', 'stripe')
    const resolvedProvider = provider || type;

    const credential = await Credential.create({
      id,
      user_id: req.user.id,
      name,
      type,
      provider: resolvedProvider,
      data,
    });

    // Schedule rotation if applicable
    if (['api_key', 'oauth_token', 'webhook_secret'].includes(type)) {
      secretRotationService.scheduleRotation(id, { credentialType: type });
    }

    // Audit log
    await auditService.log({
      eventType: 'credential.create',
      userId: req.user.id,
      resource: 'credential',
      resourceId: id,
      resourceName: name,
      metadata: { type },
    });

    logger.info('Credential created', { credentialId: id, userId: req.user.id, type });
    res.status(201).json(credential.toJSON());
  } catch (error) {
    logger.error('Error creating credential:', { error: error.message, userId: req.user.id });
    res.status(500).json({ error: 'Failed to create credential' });
  }
});

// Update credential
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { name, data } = req.body;
    const { id } = req.params;

    if (!name && !data) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    const credential = await Credential.findById(id, req.user.id);

    if (!credential) {
      return res.status(404).json({ error: 'Credential not found' });
    }

    if (name) {
      credential.name = name;
    }

    const success = await credential.save(data || null);

    if (!success) {
      return res.status(500).json({ error: 'Failed to update credential' });
    }

    // Audit log
    await auditService.log({
      eventType: 'credential.update',
      userId: req.user.id,
      resource: 'credential',
      resourceId: id,
      resourceName: credential.name,
      changes: { nameChanged: !!name, dataChanged: !!data },
    });

    logger.info('Credential updated', { credentialId: id, userId: req.user.id });
    res.json({ success: true, credential: credential.toJSON() });
  } catch (error) {
    logger.error('Error updating credential:', { error: error.message, credentialId: req.params.id });
    res.status(500).json({ error: 'Failed to update credential' });
  }
});

// Delete credential
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const credential = await Credential.findById(req.params.id, req.user.id);

    if (!credential) {
      return res.status(404).json({ error: 'Credential not found' });
    }

    const credentialName = credential.name;
    const success = await credential.delete();

    if (!success) {
      return res.status(500).json({ error: 'Failed to delete credential' });
    }

    // Remove rotation schedule
    secretRotationService.disableRotation(req.params.id);

    // Audit log
    await auditService.log({
      eventType: 'credential.delete',
      userId: req.user.id,
      resource: 'credential',
      resourceId: req.params.id,
      resourceName: credentialName,
    });

    logger.info('Credential deleted', { credentialId: req.params.id, userId: req.user.id });
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting credential:', { error: error.message, credentialId: req.params.id });
    res.status(500).json({ error: 'Failed to delete credential' });
  }
});

module.exports = router;
