/**
 * Instagram Node - Enhanced
 * Full Instagram Graph API integration with support for:
 * - Profile: Get user profile, business account info
 * - Media: Get media, publish photos/videos/carousels/reels
 * - Insights: Get account and media insights
 * - Comments: Get, create, delete comments
 * - Hashtags: Search hashtags, get recent media
 */

const HttpRequestNode = require('./HttpRequestNode');

class InstagramNode extends HttpRequestNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
        this.apiVersion = 'v18.0';
        this.baseUrl = 'https://graph.facebook.com';
    }

    getNodeMetadata() {
        return {
            ...super.getNodeMetadata(),
            name: 'Instagram',
            description: 'Instagram Graph API - Posts, Stories, Reels, Insights',
            icon: 'instagram',
            color: '#E1306C',
            category: 'social',
            // Schema is maintained in the frontend (src/schemas/nodes/instagram.js)
            // But we can define a simplified one here for backend reference
            configSchema: {
                resource: { type: 'select', label: 'Resource', default: 'media' },
                mediaOperation: { type: 'select', label: 'Media Operation', default: 'getAll' },
                storyOperation: { type: 'select', label: 'Story Operation', default: 'getAll' },
                commentOperation: { type: 'select', label: 'Comment Operation', default: 'getAll' },
                userOperation: { type: 'select', label: 'User Operation', default: 'getProfile' },
                hashtagOperation: { type: 'select', label: 'Hashtag Operation', default: 'search' },
                insightsOperation: { type: 'select', label: 'Insights Operation', default: 'getAccountInsights' },
                accountId: { type: 'string', label: 'Account ID', default: 'me' },
            },
        };
    }

    async performExecution(inputs, context) {
        const credentials = context.getNodeCredentials(this.id);

        if (!credentials?.data?.accessToken && !credentials?.data?.token) {
            throw new Error('Instagram credentials required (Access Token)');
        }

        const accessToken = credentials.data.accessToken || credentials.data.token;
        // Resolve account ID: use the specific one from credentials if 'me' is passed
        let configuredAccountId = this.config.accountId || 'me';
        if (configuredAccountId === 'me' && credentials.data.primaryAccountId) {
            configuredAccountId = credentials.data.primaryAccountId;
        }

        const items = this.normalizeInputItems(inputs);
        const results = [];

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            try {
                const result = await this.executeOperation(item, configuredAccountId, accessToken);
                results.push({ json: result, pairedItem: { item: i } });
            } catch (error) {
                if (this.continueOnFail) {
                    results.push({ json: { error: error.message }, pairedItem: { item: i } });
                } else {
                    throw error;
                }
            }
        }

        return { success: results };
    }

    async executeOperation(item, configuredAccountId, accessToken) {
        let accountId = await this.resolveExpression(configuredAccountId, item);

        // Use primaryAccountId from OAuth data if literal "me"
        if (accountId === 'me' && accountId === this.config.accountId) {
            throw new Error('Could not resolve Instagram Account ID. Please verify your connected account.');
        }

        const resource = this.config.resource || 'media';

        // Evaluate based on resource and operation
        switch (resource) {
            case 'media':
                const mediaOp = this.config.mediaOperation || 'getAll';
                switch (mediaOp) {
                    case 'publish':
                        if (this.config.mediaType === 'VIDEO' || this.config.mediaType === 'REELS') {
                            return this.publishVideo(accountId, item, accessToken);
                        }
                        return this.publishPhoto(accountId, item, accessToken);
                    case 'publishCarousel': return this.publishCarousel(accountId, item, accessToken);
                    case 'publishReel': return this.publishVideo(accountId, item, accessToken);
                    case 'get': return this.getMediaDetails(await this.resolveExpression(this.config.mediaId, item), accessToken);
                    case 'getAll': return this.getUserMedia(accountId, accessToken);
                    case 'getInsights': return this.getMediaInsights(await this.resolveExpression(this.config.mediaId, item), accessToken);
                    default: throw new Error(`Unknown media operation: ${mediaOp}`);
                }
            case 'story': {
                const storyOp = this.config.storyOperation || 'getAll';
                switch (storyOp) {
                    case 'getAll': return this.getStories(configuredAccountId, accessToken);
                    case 'get': return this.getMediaDetails(
                        await this.resolveExpression(this.config.mediaId, item), accessToken
                    );
                    case 'getInsights': return this.getMediaInsights(
                        await this.resolveExpression(this.config.mediaId, item), accessToken
                    );
                    default: throw new Error(`Unknown story operation: ${storyOp}`);
                }
            }
            case 'comment':
                const commentOp = this.config.commentOperation || 'getAll';
                switch (commentOp) {
                    case 'getAll': return this.getComments(await this.resolveExpression(this.config.mediaId, item), accessToken);
                    case 'create': return this.createComment(await this.resolveExpression(this.config.mediaId, item), item, accessToken);
                    case 'delete': return this.deleteComment(await this.resolveExpression(this.config.commentId, item), accessToken);
                    case 'reply': return this.createComment(await this.resolveExpression(this.config.commentId, item), item, accessToken); // Replies hit /comments/ on the parent comment ID
                    default: throw new Error(`Unknown comment operation: ${commentOp}`);
                }
            case 'user':
                const userOp = this.config.userOperation || 'getProfile';
                switch (userOp) {
                    case 'getProfile': return this.getBusinessAccount(accessToken);
                    default: throw new Error(`Unknown user operation: ${userOp}`);
                }
            case 'hashtag':
                const hashtagOp = this.config.hashtagOperation || 'search';
                switch (hashtagOp) {
                    case 'search': return this.searchHashtag(accountId, item, accessToken);
                    case 'getRecentMedia': return this.getHashtagMedia(accountId, item, accessToken);
                    case 'getTopMedia': return this.getHashtagMedia(accountId, item, accessToken); // Standard endpoint doesn't separate top/recent cleanly in basic
                    default: throw new Error(`Unknown hashtag operation: ${hashtagOp}`);
                }
            case 'insights':
                const insightsOp = this.config.insightsOperation || 'getAccountInsights';
                switch (insightsOp) {
                    case 'getAccountInsights': return this.getAccountInsights(accountId, accessToken);
                    default: throw new Error(`Unknown insights operation: ${insightsOp}`);
                }
            default:
                throw new Error(`Unknown resource: ${resource}`);
        }
    }

    async apiRequest(method, endpoint, params = {}, accessToken) {
        const url = new URL(`${this.baseUrl}/${this.apiVersion}${endpoint}`);
        url.searchParams.append('access_token', accessToken);

        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                url.searchParams.append(key, String(value));
            }
        });

        const response = await this.makeRequest({ method, url: url.toString() });
        return this.processResponse(response, 0);
    }

    async getUserProfile(accessToken) {
        const result = await this.apiRequest('GET', '/me/accounts', {
            fields: 'id,name,instagram_business_account{id,username,profile_picture_url,followers_count,follows_count,media_count,biography,website}',
        }, accessToken);
        return result.data;
    }

    async getBusinessAccount(accessToken) {
        const result = await this.apiRequest('GET', '/me/accounts', {
            fields: 'instagram_business_account{id,username,name,profile_picture_url,followers_count,follows_count,media_count}',
        }, accessToken);
        return result.data;
    }

    async getStories(accountId, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const result = await this.apiRequest('GET', `/${accountId}/stories`, {
            fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp',
        }, accessToken);
        return result.data || [];
    }

    async getUserMedia(accountId, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const limit = this.config.limit || 25;
        const result = await this.apiRequest('GET', `/${accountId}/media`, {
            fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
            limit,
        }, accessToken);
        return result.data;
    }

    async getMediaDetails(mediaId, accessToken) {
        if (!mediaId) throw new Error('Media ID required');
        const result = await this.apiRequest('GET', `/${mediaId}`, {
            fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count,children{id,media_type,media_url}',
        }, accessToken);
        return result.data;
    }

    async publishPhoto(accountId, item, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const imageUrl = await this.resolveExpression(this.config.imageUrl, item);
        const caption = await this.resolveExpression(this.config.caption || '', item);
        if (!imageUrl) throw new Error('Image URL required');

        // Step 1: Create container
        const container = await this.apiRequest('POST', `/${accountId}/media`, {
            image_url: imageUrl,
            caption,
        }, accessToken);

        // Step 2: Publish
        const published = await this.apiRequest('POST', `/${accountId}/media_publish`, {
            creation_id: container.data.id,
        }, accessToken);

        return { containerId: container.data.id, mediaId: published.data.id, status: 'published' };
    }

    async publishVideo(accountId, item, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const videoUrl = await this.resolveExpression(this.config.videoUrl, item);
        const caption = await this.resolveExpression(this.config.caption || '', item);
        const mediaType = this.config.mediaType || 'REELS';
        if (!videoUrl) throw new Error('Video URL required');

        // Create container
        const container = await this.apiRequest('POST', `/${accountId}/media`, {
            video_url: videoUrl,
            caption,
            media_type: mediaType,
        }, accessToken);

        // Wait for processing and publish
        return { containerId: container.data.id, status: 'processing', note: 'Video is processing. Poll status before publishing.' };
    }

    async publishCarousel(accountId, item, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const caption = await this.resolveExpression(this.config.caption || '', item);
        let carouselItems = this.config.carouselItems;

        try {
            carouselItems = typeof carouselItems === 'string' ? JSON.parse(carouselItems) : carouselItems;
        } catch (e) {
            throw new Error('Invalid carousel items JSON');
        }

        if (!Array.isArray(carouselItems) || carouselItems.length < 2) {
            throw new Error('Carousel requires at least 2 items');
        }

        // Create child containers
        const childIds = [];
        for (const ci of carouselItems) {
            const params = ci.type === 'VIDEO'
                ? { video_url: ci.url, is_carousel_item: true }
                : { image_url: ci.url, is_carousel_item: true };

            const child = await this.apiRequest('POST', `/${accountId}/media`, params, accessToken);
            childIds.push(child.data.id);
        }

        // Create carousel container
        const container = await this.apiRequest('POST', `/${accountId}/media`, {
            media_type: 'CAROUSEL',
            caption,
            children: childIds.join(','),
        }, accessToken);

        return { containerId: container.data.id, childIds, status: 'created' };
    }

    async getAccountInsights(accountId, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const metrics = this.config.insightMetrics || 'impressions,reach,profile_views';
        const period = this.config.period || 'day';

        const result = await this.apiRequest('GET', `/${accountId}/insights`, {
            metric: metrics,
            period,
        }, accessToken);
        return result.data;
    }

    async getMediaInsights(mediaId, accessToken) {
        if (!mediaId) throw new Error('Media ID required');
        const metrics = this.config.insightMetrics || 'impressions,reach,engagement,saved';

        const result = await this.apiRequest('GET', `/${mediaId}/insights`, {
            metric: metrics,
        }, accessToken);
        return result.data;
    }

    async getComments(mediaId, accessToken) {
        if (!mediaId) throw new Error('Media ID required');
        const result = await this.apiRequest('GET', `/${mediaId}/comments`, {
            fields: 'id,text,timestamp,username,like_count,replies{id,text,timestamp,username}',
        }, accessToken);
        return result.data;
    }

    async createComment(mediaId, item, accessToken) {
        if (!mediaId) throw new Error('Media ID required');
        const text = await this.resolveExpression(this.config.commentText, item);
        if (!text) throw new Error('Comment text required');

        const result = await this.apiRequest('POST', `/${mediaId}/comments`, { message: text }, accessToken);
        return result.data;
    }

    async deleteComment(commentId, accessToken) {
        if (!commentId) throw new Error('Comment ID required');
        await this.apiRequest('DELETE', `/${commentId}`, {}, accessToken);
        return { deleted: true, commentId };
    }

    async searchHashtag(accountId, item, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const hashtag = await this.resolveExpression(this.config.hashtag, item);
        if (!hashtag) throw new Error('Hashtag required');

        const result = await this.apiRequest('GET', '/ig_hashtag_search', {
            user_id: accountId,
            q: hashtag.replace('#', ''),
        }, accessToken);
        return result.data;
    }

    async getHashtagMedia(accountId, item, accessToken) {
        if (!accountId) throw new Error('Account ID required');
        const hashtagId = await this.resolveExpression(this.config.hashtagId, item);
        if (!hashtagId) throw new Error('Hashtag ID required');

        const result = await this.apiRequest('GET', `/${hashtagId}/recent_media`, {
            user_id: accountId,
            fields: 'id,caption,media_type,permalink,timestamp',
        }, accessToken);
        return result.data;
    }

    validateConfig(config) {
        const validOps = ['getUserProfile', 'getBusinessAccount', 'getUserMedia', 'getMediaDetails',
            'publishPhoto', 'publishVideo', 'publishCarousel', 'getAccountInsights', 'getMediaInsights',
            'getComments', 'createComment', 'deleteComment', 'searchHashtag', 'getHashtagMedia'];

        if (config.operation && !validOps.includes(config.operation)) {
            throw new Error(`Invalid operation: ${config.operation}`);
        }

        if (config.caption && config.caption.length > 2200) {
            throw new Error('Caption cannot exceed 2200 characters');
        }

        return super.validateConfig(config);
    }
}

module.exports = InstagramNode;
