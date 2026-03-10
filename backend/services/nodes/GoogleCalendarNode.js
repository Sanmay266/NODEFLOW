/**
 * Google Calendar Node
 * Create, read, update, and manage Google Calendar events
 * 
 * Features automatic token refresh via GoogleApiHelper
 */

const ActionNode = require('../ActionNode');
const googleApiHelper = require('../GoogleApiHelper');

class GoogleCalendarNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.operation = config.operation || 'list';
    this.calendarId = config.calendarId || 'primary';
    
    // Event options
    this.eventId = config.eventId || '';
    this.summary = config.summary || '';
    this.description = config.description || '';
    this.location = config.location || '';
    this.startDateTime = config.startDateTime || '';
    this.endDateTime = config.endDateTime || '';
    this.startDate = config.startDate || ''; // For all-day events
    this.endDate = config.endDate || '';
    this.allDay = config.allDay || false;
    this.timeZone = config.timeZone || 'UTC';
    
    // Attendees
    this.attendees = config.attendees || [];
    this.sendNotifications = config.sendNotifications !== false;
    
    // Recurrence
    this.recurrence = config.recurrence || null;
    
    // List options
    this.maxResults = config.maxResults || 50;
    this.timeMin = config.timeMin || '';
    this.timeMax = config.timeMax || '';
    this.query = config.query || '';
    
    // Reminder
    this.reminders = config.reminders || [];
    
    this.operationCount = 0;
  }

  async performExecution(inputs, context) {
    this._storeExecutionContext(inputs, context);

    const credentials = context.getNodeCredentials(this.id);
    if (!credentials?.data?.accessToken) {
      throw new Error('Google OAuth credentials required. Please connect your Google account.');
    }

    // Store full credentials for token refresh support
    this.credentials = credentials.data;
    const inputData = this.extractInputData(inputs);

    switch (this.operation) {
      case 'list':
        return await this.listEvents(inputData);
      case 'get':
        return await this.getEvent(inputData);
      case 'create':
        return await this.createEvent(inputData);
      case 'update':
        return await this.updateEvent(inputData);
      case 'delete':
        return await this.deleteEvent(inputData);
      case 'quickAdd':
        return await this.quickAddEvent(inputData);
      case 'listCalendars':
        return await this.listCalendars();
      case 'freeBusy':
        return await this.getFreeBusy(inputData);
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

  async listEvents(inputData) {
    const calendarId = inputData.calendarId || this.calendarId;
    const maxResults = inputData.maxResults || this.maxResults;
    
    const params = new URLSearchParams({
      maxResults: maxResults.toString(),
      singleEvents: 'true',
      orderBy: 'startTime',
    });

    // Time range
    const timeMin = inputData.timeMin || this.timeMin || new Date().toISOString();
    params.append('timeMin', timeMin);
    
    if (inputData.timeMax || this.timeMax) {
      params.append('timeMax', inputData.timeMax || this.timeMax);
    }

    // Search query
    if (inputData.query || this.query) {
      params.append('q', inputData.query || this.query);
    }

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
      'GET',
    );

    this.operationCount++;
    return {
      calendarId,
      eventCount: response.items?.length || 0,
      events: (response.items || []).map(this.formatEvent),
    };
  }

  async getEvent(inputData) {
    const calendarId = inputData.calendarId || this.calendarId;
    const eventId = inputData.eventId || this.eventId;

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      'GET',
    );

    return this.formatEvent(response);
  }

  async createEvent(inputData) {
    const calendarId = inputData.calendarId || this.resolveConfigValue(this.calendarId);
    const allDay = inputData.allDay ?? this.allDay;

    const event = {
      summary: inputData.summary || this.resolveConfigValue(this.summary),
      description: inputData.description || this.resolveConfigValue(this.description),
      location: inputData.location || this.resolveConfigValue(this.location),
    };

    // Set start/end times
    if (allDay) {
      event.start = { date: inputData.startDate || this.resolveConfigValue(this.startDate) };
      event.end = { date: inputData.endDate || this.resolveConfigValue(this.endDate) || inputData.startDate || this.resolveConfigValue(this.startDate) };
    } else {
      const timeZone = inputData.timeZone || this.timeZone;
      event.start = { 
        dateTime: inputData.startDateTime || this.resolveConfigValue(this.startDateTime),
        timeZone, 
      };
      event.end = { 
        dateTime: inputData.endDateTime || this.resolveConfigValue(this.endDateTime),
        timeZone, 
      };
    }

    // Attendees with runtime email validation
    const attendees = inputData.attendees || this.attendees;
    if (attendees.length > 0) {
      // FIXED: Runtime validation for attendee emails after variable resolution
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      event.attendees = attendees.map(email => {
        const emailStr = typeof email === 'string' ? email : email.email;
        
        // Validate email format at runtime
        if (emailStr && !emailRegex.test(emailStr)) {
          throw new Error(`Invalid email format for attendee: ${emailStr}. Please provide a valid email address.`);
        }
        
        return typeof email === 'string' ? { email: emailStr } : email;
      });
    }

    // Recurrence
    if (inputData.recurrence || this.recurrence) {
      event.recurrence = inputData.recurrence || this.recurrence;
    }

    // Reminders
    const reminders = inputData.reminders || this.reminders;
    if (reminders.length > 0) {
      event.reminders = {
        useDefault: false,
        overrides: reminders,
      };
    }

    const sendUpdates = (inputData.sendNotifications ?? this.sendNotifications) ? 'all' : 'none';

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?sendUpdates=${sendUpdates}`,
      'POST',
      event,
    );

    this.operationCount++;
    return this.formatEvent(response);
  }

  async updateEvent(inputData) {
    const calendarId = inputData.calendarId || this.resolveConfigValue(this.calendarId);
    const eventId = inputData.eventId || this.resolveConfigValue(this.eventId);

    // Get existing event first
    const existing = await this.getEvent({ calendarId, eventId });

    const event = {
      summary: inputData.summary || this.resolveConfigValue(this.summary) || existing.summary,
      description: inputData.description ?? this.resolveConfigValue(this.description) ?? existing.description,
      location: inputData.location ?? this.resolveConfigValue(this.location) ?? existing.location,
    };

    // Update times if provided
    const allDay = inputData.allDay ?? this.allDay;
    if (allDay) {
      if (inputData.startDate || this.startDate) {
        event.start = { date: inputData.startDate || this.startDate };
        event.end = { date: inputData.endDate || this.endDate || inputData.startDate || this.startDate };
      }
    } else {
      if (inputData.startDateTime || this.startDateTime) {
        const timeZone = inputData.timeZone || this.timeZone;
        event.start = { dateTime: inputData.startDateTime || this.startDateTime, timeZone };
        event.end = { dateTime: inputData.endDateTime || this.endDateTime, timeZone };
      }
    }

    // Update attendees if provided with runtime validation
    if (inputData.attendees || this.attendees.length > 0) {
      const attendees = inputData.attendees || this.attendees;
      
      // FIXED: Runtime validation for attendee emails after variable resolution
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      event.attendees = attendees.map(email => {
        const emailStr = typeof email === 'string' ? email : email.email;
        
        // Validate email format at runtime
        if (emailStr && !emailRegex.test(emailStr)) {
          throw new Error(`Invalid email format for attendee: ${emailStr}. Please provide a valid email address.`);
        }
        
        return typeof email === 'string' ? { email: emailStr } : email;
      });
    }

    const sendUpdates = (inputData.sendNotifications ?? this.sendNotifications) ? 'all' : 'none';

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}?sendUpdates=${sendUpdates}`,
      'PUT',
      event,
    );

    this.operationCount++;
    return this.formatEvent(response);
  }

  async deleteEvent(inputData) {
    const calendarId = inputData.calendarId || this.resolveConfigValue(this.calendarId);
    const eventId = inputData.eventId || this.resolveConfigValue(this.eventId);
    const sendUpdates = (inputData.sendNotifications ?? this.sendNotifications) ? 'all' : 'none';

    await this.makeGoogleRequest(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}?sendUpdates=${sendUpdates}`,
      'DELETE',
    );

    this.operationCount++;
    return { eventId, deleted: true };
  }

  async quickAddEvent(inputData) {
    const calendarId = inputData.calendarId || this.resolveConfigValue(this.calendarId);
    const text = inputData.text || inputData.summary || this.resolveConfigValue(this.summary);

    const response = await this.makeGoogleRequest(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/quickAdd?text=${encodeURIComponent(text)}`,
      'POST',
    );

    this.operationCount++;
    return this.formatEvent(response);
  }

  async listCalendars() {
    const response = await this.makeGoogleRequest(
      'https://www.googleapis.com/calendar/v3/users/me/calendarList',
      'GET',
    );

    return {
      calendars: (response.items || []).map(cal => ({
        id: cal.id,
        summary: cal.summary,
        description: cal.description,
        primary: cal.primary || false,
        accessRole: cal.accessRole,
        backgroundColor: cal.backgroundColor,
        timeZone: cal.timeZone,
      })),
    };
  }

  async getFreeBusy(inputData) {
    const timeMin = inputData.timeMin || this.timeMin || new Date().toISOString();
    const timeMax = inputData.timeMax || this.timeMax;
    const calendars = inputData.calendars || [this.calendarId];

    if (!timeMax) {
      throw new Error('timeMax is required for free/busy query');
    }

    const response = await this.makeGoogleRequest(
      'https://www.googleapis.com/calendar/v3/freeBusy',
      'POST',
      {
        timeMin,
        timeMax,
        items: calendars.map(id => ({ id })),
      },
    );

    const result = {};
    for (const [calId, data] of Object.entries(response.calendars || {})) {
      result[calId] = {
        busy: data.busy || [],
        errors: data.errors,
      };
    }

    return { timeMin, timeMax, calendars: result };
  }

  formatEvent(event) {
    return {
      eventId: event.id,
      summary: event.summary,
      description: event.description,
      location: event.location,
      start: event.start?.dateTime || event.start?.date,
      end: event.end?.dateTime || event.end?.date,
      allDay: !!event.start?.date,
      timeZone: event.start?.timeZone,
      status: event.status,
      htmlLink: event.htmlLink,
      creator: event.creator,
      organizer: event.organizer,
      attendees: event.attendees?.map(a => ({
        email: a.email,
        displayName: a.displayName,
        responseStatus: a.responseStatus,
      })),
      recurrence: event.recurrence,
      created: event.created,
      updated: event.updated,
    };
  }

  async makeGoogleRequest(url, method, body = null) {
    // Use GoogleApiHelper for automatic token refresh
    return await googleApiHelper.makeRequest(url, method, this.credentials, body);
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Calendar',
      description: 'Create, read, and manage Google Calendar events',
      category: 'integrations',
      icon: '📅',
      color: '#4285F4',
      inputs: [{ id: 'main', name: 'Input', type: 'object' }],
      outputs: [{ id: 'success', name: 'Success', type: 'object' }],
      configSchema: {
        operation: {
          type: 'select',
          label: 'Operation',
          options: ['list', 'get', 'create', 'update', 'delete', 'quickAdd', 'listCalendars', 'freeBusy'],
          default: 'list',
        },
        calendarId: {
          type: 'string',
          label: 'Calendar ID',
          default: 'primary',
          placeholder: 'primary or calendar email',
        },
        eventId: {
          type: 'string',
          label: 'Event ID',
          showIf: { operation: ['get', 'update', 'delete'] },
        },
        summary: {
          type: 'string',
          label: 'Event Title',
          showIf: { operation: ['create', 'update', 'quickAdd'] },
        },
        description: {
          type: 'textarea',
          label: 'Description',
          showIf: { operation: ['create', 'update'] },
        },
        location: {
          type: 'string',
          label: 'Location',
          showIf: { operation: ['create', 'update'] },
        },
        allDay: {
          type: 'boolean',
          label: 'All Day Event',
          default: false,
          showIf: { operation: ['create', 'update'] },
        },
        startDateTime: {
          type: 'string',
          label: 'Start Date/Time',
          placeholder: '2024-01-15T09:00:00',
          showIf: { operation: ['create', 'update'] },
        },
        endDateTime: {
          type: 'string',
          label: 'End Date/Time',
          placeholder: '2024-01-15T10:00:00',
          showIf: { operation: ['create', 'update'] },
        },
        timeZone: {
          type: 'string',
          label: 'Time Zone',
          default: 'UTC',
          showIf: { operation: ['create', 'update'] },
        },
        attendees: {
          type: 'array',
          label: 'Attendees (emails)',
          showIf: { operation: ['create', 'update'] },
        },
        sendNotifications: {
          type: 'boolean',
          label: 'Send Notifications',
          default: true,
          showIf: { operation: ['create', 'update', 'delete'] },
        },
        timeMin: {
          type: 'string',
          label: 'Start Time',
          placeholder: 'ISO date string',
          showIf: { operation: ['list', 'freeBusy'] },
        },
        timeMax: {
          type: 'string',
          label: 'End Time',
          placeholder: 'ISO date string',
          showIf: { operation: ['list', 'freeBusy'] },
        },
        maxResults: {
          type: 'number',
          label: 'Max Results',
          default: 50,
          showIf: { operation: 'list' },
        },
        query: {
          type: 'string',
          label: 'Search Query',
          showIf: { operation: 'list' },
        },
      },
      credentials: {
        required: true,
        type: 'oauth2',
        provider: 'google',
        scopes: ['https://www.googleapis.com/auth/calendar'],
      },
    };
  }

  validateConfig(config) {
    const validOperations = ['list', 'get', 'create', 'update', 'delete', 'quickAdd', 'listCalendars', 'freeBusy'];
    
    // Validate operation
    if (config.operation && !validOperations.includes(config.operation)) {
      throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
    }

    // Validate eventId for operations that require it
    const eventIdRequiredOps = ['get', 'update', 'delete'];
    if (eventIdRequiredOps.includes(config.operation) && !config.eventId) {
      throw new Error(`Event ID is required for ${config.operation} operation`);
    }

    // Validate create operation
    if (config.operation === 'create') {
      if (!config.summary) {
        throw new Error('Event title (summary) is required for create operation');
      }
      
      if (config.allDay) {
        if (!config.startDate) {
          throw new Error('Start date is required for all-day events');
        }
      } else {
        if (!config.startDateTime) {
          throw new Error('Start date/time is required for timed events');
        }
        if (!config.endDateTime) {
          throw new Error('End date/time is required for timed events');
        }
      }
    }

    // Validate quickAdd operation
    if (config.operation === 'quickAdd' && !config.summary && !config.text) {
      throw new Error('Event text/summary is required for quickAdd operation');
    }

    // Validate freeBusy operation
    if (config.operation === 'freeBusy' && !config.timeMax) {
      throw new Error('timeMax is required for freeBusy operation');
    }

    // Validate maxResults
    if (config.maxResults !== undefined) {
      if (typeof config.maxResults !== 'number' || isNaN(config.maxResults)) {
        throw new Error('maxResults must be a valid number');
      }
      if (config.maxResults < 1 || config.maxResults > 2500) {
        throw new Error('maxResults must be between 1 and 2500');
      }
    }

    // Validate attendees format
    if (config.attendees !== undefined) {
      if (!Array.isArray(config.attendees)) {
        throw new Error('Attendees must be an array');
      }
      for (const attendee of config.attendees) {
        if (typeof attendee === 'string') {
          // Basic email validation
          if (!attendee.includes('{{')) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(attendee)) {
              throw new Error(`Invalid email format for attendee: ${attendee}`);
            }
          }
        }
      }
    }

    // Validate date/time formats
    if (config.startDateTime && !config.startDateTime.includes('{{')) {
      const date = new Date(config.startDateTime);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid startDateTime format. Use ISO 8601 format (e.g., 2024-01-15T09:00:00)');
      }
    }

    if (config.endDateTime && !config.endDateTime.includes('{{')) {
      const date = new Date(config.endDateTime);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid endDateTime format. Use ISO 8601 format (e.g., 2024-01-15T10:00:00)');
      }
    }

    return super.validateConfig(config);
  }
}

module.exports = GoogleCalendarNode;
