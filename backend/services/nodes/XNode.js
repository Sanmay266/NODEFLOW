/**
 * X (Twitter) Node
 * Interact with X/Twitter API v2
 */

const ActionNode = require('../ActionNode');
const https = require('https');
const crypto = require('crypto');

class XNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'postTweet';
    this.tweetText = config.tweetText || '';
    this.tweetId = config.tweetId || '';
    this.userId = config.userId || '';
    this.username = config.username || '';
    this.query = config.query || '';
    this.maxResults = config.maxResults || 10;
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);

    const credentials = context.getNodeCredentials?.(this.id);
    const bearerToken = credentials?.data?.bearerToken || this.config.bearerToken;
    const apiKey = credentials?.data?.apiKey || this.config.apiKey;
    const apiSecret = credentials?.data?.apiSecret || this.config.apiSecret;
    const accessToken = credentials?.data?.accessToken || this.config.accessToken;
    const accessTokenSecret = credentials?.data?.accessTokenSecret || this.config.accessTokenSecret;

    if (!bearerToken && !apiKey) {
      throw this.createStructuredError(
        'MISSING_CREDENTIALS',
        'X/Twitter API credentials are required (Bearer Token or OAuth 1.0a)',
        'X/Twitter API credentials are missing. Please configure either a Bearer Token (for read operations) or OAuth 1.0a credentials (for write operations) in the node settings or credential manager.',
        false,
        { operation: this.operation }
      );
    }

    try {
      let result;

      switch (this.operation) {
        case 'postTweet':
          const text = this.processTemplate(this.tweetText || inputData.text || inputData.tweet, inputs, context);
          result = await this.postTweet(text, { apiKey, apiSecret, accessToken, accessTokenSecret });
          break;

        case 'getTweet':
          const tweetId = this.processTemplate(this.tweetId || inputData.tweetId, inputs, context);
          result = await this.getTweet(bearerToken, tweetId);
          break;

        case 'deleteTweet':
          const deleteId = this.processTemplate(this.tweetId || inputData.tweetId, inputs, context);
          result = await this.deleteTweet(deleteId, { apiKey, apiSecret, accessToken, accessTokenSecret });
          break;

        case 'searchTweets':
          const query = this.processTemplate(this.query || inputData.query, inputs, context);
          result = await this.searchTweets(bearerToken, query);
          break;

        case 'getUser':
          const username = this.processTemplate(this.username || inputData.username, inputs, context);
          result = await this.getUser(bearerToken, username);
          break;

        case 'getUserTweets':
          const userId = this.processTemplate(this.userId || inputData.userId, inputs, context);
          result = await this.getUserTweets(bearerToken, userId);
          break;

        case 'likeTweet':
          const likeId = this.processTemplate(this.tweetId || inputData.tweetId, inputs, context);
          const likeUserId = this.processTemplate(this.userId || inputData.userId, inputs, context);
          result = await this.likeTweet(likeId, likeUserId, { apiKey, apiSecret, accessToken, accessTokenSecret });
          break;

        case 'retweet':
          const retweetId = this.processTemplate(this.tweetId || inputData.tweetId, inputs, context);
          const retweetUserId = this.processTemplate(this.userId || inputData.userId, inputs, context);
          result = await this.retweet(retweetId, retweetUserId, { apiKey, apiSecret, accessToken, accessTokenSecret });
          break;

        default:
          throw this.createStructuredError(
            'UNSUPPORTED_OPERATION',
            `Unknown operation: ${this.operation}`,
            `The operation '${this.operation}' is not supported. Valid operations are: postTweet, getTweet, deleteTweet, searchTweets, getUser, getUserTweets, likeTweet, retweet`,
            false,
            { operation: this.operation }
          );
      }

      return {
        success: true,
        operation: this.operation,
        data: result,
      };
    } catch (error) {
      // If already a structured error, rethrow
      if (error.errorCode) {
        throw error;
      }
      
      // Convert to structured error
      throw this.createStructuredError(
        'TWITTER_API_ERROR',
        `X/Twitter API error: ${error.message}`,
        'Failed to execute X/Twitter operation. Check your credentials, rate limits, and input parameters.',
        true, // Retryable unless it's an auth error
        { 
          operation: this.operation,
          originalError: error.message 
        }
      );
    }
  }

  /**
   * Create a structured error with proper categorization
   */
  createStructuredError(errorCode, message, userMessage, retryable, debugInfo = {}) {
    const error = new Error(message);
    error.errorCode = errorCode;
    error.userMessage = userMessage;
    error.retryable = retryable;
    error.debugInfo = debugInfo;
    error.timestamp = new Date().toISOString();
    error.nodeId = this.id;
    error.nodeType = this.type;
    return error;
  }

  async makeRequest(bearerToken, method, path, body = null) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.twitter.com',
        path,
        method,
        headers: {
          'Authorization': `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (res.statusCode >= 400) {
              const errorMsg = json.errors?.[0]?.message || json.detail || `HTTP ${res.statusCode}`;
              const errorType = json.errors?.[0]?.type;
              const isRetryable = res.statusCode >= 500 || res.statusCode === 429;
              
              let errorCode = 'API_ERROR';
              let userMessage = `X/Twitter API error: ${errorMsg}`;
              
              if (res.statusCode === 401) {
                errorCode = 'AUTHENTICATION_FAILED';
                userMessage = 'Authentication failed. Check your Bearer Token or OAuth credentials.';
              } else if (res.statusCode === 403) {
                errorCode = 'ACCESS_FORBIDDEN';
                userMessage = 'Access forbidden. Your account may not have permission for this operation.';
              } else if (res.statusCode === 429) {
                errorCode = 'RATE_LIMIT_EXCEEDED';
                userMessage = 'Rate limit exceeded. X/Twitter has limits on API requests. Please wait before trying again.';
              } else if (res.statusCode === 404) {
                errorCode = 'NOT_FOUND';
                userMessage = 'Resource not found. Check your tweet ID, user ID, or username.';
              } else if (res.statusCode >= 500) {
                errorCode = 'SERVER_ERROR';
                userMessage = 'X/Twitter server error. This is temporary, please try again.';
              }
              
              reject(this.createStructuredError(
                errorCode,
                errorMsg,
                userMessage,
                isRetryable,
                { 
                  statusCode: res.statusCode,
                  errorType,
                  twitterError: json.errors?.[0]
                }
              ));
            } else {
              resolve(json);
            }
          } catch (e) {
            reject(this.createStructuredError(
              'INVALID_RESPONSE',
              'Invalid JSON response from X/Twitter API',
              'Received an invalid response from X/Twitter. This may be a temporary issue, please try again.',
              true,
              { parseError: e.message }
            ));
          }
        });
      });

      req.on('error', reject);
      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  generateOAuthHeader(method, url, params, oauth) {
    const oauthParams = {
      oauth_consumer_key: oauth.apiKey,
      oauth_nonce: crypto.randomBytes(16).toString('hex'),
      oauth_signature_method: 'HMAC-SHA1',
      oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
      oauth_token: oauth.accessToken,
      oauth_version: '1.0',
    };

    const allParams = { ...oauthParams, ...params };
    const sortedParams = Object.keys(allParams).sort().map(k => 
      `${encodeURIComponent(k)}=${encodeURIComponent(allParams[k])}`,
    ).join('&');

    const baseString = `${method}&${encodeURIComponent(url)}&${encodeURIComponent(sortedParams)}`;
    const signingKey = `${encodeURIComponent(oauth.apiSecret)}&${encodeURIComponent(oauth.accessTokenSecret)}`;
    const signature = crypto.createHmac('sha1', signingKey).update(baseString).digest('base64');

    oauthParams.oauth_signature = signature;

    return 'OAuth ' + Object.keys(oauthParams).sort().map(k =>
      `${encodeURIComponent(k)}="${encodeURIComponent(oauthParams[k])}"`,
    ).join(', ');
  }

  async makeOAuthRequest(method, path, body, oauth) {
    return new Promise((resolve, reject) => {
      const url = `https://api.twitter.com${path}`;
      const authHeader = this.generateOAuthHeader(method, url, {}, oauth);

      const options = {
        hostname: 'api.twitter.com',
        path,
        method,
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json',
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (res.statusCode >= 400) {
              const errorMsg = json.errors?.[0]?.message || json.detail || `HTTP ${res.statusCode}`;
              const errorType = json.errors?.[0]?.type;
              const isRetryable = res.statusCode >= 500 || res.statusCode === 429;
              
              let errorCode = 'API_ERROR';
              let userMessage = `X/Twitter API error: ${errorMsg}`;
              
              if (res.statusCode === 401) {
                errorCode = 'AUTHENTICATION_FAILED';
                userMessage = 'OAuth authentication failed. Check your API keys and access tokens.';
              } else if (res.statusCode === 403) {
                errorCode = 'ACCESS_FORBIDDEN';
                userMessage = 'Access forbidden. Your account may not have permission for this operation or the tweet may be protected.';
              } else if (res.statusCode === 429) {
                errorCode = 'RATE_LIMIT_EXCEEDED';
                userMessage = 'Rate limit exceeded. X/Twitter has limits on API requests. Please wait before trying again.';
              } else if (res.statusCode === 404) {
                errorCode = 'NOT_FOUND';
                userMessage = 'Resource not found. The tweet or user may have been deleted.';
              } else if (res.statusCode >= 500) {
                errorCode = 'SERVER_ERROR';
                userMessage = 'X/Twitter server error. This is temporary, please try again.';
              }
              
              reject(this.createStructuredError(
                errorCode,
                errorMsg,
                userMessage,
                isRetryable,
                { 
                  statusCode: res.statusCode,
                  errorType,
                  twitterError: json.errors?.[0]
                }
              ));
            } else {
              resolve(json);
            }
          } catch (e) {
            reject(this.createStructuredError(
              'INVALID_RESPONSE',
              'Invalid JSON response from X/Twitter API',
              'Received an invalid response from X/Twitter. This may be a temporary issue, please try again.',
              true,
              { parseError: e.message }
            ));
          }
        });
      });

      req.on('error', reject);
      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  async postTweet(text, oauth) {
    if (!text) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Tweet text is required',
        'Please provide text content for your tweet.',
        false,
        { operation: 'postTweet' }
      );
    }
    if (text.length > 280) {
      throw this.createStructuredError(
        'TWEET_TOO_LONG',
        'Tweet exceeds 280 characters',
        `Your tweet is ${text.length} characters long. Tweets must be 280 characters or less.`,
        false,
        { operation: 'postTweet', length: text.length, maxLength: 280 }
      );
    }
    return this.makeOAuthRequest('POST', '/2/tweets', { text }, oauth);
  }

  async getTweet(bearerToken, tweetId) {
    if (!tweetId) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Tweet ID is required',
        'Please provide a tweet ID to fetch.',
        false,
        { operation: 'getTweet' }
      );
    }
    const params = new URLSearchParams({
      'tweet.fields': 'created_at,public_metrics,author_id',
      'expansions': 'author_id',
      'user.fields': 'name,username,profile_image_url',
    });
    return this.makeRequest(bearerToken, 'GET', `/2/tweets/${tweetId}?${params}`);
  }

  async deleteTweet(tweetId, oauth) {
    if (!tweetId) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Tweet ID is required',
        'Please provide a tweet ID to delete.',
        false,
        { operation: 'deleteTweet' }
      );
    }
    return this.makeOAuthRequest('DELETE', `/2/tweets/${tweetId}`, null, oauth);
  }

  async searchTweets(bearerToken, query) {
    if (!query) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Search query is required',
        'Please provide a search query to find tweets.',
        false,
        { operation: 'searchTweets' }
      );
    }
    const params = new URLSearchParams({
      query,
      max_results: this.maxResults,
      'tweet.fields': 'created_at,public_metrics,author_id',
    });
    return this.makeRequest(bearerToken, 'GET', `/2/tweets/search/recent?${params}`);
  }

  async getUser(bearerToken, username) {
    if (!username) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Username is required',
        'Please provide a username (without @) to fetch user information.',
        false,
        { operation: 'getUser' }
      );
    }
    const params = new URLSearchParams({
      'user.fields': 'created_at,description,public_metrics,profile_image_url,verified',
    });
    return this.makeRequest(bearerToken, 'GET', `/2/users/by/username/${username}?${params}`);
  }

  async getUserTweets(bearerToken, userId) {
    if (!userId) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'User ID is required',
        'Please provide a user ID to fetch their tweets.',
        false,
        { operation: 'getUserTweets' }
      );
    }
    const params = new URLSearchParams({
      max_results: this.maxResults,
      'tweet.fields': 'created_at,public_metrics',
    });
    return this.makeRequest(bearerToken, 'GET', `/2/users/${userId}/tweets?${params}`);
  }

  async likeTweet(tweetId, userId, oauth) {
    if (!tweetId || !userId) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Tweet ID and User ID are required',
        'Please provide both a tweet ID and user ID to like a tweet.',
        false,
        { operation: 'likeTweet' }
      );
    }
    return this.makeOAuthRequest('POST', `/2/users/${userId}/likes`, { tweet_id: tweetId }, oauth);
  }

  async retweet(tweetId, userId, oauth) {
    if (!tweetId || !userId) {
      throw this.createStructuredError(
        'MISSING_PARAMETER',
        'Tweet ID and User ID are required',
        'Please provide both a tweet ID and user ID to retweet.',
        false,
        { operation: 'retweet' }
      );
    }
    return this.makeOAuthRequest('POST', `/2/users/${userId}/retweets`, { tweet_id: tweetId }, oauth);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'X (Twitter)',
      description: 'Post tweets, search, get user info',
      icon: '𝕏',
      color: '#000000',
      category: 'integrations',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'postTweet', label: 'Post Tweet' },
            { value: 'getTweet', label: 'Get Tweet' },
            { value: 'deleteTweet', label: 'Delete Tweet' },
            { value: 'searchTweets', label: 'Search Tweets' },
            { value: 'getUser', label: 'Get User' },
            { value: 'getUserTweets', label: 'Get User Tweets' },
            { value: 'likeTweet', label: 'Like Tweet' },
            { value: 'retweet', label: 'Retweet' },
          ],
          default: 'postTweet',
        },
        tweetText: {
          type: 'textarea',
          label: 'Tweet Text',
          placeholder: 'What is happening?!',
          description: 'Max 280 characters',
          showIf: { operation: 'postTweet' },
        },
        tweetId: {
          type: 'string',
          label: 'Tweet ID',
          showIf: { operation: ['getTweet', 'deleteTweet', 'likeTweet', 'retweet'] },
        },
        username: {
          type: 'string',
          label: 'Username',
          placeholder: 'elonmusk',
          showIf: { operation: 'getUser' },
        },
        userId: {
          type: 'string',
          label: 'User ID',
          showIf: { operation: ['getUserTweets', 'likeTweet', 'retweet'] },
        },
        query: {
          type: 'string',
          label: 'Search Query',
          placeholder: '#nodejs OR from:nodejs',
          showIf: { operation: 'searchTweets' },
        },
        maxResults: {
          type: 'number',
          label: 'Max Results',
          default: 10,
          description: '10-100',
        },
      },
    };
  }
}

module.exports = XNode;
