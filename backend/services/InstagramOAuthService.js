/**
 * Instagram OAuth2 Service
 * Handles OAuth2 authentication flow for Instagram Basic Display / Graph APIs
 */

const crypto = require('crypto');
const { SecureLogger } = require('../utils/securityUtils');

class InstagramOAuthService {
    constructor() {
        this.logger = new SecureLogger('InstagramOAuthService');

        // Default OAuth2 configuration
        this.defaultClientId = process.env.INSTAGRAM_CLIENT_ID;
        this.defaultClientSecret = process.env.INSTAGRAM_CLIENT_SECRET;
        this.redirectUri = process.env.INSTAGRAM_REDIRECT_URI ||
            `${process.env.API_BASE_URL || 'http://localhost:4000'}/api/oauth/instagram/callback`;

        // Instagram/Facebook OAuth2 endpoints
        this.authUrl = 'https://www.facebook.com/v18.0/dialog/oauth';
        this.tokenUrl = 'https://graph.facebook.com/v18.0/oauth/access_token';
        this.longLivedTokenUrl = 'https://graph.facebook.com/v18.0/oauth/access_token';
        this.userInfoUrl = 'https://graph.facebook.com/v18.0/me';

        // Scopes for different Instagram services
        this.scopes = {
            basic: ['instagram_basic', 'pages_show_list', 'pages_read_engagement'],
            publish: ['instagram_basic', 'instagram_content_publish', 'pages_show_list', 'pages_read_engagement'],
            manage: ['instagram_basic', 'instagram_manage_comments', 'instagram_manage_insights', 'pages_show_list', 'pages_read_engagement'],
            full: [
                'instagram_basic',
                'instagram_content_publish',
                'instagram_manage_comments',
                'instagram_manage_insights',
                'pages_show_list',
                'pages_read_engagement',
                'business_management'
            ],
        };

        // State tokens for CSRF protection
        this.pendingStates = new Map();
    }

    isConfigured() {
        return !!(this.defaultClientId && this.defaultClientSecret);
    }

    getRedirectUri() {
        return this.redirectUri;
    }

