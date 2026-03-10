/**
 * Google Tasks Node
 * Create, read, update, and manage Google Tasks
 * 
 * Features automatic token refresh via GoogleApiHelper
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleTasksNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'list';
    
    // Task list options
    this.taskListId = config.taskListId || '@default';
    
    // Task options
    this.taskId = config.taskId || '';
    this.title = config.title || '';
    this.notes = config.notes || '';
    this.due = config.due || '';
    this.status = config.status || 'needsAction'; // needsAction or completed
    this.parent = config.parent || '';
    this.previous = config.previous || '';
    
    // List options
    this.maxResults = config.maxResults || 100;
    this.showCompleted = config.showCompleted !== false;
    this.showHidden = config.showHidden || false;
    this.dueMin = config.dueMin || '';
    this.dueMax = config.dueMax || '';
    
    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required. Please connect your Google account.');
    }

    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'list':
        return await this.listTasks(inputData);
      case 'get':
        return await this.getTask(inputData);
      case 'create':
        return await this.createTask(inputData);
      case 'update':
        return await this.updateTask(inputData);
      case 'delete':
        return await this.deleteTask(inputData);
      case 'move':
        return await this.moveTask(inputData);
      case 'clear':
        return await this.clearCompletedTasks(inputData);
      case 'listTaskLists':
        return await this.listTaskLists();
      default:
        throw new Error(`Unknown operation: ${this.operation}`);
    }
  }

  extractInputData(inputs) {
    if (inputs?.main?.[0]?.json) {
      return inputs.main[0].json;
    }
    return inputs || {};
  }

  async listTasks(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;
    const maxResults = inputData.maxResults || this.maxResults;
    const showCompleted = inputData.showCompleted ?? this.showCompleted;
    const showHidden = inputData.showHidden ?? this.showHidden;

    const params = new URLSearchParams({
      maxResults: maxResults.toString(),
      showCompleted: showCompleted.toString(),
      showHidden: showHidden.toString(),
    });

    if (inputData.dueMin || this.dueMin) {
      params.append('dueMin', inputData.dueMin || this.dueMin);
    }
    if (inputData.dueMax || this.dueMax) {
      params.append('dueMax', inputData.dueMax || this.dueMax);
    }

    const response = await this.makeGoogleRequest(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks?${params}`,
      'GET',
    );

    this.operationCount++;
    return {
      taskListId,
      taskCount: response.items?.length || 0,
      tasks: (response.items || []).map(this.formatTask),
    };
  }

  async getTask(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;
    const taskId = inputData.taskId || this.taskId;

    const response = await this.makeGoogleRequest(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}`,
      'GET',
    );

    return this.formatTask(response);
  }

  async createTask(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;
    const title = inputData.title || this.title;
    const notes = inputData.notes || this.notes;
    const due = inputData.due || this.due;
    const parent = inputData.parent || this.parent;
    const previous = inputData.previous || this.previous;

    if (!title) {
      throw new Error('Task title is required');
    }

    const task = { title };
    if (notes) task.notes = notes;
    if (due) task.due = new Date(due).toISOString();

    let url = `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks`;
    const params = new URLSearchParams();
    if (parent) params.append('parent', parent);
    if (previous) params.append('previous', previous);
    if (params.toString()) url += `?${params}`;

    const response = await this.makeGoogleRequest(url, 'POST', task);

    this.operationCount++;
    return this.formatTask(response);
  }

  async updateTask(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;
    const taskId = inputData.taskId || this.taskId;

    // Get existing task
    const existing = await this.getTask({ taskListId, taskId });

    const task = {
      title: inputData.title || this.title || existing.title,
      notes: inputData.notes ?? this.notes ?? existing.notes,
      status: inputData.status || this.status || existing.status,
    };

    if (inputData.due || this.due) {
      task.due = new Date(inputData.due || this.due).toISOString();
    } else if (existing.due) {
      task.due = existing.due;
    }

    const response = await this.makeGoogleRequest(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}`,
      'PUT',
      task,
    );

    this.operationCount++;
    return this.formatTask(response);
  }

  async deleteTask(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;
    const taskId = inputData.taskId || this.taskId;

    await this.makeGoogleRequest(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}`,
      'DELETE',
    );

    this.operationCount++;
    return { taskId, deleted: true };
  }

  async moveTask(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;
    const taskId = inputData.taskId || this.taskId;
    const parent = inputData.parent || this.parent;
    const previous = inputData.previous || this.previous;

    const params = new URLSearchParams();
    if (parent) params.append('parent', parent);
    if (previous) params.append('previous', previous);

    const response = await this.makeGoogleRequest(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}/move?${params}`,
      'POST',
    );

    this.operationCount++;
    return this.formatTask(response);
  }

  async clearCompletedTasks(inputData) {
    const taskListId = inputData.taskListId || this.taskListId;

    await this.makeGoogleRequest(
      `https://tasks.googleapis.com/tasks/v1/lists/${taskListId}/clear`,
      'POST',
    );

    this.operationCount++;
    return { taskListId, cleared: true };
  }

  async listTaskLists() {
    const response = await this.makeGoogleRequest(
      'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
      'GET',
    );

    return {
      taskLists: (response.items || []).map(list => ({
        id: list.id,
        title: list.title,
        updated: list.updated,
      })),
    };
  }

  formatTask(task) {
    return {
      taskId: task.id,
      title: task.title,
      notes: task.notes,
      status: task.status,
      due: task.due,
      completed: task.completed,
      parent: task.parent,
      position: task.position,
      updated: task.updated,
      selfLink: task.selfLink,
    };
  }

  async makeGoogleRequest(url, method, body = null) {
    return await googleApiHelper.makeRequest(url, method, this.credentials, body);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Tasks',
      description: 'Create, read, and manage Google Tasks',
      category: 'integrations',
      icon: '✓',
      color: '#4285F4',
      inputs: [{ id: 'main', name: 'Input', type: 'object' }],
      outputs: [{ id: 'success', name: 'Success', type: 'object' }],
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/tasks'],
      },
    };
  }
}

module.exports = GoogleTasksNode;
