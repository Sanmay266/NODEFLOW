/**
 * Google OAuth2 Service
 * Handles OAuth2 authentication flow for Google APIs
 * 
 * BYOO (Bring Your Own OAuth) Model:
 * Users provide their own Google Cloud OAuth credentials for privacy.
 * Each user creates their own Google Cloud project and OAuth app.
 */

const crypto = require('crypto');
const { SecureLogger } = require('../utils/securityUtils');

class GoogleOAuthService {
  constructor() {
    this.logger = new SecureLogger('GoogleOAuthService');

    // Default OAuth2 configuration from environment (fallback/admin use)
    this.defaultClientId = process.env.GOOGLE_CLIENT_ID;
    this.defaultClientSecret = process.env.GOOGLE_CLIENT_SECRET;
    this.redirectUri = process.env.GOOGLE_REDIRECT_URI ||
      `${process.env.API_BASE_URL || 'http://localhost:4000'}/api/oauth/google/callback`;

    // Google OAuth2 endpoints
    this.authUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
    this.tokenUrl = 'https://oauth2.googleapis.com/token';
    this.userInfoUrl = 'https://www.googleapis.com/oauth2/v2/userinfo';

    // Base scopes required for user identification
    const baseScopes = [
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ];

    // Scopes for different Google services
    this.scopes = {
      sheets: ['https://www.googleapis.com/auth/spreadsheets', ...baseScopes],
      gmail: ['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.readonly', ...baseScopes],
      drive: ['https://www.googleapis.com/auth/drive', ...baseScopes],
      calendar: ['https://www.googleapis.com/auth/calendar', ...baseScopes],
      // Combined scope for full Google Workspace access
      full: [
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/calendar',
        ...baseScopes,
      ],
    };

    // State tokens for CSRF protection (in production, use Redis/DB)
    this.pendingStates = new Map();
  }

  /**
   * Check if default/fallback Google OAuth is configured (admin-level)
   */
  isConfigured() {
    return !!(this.defaultClientId && this.defaultClientSecret);
  }

  /**
   * Get redirect URI for user to configure in their Google Cloud Console
   */
  getRedirectUri() {
    return this.redirectUri;
  }

  /**
   * Generate authorization URL for OAuth2 flow
   * @param {string} userId - User ID initiating the auth
   * @param {string|string[]} requestedScopes - Scopes to request (or scope key like 'sheets', 'full')
   * @param {object} metadata - Additional metadata to store with the state
   * @param {object} userOAuthConfig - User's own OAuth credentials { clientId, clientSecret }
   * @returns {object} { authUrl, state }
   */
  generateAuthUrl(userId, requestedScopes = 'full', metadata = {}, userOAuthConfig = null) {
    // BYOO: Use user-provided credentials, or fall back to default
    const clientId = userOAuthConfig?.clientId || this.defaultClientId;
    const clientSecret = userOAuthConfig?.clientSecret || this.defaultClientSecret;

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials required. Please provide your Google Cloud OAuth Client ID and Secret.');
    }

    // Generate state token for CSRF protection
    const state = crypto.randomBytes(32).toString('hex');

    // Resolve scopes
    let scopes;
    if (typeof requestedScopes === 'string' && this.scopes[requestedScopes]) {
      scopes = this.scopes[requestedScopes];
    } else if (Array.isArray(requestedScopes)) {
      // Ensure base scopes are included even in custom arrays
      scopes = [...new Set([...requestedScopes, 'https://www.googleapis.com/auth/userinfo.email', 'https://www.googleapis.com/auth/userinfo.profile'])];
    } else {
      scopes = this.scopes.full;
    }

    // Store state with metadata (expires in 10 minutes)
    // Include user's OAuth config for the callback
    this.pendingStates.set(state, {
      userId,
      scopes,
      metadata,
      userOAuthConfig: userOAuthConfig ? { clientId, clientSecret } : null,
      createdAt: Date.now(),
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    // Clean up expired states
    this.cleanupExpiredStates();

    // Build authorization URL
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: scopes.join(' '),
      state,
      access_type: 'offline', // Request refresh token
      prompt: 'consent', // Force consent to get refresh token
    });

    const authUrl = `${this.authUrl}?${params.toString()}`;

    this.logger.log('Generated Google OAuth URL', { userId, scopeCount: scopes.length, byoo: !!userOAuthConfig });

