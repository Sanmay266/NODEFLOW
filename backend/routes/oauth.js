/**
 * OAuth Routes
 * Handles OAuth2 authentication flows for third-party services
 */

const express = require('express');
const router = express.Router();
const googleOAuth = require('../services/GoogleOAuthService');
const instagramOAuth = require('../services/InstagramOAuthService');
const Credential = require('../models/Credential');
const auditService = require('../services/AuditService');
const { SecureLogger } = require('../utils/securityUtils');
const crypto = require('crypto');
const { authenticateToken } = require('../middleware');

const logger = new SecureLogger('OAuthRoutes');
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Middleware to get user ID
const getUserId = (req) => {
  if (req.user?.id) {
    return req.user.id;
  }
  return null;
};

/**
 * GET /api/oauth/google/status
 * Check if Google OAuth is configured and return setup info
 */
router.get('/google/status', (req, res) => {
  res.json({
    configured: googleOAuth.isConfigured(),
    scopes: googleOAuth.getAvailableScopes(),
    // BYOO: Provide redirect URI for users to configure in their Google Cloud Console
    redirectUri: googleOAuth.getRedirectUri(),
    byooEnabled: true, // Bring Your Own OAuth is always enabled
  });
});

/**
 * POST /api/oauth/google/authorize
 * Start Google OAuth2 flow with user-provided OAuth credentials (BYOO)
 * Body params:
 *   - clientId: User's Google OAuth Client ID (required)
 *   - clientSecret: User's Google OAuth Client Secret (required)
 *   - scope: 'sheets', 'gmail', 'drive', 'calendar', or 'full' (default: 'full')
 *   - credentialName: Name for the credential to create
 *   - redirectTo: URL to redirect after completion
 */