    generateAuthUrl(userId, requestedScopes = 'full', metadata = {}, userOAuthConfig = null) {
        const clientId = userOAuthConfig?.clientId || this.defaultClientId;
        const clientSecret = userOAuthConfig?.clientSecret || this.defaultClientSecret;

        if (!clientId || !clientSecret) {
            throw new Error('Instagram OAuth credentials required. Please provide your Facebook App ID and App Secret.');
        }

        const state = crypto.randomBytes(32).toString('hex');
        const scopes = this.scopes[requestedScopes] || this.scopes.full;

        this.pendingStates.set(state, {
            userId,
            scopes,
            metadata,
            userOAuthConfig: userOAuthConfig ? { clientId, clientSecret } : null,
            createdAt: Date.now(),
            expiresAt: Date.now() + 10 * 60 * 1000,
        });

        this.cleanupExpiredStates();

        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: this.redirectUri,
            scope: scopes.join(','),
            response_type: 'code',
            state,
        });

        const authUrl = `${this.authUrl}?${params.toString()}`;

        this.logger.log('Generated Instagram OAuth URL', { userId, scopeCount: scopes.length, byoo: !!userOAuthConfig });

        return { authUrl, state };
    }

    async exchangeCodeForTokens(code, state) {
        const stateData = this.pendingStates.get(state);
        if (!stateData) {
            throw new Error('Invalid or expired state token');
        }

        if (Date.now() > stateData.expiresAt) {
            this.pendingStates.delete(state);
            throw new Error('State token expired');
        }

        this.pendingStates.delete(state);

        const clientId = stateData.userOAuthConfig?.clientId || this.defaultClientId;
        const clientSecret = stateData.userOAuthConfig?.clientSecret || this.defaultClientSecret;

        if (!clientId || !clientSecret) {
            throw new Error('OAuth credentials not found');
        }

        const fetch = (await import('node-fetch')).default;

        // Exchange code for short-lived token
        const tokenResponse = await fetch(this.tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                code,
                redirect_uri: this.redirectUri,
            }),
        });

        const shortTokenData = await tokenResponse.json();

        if (!tokenResponse.ok) {
            this.logger.error('Short token exchange failed', shortTokenData);
            throw new Error(shortTokenData.error?.message || 'Failed to exchange code for tokens');
        }

        // Exchange short-lived token for long-lived token
        const longTokenResponse = await fetch(`${this.longLivedTokenUrl}?grant_type=fb_exchange_token&client_id=${clientId}&client_secret=${clientSecret}&fb_exchange_token=${shortTokenData.access_token}`);
        const longTokenData = await longTokenResponse.json();

        if (!longTokenResponse.ok) {
            this.logger.error('Long token exchange failed', longTokenData);
            throw new Error(longTokenData.error?.message || 'Failed to get long-lived token');
        }

        const accessToken = longTokenData.access_token;

        // Get user info and connected Instagram accounts
        const userInfo = await this.getUserInfo(accessToken);

        this.logger.log('Successfully exchanged code for Instagram tokens', {
            userId: stateData.userId,
            instagramAccounts: userInfo.instagramAccounts?.length || 0,
            byoo: !!stateData.userOAuthConfig,
        });

        // Facebook long lived tokens typically expire in 60 days
        const expiresIn = longTokenData.expires_in || (60 * 24 * 60 * 60);

        return {
            accessToken: accessToken,
            refreshToken: null, // Facebook Graph API uses long-lived tokens instead of refresh tokens
            expiresIn: expiresIn,
            expiresAt: Date.now() + (expiresIn * 1000),
            tokenType: longTokenData.token_type || 'bearer',
            scope: stateData.scopes.join(','),
            userInfo,
            userId: stateData.userId,
            metadata: stateData.metadata,
            userOAuthConfig: stateData.userOAuthConfig,
        };
    }

    async getUserInfo(accessToken) {
        const fetch = (await import('node-fetch')).default;

        // First get Facebook user identity
        const meResponse = await fetch(`${this.userInfoUrl}?fields=id,name,email&access_token=${accessToken}`);
        if (!meResponse.ok) {
            throw new Error(`Failed to get FB user info: ${meResponse.statusText}`);
        }
        const fbUser = await meResponse.json();

        // Then find connected Instagram business accounts
        const pagesResponse = await fetch(`${this.userInfoUrl}/accounts?fields=instagram_business_account{id,username,name,profile_picture_url}&access_token=${accessToken}`);
        const pagesData = await pagesResponse.ok ? await pagesResponse.json() : { data: [] };

        const instagramAccounts = [];
        if (pagesData.data) {
            for (const page of pagesData.data) {
                if (page.instagram_business_account) {
                    instagramAccounts.push(page.instagram_business_account);
                }
            }
        }

        return {
            ...fbUser,
            instagramAccounts,
            primaryInstagramId: instagramAccounts.length > 0 ? instagramAccounts[0].id : null,
            primaryInstagramUsername: instagramAccounts.length > 0 ? instagramAccounts[0].username : null,
            primaryInstagramName: instagramAccounts.length > 0 ? instagramAccounts[0].name : null,
            primaryInstagramPicture: instagramAccounts.length > 0 ? instagramAccounts[0].profile_picture_url : null,
        };
    }

    async validateToken(accessToken) {
        const fetch = (await import('node-fetch')).default;

        try {
            const response = await fetch(`https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${accessToken}`);

            if (!response.ok) {
                return null;
            }

            const data = await response.json();
            return data.data;
        } catch (error) {
            return null;
        }
    }

    // Facebook doesn't use standard refresh mechanism; you just pass the long-lived token again when it's near expiration
    async refreshAccessToken(accessToken, userOAuthConfig = null) {
        const clientId = userOAuthConfig?.clientId || this.defaultClientId;
        const clientSecret = userOAuthConfig?.clientSecret || this.defaultClientSecret;

        if (!clientId || !clientSecret) {
            throw new Error('OAuth credentials required for token refresh');
        }

        const fetch = (await import('node-fetch')).default;
        const response = await fetch(`${this.longLivedTokenUrl}?grant_type=fb_exchange_token&client_id=${clientId}&client_secret=${clientSecret}&fb_exchange_token=${accessToken}`);

        const data = await response.json();

        if (!response.ok) {
            this.logger.error('Token refresh failed', data);
            throw new Error(data.error?.message || 'Failed to refresh token');
        }

        return {
            accessToken: data.access_token,
            expiresIn: data.expires_in || (60 * 24 * 60 * 60),
            expiresAt: Date.now() + ((data.expires_in || (60 * 24 * 60 * 60)) * 1000),
        };
    }

    cleanupExpiredStates() {
        const now = Date.now();
        for (const [state, data] of this.pendingStates.entries()) {
            if (now > data.expiresAt) {
                this.pendingStates.delete(state);
            }
        }
    }

    getAvailableScopes() {
        return {
            basic: {
                name: 'Basic Instagram Profile',
                description: 'Read basic profile info and media',
                scopes: this.scopes.basic,
            },
            publish: {
                name: 'Publishing',
                description: 'Publish photos and videos',
                scopes: this.scopes.publish,
            },
            manage: {
                name: 'Management',
                description: 'Manage comments and view insights',
                scopes: this.scopes.manage,
            },
            full: {
                name: 'Full Instagram Access',
                description: 'Publish content, manage comments, view insights',
                scopes: this.scopes.full,
            },
        };
    }
}

module.exports = new InstagramOAuthService();
