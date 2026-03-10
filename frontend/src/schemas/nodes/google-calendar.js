import { COMMON_FIELDS } from '../common-fields.js';

const googleCalendarSchema = {
  type: 'google-calendar',
  category: 'integrations',
  name: 'Google Calendar',
  description: 'Create, read, and manage Google Calendar events',
  icon: '📅',
  color: '#4285F4',
  hasErrorPort: true,
  credentialType: 'google',

  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],

  configSchema: {
    credentialId: {
      type: 'credential',
      label: 'Credential',
      required: true,
      provider: 'google',
      scope: 'full'
    },
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'event', label: 'Event' },
        { value: 'calendar', label: 'Calendar' }
      ],
      default: 'event'
    },
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create' },
        { value: 'get', label: 'Get' },
        { value: 'getMany', label: 'Get Many' },
        { value: 'update', label: 'Update' },
        { value: 'delete', label: 'Delete' }
      ],
      default: 'getMany'
    },
    calendarId: {
      type: 'string',
      label: 'Calendar ID',
      default: 'primary'
    },
    summary: {
      type: 'string',
      label: 'Event Title',
      showIf: { operation: ['create', 'update'] }
    },
    start: {
      type: 'string',
      label: 'Start Date/Time',
      placeholder: '2024-01-15T09:00:00',
      showIf: { operation: ['create', 'update'] }
    },
    end: {
      type: 'string',
      label: 'End Date/Time',
      placeholder: '2024-01-15T10:00:00',
      showIf: { operation: ['create', 'update'] }
    },
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },

  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'event', label: 'Event', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],

  examples: [
    {
      name: 'List Events',
      config: {
        resource: 'event',
        operation: 'getMany',
        calendarId: 'primary'
      }
    },
    {
      name: 'Create Event',
      config: {
        resource: 'event',
        operation: 'create',
        calendarId: 'primary',
        summary: 'Team Meeting',
        start: '2024-01-15T09:00:00',
        end: '2024-01-15T10:00:00'
      }
    }
  ]
};

export default googleCalendarSchema;