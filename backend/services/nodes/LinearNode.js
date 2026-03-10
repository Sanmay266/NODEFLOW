/**
 * Linear Node
 * Interact with Linear issues, projects, and teams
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

class LinearNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.apiKey = config.apiKey || '';
    this.operation = config.operation || 'createIssue';
    
    this.apiUrl = 'https://api.linear.app/graphql';
    
    // Statistics
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);
    
    // Try to get credentials from credential service first
    let apiKey = this.apiKey;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.apiKey) {
      apiKey = credentials.data.apiKey;
    }
    
    if (!apiKey) {
      throw new Error('Linear API key is required');
    }

    try {
      await loadFetch();

      let result;

      switch (this.operation) {
        // Issue operations
        case 'createIssue':
          result = await this.createIssue(inputData, context, apiKey);
          break;
        case 'updateIssue':
          result = await this.updateIssue(inputData, context, apiKey);
          break;
        case 'getIssue':
          result = await this.getIssue(inputData, context, apiKey);
          break;
        case 'listIssues':
          result = await this.listIssues(inputData, context, apiKey);
          break;
        case 'deleteIssue':
          result = await this.deleteIssue(inputData, context, apiKey);
          break;
        case 'archiveIssue':
          result = await this.archiveIssue(inputData, context, apiKey);
          break;
        
        // Comment operations
        case 'addComment':
          result = await this.addComment(inputData, context, apiKey);
          break;
        case 'updateComment':
          result = await this.updateComment(inputData, context, apiKey);
          break;
        case 'deleteComment':
          result = await this.deleteComment(inputData, context, apiKey);
          break;
        
        // Project operations
        case 'createProject':
          result = await this.createProject(inputData, context, apiKey);
          break;
        case 'updateProject':
          result = await this.updateProject(inputData, context, apiKey);
          break;
        case 'getProject':
          result = await this.getProject(inputData, context, apiKey);
          break;
        case 'listProjects':
          result = await this.listProjects(inputData, context, apiKey);
          break;
        case 'deleteProject':
          result = await this.deleteProject(inputData, context, apiKey);
          break;
        
        // Team operations
        case 'getTeam':
          result = await this.getTeam(inputData, context, apiKey);
          break;
        case 'listTeams':
          result = await this.listTeams(inputData, context, apiKey);
          break;
        
        // User operations
        case 'getUser':
          result = await this.getUser(inputData, context, apiKey);
          break;
        case 'getCurrentUser':
          result = await this.getCurrentUser(inputData, context, apiKey);
          break;
        case 'listUsers':
          result = await this.listUsers(inputData, context, apiKey);
          break;
        
        // Workflow state operations
        case 'listWorkflowStates':
          result = await this.listWorkflowStates(inputData, context, apiKey);
          break;
        
        // Label operations
        case 'createLabel':
          result = await this.createLabel(inputData, context, apiKey);
          break;
        case 'listLabels':
          result = await this.listLabels(inputData, context, apiKey);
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
      
      this.logger.error('Linear operation failed', error);
      throw new Error(`Linear ${this.operation} failed: ${error.message}`);
    }
  }

  // ===== ISSUE OPERATIONS =====
  
  async createIssue(inputData, context, apiKey) {
    const title = inputData.title;
    const teamId = inputData.teamId;
    
    if (!title) throw new Error('Issue title is required');
    if (!teamId) throw new Error('Team ID is required');

    const mutation = `
      mutation IssueCreate($input: IssueCreateInput!) {
        issueCreate(input: $input) {
          success
          issue {
            id
            identifier
            title
            description
            priority
            state {
              id
              name
            }
            assignee {
              id
              name
            }
            createdAt
            updatedAt
            url
          }
        }
      }
    `;

    const variables = {
      input: {
        title,
        teamId,
      },
    };

    if (inputData.description) variables.input.description = inputData.description;
    if (inputData.priority) variables.input.priority = inputData.priority;
    if (inputData.stateId) variables.input.stateId = inputData.stateId;
    if (inputData.assigneeId) variables.input.assigneeId = inputData.assigneeId;
    if (inputData.labelIds) variables.input.labelIds = inputData.labelIds;
    if (inputData.projectId) variables.input.projectId = inputData.projectId;
    if (inputData.estimate) variables.input.estimate = inputData.estimate;
    if (inputData.dueDate) variables.input.dueDate = inputData.dueDate;

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'createIssue',
      issue: response.issueCreate.issue,
    };
  }

  async updateIssue(inputData, context, apiKey) {
    const issueId = inputData.issueId;
    
    if (!issueId) throw new Error('Issue ID is required');

    const mutation = `
      mutation IssueUpdate($id: String!, $input: IssueUpdateInput!) {
        issueUpdate(id: $id, input: $input) {
          success
          issue {
            id
            identifier
            title
            description
            priority
            state {
              id
              name
            }
            assignee {
              id
              name
            }
            updatedAt
            url
          }
        }
      }
    `;

    const variables = {
      id: issueId,
      input: {},
    };

    if (inputData.title) variables.input.title = inputData.title;
    if (inputData.description !== undefined) variables.input.description = inputData.description;
    if (inputData.priority) variables.input.priority = inputData.priority;
    if (inputData.stateId) variables.input.stateId = inputData.stateId;
    if (inputData.assigneeId) variables.input.assigneeId = inputData.assigneeId;
    if (inputData.labelIds) variables.input.labelIds = inputData.labelIds;
    if (inputData.projectId) variables.input.projectId = inputData.projectId;
    if (inputData.estimate) variables.input.estimate = inputData.estimate;

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'updateIssue',
      issue: response.issueUpdate.issue,
    };
  }

  async getIssue(inputData, context, apiKey) {
    const issueId = inputData.issueId;
    
    if (!issueId) throw new Error('Issue ID is required');

    const query = `
      query Issue($id: String!) {
        issue(id: $id) {
          id
          identifier
          title
          description
          priority
          estimate
          dueDate
          state {
            id
            name
            type
          }
          assignee {
            id
            name
            email
          }
          team {
            id
            name
          }
          project {
            id
            name
          }
          labels {
            nodes {
              id
              name
              color
            }
          }
          createdAt
          updatedAt
          archivedAt
          url
        }
      }
    `;

    const variables = { id: issueId };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'getIssue',
      issue: response.issue,
    };
  }

  async listIssues(inputData, context, apiKey) {
    const teamId = inputData.teamId;
    const first = inputData.first || inputData.limit || 50;
    const enablePagination = inputData.enablePagination !== false;
    const maxPages = inputData.maxPages || 10;

    const query = `
      query Issues($filter: IssueFilter, $first: Int, $after: String) {
        issues(filter: $filter, first: $first, after: $after) {
          nodes {
            id
            identifier
            title
            description
            priority
            estimate
            state {
              id
              name
              type
            }
            assignee {
              id
              name
            }
            team {
              id
              name
            }
            createdAt
            updatedAt
            url
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const variables = {
      first,
      filter: {},
    };

    if (teamId) variables.filter.team = { id: { eq: teamId } };
    if (inputData.assigneeId) variables.filter.assignee = { id: { eq: inputData.assigneeId } };
    if (inputData.stateId) variables.filter.state = { id: { eq: inputData.stateId } };
    if (inputData.projectId) variables.filter.project = { id: { eq: inputData.projectId } };
    if (inputData.priority) variables.filter.priority = { eq: inputData.priority };
    if (inputData.search) variables.filter.searchableContent = { contains: inputData.search };

    if (enablePagination) {
      // Fetch all pages
      const allIssues = [];
      let hasNextPage = true;
      let after = null;
      let page = 1;

      while (hasNextPage && page <= maxPages) {
        const pageVariables = { ...variables, after };
        const response = await this.makeGraphQLRequest(query, pageVariables, apiKey);
        
        allIssues.push(...response.issues.nodes);
        hasNextPage = response.issues.pageInfo.hasNextPage;
        after = response.issues.pageInfo.endCursor;
        page++;
      }

      return {
        success: true,
        operation: 'listIssues',
        issues: allIssues,
        count: allIssues.length,
        paginated: true,
      };
    } else {
      const response = await this.makeGraphQLRequest(query, variables, apiKey);
      
      return {
        success: true,
        operation: 'listIssues',
        issues: response.issues.nodes,
        count: response.issues.nodes.length,
        pageInfo: response.issues.pageInfo,
        paginated: false,
      };
    }
  }

  async deleteIssue(inputData, context, apiKey) {
    const issueId = inputData.issueId;
    
    if (!issueId) throw new Error('Issue ID is required');

    const mutation = `
      mutation IssueDelete($id: String!) {
        issueDelete(id: $id) {
          success
        }
      }
    `;

    const variables = { id: issueId };

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: response.issueDelete.success,
      operation: 'deleteIssue',
      issueId,
    };
  }

  async archiveIssue(inputData, context, apiKey) {
    const issueId = inputData.issueId;
    
    if (!issueId) throw new Error('Issue ID is required');

    const mutation = `
      mutation IssueArchive($id: String!) {
        issueArchive(id: $id) {
          success
        }
      }
    `;

    const variables = { id: issueId };

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: response.issueArchive.success,
      operation: 'archiveIssue',
      issueId,
    };
  }

  // ===== COMMENT OPERATIONS =====
  
  async addComment(inputData, context, apiKey) {
    const issueId = inputData.issueId;
    const body = inputData.body || inputData.comment;
    
    if (!issueId) throw new Error('Issue ID is required');
    if (!body) throw new Error('Comment body is required');

    const mutation = `
      mutation CommentCreate($input: CommentCreateInput!) {
        commentCreate(input: $input) {
          success
          comment {
            id
            body
            createdAt
            updatedAt
            user {
              id
              name
            }
          }
        }
      }
    `;

    const variables = {
      input: {
        issueId,
        body,
      },
    };

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'addComment',
      comment: response.commentCreate.comment,
    };
  }

  async updateComment(inputData, context, apiKey) {
    const commentId = inputData.commentId;
    const body = inputData.body || inputData.comment;
    
    if (!commentId) throw new Error('Comment ID is required');
    if (!body) throw new Error('Comment body is required');

    const mutation = `
      mutation CommentUpdate($id: String!, $input: CommentUpdateInput!) {
        commentUpdate(id: $id, input: $input) {
          success
          comment {
            id
            body
            updatedAt
          }
        }
      }
    `;

    const variables = {
      id: commentId,
      input: { body },
    };

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'updateComment',
      comment: response.commentUpdate.comment,
    };
  }

  async deleteComment(inputData, context, apiKey) {
    const commentId = inputData.commentId;
    
    if (!commentId) throw new Error('Comment ID is required');

    const mutation = `
      mutation CommentDelete($id: String!) {
        commentDelete(id: $id) {
          success
        }
      }
    `;

    const variables = { id: commentId };

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: response.commentDelete.success,
      operation: 'deleteComment',
      commentId,
    };
  }

  // ===== PROJECT OPERATIONS =====
  
  async createProject(inputData, context, apiKey) {
    const name = inputData.name;
    const teamIds = inputData.teamIds;
    
    if (!name) throw new Error('Project name is required');
    if (!teamIds || teamIds.length === 0) throw new Error('At least one team ID is required');

    const mutation = `
      mutation ProjectCreate($input: ProjectCreateInput!) {
        projectCreate(input: $input) {
          success
          project {
            id
            name
            description
            state
            progress
            createdAt
            updatedAt
            url
          }
        }
      }
    `;

    const variables = {
      input: {
        name,
        teamIds,
      },
    };

    if (inputData.description) variables.input.description = inputData.description;
    if (inputData.state) variables.input.state = inputData.state;
    if (inputData.leadId) variables.input.leadId = inputData.leadId;
    if (inputData.targetDate) variables.input.targetDate = inputData.targetDate;

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'createProject',
      project: response.projectCreate.project,
    };
  }

  async updateProject(inputData, context, apiKey) {
    const projectId = inputData.projectId;
    
    if (!projectId) throw new Error('Project ID is required');

    const mutation = `
      mutation ProjectUpdate($id: String!, $input: ProjectUpdateInput!) {
        projectUpdate(id: $id, input: $input) {
          success
          project {
            id
            name
            description
            state
            progress
            updatedAt
            url
          }
        }
      }
    `;

    const variables = {
      id: projectId,
      input: {},
    };

    if (inputData.name) variables.input.name = inputData.name;
    if (inputData.description !== undefined) variables.input.description = inputData.description;
    if (inputData.state) variables.input.state = inputData.state;
    if (inputData.leadId) variables.input.leadId = inputData.leadId;
    if (inputData.targetDate) variables.input.targetDate = inputData.targetDate;

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'updateProject',
      project: response.projectUpdate.project,
    };
  }

  async getProject(inputData, context, apiKey) {
    const projectId = inputData.projectId;
    
    if (!projectId) throw new Error('Project ID is required');

    const query = `
      query Project($id: String!) {
        project(id: $id) {
          id
          name
          description
          state
          progress
          targetDate
          lead {
            id
            name
          }
          teams {
            nodes {
              id
              name
            }
          }
          createdAt
          updatedAt
          url
        }
      }
    `;

    const variables = { id: projectId };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'getProject',
      project: response.project,
    };
  }

  async listProjects(inputData, context, apiKey) {
    const first = inputData.first || inputData.limit || 50;

    const query = `
      query Projects($filter: ProjectFilter, $first: Int) {
        projects(filter: $filter, first: $first) {
          nodes {
            id
            name
            description
            state
            progress
            targetDate
            lead {
              id
              name
            }
            createdAt
            updatedAt
            url
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const variables = {
      first,
      filter: {},
    };

    if (inputData.state) variables.filter.state = { eq: inputData.state };
    if (inputData.search) variables.filter.name = { contains: inputData.search };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'listProjects',
      projects: response.projects.nodes,
      count: response.projects.nodes.length,
      pageInfo: response.projects.pageInfo,
    };
  }

  async deleteProject(inputData, context, apiKey) {
    const projectId = inputData.projectId;
    
    if (!projectId) throw new Error('Project ID is required');

    const mutation = `
      mutation ProjectDelete($id: String!) {
        projectDelete(id: $id) {
          success
        }
      }
    `;

    const variables = { id: projectId };

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: response.projectDelete.success,
      operation: 'deleteProject',
      projectId,
    };
  }

  // ===== TEAM OPERATIONS =====
  
  async getTeam(inputData, context, apiKey) {
    const teamId = inputData.teamId;
    
    if (!teamId) throw new Error('Team ID is required');

    const query = `
      query Team($id: String!) {
        team(id: $id) {
          id
          name
          key
          description
          private
          createdAt
          updatedAt
        }
      }
    `;

    const variables = { id: teamId };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'getTeam',
      team: response.team,
    };
  }

  async listTeams(inputData, context, apiKey) {
    const first = inputData.first || inputData.limit || 50;

    const query = `
      query Teams($first: Int) {
        teams(first: $first) {
          nodes {
            id
            name
            key
            description
            private
            createdAt
            updatedAt
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const variables = { first };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'listTeams',
      teams: response.teams.nodes,
      count: response.teams.nodes.length,
      pageInfo: response.teams.pageInfo,
    };
  }

  // ===== USER OPERATIONS =====
  
  async getUser(inputData, context, apiKey) {
    const userId = inputData.userId;
    
    if (!userId) throw new Error('User ID is required');

    const query = `
      query User($id: String!) {
        user(id: $id) {
          id
          name
          email
          displayName
          avatarUrl
          active
          admin
          createdAt
          updatedAt
        }
      }
    `;

    const variables = { id: userId };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'getUser',
      user: response.user,
    };
  }

  async getCurrentUser(inputData, context, apiKey) {
    const query = `
      query Viewer {
        viewer {
          id
          name
          email
          displayName
          avatarUrl
          active
          admin
          createdAt
          updatedAt
        }
      }
    `;

    const response = await this.makeGraphQLRequest(query, {}, apiKey);
    
    return {
      success: true,
      operation: 'getCurrentUser',
      user: response.viewer,
    };
  }

  async listUsers(inputData, context, apiKey) {
    const first = inputData.first || inputData.limit || 50;

    const query = `
      query Users($first: Int) {
        users(first: $first) {
          nodes {
            id
            name
            email
            displayName
            avatarUrl
            active
            admin
            createdAt
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const variables = { first };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'listUsers',
      users: response.users.nodes,
      count: response.users.nodes.length,
      pageInfo: response.users.pageInfo,
    };
  }

  // ===== WORKFLOW STATE OPERATIONS =====
  
  async listWorkflowStates(inputData, context, apiKey) {
    const teamId = inputData.teamId;
    const first = inputData.first || inputData.limit || 50;

    const query = `
      query WorkflowStates($filter: WorkflowStateFilter, $first: Int) {
        workflowStates(filter: $filter, first: $first) {
          nodes {
            id
            name
            type
            color
            position
            description
            team {
              id
              name
            }
            createdAt
            updatedAt
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const variables = {
      first,
      filter: {},
    };

    if (teamId) variables.filter.team = { id: { eq: teamId } };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'listWorkflowStates',
      workflowStates: response.workflowStates.nodes,
      count: response.workflowStates.nodes.length,
      pageInfo: response.workflowStates.pageInfo,
    };
  }

  // ===== LABEL OPERATIONS =====
  
  async createLabel(inputData, context, apiKey) {
    const name = inputData.name;
    const teamId = inputData.teamId;
    
    if (!name) throw new Error('Label name is required');
    if (!teamId) throw new Error('Team ID is required');

    const mutation = `
      mutation IssueLabelCreate($input: IssueLabelCreateInput!) {
        issueLabelCreate(input: $input) {
          success
          issueLabel {
            id
            name
            color
            description
            createdAt
            updatedAt
          }
        }
      }
    `;

    const variables = {
      input: {
        name,
        teamId,
      },
    };

    if (inputData.color) variables.input.color = inputData.color;
    if (inputData.description) variables.input.description = inputData.description;

    const response = await this.makeGraphQLRequest(mutation, variables, apiKey);
    
    return {
      success: true,
      operation: 'createLabel',
      label: response.issueLabelCreate.issueLabel,
    };
  }

  async listLabels(inputData, context, apiKey) {
    const teamId = inputData.teamId;
    const first = inputData.first || inputData.limit || 50;

    const query = `
      query IssueLabels($filter: IssueLabelFilter, $first: Int) {
        issueLabels(filter: $filter, first: $first) {
          nodes {
            id
            name
            color
            description
            team {
              id
              name
            }
            createdAt
            updatedAt
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const variables = {
      first,
      filter: {},
    };

    if (teamId) variables.filter.team = { id: { eq: teamId } };

    const response = await this.makeGraphQLRequest(query, variables, apiKey);
    
    return {
      success: true,
      operation: 'listLabels',
      labels: response.issueLabels.nodes,
      count: response.issueLabels.nodes.length,
      pageInfo: response.issueLabels.pageInfo,
    };
  }

  // ===== GRAPHQL REQUEST HELPER =====
  
  async makeGraphQLRequest(query, variables, apiKey) {
    const options = {
      method: 'POST',
      headers: {
        'Authorization': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables,
      }),
    };

    const response = await fetch(this.apiUrl, options);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `HTTP ${response.status}`);
    }

    const result = await response.json();

    if (result.errors) {
      throw new Error(result.errors[0].message || 'GraphQL error');
    }

    return result.data;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Linear',
      description: 'Interact with Linear issues, projects, and teams',
      icon: '📐',
      color: '#5E6AD2', // Linear Purple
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
          credentialType: 'linear',
          label: 'Connect Credential',
          description: 'Select your saved linear credential',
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
            { value: 'deleteIssue', label: 'Delete Issue' },
            { value: 'archiveIssue', label: 'Archive Issue' },
            { value: 'addComment', label: 'Add Comment' },
            { value: 'updateComment', label: 'Update Comment' },
            { value: 'deleteComment', label: 'Delete Comment' },
            { value: 'createProject', label: 'Create Project' },
            { value: 'updateProject', label: 'Update Project' },
            { value: 'getProject', label: 'Get Project' },
            { value: 'listProjects', label: 'List Projects' },
            { value: 'deleteProject', label: 'Delete Project' },
            { value: 'getTeam', label: 'Get Team' },
            { value: 'listTeams', label: 'List Teams' },
            { value: 'getUser', label: 'Get User' },
            { value: 'getCurrentUser', label: 'Get Current User' },
            { value: 'listUsers', label: 'List Users' },
            { value: 'listWorkflowStates', label: 'List Workflow States' },
            { value: 'createLabel', label: 'Create Label' },
            { value: 'listLabels', label: 'List Labels' },
          ],
          default: 'createIssue',
        },
        apiKey: {
          type: 'password',
          label: 'API Key',
          required: true,
          description: 'Linear API key from Settings > API',
        },
      },
    };
  }

  validateConfig(config) {
    if (!config.apiKey) {
      throw new Error('API key is required');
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

module.exports = LinearNode;
