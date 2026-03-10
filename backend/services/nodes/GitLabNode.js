/**
 * GitLab Node
 * Interact with GitLab projects, issues, merge requests, and pipelines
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

class GitLabNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.token = config.token || '';
    this.baseUrl = config.baseUrl || 'https://gitlab.com';
    this.projectId = config.projectId || '';
    this.operation = config.operation || 'createIssue';
    
    this.apiUrl = `${this.baseUrl}/api/v4`;
    
    // Statistics
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);
    
    // Try to get credentials from credential service first
    let token = this.token;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.token) {
      token = credentials.data.token;
    }
    
    if (!token) {
      throw new Error('GitLab access token is required');
    }

    const projectId = inputData.projectId || this.projectId;

    try {
      await loadFetch();

      let result;

      switch (this.operation) {
        // Issue operations
        case 'createIssue':
          result = await this.createIssue(inputData, context, token, projectId);
          break;
        case 'updateIssue':
          result = await this.updateIssue(inputData, context, token, projectId);
          break;
        case 'getIssue':
          result = await this.getIssue(inputData, context, token, projectId);
          break;
        case 'listIssues':
          result = await this.listIssues(inputData, context, token, projectId);
          break;
        case 'closeIssue':
          result = await this.closeIssue(inputData, context, token, projectId);
          break;
        case 'deleteIssue':
          result = await this.deleteIssue(inputData, context, token, projectId);
          break;
        
        // Merge Request operations
        case 'createMR':
          result = await this.createMergeRequest(inputData, context, token, projectId);
          break;
        case 'updateMR':
          result = await this.updateMergeRequest(inputData, context, token, projectId);
          break;
        case 'getMR':
          result = await this.getMergeRequest(inputData, context, token, projectId);
          break;
        case 'listMRs':
          result = await this.listMergeRequests(inputData, context, token, projectId);
          break;
        case 'mergeMR':
          result = await this.mergeMergeRequest(inputData, context, token, projectId);
          break;
        case 'approveMR':
          result = await this.approveMergeRequest(inputData, context, token, projectId);
          break;
        case 'unapproveMR':
          result = await this.unapproveMergeRequest(inputData, context, token, projectId);
          break;
        
        // Comment operations
        case 'addComment':
          result = await this.addComment(inputData, context, token, projectId);
          break;
        case 'updateComment':
          result = await this.updateComment(inputData, context, token, projectId);
          break;
        case 'deleteComment':
          result = await this.deleteComment(inputData, context, token, projectId);
          break;
        case 'listComments':
          result = await this.listComments(inputData, context, token, projectId);
          break;
        
        // Pipeline operations
        case 'createPipeline':
          result = await this.createPipeline(inputData, context, token, projectId);
          break;
        case 'getPipeline':
          result = await this.getPipeline(inputData, context, token, projectId);
          break;
        case 'listPipelines':
          result = await this.listPipelines(inputData, context, token, projectId);
          break;
        case 'cancelPipeline':
          result = await this.cancelPipeline(inputData, context, token, projectId);
          break;
        case 'retryPipeline':
          result = await this.retryPipeline(inputData, context, token, projectId);
          break;
        
        // Project operations
        case 'getProject':
          result = await this.getProject(inputData, context, token, projectId);
          break;
        case 'listProjects':
          result = await this.listProjects(inputData, context, token);
          break;
        case 'createProject':
          result = await this.createProject(inputData, context, token);
          break;
        
        // Repository operations
        case 'getFile':
          result = await this.getFile(inputData, context, token, projectId);
          break;
        case 'createFile':
          result = await this.createFile(inputData, context, token, projectId);
          break;
        case 'updateFile':
          result = await this.updateFile(inputData, context, token, projectId);
          break;
        case 'deleteFile':
          result = await this.deleteFile(inputData, context, token, projectId);
          break;
        
        // Branch operations
        case 'createBranch':
          result = await this.createBranch(inputData, context, token, projectId);
          break;
        case 'deleteBranch':
          result = await this.deleteBranch(inputData, context, token, projectId);
          break;
        case 'listBranches':
          result = await this.listBranches(inputData, context, token, projectId);
          break;
        
        // Tag operations
        case 'createTag':
          result = await this.createTag(inputData, context, token, projectId);
          break;
        case 'deleteTag':
          result = await this.deleteTag(inputData, context, token, projectId);
          break;
        case 'listTags':
          result = await this.listTags(inputData, context, token, projectId);
          break;
        
        // Release operations
        case 'createRelease':
          result = await this.createRelease(inputData, context, token, projectId);
          break;
        case 'updateRelease':
          result = await this.updateRelease(inputData, context, token, projectId);
          break;
        case 'deleteRelease':
          result = await this.deleteRelease(inputData, context, token, projectId);
          break;
        case 'listReleases':
          result = await this.listReleases(inputData, context, token, projectId);
          break;
        
        // User operations
        case 'getUser':
          result = await this.getUser(inputData, context, token);
          break;
        case 'getCurrentUser':
          result = await this.getCurrentUser(inputData, context, token);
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
      
      this.logger.error('GitLab operation failed', error);
      throw new Error(`GitLab ${this.operation} failed: ${error.message}`);
    }
  }

  // ===== ISSUE OPERATIONS =====
  
  async createIssue(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const title = inputData.title;
    if (!title) throw new Error('Issue title is required');

    const payload = {
      title,
      description: inputData.description || inputData.body || '',
    };
    
    if (inputData.labels) payload.labels = inputData.labels;
    if (inputData.assignee_ids) payload.assignee_ids = inputData.assignee_ids;
    if (inputData.milestone_id) payload.milestone_id = inputData.milestone_id;
    if (inputData.due_date) payload.due_date = inputData.due_date;
    if (inputData.weight) payload.weight = inputData.weight;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/issues`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createIssue',
      issue: response,
    };
  }

  async updateIssue(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    if (!issueIid) throw new Error('Issue IID is required');

    const payload = {};
    if (inputData.title) payload.title = inputData.title;
    if (inputData.description !== undefined) payload.description = inputData.description;
    if (inputData.labels) payload.labels = inputData.labels;
    if (inputData.assignee_ids) payload.assignee_ids = inputData.assignee_ids;
    if (inputData.state_event) payload.state_event = inputData.state_event;
    if (inputData.milestone_id) payload.milestone_id = inputData.milestone_id;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/issues/${issueIid}`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'updateIssue',
      issue: response,
    };
  }

  async getIssue(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    if (!issueIid) throw new Error('Issue IID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/issues/${issueIid}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getIssue',
      issue: response,
    };
  }

  async listIssues(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const params = new URLSearchParams();
    if (inputData.state) params.append('state', inputData.state);
    if (inputData.labels) params.append('labels', inputData.labels);
    if (inputData.milestone) params.append('milestone', inputData.milestone);
    if (inputData.assignee_id) params.append('assignee_id', inputData.assignee_id);
    if (inputData.search) params.append('search', inputData.search);
    
    // Pagination support
    const perPage = inputData.per_page || inputData.perPage || 20;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;
    
    params.append('per_page', perPage);

    const endpoint = `/projects/${encodeURIComponent(projectId)}/issues${params.toString() ? '?' + params : ''}`;
    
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

  async closeIssue(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    if (!issueIid) throw new Error('Issue IID is required');

    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/issues/${issueIid}`, 
      'PUT', 
      { state_event: 'close' }, 
      token,
    );
    
    return {
      success: true,
      operation: 'closeIssue',
      issue: response,
    };
  }

  async deleteIssue(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    if (!issueIid) throw new Error('Issue IID is required');

    await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/issues/${issueIid}`, 'DELETE', null, token);
    
    return {
      success: true,
      operation: 'deleteIssue',
      issueIid,
    };
  }

  // ===== MERGE REQUEST OPERATIONS =====
  
  async createMergeRequest(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const title = inputData.title;
    const sourceBranch = inputData.source_branch || inputData.sourceBranch;
    const targetBranch = inputData.target_branch || inputData.targetBranch || 'main';
    
    if (!title || !sourceBranch) {
      throw new Error('Title and source branch are required');
    }

    const payload = {
      title,
      source_branch: sourceBranch,
      target_branch: targetBranch,
      description: inputData.description || '',
    };
    
    if (inputData.assignee_id) payload.assignee_id = inputData.assignee_id;
    if (inputData.labels) payload.labels = inputData.labels;
    if (inputData.milestone_id) payload.milestone_id = inputData.milestone_id;
    if (inputData.remove_source_branch !== undefined) payload.remove_source_branch = inputData.remove_source_branch;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/merge_requests`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createMR',
      mergeRequest: response,
    };
  }

  async updateMergeRequest(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    if (!mrIid) throw new Error('Merge request IID is required');

    const payload = {};
    if (inputData.title) payload.title = inputData.title;
    if (inputData.description !== undefined) payload.description = inputData.description;
    if (inputData.target_branch) payload.target_branch = inputData.target_branch;
    if (inputData.state_event) payload.state_event = inputData.state_event;
    if (inputData.labels) payload.labels = inputData.labels;
    if (inputData.assignee_id) payload.assignee_id = inputData.assignee_id;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'updateMR',
      mergeRequest: response,
    };
  }

  async getMergeRequest(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    if (!mrIid) throw new Error('Merge request IID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getMR',
      mergeRequest: response,
    };
  }

  async listMergeRequests(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const params = new URLSearchParams();
    if (inputData.state) params.append('state', inputData.state);
    if (inputData.labels) params.append('labels', inputData.labels);
    if (inputData.milestone) params.append('milestone', inputData.milestone);
    if (inputData.source_branch) params.append('source_branch', inputData.source_branch);
    if (inputData.target_branch) params.append('target_branch', inputData.target_branch);
    
    // Pagination support
    const perPage = inputData.per_page || inputData.perPage || 20;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;
    
    params.append('per_page', perPage);

    const endpoint = `/projects/${encodeURIComponent(projectId)}/merge_requests${params.toString() ? '?' + params : ''}`;
    
    if (enablePagination) {
      const allMRs = await this.paginateRequest(endpoint, token, maxPages);
      return {
        success: true,
        operation: 'listMRs',
        mergeRequests: allMRs,
        count: allMRs.length,
        paginated: true,
      };
    } else {
      const response = await this.makeRequest(endpoint, 'GET', null, token);
      return {
        success: true,
        operation: 'listMRs',
        mergeRequests: response,
        count: response.length,
        paginated: false,
      };
    }
  }

  async mergeMergeRequest(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    if (!mrIid) throw new Error('Merge request IID is required');

    const payload = {};
    if (inputData.merge_commit_message) payload.merge_commit_message = inputData.merge_commit_message;
    if (inputData.should_remove_source_branch !== undefined) payload.should_remove_source_branch = inputData.should_remove_source_branch;
    if (inputData.merge_when_pipeline_succeeds !== undefined) payload.merge_when_pipeline_succeeds = inputData.merge_when_pipeline_succeeds;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/merge`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'mergeMR',
      mergeRequest: response,
    };
  }

  async approveMergeRequest(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    if (!mrIid) throw new Error('Merge request IID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/approve`, 'POST', {}, token);
    
    return {
      success: true,
      operation: 'approveMR',
      approval: response,
    };
  }

  async unapproveMergeRequest(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    if (!mrIid) throw new Error('Merge request IID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/unapprove`, 'POST', {}, token);
    
    return {
      success: true,
      operation: 'unapproveMR',
      result: response,
    };
  }

  // ===== COMMENT OPERATIONS =====
  
  async addComment(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    const body = inputData.body || inputData.comment;
    
    if (!body) throw new Error('Comment body is required');
    if (!issueIid && !mrIid) throw new Error('Issue IID or MR IID is required');

    const resourceType = issueIid ? 'issues' : 'merge_requests';
    const resourceIid = issueIid || mrIid;
    
    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/${resourceType}/${resourceIid}/notes`, 
      'POST', 
      { body }, 
      token,
    );
    
    return {
      success: true,
      operation: 'addComment',
      comment: response,
    };
  }

  async updateComment(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    const noteId = inputData.noteId || inputData.commentId;
    const body = inputData.body || inputData.comment;
    
    if (!body) throw new Error('Comment body is required');
    if (!noteId) throw new Error('Note ID is required');
    if (!issueIid && !mrIid) throw new Error('Issue IID or MR IID is required');

    const resourceType = issueIid ? 'issues' : 'merge_requests';
    const resourceIid = issueIid || mrIid;
    
    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/${resourceType}/${resourceIid}/notes/${noteId}`, 
      'PUT', 
      { body }, 
      token,
    );
    
    return {
      success: true,
      operation: 'updateComment',
      comment: response,
    };
  }

  async deleteComment(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    const noteId = inputData.noteId || inputData.commentId;
    
    if (!noteId) throw new Error('Note ID is required');
    if (!issueIid && !mrIid) throw new Error('Issue IID or MR IID is required');

    const resourceType = issueIid ? 'issues' : 'merge_requests';
    const resourceIid = issueIid || mrIid;
    
    await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/${resourceType}/${resourceIid}/notes/${noteId}`, 
      'DELETE', 
      null, 
      token,
    );
    
    return {
      success: true,
      operation: 'deleteComment',
      noteId,
    };
  }

  async listComments(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const issueIid = inputData.issueIid || inputData.issueNumber;
    const mrIid = inputData.mrIid || inputData.mergeRequestIid;
    
    if (!issueIid && !mrIid) throw new Error('Issue IID or MR IID is required');

    const resourceType = issueIid ? 'issues' : 'merge_requests';
    const resourceIid = issueIid || mrIid;
    
    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/${resourceType}/${resourceIid}/notes`, 
      'GET', 
      null, 
      token,
    );
    
    return {
      success: true,
      operation: 'listComments',
      comments: response,
      count: response.length,
    };
  }

  // ===== PIPELINE OPERATIONS =====
  
  async createPipeline(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const ref = inputData.ref || inputData.branch || 'main';
    
    const payload = { ref };
    if (inputData.variables) payload.variables = inputData.variables;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/pipeline`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createPipeline',
      pipeline: response,
    };
  }

  async getPipeline(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const pipelineId = inputData.pipelineId;
    if (!pipelineId) throw new Error('Pipeline ID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getPipeline',
      pipeline: response,
    };
  }

  async listPipelines(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const params = new URLSearchParams();
    if (inputData.ref) params.append('ref', inputData.ref);
    if (inputData.status) params.append('status', inputData.status);
    
    // Pagination support
    const perPage = inputData.per_page || inputData.perPage || 20;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;
    
    params.append('per_page', perPage);

    const endpoint = `/projects/${encodeURIComponent(projectId)}/pipelines${params.toString() ? '?' + params : ''}`;
    
    if (enablePagination) {
      const allPipelines = await this.paginateRequest(endpoint, token, maxPages);
      return {
        success: true,
        operation: 'listPipelines',
        pipelines: allPipelines,
        count: allPipelines.length,
        paginated: true,
      };
    } else {
      const response = await this.makeRequest(endpoint, 'GET', null, token);
      return {
        success: true,
        operation: 'listPipelines',
        pipelines: response,
        count: response.length,
        paginated: false,
      };
    }
  }

  async cancelPipeline(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const pipelineId = inputData.pipelineId;
    if (!pipelineId) throw new Error('Pipeline ID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}/cancel`, 'POST', {}, token);
    
    return {
      success: true,
      operation: 'cancelPipeline',
      pipeline: response,
    };
  }

  async retryPipeline(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const pipelineId = inputData.pipelineId;
    if (!pipelineId) throw new Error('Pipeline ID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}/retry`, 'POST', {}, token);
    
    return {
      success: true,
      operation: 'retryPipeline',
      pipeline: response,
    };
  }

  // ===== PROJECT OPERATIONS =====
  
  async getProject(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getProject',
      project: response,
    };
  }

  async listProjects(inputData, context, token) {
    const params = new URLSearchParams();
    if (inputData.owned) params.append('owned', 'true');
    if (inputData.membership) params.append('membership', 'true');
    if (inputData.search) params.append('search', inputData.search);
    if (inputData.per_page) params.append('per_page', inputData.per_page);

    const endpoint = `/projects${params.toString() ? '?' + params : ''}`;
    const response = await this.makeRequest(endpoint, 'GET', null, token);
    
    return {
      success: true,
      operation: 'listProjects',
      projects: response,
      count: response.length,
    };
  }

  async createProject(inputData, context, token) {
    const name = inputData.name;
    if (!name) throw new Error('Project name is required');

    const payload = { name };
    if (inputData.description) payload.description = inputData.description;
    if (inputData.visibility) payload.visibility = inputData.visibility;
    if (inputData.initialize_with_readme !== undefined) payload.initialize_with_readme = inputData.initialize_with_readme;

    const response = await this.makeRequest('/projects', 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createProject',
      project: response,
    };
  }

  // ===== REPOSITORY FILE OPERATIONS =====
  
  async getFile(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const filePath = inputData.filePath || inputData.file_path;
    const ref = inputData.ref || inputData.branch || 'main';
    
    if (!filePath) throw new Error('File path is required');

    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/repository/files/${encodeURIComponent(filePath)}?ref=${ref}`, 
      'GET', 
      null, 
      token,
    );
    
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

  async createFile(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const filePath = inputData.filePath || inputData.file_path;
    const content = inputData.content;
    const commitMessage = inputData.commit_message || inputData.commitMessage || 'Create file';
    const branch = inputData.branch || 'main';
    
    if (!filePath || !content) throw new Error('File path and content are required');

    const payload = {
      branch,
      content,
      commit_message: commitMessage,
    };

    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/repository/files/${encodeURIComponent(filePath)}`, 
      'POST', 
      payload, 
      token,
    );
    
    return {
      success: true,
      operation: 'createFile',
      file: response,
    };
  }

  async updateFile(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const filePath = inputData.filePath || inputData.file_path;
    const content = inputData.content;
    const commitMessage = inputData.commit_message || inputData.commitMessage || 'Update file';
    const branch = inputData.branch || 'main';
    
    if (!filePath || !content) throw new Error('File path and content are required');

    const payload = {
      branch,
      content,
      commit_message: commitMessage,
    };

    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/repository/files/${encodeURIComponent(filePath)}`, 
      'PUT', 
      payload, 
      token,
    );
    
    return {
      success: true,
      operation: 'updateFile',
      file: response,
    };
  }

  async deleteFile(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const filePath = inputData.filePath || inputData.file_path;
    const commitMessage = inputData.commit_message || inputData.commitMessage || 'Delete file';
    const branch = inputData.branch || 'main';
    
    if (!filePath) throw new Error('File path is required');

    const payload = {
      branch,
      commit_message: commitMessage,
    };

    const response = await this.makeRequest(
      `/projects/${encodeURIComponent(projectId)}/repository/files/${encodeURIComponent(filePath)}`, 
      'DELETE', 
      payload, 
      token,
    );
    
    return {
      success: true,
      operation: 'deleteFile',
      result: response,
    };
  }

  // ===== BRANCH OPERATIONS =====
  
  async createBranch(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const branch = inputData.branch || inputData.branchName;
    const ref = inputData.ref || 'main';
    
    if (!branch) throw new Error('Branch name is required');

    const payload = { branch, ref };

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/repository/branches`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createBranch',
      branch: response,
    };
  }

  async deleteBranch(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const branch = inputData.branch || inputData.branchName;
    
    if (!branch) throw new Error('Branch name is required');

    await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/repository/branches/${encodeURIComponent(branch)}`, 'DELETE', null, token);
    
    return {
      success: true,
      operation: 'deleteBranch',
      branch,
    };
  }

  async listBranches(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const params = new URLSearchParams();
    if (inputData.search) params.append('search', inputData.search);
    if (inputData.per_page) params.append('per_page', inputData.per_page);

    const endpoint = `/projects/${encodeURIComponent(projectId)}/repository/branches${params.toString() ? '?' + params : ''}`;
    const response = await this.makeRequest(endpoint, 'GET', null, token);
    
    return {
      success: true,
      operation: 'listBranches',
      branches: response,
      count: response.length,
    };
  }

  // ===== TAG OPERATIONS =====
  
  async createTag(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const tagName = inputData.tag_name || inputData.tagName;
    const ref = inputData.ref || 'main';
    
    if (!tagName) throw new Error('Tag name is required');

    const payload = {
      tag_name: tagName,
      ref,
    };
    
    if (inputData.message) payload.message = inputData.message;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/repository/tags`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createTag',
      tag: response,
    };
  }

  async deleteTag(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const tagName = inputData.tag_name || inputData.tagName;
    
    if (!tagName) throw new Error('Tag name is required');

    await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/repository/tags/${encodeURIComponent(tagName)}`, 'DELETE', null, token);
    
    return {
      success: true,
      operation: 'deleteTag',
      tagName,
    };
  }

  async listTags(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const params = new URLSearchParams();
    if (inputData.search) params.append('search', inputData.search);
    if (inputData.per_page) params.append('per_page', inputData.per_page);

    const endpoint = `/projects/${encodeURIComponent(projectId)}/repository/tags${params.toString() ? '?' + params : ''}`;
    const response = await this.makeRequest(endpoint, 'GET', null, token);
    
    return {
      success: true,
      operation: 'listTags',
      tags: response,
      count: response.length,
    };
  }

  // ===== RELEASE OPERATIONS =====
  
  async createRelease(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const tagName = inputData.tag_name || inputData.tagName;
    const name = inputData.name || tagName;
    
    if (!tagName) throw new Error('Tag name is required');

    const payload = {
      tag_name: tagName,
      name,
    };
    
    if (inputData.description) payload.description = inputData.description;
    if (inputData.ref) payload.ref = inputData.ref;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/releases`, 'POST', payload, token);
    
    return {
      success: true,
      operation: 'createRelease',
      release: response,
    };
  }

  async updateRelease(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const tagName = inputData.tag_name || inputData.tagName;
    
    if (!tagName) throw new Error('Tag name is required');

    const payload = {};
    if (inputData.name) payload.name = inputData.name;
    if (inputData.description) payload.description = inputData.description;

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/releases/${encodeURIComponent(tagName)}`, 'PUT', payload, token);
    
    return {
      success: true,
      operation: 'updateRelease',
      release: response,
    };
  }

  async deleteRelease(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const tagName = inputData.tag_name || inputData.tagName;
    
    if (!tagName) throw new Error('Tag name is required');

    const response = await this.makeRequest(`/projects/${encodeURIComponent(projectId)}/releases/${encodeURIComponent(tagName)}`, 'DELETE', null, token);
    
    return {
      success: true,
      operation: 'deleteRelease',
      tagName,
    };
  }

  async listReleases(inputData, context, token, projectId) {
    if (!projectId) throw new Error('Project ID is required');
    
    const params = new URLSearchParams();
    if (inputData.per_page) params.append('per_page', inputData.per_page);

    const endpoint = `/projects/${encodeURIComponent(projectId)}/releases${params.toString() ? '?' + params : ''}`;
    const response = await this.makeRequest(endpoint, 'GET', null, token);
    
    return {
      success: true,
      operation: 'listReleases',
      releases: response,
      count: response.length,
    };
  }

  // ===== USER OPERATIONS =====
  
  async getUser(inputData, context, token) {
    const userId = inputData.userId || inputData.username;
    
    if (!userId) throw new Error('User ID or username is required');

    const response = await this.makeRequest(`/users/${userId}`, 'GET', null, token);
    
    return {
      success: true,
      operation: 'getUser',
      user: response,
    };
  }

  async getCurrentUser(inputData, context, token) {
    const response = await this.makeRequest('/user', 'GET', null, token);
    
    return {
      success: true,
      operation: 'getCurrentUser',
      user: response,
    };
  }

  // ===== HTTP REQUEST HELPER =====
  
  async makeRequest(endpoint, method, body = null, token = null) {
    const url = `${this.apiUrl}${endpoint}`;
    const authToken = token || this.token;
    
    const options = {
      method,
      headers: {
        'PRIVATE-TOKEN': authToken,
        'Content-Type': 'application/json',
      },
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || error.error || `HTTP ${response.status}`);
    }

    // Handle DELETE responses that may not have a body
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    return {};
  }

  /**
   * Paginate through GitLab API responses using Link headers
   * GitLab uses Link headers and X-Next-Page for pagination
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
          'PRIVATE-TOKEN': authToken,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || error.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      
      if (Array.isArray(data)) {
        allResults.push(...data);
      } else {
        allResults.push(data);
      }

      // Check for next page using X-Next-Page header
      const nextPage = response.headers.get('X-Next-Page');
      if (nextPage && nextPage !== '') {
        // Add page parameter to current URL
        const separator = currentUrl.includes('?') ? '&' : '?';
        currentUrl = `${currentUrl.split('?')[0]}${separator}page=${nextPage}`;
        
        // Preserve other query parameters
        const urlObj = new URL(url);
        const params = new URLSearchParams(urlObj.search);
        params.set('page', nextPage);
        currentUrl = `${urlObj.pathname}?${params.toString()}`;
      } else {
        break; // No more pages
      }

      page++;
    }

    return allResults;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'GitLab',
      description: 'Interact with GitLab projects, issues, merge requests, and pipelines',
      icon: '🦊',
      color: '#FC6D26', // GitLab Orange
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
          credentialType: 'gitlab',
          label: 'Connect Credential',
          description: 'Select your saved gitlab credential',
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
            { value: 'closeIssue', label: 'Close Issue' },
            { value: 'deleteIssue', label: 'Delete Issue' },
            { value: 'createMR', label: 'Create Merge Request' },
            { value: 'updateMR', label: 'Update Merge Request' },
            { value: 'getMR', label: 'Get Merge Request' },
            { value: 'listMRs', label: 'List Merge Requests' },
            { value: 'mergeMR', label: 'Merge Merge Request' },
            { value: 'approveMR', label: 'Approve Merge Request' },
            { value: 'unapproveMR', label: 'Unapprove Merge Request' },
            { value: 'addComment', label: 'Add Comment' },
            { value: 'updateComment', label: 'Update Comment' },
            { value: 'deleteComment', label: 'Delete Comment' },
            { value: 'listComments', label: 'List Comments' },
            { value: 'createPipeline', label: 'Create Pipeline' },
            { value: 'getPipeline', label: 'Get Pipeline' },
            { value: 'listPipelines', label: 'List Pipelines' },
            { value: 'cancelPipeline', label: 'Cancel Pipeline' },
            { value: 'retryPipeline', label: 'Retry Pipeline' },
            { value: 'getProject', label: 'Get Project' },
            { value: 'listProjects', label: 'List Projects' },
            { value: 'createProject', label: 'Create Project' },
            { value: 'getFile', label: 'Get File' },
            { value: 'createFile', label: 'Create File' },
            { value: 'updateFile', label: 'Update File' },
            { value: 'deleteFile', label: 'Delete File' },
            { value: 'createBranch', label: 'Create Branch' },
            { value: 'deleteBranch', label: 'Delete Branch' },
            { value: 'listBranches', label: 'List Branches' },
            { value: 'createTag', label: 'Create Tag' },
            { value: 'deleteTag', label: 'Delete Tag' },
            { value: 'listTags', label: 'List Tags' },
            { value: 'createRelease', label: 'Create Release' },
            { value: 'updateRelease', label: 'Update Release' },
            { value: 'deleteRelease', label: 'Delete Release' },
            { value: 'listReleases', label: 'List Releases' },
            { value: 'getUser', label: 'Get User' },
            { value: 'getCurrentUser', label: 'Get Current User' },
          ],
          default: 'createIssue',
        },
        token: {
          type: 'password',
          label: 'Access Token',
          required: true,
          description: 'GitLab personal or project access token',
        },
        baseUrl: {
          type: 'string',
          label: 'GitLab URL',
          default: 'https://gitlab.com',
          description: 'GitLab instance URL (use https://gitlab.com for GitLab.com)',
        },
        projectId: {
          type: 'string',
          label: 'Project ID',
          description: 'Project ID or path (e.g., "group/project")',
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.token) {
      throw new Error('Access token is required');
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

module.exports = GitLabNode;