router.post('/google/authorize', authenticateToken, (req, res) => {
  try {
    const userId = getUserId(req);
    const { clientId, clientSecret, scope = 'full', credentialName, redirectTo } = req.body;

    // BYOO: Require user-provided credentials
    if (!clientId || !clientSecret) {
      return res.status(400).json({
        error: 'OAuth credentials required',
        message: 'Please provide your Google Cloud OAuth Client ID and Client Secret',
        setupGuide: '/api/oauth/google/setup-guide',
      });
    }

    const userOAuthConfig = { clientId, clientSecret };

    // DIAGNOSTIC: Log exact scope received
    console.log('\n=== AUTHORIZE ENDPOINT DIAGNOSTIC ===');
    console.log('Scope received from frontend:', JSON.stringify(scope));
    console.log('Request body keys:', Object.keys(req.body));
    console.log('=====================================\n');

    const { authUrl, state } = googleOAuth.generateAuthUrl(userId, scope, {
      credentialName: credentialName || 'Google Account',
      redirectTo: redirectTo || '/credentials',
    }, userOAuthConfig);

    logger.log('Starting Google OAuth flow (BYOO)', { userId, scope });

    // Return auth URL for frontend to redirect
    res.json({ authUrl, state });
  } catch (error) {
    logger.error('Failed to start OAuth flow', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/oauth/google/setup-guide
 * Return setup instructions for users to create their own Google OAuth app
 */
router.get('/google/setup-guide', (req, res) => {
  res.json({
    title: 'Google OAuth Setup Guide',
    redirectUri: googleOAuth.getRedirectUri(),
    steps: [
      {
        step: 1,
        title: 'Create Google Cloud Project',
        instructions: [
          'Go to https://console.cloud.google.com',
          'Create a new project or select an existing one',
          'Note your project name for reference',
        ],
      },
      {
        step: 2,
        title: 'Enable Required APIs',
        instructions: [
          'Go to "APIs & Services" → "Library"',
          'Search and enable: Google Sheets API, Gmail API, Google Drive API, Google Calendar API',
          'Enable only the APIs you need',
        ],
      },
      {
        step: 3,
        title: 'Configure OAuth Consent Screen',
        instructions: [
          'Go to "APIs & Services" → "OAuth consent screen"',
          'Choose "External" (or "Internal" for Google Workspace)',
          'Fill in app name and your email',
          'Add scopes for the services you enabled',
          'Add your email as a test user (required while in testing mode)',
        ],
      },
      {
        step: 4,
        title: 'Create OAuth Credentials',
        instructions: [
          'Go to "APIs & Services" → "Credentials"',
          'Click "Create Credentials" → "OAuth client ID"',
          'Application type: "Web application"',
          `Add this Authorized redirect URI: ${googleOAuth.getRedirectUri()}`,
          'Copy the Client ID and Client Secret',
        ],
      },
      {
        step: 5,
        title: 'Connect Your Account',
        instructions: [
          'Paste your Client ID and Client Secret in the form',
          'Click "Connect Google Account"',
          'Sign in with your Google account and approve access',
        ],
      },
    ],
    requiredScopes: googleOAuth.getAvailableScopes(),
  });
});

/**
 * GET /api/oauth/google/callback
 * OAuth2 callback handler
 */
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error, error_description } = req.query;

    // Handle OAuth errors
    if (error) {
      logger.error('OAuth error from Google', { error, error_description });
      return res.redirect(`${FRONTEND_URL}/credentials?error=${encodeURIComponent(error_description || error)}`);
    }

    if (!code || !state) {
      return res.redirect(`${FRONTEND_URL}/credentials?error=Missing authorization code or state`);
    }

    // Exchange code for tokens
    const tokenData = await googleOAuth.exchangeCodeForTokens(code, state);

    // Create or update credential
    // BYOO: Store user's OAuth config with the credential for future token refreshes
    const credentialData = {
      id: crypto.randomUUID(),
      user_id: tokenData.userId,
      name: tokenData.metadata.credentialName || `Google - ${tokenData.userInfo.email}`,
      type: 'oauth2',
      provider: 'google',
      data: {
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt: tokenData.expiresAt,
        scope: tokenData.scope,
        email: tokenData.userInfo.email,
        name: tokenData.userInfo.name,
        picture: tokenData.userInfo.picture,
        // BYOO: Store encrypted OAuth config for token refresh
        userOAuthConfig: tokenData.userOAuthConfig || null,
      },
    };

    // Save credential using Credential model
    const credential = await Credential.create(credentialData);

    // Audit log
    await auditService.log({
      eventType: 'credential.create',
      userId: tokenData.userId,
      resource: 'credential',
      resourceId: credential.id,
      resourceName: credentialData.name,
      metadata: { provider: 'google', email: tokenData.userInfo.email, byoo: !!tokenData.userOAuthConfig },
    });

    logger.log('Google OAuth completed successfully', {
      userId: tokenData.userId,
      email: tokenData.userInfo.email,
      credentialId: credential.id,
      byoo: !!tokenData.userOAuthConfig,
    });

    // Redirect back to app
    const redirectTo = tokenData.metadata.redirectTo || '/credentials';
    // Ensure we don't double-slash
    const targetPath = redirectTo.startsWith('/') ? redirectTo : `/${redirectTo}`;
    res.redirect(`${FRONTEND_URL}${targetPath}?success=true&provider=google&credentialId=${credential.id}`);

  } catch (error) {
    logger.error('OAuth callback failed', error);
    res.redirect(`${FRONTEND_URL}/credentials?error=${encodeURIComponent(error.message)}`);
  }
});

/**
 * POST /api/oauth/google/refresh
 * Manually refresh a Google OAuth token
 */
