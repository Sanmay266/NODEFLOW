/**
 * LinkedIn Node - Professional Network Integration
 * Full LinkedIn API integration for posts, profiles, companies, and messaging
 * 
 * Resources:
 * - Post: create, get, delete, share
 * - Profile: get, getConnections
 * - Company: get, getFollowers, getPosts
 * - Message: send
 * - Analytics: getPostAnalytics, getPageAnalytics
 */

const ActionNode = require('../ActionNode');

let fetch;

class LinkedInNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    
    this.apiUrl = 'https://api.linkedin.com/v2';
    
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'post';
    this.operation = config.operation || 'create';
    this.accessToken = config.accessToken || '';
  }

  async ensureFetch() {
    if (!fetch) {
      const nodeFetch = await import('node-fetch');
      fetch = nodeFetch.default;
    }
  }

  async performExecution(inputs, context) {

    await this.ensureFetch();
    
    const inputData = this.extractInputData(inputs);
    
    let accessToken = this.accessToken;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.accessToken) {
      accessToken = credentials.data.accessToken;
    }

    if (!accessToken) {
      throw new Error('LinkedIn access token is required');
    }

    try {
      let result;

      switch (this.resource) {
        case 'post':
          result = await this.executePostOperation(inputData, context, accessToken);
          break;
        case 'profile':
          result = await this.executeProfileOperation(inputData, context, accessToken);
          break;
        case 'company':
          result = await this.executeCompanyOperation(inputData, context, accessToken);
          break;
        case 'message':
          result = await this.executeMessageOperation(inputData, context, accessToken);
          break;
        case 'analytics':
          result = await this.executeAnalyticsOperation(inputData, context, accessToken);
          break;
        default:
          throw new Error(`Unsupported resource: ${this.resource}`);
      }

      this.operationsCount++;
      this.operationsSuccessful++;
      return result;

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      this.logger.error('LinkedIn operation failed', error);
      throw new Error(`LinkedIn ${this.resource}.${this.operation} failed: ${error.message}`);
    }
  }

  async executePostOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'create': {
        const authorId = this.config.authorId || inputData.authorId;
        const text = this.processTemplate(this.config.text || inputData.text || '', {}, context);
        const visibility = this.config.visibility || 'PUBLIC';
        
        const body = {
          author: `urn:li:person:${authorId}`,
          lifecycleState: 'PUBLISHED',
          specificContent: {
            'com.linkedin.ugc.ShareContent': {
              shareCommentary: { text },
              shareMediaCategory: 'NONE',
            },
          },
          visibility: {
            'com.linkedin.ugc.MemberNetworkVisibility': visibility,
          },
        };

        // Add media if provided
        if (this.config.mediaUrl || inputData.mediaUrl) {
          body.specificContent['com.linkedin.ugc.ShareContent'].shareMediaCategory = 'ARTICLE';
          body.specificContent['com.linkedin.ugc.ShareContent'].media = [{
            status: 'READY',
            originalUrl: this.config.mediaUrl || inputData.mediaUrl,
            title: { text: this.config.mediaTitle || inputData.mediaTitle || '' },
            description: { text: this.config.mediaDescription || inputData.mediaDescription || '' },
          }];
        }

        return this.makeApiCall('ugcPosts', 'POST', body, accessToken);
      }

      case 'get': {
        const postId = this.config.postId || inputData.postId;
        return this.makeApiCall(`ugcPosts/${postId}`, 'GET', null, accessToken);
      }

      case 'delete': {
        const postId = this.config.postId || inputData.postId;
        return this.makeApiCall(`ugcPosts/${postId}`, 'DELETE', null, accessToken);
      }

      case 'share': {
        const postUrn = this.config.postUrn || inputData.postUrn;
        const comment = this.processTemplate(this.config.comment || inputData.comment || '', {}, context);
        
        return this.makeApiCall('shares', 'POST', {
          content: { contentEntities: [{ entityLocation: postUrn }] },
          text: { text: comment },
          distribution: { linkedInDistributionTarget: {} },
        }, accessToken);
      }

      default:
        throw new Error(`Unsupported post operation: ${this.operation}`);
    }
  }

  async executeProfileOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'get': {
        const profileId = this.config.profileId || inputData.profileId || 'me';
        const fields = this.config.fields || 'id,firstName,lastName,profilePicture,headline';
        return this.makeApiCall(`me?projection=(${fields})`, 'GET', null, accessToken);
      }

      case 'getConnections': {
        const start = this.config.start || 0;
        const count = this.config.count || 50;
        return this.makeApiCall(`connections?start=${start}&count=${count}`, 'GET', null, accessToken);
      }

      default:
        throw new Error(`Unsupported profile operation: ${this.operation}`);
    }
  }

  async executeCompanyOperation(inputData, context, accessToken) {
    const companyId = this.config.companyId || inputData.companyId;

    switch (this.operation) {
      case 'get':
        return this.makeApiCall(`organizations/${companyId}`, 'GET', null, accessToken);

      case 'getFollowers': {
        const start = this.config.start || 0;
        const count = this.config.count || 50;
        return this.makeApiCall(
          `organizationalEntityFollowerStatistics?q=organizationalEntity&organizationalEntity=urn:li:organization:${companyId}&start=${start}&count=${count}`,
          'GET', null, accessToken,
        );
      }

      case 'getPosts': {
        const start = this.config.start || 0;
        const count = this.config.count || 10;
        return this.makeApiCall(
          `ugcPosts?q=authors&authors=List(urn:li:organization:${companyId})&start=${start}&count=${count}`,
          'GET', null, accessToken,
        );
      }

      case 'createPost': {
        const text = this.processTemplate(this.config.text || inputData.text || '', {}, context);
        const visibility = this.config.visibility || 'PUBLIC';
        
        return this.makeApiCall('ugcPosts', 'POST', {
          author: `urn:li:organization:${companyId}`,
          lifecycleState: 'PUBLISHED',
          specificContent: {
            'com.linkedin.ugc.ShareContent': {
              shareCommentary: { text },
              shareMediaCategory: 'NONE',
            },
          },
          visibility: {
            'com.linkedin.ugc.MemberNetworkVisibility': visibility,
          },
        }, accessToken);
      }

      default:
        throw new Error(`Unsupported company operation: ${this.operation}`);
    }
  }

  async executeMessageOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'send': {
        const recipientId = this.config.recipientId || inputData.recipientId;
        const subject = this.processTemplate(this.config.subject || inputData.subject || '', {}, context);
        const body = this.processTemplate(this.config.messageBody || inputData.messageBody || '', {}, context);

        return this.makeApiCall('messages', 'POST', {
          recipients: [`urn:li:person:${recipientId}`],
          subject,
          body,
        }, accessToken);
      }

      default:
        throw new Error(`Unsupported message operation: ${this.operation}`);
    }
  }

  async executeAnalyticsOperation(inputData, context, accessToken) {
    switch (this.operation) {
      case 'getPostAnalytics': {
        const postId = this.config.postId || inputData.postId;
        return this.makeApiCall(
          `socialActions/${postId}?projection=(likesSummary,commentsSummary,shareStatistics)`,
          'GET', null, accessToken,
        );
      }

      case 'getPageAnalytics': {
        const companyId = this.config.companyId || inputData.companyId;
        const timeRange = this.config.timeRange || 'LAST_30_DAYS';
        return this.makeApiCall(
          `organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=urn:li:organization:${companyId}&timeIntervals.timeGranularityType=DAY&timeIntervals.timeRange.start=${Date.now() - 30*24*60*60*1000}&timeIntervals.timeRange.end=${Date.now()}`,
          'GET', null, accessToken,
        );
      }

      default:
        throw new Error(`Unsupported analytics operation: ${this.operation}`);
    }
  }

  async makeApiCall(endpoint, method, body, accessToken) {
    const url = `${this.apiUrl}/${endpoint}`;
    
    const options = {
      method,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
    };

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `LinkedIn API error: ${response.status}`);
    }

    return {
      success: true,
      operation: `${this.resource}.${this.operation}`,
      ...data,
    };
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'LinkedIn',
      description: 'LinkedIn integration: posts, profiles, companies, messaging',
      icon: '💼',
      color: '#0A66C2',
      category: 'social',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'linkedin',
      },
    };
  }

  getStatus() {
    return {
      ...super.getStatus(),
      resource: this.resource,
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
    };
  }
}

module.exports = LinkedInNode;
