/**
 * Google API Helper
 * Provides authenticated API calls with automatic token refresh
 */

const googleOAuth = require('./GoogleOAuthService');
const CredentialService = require('./CredentialService');
const { SecureLogger } = require('../utils/securityUtils');

class GoogleApiHelper {
  constructor() {
    this.logger = new SecureLogger('GoogleApiHelper');
  }

  /**
   * Make an authenticated Google API request with automatic token refresh
   * @param {string} url - API URL
   * @param {string} method - HTTP method
   * @param {object} credentials - Credential data from context
   * @param {object} body - Request body (optional)
   * @param {object} options - Additional options
   * @returns {Promise<object>} API response
   */
  async makeRequest(url, method, credentials, body = null, options = {}) {
    const fetch = (await import('node-fetch')).default;

    // Ensure we have a valid access token
    let accessToken = credentials.accessToken;

    // Check if token needs refresh
    if (credentials.expiresAt && Date.now() > credentials.expiresAt - 5 * 60 * 1000) {
      if (credentials.refreshToken) {
        this.logger.log('Access token expired, refreshing...');
        try {
          // BYOO: Use stored user OAuth config for refresh
          const newTokens = await googleOAuth.refreshAccessToken(
            credentials.refreshToken,
            credentials.userOAuthConfig,
          );
          accessToken = newTokens.accessToken;

          // Update stored credential if we have the credential ID
          if (credentials._credentialId && credentials._userId) {
            try {
              await CredentialService.updateCredential(
                credentials._credentialId,
                credentials._userId,
                {
                  data: {
                    ...credentials,
                    accessToken: newTokens.accessToken,
                    expiresAt: newTokens.expiresAt,
                  },
                },
              );
              this.logger.log('Credential updated in database after token refresh');
            } catch (updateError) {
              this.logger.warn('Failed to update credential in database', updateError);
              // Don't throw - the token refresh worked, just the DB update failed
            }
          } else {
            this.logger.warn('Cannot persist refreshed token - credential ID or user ID missing');
          }
        } catch (refreshError) {
          this.logger.error('Token refresh failed', refreshError);
          throw new Error('Google authentication expired. Please reconnect your Google account.');
        }
      } else {
        throw new Error('Google access token expired and no refresh token available.');
      }
    }

    // Make the request
    const requestOptions = {
      method,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    };

    if (body && method !== 'GET' && method !== 'HEAD') {
      requestOptions.body = JSON.stringify(body);
    }

    const response = await fetch(url, requestOptions);

    // Handle 401 - try refresh once
    if (response.status === 401 && credentials.refreshToken) {
      this.logger.log('Got 401, attempting token refresh...');

      try {
        // BYOO: Use stored user OAuth config for refresh
        const newTokens = await googleOAuth.refreshAccessToken(
          credentials.refreshToken,
          credentials.userOAuthConfig,
        );

        // Update credential in database if possible
        if (credentials._credentialId && credentials._userId) {
          try {
            await CredentialService.updateCredential(
              credentials._credentialId,
              credentials._userId,
              {
                data: {
                  ...credentials,
                  accessToken: newTokens.accessToken,
                  expiresAt: newTokens.expiresAt,
                },
              },
            );
            this.logger.log('Credential updated in database after 401 retry');
          } catch (updateError) {
            this.logger.warn('Failed to update credential in database during 401 retry', updateError);
          }
        }

        // Retry with new token
        requestOptions.headers['Authorization'] = `Bearer ${newTokens.accessToken}`;
        const retryResponse = await fetch(url, requestOptions);

        if (!retryResponse.ok) {
          const errorData = await retryResponse.json().catch(() => ({}));
          throw new Error(errorData.error?.message || `Google API error: ${retryResponse.status}`);
        }

        if (retryResponse.status === 204) return {};
        return await retryResponse.json();
      } catch (refreshError) {
        throw new Error('Google authentication failed. Please reconnect your Google account.');
      }
    }

    // Handle rate limiting (429)
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After') || '60';
      throw new Error(`Google API rate limit exceeded. Please wait ${retryAfter} seconds and try again. Consider reducing request frequency.`);
    }

    // Handle other errors (including 403)
    if (!response.ok) {
      let errorMessage = `Google API error: ${response.status}`;
      try {
        const errorData = await response.json();
        const details = errorData.error?.errors ? JSON.stringify(errorData.error.errors) : '';
        errorMessage = errorData.error?.message || errorMessage;
        if (details) errorMessage += ` | Details: ${details}`;
      } catch (e) {
        // Response wasn't JSON
      }

      if (response.status === 403 && errorMessage.includes('quota')) {
        errorMessage = 'Google API quota exceeded. Please check your quota limits in Google Cloud Console or try again later. (' + errorMessage + ')';
      }

      throw new Error(errorMessage);
    }

    // Return response
    if (response.status === 204) return {};
    return await response.json();
  }

  /**
   * Make a multipart upload request (for Drive uploads)
   */
  async makeMultipartRequest(url, credentials, metadata, fileContent, mimeType) {
    const fetch = (await import('node-fetch')).default;
    const FormData = (await import('form-data')).default;

    let accessToken = credentials.accessToken;

    // Check token expiry
    if (credentials.expiresAt && Date.now() > credentials.expiresAt - 5 * 60 * 1000) {
      if (credentials.refreshToken) {
        // BYOO: Use stored user OAuth config for refresh
        const newTokens = await googleOAuth.refreshAccessToken(
          credentials.refreshToken,
          credentials.userOAuthConfig,
        );
        accessToken = newTokens.accessToken;
      }
    }

    const form = new FormData();
    form.append('metadata', JSON.stringify(metadata), { contentType: 'application/json' });
    form.append('file', Buffer.isBuffer(fileContent) ? fileContent : Buffer.from(fileContent), {
      filename: metadata.name,
      contentType: mimeType,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        ...form.getHeaders(),
      },
      body: form,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `Upload failed: ${response.status}`);
    }

    return await response.json();
  }

  /**
   * Download a file from Google Drive
   */
  async downloadFile(url, credentials) {
    const fetch = (await import('node-fetch')).default;

    let accessToken = credentials.accessToken;

    if (credentials.expiresAt && Date.now() > credentials.expiresAt - 5 * 60 * 1000) {
      if (credentials.refreshToken) {
        // BYOO: Use stored user OAuth config for refresh
        const newTokens = await googleOAuth.refreshAccessToken(
          credentials.refreshToken,
          credentials.userOAuthConfig,
        );
        accessToken = newTokens.accessToken;
      }
    }

    const response = await fetch(url, {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }

    return await response.buffer();
  }
}

module.exports = new GoogleApiHelper();