router.post('/google/refresh', authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { credentialId } = req.body;

    if (!credentialId) {
      return res.status(400).json({ error: 'credentialId is required' });
    }

    // Get existing credential
    const credentialModel = await Credential.findById(credentialId, userId);

    if (!credentialModel) {
      return res.status(404).json({ error: 'Google credential not found' });
    }

    const credential = credentialModel.getDecryptedData();

    if (!credential.refreshToken) {
      return res.status(400).json({ error: 'No refresh token available' });
    }

    // BYOO: Use stored user OAuth config for refresh
    const newTokens = await googleOAuth.refreshAccessToken(
      credential.refreshToken,
      credential.userOAuthConfig,
    );

    // Update credential
    const updatedData = {
      ...credential,
      accessToken: newTokens.accessToken,
      expiresAt: newTokens.expiresAt,
    };

    await credentialModel.save(updatedData);

    logger.log('Google token refreshed', { credentialId, userId });

    res.json({
      success: true,
      expiresAt: newTokens.expiresAt,
    });

  } catch (error) {
    logger.error('Token refresh failed', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/oauth/google/revoke
 * Revoke Google OAuth access
 */
router.post('/google/revoke', authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { credentialId } = req.body;

    if (!credentialId) {
      return res.status(400).json({ error: 'credentialId is required' });
    }

    // Get credential
    const credentialModel = await Credential.findById(credentialId, userId);

    if (!credentialModel) {
      return res.status(404).json({ error: 'Google credential not found' });
    }

    const credential = credentialModel.getDecryptedData();

    // Revoke token at Google
    if (credential.accessToken) {
      await googleOAuth.revokeToken(credential.accessToken);
    }

    // Delete credential
    await credentialModel.delete();

    // Audit log
    await auditService.log({
      eventType: 'credential.delete',
      userId,
      resource: 'credential',
      resourceId: credentialId,
      metadata: { provider: 'google', revoked: true },
    });

    logger.log('Google OAuth revoked', { credentialId, userId });

    res.json({ success: true });

  } catch (error) {
    logger.error('Token revocation failed', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/oauth/google/validate/:credentialId
 * Validate a Google credential
 */
router.get('/google/validate/:credentialId', authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { credentialId } = req.params;

    const credentialModel = await Credential.findById(credentialId, userId);

    if (!credentialModel) {
      return res.status(404).json({ error: 'Google credential not found' });
    }

    const credential = credentialModel.getDecryptedData();

    // Validate token
    const tokenInfo = await googleOAuth.validateToken(credential.accessToken);

    if (!tokenInfo) {
      // Try to refresh
      if (credential.refreshToken) {
        try {
          // BYOO: Use stored user OAuth config for refresh
          const newTokens = await googleOAuth.refreshAccessToken(
            credential.refreshToken,
            credential.userOAuthConfig,
          );

          // Update credential
          const updatedData = {
            ...credential,
            accessToken: newTokens.accessToken,
            expiresAt: newTokens.expiresAt,
          };
          await credentialModel.save(updatedData);

          return res.json({
            valid: true,
            refreshed: true,
            expiresAt: newTokens.expiresAt,
            email: credential.email,
          });
        } catch (refreshError) {
          return res.json({
            valid: false,
            error: 'Token expired and refresh failed',
            needsReauth: true,
          });
        }
      }

      return res.json({
        valid: false,
        error: 'Token invalid',
        needsReauth: true,
      });
    }

    res.json({
      valid: true,
      email: credential.email,
      expiresIn: tokenInfo.expires_in,
      scope: tokenInfo.scope,
    });

  } catch (error) {
    logger.error('Token validation failed', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/oauth/instagram/status
 * Check if Instagram OAuth is configured and return setup info
 */
router.get('/instagram/status', (req, res) => {
  res.json({
    configured: instagramOAuth.isConfigured(),
    scopes: instagramOAuth.getAvailableScopes(),
    redirectUri: instagramOAuth.getRedirectUri(),
    byooEnabled: true,
  });
});

/**
 * POST /api/oauth/instagram/authorize
 * Start Instagram OAuth2 flow with user-provided OAuth credentials (BYOO)
 */
router.post('/instagram/authorize', authenticateToken, (req, res) => {
  try {
    const userId = getUserId(req);
    const { clientId, clientSecret, scope = 'full', credentialName, redirectTo } = req.body;

    // BYOO: Require user-provided credentials
    if (!clientId || !clientSecret) {
      return res.status(400).json({
        error: 'OAuth credentials required',
        message: 'Please provide your Facebook App ID and App Secret',
        setupGuide: '/api/oauth/instagram/setup-guide',
      });
    }

    const userOAuthConfig = { clientId, clientSecret };

    const { authUrl, state } = instagramOAuth.generateAuthUrl(userId, scope, {
      credentialName: credentialName || 'Instagram Account',
      redirectTo: redirectTo || '/credentials',
    }, userOAuthConfig);

    logger.log('Starting Instagram OAuth flow (BYOO)', { userId, scope });

    res.json({ authUrl, state });
  } catch (error) {
    logger.error('Failed to start Instagram OAuth flow', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/oauth/instagram/setup-guide
 * Return setup instructions for users to create their own Facebook App
 */
router.get('/instagram/setup-guide', (req, res) => {
  res.json({
    title: 'Instagram Graph API Setup Guide',
    redirectUri: instagramOAuth.getRedirectUri(),
    steps: [
      {
        step: 1,
        title: 'Create Facebook App',
        instructions: [
          'Go to https://developers.facebook.com/apps',
          'Create a new App (Type: Business)',
          'Note your App name for reference',
        ],
      },
      {
        step: 2,
        title: 'Configure Instagram Basic Display & Graph API',
        instructions: [
          'Add "Instagram Graph API" product to your app',
          'Add "Facebook Login for Business" product',
        ],
      },
      {
        step: 3,
        title: 'Configure OAuth Settings',
        instructions: [
          'Go to "Facebook Login for Business" -> Settings',
          `Add this Valid OAuth Redirect URI: ${instagramOAuth.getRedirectUri()}`,
        ],
      },
      {
        step: 4,
        title: 'Connect Your Account',
        instructions: [
          'Go to App Settings -> Basic',
          'Copy your App ID and App Secret and paste them below',
          'Click "Connect Instagram Account" below',
          'Login and grant permissions to the Instagram professional account',
        ],
      },
    ],
    requiredScopes: instagramOAuth.getAvailableScopes(),
  });
});

/**
 * GET /api/oauth/instagram/callback
 * OAuth2 callback handler
 */
router.get('/instagram/callback', async (req, res) => {
  try {
    const { code, state, error, error_description } = req.query;

    if (error) {
      logger.error('OAuth error from Instagram', { error, error_description });
      return res.redirect(`${FRONTEND_URL}/credentials?error=${encodeURIComponent(error_description || error)}`);
    }

    if (!code || !state) {
      return res.redirect(`${FRONTEND_URL}/credentials?error=Missing authorization code or state`);
    }

    // Exchange code for tokens
    const tokenData = await instagramOAuth.exchangeCodeForTokens(code, state);

    // Create or update credential
    const credentialData = {
      id: crypto.randomUUID(),
      user_id: tokenData.userId,
      name: tokenData.metadata.credentialName || `Instagram - ${tokenData.userInfo.primaryInstagramUsername || tokenData.userInfo.name}`,
      type: 'oauth2',
      provider: 'instagram',
      data: {
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt: tokenData.expiresAt,
        scope: tokenData.scope,
        email: tokenData.userInfo.email,
        name: tokenData.userInfo.name,
        instagramAccounts: tokenData.userInfo.instagramAccounts,
        primaryAccountId: tokenData.userInfo.primaryInstagramId,
        primaryAccountUsername: tokenData.userInfo.primaryInstagramUsername,
        userOAuthConfig: tokenData.userOAuthConfig || null,
      },
    };

    const credential = await Credential.create(credentialData);

    await auditService.log({
      eventType: 'credential.create',
      userId: tokenData.userId,
      resource: 'credential',
      resourceId: credential.id,
      resourceName: credentialData.name,
      metadata: { provider: 'instagram', username: tokenData.userInfo.primaryInstagramUsername },
    });

    logger.log('Instagram OAuth completed successfully', {
      userId: tokenData.userId,
      credentialId: credential.id,
    });

    const redirectTo = tokenData.metadata.redirectTo || '/credentials';
    const targetPath = redirectTo.startsWith('/') ? redirectTo : `/${redirectTo}`;
    res.redirect(`${FRONTEND_URL}${targetPath}?success=true&provider=instagram&credentialId=${credential.id}`);

  } catch (error) {
    logger.error('Instagram OAuth callback failed', error);
    res.redirect(`${FRONTEND_URL}/credentials?error=${encodeURIComponent(error.message)}`);
  }
});

/**
 * POST /api/oauth/instagram/refresh
 * Manually refresh an Instagram OAuth token
 */
router.post('/instagram/refresh', authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { credentialId } = req.body;

    if (!credentialId) {
      return res.status(400).json({ error: 'credentialId is required' });
    }

    const credentialModel = await Credential.findById(credentialId, userId);

    if (!credentialModel) {
      return res.status(404).json({ error: 'Instagram credential not found' });
    }

    const credential = credentialModel.getDecryptedData();

    if (!credential.accessToken) {
      return res.status(400).json({ error: 'No access token available' });
    }

    // Refresh token using user OAuth config
    const newTokens = await instagramOAuth.refreshAccessToken(
      credential.accessToken,
      credential.userOAuthConfig,
    );

    const updatedData = {
      ...credential,
      accessToken: newTokens.accessToken,
      expiresAt: newTokens.expiresAt,
    };

    await credentialModel.save(updatedData);

    logger.log('Instagram token refreshed', { credentialId, userId });

    res.json({
      success: true,
      expiresAt: newTokens.expiresAt,
    });

  } catch (error) {
    logger.error('Instagram Token refresh failed', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/oauth/instagram/revoke
 * Revoke Instagram OAuth access
 */
router.post('/instagram/revoke', authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { credentialId } = req.body;

    if (!credentialId) {
      return res.status(400).json({ error: 'credentialId is required' });
    }

    const credentialModel = await Credential.findById(credentialId, userId);

    if (!credentialModel) {
      return res.status(404).json({ error: 'Instagram credential not found' });
    }

    await credentialModel.delete();

    await auditService.log({
      eventType: 'credential.delete',
      userId,
      resource: 'credential',
      resourceId: credentialId,
      metadata: { provider: 'instagram', revoked: true },
    });

    logger.log('Instagram OAuth revoked locally', { credentialId, userId });

    res.json({ success: true });

  } catch (error) {
    logger.error('Instagram Token revocation failed', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/oauth/instagram/validate/:credentialId
 * Validate an Instagram credential
 */
router.get('/instagram/validate/:credentialId', authenticateToken, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { credentialId } = req.params;

    const credentialModel = await Credential.findById(credentialId, userId);

    if (!credentialModel) {
      return res.status(404).json({ error: 'Instagram credential not found' });
    }

    const credential = credentialModel.getDecryptedData();

    // Validate token
    const tokenInfo = await instagramOAuth.validateToken(credential.accessToken);

    if (!tokenInfo || !tokenInfo.is_valid) {
      // Try to refresh the token before giving up
      if (credential.accessToken) {
        try {
          const newTokens = await instagramOAuth.refreshAccessToken(
            credential.accessToken,
            credential.userOAuthConfig,
          );

          const updatedData = {
            ...credential,
            accessToken: newTokens.accessToken,
            expiresAt: newTokens.expiresAt,
          };
          await credentialModel.save(updatedData);

          return res.json({
            valid: true,
            refreshed: true,
            expiresAt: newTokens.expiresAt,
            email: credential.email,
            username: credential.primaryAccountUsername,
          });
        } catch (refreshError) {
          logger.warn('Instagram token refresh failed during validation', { credentialId });
        }
      }

      return res.json({
        valid: false,
        error: 'Token invalid and refresh failed',
        needsReauth: true,
      });
    }

    res.json({
      valid: true,
      email: credential.email,
      username: credential.primaryAccountUsername,
      expiresAt: tokenInfo.expires_at ? tokenInfo.expires_at * 1000 : null,
      scope: tokenInfo.scopes?.join(' '),
    });

  } catch (error) {
    logger.error('Instagram Token validation failed', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
