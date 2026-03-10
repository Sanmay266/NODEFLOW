/**
 * GitHub Node
 * Interact with GitHub repositories and issues
 */

const ActionNode = require('../ActionNode');

let fetch;
const isTestEnv = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID != null;
fetch = isTestEnv ? null : (typeof globalThis.fetch === 'function' ? globalThis.fetch : null);

async function loadFetch() {
  if (fetch) return fetch;
  if (isTestEnv) {
    const nodeFetch = require('node-fetch');
    fetch = nodeFetch.default || nodeFetch;
    return fetch;
  }
  const nodeFetch = await import('node-fetch');
  fetch = nodeFetch.default;
  return fetch;
}

class GitHubNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.token = config.token || '';
    this.owner = config.owner || '';
    this.repo = config.repo || '';
    this.operation = config.operation || 'createIssue';
    this.title = config.title || '';
    this.body = config.body || '';
    this.issueNumber = config.issueNumber || '';
    
    this.apiUrl = 'https://api.github.com';
    
    // Statistics
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  async performExecution(inputs, context) {

    // Extract input data using standardized method from ActionNode
    const inputData = this.extractInputData(inputs);
    
    // Try to get credentials from credential service first
    let token = this.token;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.token) {
      token = credentials.data.token;
    }
    
    if (!token) {
      throw new Error('GitHub personal access token is required');
    }

    // Allow owner/repo from input data
    const owner = inputData.owner || this.owner;
    const repo = inputData.repo || this.repo;
    
    if (!owner || !repo) {
      throw new Error('Repository owner and name are required');
    }

    try {
      await loadFetch();

      let result;

      switch (this.operation) {
        case 'createIssue':
          result = await this.createIssue(inputData, context, token, owner, repo);
          break;
        case 'updateIssue':
          result = await this.updateIssue(inputData, context, token, owner, repo);
          break;
        case 'getIssue':
          result = await this.getIssue(inputData, context, token, owner, repo);
          break;
        case 'createPR':
          result = await this.createPullRequest(inputData, context, token, owner, repo);
          break;
        case 'updatePR':
          result = await this.updatePullRequest(inputData, context, token, owner, repo);
          break;
        case 'mergePR':
          result = await this.mergePullRequest(inputData, context, token, owner, repo);
          break;
        case 'addComment':
          result = await this.addComment(inputData, context, token, owner, repo);
          break;
        case 'editComment':
          result = await this.editComment(inputData, context, token, owner, repo);
          break;
        case 'deleteComment':
          result = await this.deleteComment(inputData, context, token, owner, repo);
          break;
        case 'getRepo':
          result = await this.getRepository(inputData, context, token, owner, repo);
          break;
        case 'listIssues':
          result = await this.listIssues(inputData, context, token, owner, repo);
          break;
        case 'listPRs':
          result = await this.listPullRequests(inputData, context, token, owner, repo);
          break;
        case 'createFile':
          result = await this.createFile(inputData, context, token, owner, repo);
          break;
        case 'updateFile':
          result = await this.updateFile(inputData, context, token, owner, repo);
          break;
        case 'deleteFile':
          result = await this.deleteFile(inputData, context, token, owner, repo);
          break;
        case 'getFile':
          result = await this.getFile(inputData, context, token, owner, repo);
          break;
        case 'createRelease':
          result = await this.createRelease(inputData, context, token, owner, repo);
          break;
        case 'updateRelease':
          result = await this.updateRelease(inputData, context, token, owner, repo);
          break;
        case 'deleteRelease':
          result = await this.deleteRelease(inputData, context, token, owner, repo);
          break;
        case 'listReleases':
          result = await this.listReleases(inputData, context, token, owner, repo);
          break;
        case 'getUser':
          result = await this.getUser(inputData, context, token);
          break;
        case 'listReviews':
          result = await this.listReviews(inputData, context, token, owner, repo);
          break;
        case 'createReview':
          result = await this.createReview(inputData, context, token, owner, repo);
          break;
        default:
          throw new Error(`Unsupported operation: ${this.operation}`);
      }

      this.operationsCount++;
      this.operationsSuccessful++;

      return result;

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      
      this.logger.error('GitHub operation failed', error);
      throw new Error(`GitHub ${this.operation} failed: ${error.message}`);
    }
  }

  async createIssue(inputData, context, token, owner, repo) {
    const title = this.title || inputData.title;
    const body = this.body || inputData.body || '';
    
    if (!title) {
      throw new Error('Issue title is required');
    }

    const payload = { title, body };
    
    if (inputData.labels) {
      payload.labels = inputData.labels;
    }
    
    if (inputData.assignees) {
      payload.assignees = inputData.assignees;
    }

    const response = await this.makeRequest(`/repos/${owner}/${repo}/issues`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createIssue',
      issue: response,
    };
  }

  async createPullRequest(inputData, context, token, owner, repo) {
    const title = this.title || inputData.title;
    const body = this.body || inputData.body || '';
    const head = inputData.head;
    const base = inputData.base || 'main';
    
    if (!title || !head) {
      throw new Error('PR title and head branch are required');
    }

    const payload = { title, body, head, base };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/pulls`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createPR',
      pullRequest: response,
    };
  }

  async addComment(inputData, context, token, owner, repo) {
    const issueNumber = this.issueNumber || inputData.issueNumber;
    const body = this.body || inputData.body;
    
    if (!issueNumber) {
      throw new Error('Issue number is required');
    }
    
    if (!body) {
      throw new Error('Comment body is required');
    }

    const payload = { body };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/issues/${issueNumber}/comments`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'addComment',
      comment: response,
    };
  }

  async getRepository(inputData, context, token, owner, repo) {
    const response = await this.makeRequest(`/repos/${owner}/${repo}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getRepo',
      repository: response,
    };
  }

  async listIssues(inputData, context, token, owner, repo) {
    const params = new URLSearchParams();
    
    if (inputData.state) {
      params.append('state', inputData.state);
    }
    
    if (inputData.labels) {
      params.append('labels', inputData.labels);
    }

    // Pagination support
    const perPage = inputData.perPage || 30;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;
    
    params.append('per_page', perPage);

    const endpoint = `/repos/${owner}/${repo}/issues${params.toString() ? '?' + params : ''}`;
    
    if (enablePagination) {
      const allIssues = await this.paginateRequest(endpoint, token, maxPages);
      return {
        success: true,
        operation: 'listIssues',
        issues: allIssues,
        count: allIssues.length,
        paginated: true,
      };
    } else {
      const response = await this.makeRequest(endpoint, 'GET', null, token);
      return {
        success: true,
        operation: 'listIssues',
        issues: response,
        count: response.length,
        paginated: false,
      };
    }
  }

  async updateIssue(inputData, context, token, owner, repo) {
    const issueNumber = this.issueNumber || inputData.issueNumber;
    
    if (!issueNumber) {
      throw new Error('Issue number is required');
    }

    const payload = {};
    if (inputData.title) payload.title = inputData.title;
    if (inputData.body) payload.body = inputData.body;
    if (inputData.state) payload.state = inputData.state;
    if (inputData.labels) payload.labels = inputData.labels;
    if (inputData.assignees) payload.assignees = inputData.assignees;

    const response = await this.makeRequest(`/repos/${owner}/${repo}/issues/${issueNumber}`, 'PATCH', payload, token);
    
    return {
      success: true,
      operation: 'updateIssue',
      issue: response,
    };
  }

  async getIssue(inputData, context, token, owner, repo) {
    const issueNumber = this.issueNumber || inputData.issueNumber;
    
    if (!issueNumber) {
      throw new Error('Issue number is required');
    }

    const response = await this.makeRequest(`/repos/${owner}/${repo}/issues/${issueNumber}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getIssue',
      issue: response,
    };
  }

  async updatePullRequest(inputData, context, token, owner, repo) {
    const prNumber = inputData.prNumber || inputData.issueNumber;
    
    if (!prNumber) {
      throw new Error('Pull request number is required');
    }

    const payload = {};
    if (inputData.title) payload.title = inputData.title;
    if (inputData.body) payload.body = inputData.body;
    if (inputData.state) payload.state = inputData.state;
    if (inputData.base) payload.base = inputData.base;

    const response = await this.makeRequest(`/repos/${owner}/${repo}/pulls/${prNumber}`, 'PATCH', payload, token);
    
    return {
      success: true,
      operation: 'updatePR',
      pullRequest: response,
    };
  }

  async mergePullRequest(inputData, context, token, owner, repo) {
    const prNumber = inputData.prNumber || inputData.issueNumber;
    
    if (!prNumber) {
      throw new Error('Pull request number is required');
    }

    const payload = {
      commit_title: inputData.commitTitle,
      commit_message: inputData.commitMessage,
      merge_method: inputData.mergeMethod || 'merge',
    };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/pulls/${prNumber}/merge`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'mergePR',
      result: response,
    };
  }

  async listPullRequests(inputData, context, token, owner, repo) {
    const params = new URLSearchParams();
    
    if (inputData.state) {
      params.append('state', inputData.state);
    }
    
    if (inputData.head) {
      params.append('head', inputData.head);
    }
    
    if (inputData.base) {
      params.append('base', inputData.base);
    }

    // Pagination support
    const perPage = inputData.perPage || 30;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;
    
    params.append('per_page', perPage);

    const endpoint = `/repos/${owner}/${repo}/pulls${params.toString() ? '?' + params : ''}`;
    
    if (enablePagination) {
      const allPRs = await this.paginateRequest(endpoint, token, maxPages);
      return {
        success: true,
        operation: 'listPRs',
        pullRequests: allPRs,
        count: allPRs.length,
        paginated: true,
      };
    } else {
      const response = await this.makeRequest(endpoint, 'GET', null, token);
      return {
        success: true,
        operation: 'listPRs',
        pullRequests: response,
        count: response.length,
        paginated: false,
      };
    }
  }

  async editComment(inputData, context, token, owner, repo) {
    const commentId = inputData.commentId;
    const body = inputData.body;
    
    if (!commentId) {
      throw new Error('Comment ID is required');
    }
    
    if (!body) {
      throw new Error('Comment body is required');
    }

    const response = await this.makeRequest(`/repos/${owner}/${repo}/issues/comments/${commentId}`, 'PATCH', { body }, token);
    
    return {
      success: true,
      operation: 'editComment',
      comment: response,
    };
  }

  async deleteComment(inputData, context, token, owner, repo) {
    const commentId = inputData.commentId;
    
    if (!commentId) {
      throw new Error('Comment ID is required');
    }

    await this.makeRequest(`/repos/${owner}/${repo}/issues/comments/${commentId}`, 'DELETE', null, token);
    
    return {
      success: true,
      operation: 'deleteComment',
      commentId,
    };
  }

  async createFile(inputData, context, token, owner, repo) {
    const path = inputData.filePath;
    const content = Buffer.from(inputData.content || '').toString('base64');
    const message = inputData.commitMessage || 'Create file';
    const branch = inputData.branch || 'main';

    if (!path) {
      throw new Error('File path is required');
    }

    const payload = {
      message,
      content,
      branch,
    };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/contents/${path}`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'createFile',
      file: response,
    };
  }

  async updateFile(inputData, context, token, owner, repo) {
    const path = inputData.filePath;
    const content = Buffer.from(inputData.content || '').toString('base64');
    const message = inputData.commitMessage || 'Update file';
    const sha = inputData.sha;
    const branch = inputData.branch || 'main';

    if (!path || !sha) {
      throw new Error('File path and SHA are required');
    }

    const payload = {
      message,
      content,
      sha,
      branch,
    };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/contents/${path}`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'updateFile',
      file: response,
    };
  }

  async deleteFile(inputData, context, token, owner, repo) {
    const path = inputData.filePath;
    const message = inputData.commitMessage || 'Delete file';
    const sha = inputData.sha;
    const branch = inputData.branch || 'main';

    if (!path || !sha) {
      throw new Error('File path and SHA are required');
    }

    const payload = {
      message,
      sha,
      branch,
    };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/contents/${path}`, 'DELETE', payload, token);
    
    return {
      success: true,
      operation: 'deleteFile',
      result: response,
    };
  }

  async getFile(inputData, context, token, owner, repo) {
    const path = inputData.filePath;
    const ref = inputData.branch || 'main';

    if (!path) {
      throw new Error('File path is required');
    }

    const response = await this.makeRequest(`/repos/${owner}/${repo}/contents/${path}?ref=${ref}`, 'GET', null, token);
    
    // Decode content if it's base64
    if (response.content && response.encoding === 'base64') {
      response.decodedContent = Buffer.from(response.content, 'base64').toString('utf-8');
    }
    
    return {
      success: true,
      operation: 'getFile',
      file: response,
    };
  }

  async createRelease(inputData, context, token, owner, repo) {
    const tagName = inputData.tagName;
    const name = inputData.releaseName || tagName;
    const body = inputData.body || '';
    const draft = inputData.draft || false;
    const prerelease = inputData.prerelease || false;

    if (!tagName) {
      throw new Error('Tag name is required');
    }

    const payload = {
      tag_name: tagName,
      name,
      body,
      draft,
      prerelease,
    };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/releases`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createRelease',
      release: response,
    };
  }

  async updateRelease(inputData, context, token, owner, repo) {
    const releaseId = inputData.releaseId;

    if (!releaseId) {
      throw new Error('Release ID is required');
    }

    const payload = {};
    if (inputData.tagName) payload.tag_name = inputData.tagName;
    if (inputData.releaseName) payload.name = inputData.releaseName;
    if (inputData.body) payload.body = inputData.body;
    if (inputData.draft !== undefined) payload.draft = inputData.draft;
    if (inputData.prerelease !== undefined) payload.prerelease = inputData.prerelease;

    const response = await this.makeRequest(`/repos/${owner}/${repo}/releases/${releaseId}`, 'PATCH', payload, token);
    
    return {
      success: true,
      operation: 'updateRelease',
      release: response,
    };
  }

  async deleteRelease(inputData, context, token, owner, repo) {
    const releaseId = inputData.releaseId;

    if (!releaseId) {
      throw new Error('Release ID is required');
    }

    await this.makeRequest(`/repos/${owner}/${repo}/releases/${releaseId}`, 'DELETE', null, token);
    
    return {
      success: true,
      operation: 'deleteRelease',
      releaseId,
    };
  }

  async listReleases(inputData, context, token, owner, repo) {
    const perPage = inputData.perPage || 30;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;

    let endpoint = `/repos/${owner}/${repo}/releases?per_page=${perPage}`;

    if (enablePagination) {
      const allReleases = await this.paginateRequest(endpoint, token, maxPages);
      return {
        success: true,
        operation: 'listReleases',
        releases: allReleases,
        count: allReleases.length,
        paginated: true,
      };
    } else {
      const response = await this.makeRequest(endpoint, 'GET', null, token);
      return {
        success: true,
        operation: 'listReleases',
        releases: response,
        count: response.length,
        paginated: false,
      };
    }
  }

  /**
   * Paginate through GitHub API responses using Link headers
   * GitHub uses Link headers for pagination
   */
  async paginateRequest(endpoint, token, maxPages = 10) {
    const allResults = [];
    let currentUrl = endpoint;
    let page = 1;

    while (currentUrl && page <= maxPages) {
      const url = `${this.apiUrl}${currentUrl}`;
      const authToken = token || this.token;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'NodeFlow/1.0',
        },
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      
      if (Array.isArray(data)) {
        allResults.push(...data);
      } else {
        allResults.push(data);
      }

      // Parse Link header for next page
      const linkHeader = response.headers.get('Link');
      currentUrl = this.parseLinkHeader(linkHeader, 'next');
      
      if (!currentUrl) {
        break; // No more pages
      }

      page++;
    }

    return allResults;
  }

  /**
   * Parse GitHub Link header to extract pagination URLs
   */
  parseLinkHeader(linkHeader, rel) {
    if (!linkHeader) return null;

    const links = linkHeader.split(',');
    for (const link of links) {
      const match = link.match(/<([^>]+)>;\s*rel="([^"]+)"/);
      if (match && match[2] === rel) {
        // Extract just the path from the full URL
        const fullUrl = match[1];
        try {
          const urlObj = new URL(fullUrl);
          return urlObj.pathname + urlObj.search;
        } catch (e) {
          return null;
        }
      }
    }

    return null;
  }

  async getUser(inputData, context, token) {
    const username = inputData.username;

    if (!username) {
      throw new Error('Username is required');
    }

    const response = await this.makeRequest(`/users/${username}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getUser',
      user: response,
    };
  }

  async listReviews(inputData, context, token, owner, repo) {
    const prNumber = inputData.prNumber || inputData.issueNumber;

    if (!prNumber) {
      throw new Error('Pull request number is required');
    }

    const response = await this.makeRequest(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'listReviews',
      reviews: response,
      count: response.length,
    };
  }

  async createReview(inputData, context, token, owner, repo) {
    const prNumber = inputData.prNumber || inputData.issueNumber;
    const body = inputData.body;
    const event = inputData.event || 'COMMENT'; // APPROVE, REQUEST_CHANGES, COMMENT

    if (!prNumber) {
      throw new Error('Pull request number is required');
    }

    const payload = {
      body,
      event,
    };

    const response = await this.makeRequest(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createReview',
      review: response,
    };
  }

  async makeRequest(endpoint, method, body = null, token = null) {
    const url = `${this.apiUrl}${endpoint}`;
    const authToken = token || this.token;
    
    const options = {
      method,
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'NodeFlow/1.0',
      },
    };

    if (body) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `HTTP ${response.status}`);
    }

    // Handle DELETE responses that may not have a body
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    return {};
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'GitHub',
      description: 'Interact with GitHub repositories and issues',
      icon: '🐙',
      color: '#181717', // GitHub Black
      category: 'integrations',
      outputs: [
        {
          id: 'success',
          name: 'Success',
          type: 'object',
        },
        {
          id: 'error',
          name: 'Error',
          type: 'error',
        },
      ],
      configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'github',
          label: 'Connect Credential',
          description: 'Select your saved github credential',
          required: false
        },
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'createIssue', label: 'Create Issue' },
            { value: 'updateIssue', label: 'Update Issue' },
            { value: 'getIssue', label: 'Get Issue' },
            { value: 'listIssues', label: 'List Issues' },
            { value: 'createPR', label: 'Create Pull Request' },
            { value: 'updatePR', label: 'Update Pull Request' },
            { value: 'mergePR', label: 'Merge Pull Request' },
            { value: 'listPRs', label: 'List Pull Requests' },
            { value: 'addComment', label: 'Add Comment' },
            { value: 'editComment', label: 'Edit Comment' },
            { value: 'deleteComment', label: 'Delete Comment' },
            { value: 'createFile', label: 'Create File' },
            { value: 'updateFile', label: 'Update File' },
            { value: 'deleteFile', label: 'Delete File' },
            { value: 'getFile', label: 'Get File' },
            { value: 'createRelease', label: 'Create Release' },
            { value: 'updateRelease', label: 'Update Release' },
            { value: 'deleteRelease', label: 'Delete Release' },
            { value: 'listReleases', label: 'List Releases' },
            { value: 'getRepo', label: 'Get Repository' },
            { value: 'getUser', label: 'Get User' },
            { value: 'listReviews', label: 'List Reviews' },
            { value: 'createReview', label: 'Create Review' },
          ],
          default: 'createIssue',
        },
        token: {
          type: 'password',
          label: 'Personal Access Token',
          required: true,
          description: 'GitHub PAT with repo access',
        },
        owner: {
          type: 'string',
          label: 'Repository Owner',
          required: true,
          placeholder: 'username or org',
        },
        repo: {
          type: 'string',
          label: 'Repository Name',
          required: true,
          placeholder: 'repo-name',
        },
        title: {
          type: 'string',
          label: 'Issue/PR Title',
          showIf: { operation: ['createIssue', 'createPR'] },
        },
        body: {
          type: 'textarea',
          label: 'Description',
          showIf: { operation: ['createIssue', 'createPR', 'addComment'] },
        },
        issueNumber: {
          type: 'string',
          label: 'Issue Number',
          showIf: { operation: 'addComment' },
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.token) {
      throw new Error('Personal access token is required');
    }

    if (!config.owner || !config.repo) {
      throw new Error('Repository owner and name are required');
    }

    return super.validateConfig(config);
  }

  getStatus() {
    return {
      ...super.getStatus(),
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
      successRate: this.operationsCount > 0 ? 
        ((this.operationsSuccessful / this.operationsCount) * 100).toFixed(1) + '%' : '0%',
    };
  }
}

module.exports = GitHubNode;
