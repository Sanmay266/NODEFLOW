/**
 * Google Tasks Node Schema
 * Full Google Tasks API integration for tasks, task lists, and subtasks
 */

import { COMMON_FIELDS } from '../common-fields.js';

const googleTasksSchema = {
  type: 'google-tasks',
  category: 'integrations',
  name: 'Google Tasks',
  description: 'Create, read, and manage Google Tasks with subtasks and recurring support',
  icon: '✓',
  color: '#4285F4',
  hasErrorPort: true,
  credentialType: 'google',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'Credential',
      required: true,
      provider: 'google',
      scope: 'tasks',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'task', label: 'Task' },
        { value: 'taskList', label: 'Task List' }
      ],
      default: 'task',
      group: 'operation'
    },

    // Task Operations
    taskOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Task' },
        { value: 'get', label: 'Get Task' },
        { value: 'update', label: 'Update Task' },
        { value: 'delete', label: 'Delete Task' },
        { value: 'list', label: 'List Tasks' },
        { value: 'move', label: 'Move Task' },
        { value: 'complete', label: 'Mark Complete' },
        { value: 'uncomplete', label: 'Mark Incomplete' },
        { value: 'clear', label: 'Clear Completed' },
        { value: 'createSubtask', label: 'Create Subtask' },
        { value: 'reorder', label: 'Reorder Task' }
      ],
      default: 'list',
      showIf: { resource: 'task' },
      group: 'operation'
    },
    
    // Task List Operations
    taskListOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Task List' },
        { value: 'get', label: 'Get Task List' },
        { value: 'update', label: 'Update Task List' },
        { value: 'delete', label: 'Delete Task List' },
        { value: 'list', label: 'List Task Lists' }
      ],
      default: 'list',
      showIf: { resource: 'taskList' },
      group: 'operation'
    },
    
    // Task List Selection
    taskListId: {
      type: 'string',
      label: 'Task List ID',
      default: '@default',
      placeholder: '@default',
      description: 'Use @default for primary task list',
      showIf: { resource: 'task' },
      group: 'taskList'
    },
    
    // Task Identifiers
    taskId: {
      type: 'string',
      label: 'Task ID',
      showIf: { 
        resource: 'task',
        taskOperation: ['get', 'update', 'delete', 'move', 'complete', 'uncomplete', 'createSubtask', 'reorder']
      },
      group: 'task'
    },
    
    // Task Fields
    title: {
      type: 'string',
      label: 'Task Title',
      required: true,
      showIf: { 
        resource: ['task', 'taskList'],
        taskOperation: ['create', 'update', 'createSubtask'],
        taskListOperation: ['create', 'update']
      },
      group: 'task'
    },
    
    notes: {
      type: 'textarea',
      label: 'Notes',
      placeholder: 'Task description or notes',
      showIf: { resource: 'task', taskOperation: ['create', 'update', 'createSubtask'] },
      group: 'task'
    },

    // Due Date
    due: {
      type: 'string',
      label: 'Due Date',
      placeholder: '2024-01-15T10:00:00Z',
      description: 'RFC 3339 timestamp',
      showIf: { resource: 'task', taskOperation: ['create', 'update', 'createSubtask'] },
      group: 'schedule'
    },
    
    // Status
    status: {
      type: 'select',
      label: 'Status',
      options: [
        { value: 'needsAction', label: 'Needs Action' },
        { value: 'completed', label: 'Completed' }
      ],
      default: 'needsAction',
      showIf: { resource: 'task', taskOperation: 'update' },
      group: 'task'
    },
    
    // Recurring Tasks
    recurrence: {
      type: 'object',
      label: 'Recurrence',
      collapsible: true,
      showIf: { resource: 'task', taskOperation: ['create', 'update'] },
      group: 'recurrence',
      properties: {
        enabled: {
          type: 'toggle',
          label: 'Enable Recurrence',
          default: false
        },
        frequency: {
          type: 'select',
          label: 'Frequency',
          options: [
            { value: 'DAILY', label: 'Daily' },
            { value: 'WEEKLY', label: 'Weekly' },
            { value: 'MONTHLY', label: 'Monthly' },
            { value: 'YEARLY', label: 'Yearly' }
          ],
          default: 'WEEKLY',
          showIf: { enabled: true }
        },
        interval: {
          type: 'number',
          label: 'Interval',
          default: 1,
          min: 1,
          max: 99,
          description: 'Repeat every X days/weeks/months',
          showIf: { enabled: true }
        },
        daysOfWeek: {
          type: 'multiselect',
          label: 'Days of Week',
          options: [
            { value: 'MO', label: 'Monday' },
            { value: 'TU', label: 'Tuesday' },
            { value: 'WE', label: 'Wednesday' },
            { value: 'TH', label: 'Thursday' },
            { value: 'FR', label: 'Friday' },
            { value: 'SA', label: 'Saturday' },
            { value: 'SU', label: 'Sunday' }
          ],
          showIf: { enabled: true, frequency: 'WEEKLY' }
        },
        endDate: {
          type: 'string',
          label: 'End Date',
          placeholder: '2024-12-31',
          showIf: { enabled: true }
        },
        count: {
          type: 'number',
          label: 'Occurrences',
          min: 1,
          max: 999,
          description: 'Number of times to repeat',
          showIf: { enabled: true }
        }
      }
    },

    // Move/Reorder
    parentTaskId: {
      type: 'string',
      label: 'Parent Task ID',
      placeholder: 'Task ID to nest under',
      description: 'Make this a subtask of another task',
      showIf: { resource: 'task', taskOperation: ['move', 'createSubtask'] },
      group: 'hierarchy'
    },
    
    previousTaskId: {
      type: 'string',
      label: 'Previous Task ID',
      placeholder: 'Task ID to position after',
      description: 'Position after this task in the list',
      showIf: { resource: 'task', taskOperation: ['move', 'reorder'] },
      group: 'hierarchy'
    },
    
    // List Filters
    showCompleted: {
      type: 'boolean',
      label: 'Show Completed',
      default: true,
      description: 'Include completed tasks',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    showDeleted: {
      type: 'boolean',
      label: 'Show Deleted',
      default: false,
      description: 'Include deleted tasks',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    showHidden: {
      type: 'boolean',
      label: 'Show Hidden',
      default: false,
      description: 'Include hidden tasks',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    dueMin: {
      type: 'string',
      label: 'Due After',
      placeholder: '2024-01-01T00:00:00Z',
      description: 'Filter tasks due after this date',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    dueMax: {
      type: 'string',
      label: 'Due Before',
      placeholder: '2024-12-31T23:59:59Z',
      description: 'Filter tasks due before this date',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    completedMin: {
      type: 'string',
      label: 'Completed After',
      placeholder: '2024-01-01T00:00:00Z',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    completedMax: {
      type: 'string',
      label: 'Completed Before',
      placeholder: '2024-12-31T23:59:59Z',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },
    
    updatedMin: {
      type: 'string',
      label: 'Updated After',
      placeholder: '2024-01-01T00:00:00Z',
      description: 'Filter tasks updated after this date',
      showIf: { resource: 'task', taskOperation: 'list' },
      group: 'filters'
    },

    // Pagination
    maxResults: {
      type: 'number',
      label: 'Max Results',
      default: 100,
      min: 1,
      max: 100,
      showIf: { 
        resource: ['task', 'taskList'],
        taskOperation: 'list',
        taskListOperation: 'list'
      },
      group: 'pagination'
    },
    
    pageToken: {
      type: 'string',
      label: 'Page Token',
      placeholder: 'Token from previous response',
      showIf: { 
        resource: ['task', 'taskList'],
        taskOperation: 'list',
        taskListOperation: 'list'
      },
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'taskList', label: 'Task List', defaultOpen: true },
    { id: 'task', label: 'Task', defaultOpen: true },
    { id: 'schedule', label: 'Schedule', defaultOpen: true },
    { id: 'recurrence', label: 'Recurrence', defaultOpen: false },
    { id: 'hierarchy', label: 'Hierarchy', defaultOpen: false },
    { id: 'filters', label: 'Filters', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Task',
      config: {
        resource: 'task',
        taskOperation: 'create',
        taskListId: '@default',
        title: 'Review project proposal',
        notes: 'Check budget and timeline',
        due: '2024-01-20T17:00:00Z'
      }
    },
    {
      name: 'Create Subtask',
      config: {
        resource: 'task',
        taskOperation: 'createSubtask',
        taskListId: '@default',
        taskId: 'parent-task-id',
        title: 'Review budget section',
        notes: 'Focus on Q1 projections'
      }
    },
    {
      name: 'List Pending Tasks',
      config: {
        resource: 'task',
        taskOperation: 'list',
        taskListId: '@default',
        showCompleted: false,
        maxResults: 50
      }
    },
    {
      name: 'Create Recurring Task',
      config: {
        resource: 'task',
        taskOperation: 'create',
        taskListId: '@default',
        title: 'Weekly team standup',
        recurrence: {
          enabled: true,
          frequency: 'WEEKLY',
          interval: 1,
          daysOfWeek: ['MO', 'WE', 'FR']
        }
      }
    },
    {
      name: 'Create Task List',
      config: {
        resource: 'taskList',
        taskListOperation: 'create',
        title: 'Project Alpha Tasks'
      }
    }
  ]
};

export default googleTasksSchema;
