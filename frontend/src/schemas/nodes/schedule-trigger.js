const scheduleTriggerSchema = {
  type: 'schedule-trigger',
  category: 'triggers',
  name: 'Schedule Trigger',
  description: 'Trigger workflow on a schedule (cron)',
  icon: '⏰',
  color: '#059669',
  isTrigger: true,
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Trigger', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    scheduleMode: {
      type: 'select',
      label: 'Schedule Mode',
      options: [
        { value: 'simple', label: 'Simple Interval' },
        { value: 'cron', label: 'Advanced (Cron)' }
      ],
      default: 'simple'
    },
    rule: {
      type: 'select',
      label: 'Trigger Interval',
      options: [
        { value: 'minutes', label: 'Minutes' },
        { value: 'hours', label: 'Hours' },
        { value: 'days', label: 'Days' }
      ],
      default: 'hours',
      showIf: { scheduleMode: 'simple' }
    },
    interval: {
      type: 'number',
      label: 'Every',
      default: 1,
      min: 1,
      max: 60,
      showIf: { scheduleMode: 'simple' }
    },
    cronExpression: {
      type: 'cronBuilder',
      label: 'Schedule',
      default: '0 * * * *',
      showIf: { scheduleMode: 'cron' }
    },
    timezone: {
      type: 'select',
      label: 'Timezone',
      options: [
        { value: 'UTC', label: 'UTC' },
        { value: 'America/New_York', label: 'Eastern Time (US)' },
        { value: 'America/Chicago', label: 'Central Time (US)' },
        { value: 'America/Denver', label: 'Mountain Time (US)' },
        { value: 'America/Los_Angeles', label: 'Pacific Time (US)' },
        { value: 'Europe/London', label: 'London (UK)' },
        { value: 'Europe/Paris', label: 'Paris (France)' },
        { value: 'Europe/Berlin', label: 'Berlin (Germany)' },
        { value: 'Asia/Tokyo', label: 'Tokyo (Japan)' },
        { value: 'Asia/Shanghai', label: 'Shanghai (China)' },
        { value: 'Asia/Singapore', label: 'Singapore' },
        { value: 'Australia/Sydney', label: 'Sydney (Australia)' }
      ],
      default: 'UTC'
    },
    startImmediately: {
      type: 'toggle',
      label: 'Run immediately on activation',
      description: 'Execute once when workflow is activated, then follow schedule',
      default: false
    }
  },
  
  groups: [
    { id: 'schedule', label: 'Schedule', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Every Hour',
      config: { scheduleMode: 'simple', rule: 'hours', interval: 1 }
    },
    {
      name: 'Daily at 9 AM',
      config: { scheduleMode: 'cron', cronExpression: '0 9 * * *', timezone: 'UTC' }
    }
  ]
};

export default scheduleTriggerSchema;