    return { authUrl, state };
  }

  /**
   * Exchange authorization code for tokens
   * @param {string} code - Authorization code from Google
   * @param {string} state - State token for verification
   * @returns {object} Token data with user info
   */
  async exchangeCodeForTokens(code, state) {
    // Verify state token
    const stateData = this.pendingStates.get(state);
    if (!stateData) {
      throw new Error('Invalid or expired state token');
    }

    if (Date.now() > stateData.expiresAt) {
      this.pendingStates.delete(state);
      throw new Error('State token expired');
    }

    // Remove used state
    this.pendingStates.delete(state);

    // BYOO: Use user-provided credentials from state, or fall back to default
    const clientId = stateData.userOAuthConfig?.clientId || this.defaultClientId;
    const clientSecret = stateData.userOAuthConfig?.clientSecret || this.defaultClientSecret;

    if (!clientId || !clientSecret) {
      throw new Error('OAuth credentials not found');
    }

    const fetch = (await import('node-fetch')).default;

    // Exchange code for tokens
    const tokenResponse = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      this.logger.error('Token exchange failed', {
        error: tokenData.error,
        description: tokenData.error_description,
        status: tokenResponse.status
      });
      throw new Error(tokenData.error_description || 'Failed to exchange code for tokens');
    }

    // Get user info
    const userInfo = await this.getUserInfo(tokenData.access_token);

    this.logger.log('Successfully exchanged code for tokens', {
      userId: stateData.userId,
      email: userInfo.email,
      byoo: !!stateData.userOAuthConfig,
    });

    // DIAGNOSTIC: Log what scopes were requested vs granted
    console.log('\n=== OAUTH SCOPE DIAGNOSTIC ===');
    console.log('Requested scopes:', stateData.scopes?.join(', '));
    console.log('Granted scopes:', tokenData.scope);
    console.log('==============================\n');

    return {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
      expiresAt: Date.now() + (tokenData.expires_in * 1000),
      tokenType: tokenData.token_type,
      scope: tokenData.scope,
      userInfo,
      userId: stateData.userId,
      metadata: stateData.metadata,
      // Store user's OAuth config for future token refreshes
      userOAuthConfig: stateData.userOAuthConfig,
    };
  }

  /**
   * Refresh an access token using refresh token
   * @param {string} refreshToken - Refresh token
   * @param {object} userOAuthConfig - User's OAuth credentials { clientId, clientSecret }
   * @returns {object} New token data
   */
  async refreshAccessToken(refreshToken, userOAuthConfig = null) {
    // BYOO: Use user-provided credentials, or fall back to default
    const clientId = userOAuthConfig?.clientId || this.defaultClientId;
    const clientSecret = userOAuthConfig?.clientSecret || this.defaultClientSecret;

    if (!clientId || !clientSecret) {
      throw new Error('OAuth credentials required for token refresh');
    }

    const fetch = (await import('node-fetch')).default;

    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      this.logger.error('Token refresh failed', data);
      throw new Error(data.error_description || 'Failed to refresh token');
    }

    this.logger.log('Successfully refreshed access token');

    return {
      accessToken: data.access_token,
      expiresIn: data.expires_in,
      expiresAt: Date.now() + (data.expires_in * 1000),
      tokenType: data.token_type,
      scope: data.scope,
    };
  }

  /**
   * Get user info from Google
   * @param {string} accessToken - Valid access token
   * @returns {object} User info
   */
  async getUserInfo(accessToken) {
    const fetch = (await import('node-fetch')).default;

    const response = await fetch(this.userInfoUrl, {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error('Failed to get user info', {
        status: response.status,
        statusText: response.statusText,
        body: errorText
      });
      throw new Error(`Failed to get user info: ${response.status} ${response.statusText}`);
    }

    const userInfo = await response.json();

    this.logger.log('Fetched Google user info', {
      email: userInfo.email,
      id: userInfo.id,
      verified_email: userInfo.verified_email,
      name: userInfo.name
    });

    return userInfo;
  }

  /**
   * Revoke a token (access or refresh)
   * @param {string} token - Token to revoke
   */
  async revokeToken(token) {
    const fetch = (await import('node-fetch')).default;

    const response = await fetch(`https://oauth2.googleapis.com/revoke?token=${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    if (!response.ok) {
      this.logger.warn('Token revocation may have failed');
    }

    this.logger.log('Token revoked');
  }

  /**
   * Validate an access token
   * @param {string} accessToken - Token to validate
   * @returns {object} Token info or null if invalid
   */
  async validateToken(accessToken) {
    const fetch = (await import('node-fetch')).default;

    try {
      const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${accessToken}`);

      if (!response.ok) {
        return null;
      }

      return await response.json();
    } catch (error) {
      return null;
    }
  }

  /**
   * Get a valid access token, refreshing if necessary
   * @param {object} credentials - Stored credentials with accessToken, refreshToken, expiresAt, userOAuthConfig
   * @returns {object} Valid credentials (possibly refreshed)
   */
  async getValidAccessToken(credentials) {
    const { accessToken, refreshToken, expiresAt, userOAuthConfig } = credentials;

    // Check if token is still valid (with 5 minute buffer)
    if (expiresAt && Date.now() < expiresAt - 5 * 60 * 1000) {
      return credentials;
    }

    // Token expired or expiring soon, refresh it
    if (!refreshToken) {
      throw new Error('Access token expired and no refresh token available');
    }

    this.logger.log('Access token expired, refreshing...');

    // BYOO: Pass user's OAuth config for refresh
    const newTokens = await this.refreshAccessToken(refreshToken, userOAuthConfig);

    return {
      ...credentials,
      accessToken: newTokens.accessToken,
      expiresAt: newTokens.expiresAt,
      expiresIn: newTokens.expiresIn,
    };
  }

  /**
   * Clean up expired state tokens
   */
  cleanupExpiredStates() {
    const now = Date.now();
    for (const [state, data] of this.pendingStates.entries()) {
      if (now > data.expiresAt) {
        this.pendingStates.delete(state);
      }
    }
  }

  /**
   * Get available scopes info
   */
  getAvailableScopes() {
    return {
      sheets: {
        name: 'Google Sheets',
        description: 'Read and write spreadsheets',
        scopes: this.scopes.sheets,
      },
      gmail: {
        name: 'Gmail',
        description: 'Read, send, and manage emails',
        scopes: this.scopes.gmail,
      },
      drive: {
        name: 'Google Drive',
        description: 'Access and manage files',
        scopes: this.scopes.drive,
      },
      calendar: {
        name: 'Google Calendar',
        description: 'Read and manage calendar events',
        scopes: this.scopes.calendar,
      },
      full: {
        name: 'Full Google Workspace',
        description: 'Access all Google Workspace services',
        scopes: this.scopes.full,
      },
    };
  }
}

// Export singleton instance
module.exports = new GoogleOAuthService();
