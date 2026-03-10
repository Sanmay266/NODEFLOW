/**
 * CronExpressionHelper
 * Comprehensive utility for cron expression handling, validation, and human-readable descriptions
 */

const cron = require('node-cron');

// Common cron presets for easy selection
const CRON_PRESETS = {
  // Every X minutes
  'every-minute': { expression: '* * * * *', description: 'Every minute', category: 'minutes' },
  'every-5-minutes': { expression: '*/5 * * * *', description: 'Every 5 minutes', category: 'minutes' },
  'every-10-minutes': { expression: '*/10 * * * *', description: 'Every 10 minutes', category: 'minutes' },
  'every-15-minutes': { expression: '*/15 * * * *', description: 'Every 15 minutes', category: 'minutes' },
  'every-30-minutes': { expression: '*/30 * * * *', description: 'Every 30 minutes', category: 'minutes' },
  
  // Hourly
  'every-hour': { expression: '0 * * * *', description: 'Every hour at minute 0', category: 'hourly' },
  'every-2-hours': { expression: '0 */2 * * *', description: 'Every 2 hours', category: 'hourly' },
  'every-3-hours': { expression: '0 */3 * * *', description: 'Every 3 hours', category: 'hourly' },
  'every-4-hours': { expression: '0 */4 * * *', description: 'Every 4 hours', category: 'hourly' },
  'every-6-hours': { expression: '0 */6 * * *', description: 'Every 6 hours', category: 'hourly' },
  'every-12-hours': { expression: '0 */12 * * *', description: 'Every 12 hours', category: 'hourly' },
  
  // Daily
  'daily-midnight': { expression: '0 0 * * *', description: 'Daily at midnight (00:00)', category: 'daily' },
  'daily-1am': { expression: '0 1 * * *', description: 'Daily at 1:00 AM', category: 'daily' },
  'daily-6am': { expression: '0 6 * * *', description: 'Daily at 6:00 AM', category: 'daily' },
  'daily-7am': { expression: '0 7 * * *', description: 'Daily at 7:00 AM', category: 'daily' },
  'daily-8am': { expression: '0 8 * * *', description: 'Daily at 8:00 AM', category: 'daily' },
  'daily-9am': { expression: '0 9 * * *', description: 'Daily at 9:00 AM', category: 'daily' },
  'daily-10am': { expression: '0 10 * * *', description: 'Daily at 10:00 AM', category: 'daily' },
  'daily-noon': { expression: '0 12 * * *', description: 'Daily at noon (12:00)', category: 'daily' },
  'daily-1pm': { expression: '0 13 * * *', description: 'Daily at 1:00 PM', category: 'daily' },
  'daily-2pm': { expression: '0 14 * * *', description: 'Daily at 2:00 PM', category: 'daily' },
  'daily-3pm': { expression: '0 15 * * *', description: 'Daily at 3:00 PM', category: 'daily' },
  'daily-4pm': { expression: '0 16 * * *', description: 'Daily at 4:00 PM', category: 'daily' },
  'daily-5pm': { expression: '0 17 * * *', description: 'Daily at 5:00 PM', category: 'daily' },
  'daily-6pm': { expression: '0 18 * * *', description: 'Daily at 6:00 PM', category: 'daily' },
  'daily-9pm': { expression: '0 21 * * *', description: 'Daily at 9:00 PM', category: 'daily' },
  
  // Weekly
  'weekly-sunday-midnight': { expression: '0 0 * * 0', description: 'Weekly on Sunday at midnight', category: 'weekly' },
  'weekly-monday-9am': { expression: '0 9 * * 1', description: 'Weekly on Monday at 9:00 AM', category: 'weekly' },
  'weekly-friday-5pm': { expression: '0 17 * * 5', description: 'Weekly on Friday at 5:00 PM', category: 'weekly' },
  'weekly-saturday-10am': { expression: '0 10 * * 6', description: 'Weekly on Saturday at 10:00 AM', category: 'weekly' },
  
  // Weekdays/Weekends
  'weekdays-9am': { expression: '0 9 * * 1-5', description: 'Weekdays (Mon-Fri) at 9:00 AM', category: 'business' },
  'weekdays-6pm': { expression: '0 18 * * 1-5', description: 'Weekdays (Mon-Fri) at 6:00 PM', category: 'business' },
  'weekdays-start': { expression: '0 9 * * 1-5', description: 'Business hours start (9 AM, Mon-Fri)', category: 'business' },
  'weekdays-end': { expression: '0 17 * * 1-5', description: 'Business hours end (5 PM, Mon-Fri)', category: 'business' },
  'weekends-10am': { expression: '0 10 * * 0,6', description: 'Weekends (Sat-Sun) at 10:00 AM', category: 'business' },
  
  // Monthly
  'monthly-1st-midnight': { expression: '0 0 1 * *', description: 'Monthly on the 1st at midnight', category: 'monthly' },
  'monthly-1st-9am': { expression: '0 9 1 * *', description: 'Monthly on the 1st at 9:00 AM', category: 'monthly' },
  'monthly-15th-midnight': { expression: '0 0 15 * *', description: 'Monthly on the 15th at midnight', category: 'monthly' },
  'monthly-last-day': { expression: '0 0 28-31 * *', description: 'Monthly on the last day (approx)', category: 'monthly' },
  
  // Quarterly
  'quarterly-1st': { expression: '0 0 1 1,4,7,10 *', description: 'Quarterly on the 1st at midnight', category: 'quarterly' },
  
  // Yearly
  'yearly-jan-1st': { expression: '0 0 1 1 *', description: 'Yearly on January 1st at midnight', category: 'yearly' },
  'yearly-dec-31st': { expression: '0 0 31 12 *', description: 'Yearly on December 31st at midnight', category: 'yearly' },
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 
                     'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * Validate a cron expression
 * @param {string} expression - The cron expression to validate
 * @returns {object} - Validation result with valid flag and error message
 */
function validate(expression) {
  if (!expression || typeof expression !== 'string') {
    return { valid: false, error: 'Expression is required and must be a string' };
  }

  const trimmed = expression.trim();
  const parts = trimmed.split(/\s+/);

  if (parts.length < 5 || parts.length > 6) {
    return { 
      valid: false, 
      error: `Invalid number of fields. Expected 5 or 6, got ${parts.length}` 
    };
  }

  try {
    const isValid = cron.validate(trimmed);
    if (isValid) {
      return { valid: true, expression: trimmed };
    } else {
      return { valid: false, error: 'Invalid cron expression syntax' };
    }
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Format hour for display (12-hour format)
 * @param {string} hour - Hour value
 * @returns {string} - Formatted hour string
 */
function formatHour(hour) {
  if (hour === '*') return 'every hour';
  const h = parseInt(hour);
  if (isNaN(h)) return hour;
  if (h === 0) return '12:00 AM';
  if (h === 12) return '12:00 PM';
  if (h < 12) return `${h}:00 AM`;
  return `${h - 12}:00 PM`;
}

/**
 * Format time for display
 * @param {string} hour - Hour value
 * @param {string} minute - Minute value
 * @returns {string} - Formatted time string
 */
function formatTime(hour, minute) {
  const h = parseInt(hour);
  const m = parseInt(minute);
  if (isNaN(h)) return `${hour}:${minute}`;
  
  const minStr = m.toString().padStart(2, '0');
  if (h === 0) return `12:${minStr} AM`;
  if (h === 12) return `12:${minStr} PM`;
  if (h < 12) return `${h}:${minStr} AM`;
  return `${h - 12}:${minStr} PM`;
}

/**
 * Describe a cron expression in human-readable format
 * @param {string} expression - The cron expression
 * @returns {string} - Human-readable description
 */
function describe(expression) {
  if (!expression || typeof expression !== 'string') {
    return 'Invalid expression';
  }

  const trimmed = expression.trim();
  
  // Check for preset match first
  for (const [key, preset] of Object.entries(CRON_PRESETS)) {
    if (preset.expression === trimmed) {
      return preset.description;
    }
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length !== 5) {
    return 'Custom schedule';
  }

  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

  let description = '';

  // Time description
  if (minute === '*' && hour === '*') {
    description = 'Every minute';
  } else if (minute.startsWith('*/')) {
    const interval = minute.slice(2);
    description = `Every ${interval} minute${interval !== '1' ? 's' : ''}`;
    if (hour !== '*') {
      description += ` during hour ${formatHour(hour)}`;
    }
  } else if (hour.startsWith('*/')) {
    const interval = hour.slice(2);
    description = `Every ${interval} hour${interval !== '1' ? 's' : ''}`;
    if (minute !== '0' && minute !== '*') {
      description += ` at minute ${minute}`;
    }
  } else if (minute !== '*' && hour !== '*') {
    description = `At ${formatTime(hour, minute)}`;
  } else if (minute !== '*') {
    description = `At minute ${minute} of every hour`;
  } else if (hour !== '*') {
    description = `Every minute during hour ${formatHour(hour)}`;
  }

  // Day of month
  if (dayOfMonth !== '*') {
    if (dayOfMonth.includes(',')) {
      description += ` on days ${dayOfMonth}`;
    } else if (dayOfMonth.includes('-')) {
      const [start, end] = dayOfMonth.split('-');
      description += ` on days ${start} through ${end}`;
    } else {
      description += ` on day ${dayOfMonth}`;
    }
  }

  // Month
  if (month !== '*') {
    if (month.includes(',')) {
      const months = month.split(',').map(m => MONTH_NAMES[parseInt(m) - 1] || m);
      description += ` in ${months.join(', ')}`;
    } else if (month.includes('-')) {
      const [start, end] = month.split('-');
      description += ` from ${MONTH_NAMES[parseInt(start) - 1]} to ${MONTH_NAMES[parseInt(end) - 1]}`;
    } else {
      description += ` in ${MONTH_NAMES[parseInt(month) - 1] || month}`;
    }
  }

  // Day of week
  if (dayOfWeek !== '*') {
    if (dayOfWeek === '1-5') {
      description += ' on weekdays';
    } else if (dayOfWeek === '0,6' || dayOfWeek === '6,0') {
      description += ' on weekends';
    } else if (dayOfWeek.includes(',')) {
      const days = dayOfWeek.split(',').map(d => DAY_NAMES_SHORT[parseInt(d)] || d);
      description += ` on ${days.join(', ')}`;
    } else if (dayOfWeek.includes('-')) {
      const [start, end] = dayOfWeek.split('-');
      description += ` from ${DAY_NAMES[parseInt(start)]} to ${DAY_NAMES[parseInt(end)]}`;
    } else {
      description += ` on ${DAY_NAMES[parseInt(dayOfWeek)] || dayOfWeek}`;
    }
  }

  return description || 'Custom schedule';
}

/**
 * Build a cron expression from components
 * @param {object} options - Components object
 * @returns {string} - Built cron expression
 */
function build(options) {
  const {
    minute = '*',
    hour = '*',
    dayOfMonth = '*',
    month = '*',
    dayOfWeek = '*',
  } = options || {};

  return `${minute} ${hour} ${dayOfMonth} ${month} ${dayOfWeek}`;
}

/**
 * Calculate next N execution times
 * @param {string} expression - Cron expression
 * @param {number} count - Number of executions to calculate
 * @param {string} timezone - Timezone
 * @returns {array} - Array of next execution times
 */
function getNextExecutions(expression, count = 5, timezone = 'UTC') {
  try {
    const cronParser = require('cron-parser');
    const interval = cronParser.parseExpression(expression, {
      tz: timezone,
      currentDate: new Date(),
    });

    const executions = [];
    for (let i = 0; i < count; i++) {
      try {
        const next = interval.next();
        executions.push({
          date: next.toISOString(),
          formatted: next.toDate().toLocaleString('en-US', { 
            timeZone: timezone,
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
      } catch (e) {
        break;
      }
    }
    return executions;
  } catch (error) {
    // Fallback if cron-parser not available
    const now = new Date();
    return [{
      date: new Date(now.getTime() + 60000).toISOString(),
      formatted: 'Next execution (approximate)',
    }];
  }
}

/**
 * Get all presets
 * @param {string} category - Optional category filter
 * @returns {array} - Array of presets
 */
function getPresets(category = null) {
  let presets = Object.entries(CRON_PRESETS).map(([key, value]) => ({
    id: key,
    ...value,
  }));

  if (category) {
    presets = presets.filter(p => p.category === category);
  }

  return presets;
}

/**
 * Get presets grouped by category
 * @returns {object} - Presets grouped by category
 */
function getPresetsGrouped() {
  const presets = getPresets();
  return presets.reduce((acc, preset) => {
    if (!acc[preset.category]) {
      acc[preset.category] = [];
    }
    acc[preset.category].push(preset);
    return acc;
  }, {});
}

/**
 * Get available categories
 * @returns {array} - Array of category names
 */
function getCategories() {
  return ['minutes', 'hourly', 'daily', 'weekly', 'business', 'monthly', 'quarterly', 'yearly'];
}

/**
 * Get cron syntax help
 * @returns {object} - Help object with format, examples, and tips
 */
function getHelp() {
  return {
    format: {
      description: 'A cron expression consists of 5 fields separated by spaces',
      fields: [
        { position: 1, name: 'minute', range: '0-59', description: 'Minute of the hour' },
        { position: 2, name: 'hour', range: '0-23', description: 'Hour of the day (24-hour format)' },
        { position: 3, name: 'dayOfMonth', range: '1-31', description: 'Day of the month' },
        { position: 4, name: 'month', range: '1-12', description: 'Month of the year' },
        { position: 5, name: 'dayOfWeek', range: '0-6', description: 'Day of the week (0=Sunday, 6=Saturday)' },
      ],
    },
    specialCharacters: [
      { char: '*', description: 'Any value (wildcard)' },
      { char: ',', description: 'Value list separator (e.g., 1,3,5)' },
      { char: '-', description: 'Range of values (e.g., 1-5)' },
      { char: '/', description: 'Step values (e.g., */5 means every 5)' },
    ],
    examples: [
      { expression: '* * * * *', description: 'Every minute' },
      { expression: '*/5 * * * *', description: 'Every 5 minutes' },
      { expression: '*/15 * * * *', description: 'Every 15 minutes' },
      { expression: '*/30 * * * *', description: 'Every 30 minutes' },
      { expression: '0 * * * *', description: 'Every hour at minute 0' },
      { expression: '0 */2 * * *', description: 'Every 2 hours' },
      { expression: '0 */6 * * *', description: 'Every 6 hours' },
      { expression: '0 0 * * *', description: 'Daily at midnight' },
      { expression: '0 9 * * *', description: 'Daily at 9:00 AM' },
      { expression: '0 12 * * *', description: 'Daily at noon' },
      { expression: '0 18 * * *', description: 'Daily at 6:00 PM' },
      { expression: '0 9 * * 1-5', description: 'Weekdays at 9:00 AM' },
      { expression: '0 17 * * 1-5', description: 'Weekdays at 5:00 PM' },
      { expression: '0 10 * * 0,6', description: 'Weekends at 10:00 AM' },
      { expression: '0 0 * * 0', description: 'Weekly on Sunday at midnight' },
      { expression: '0 9 * * 1', description: 'Weekly on Monday at 9:00 AM' },
      { expression: '0 0 1 * *', description: 'Monthly on the 1st at midnight' },
      { expression: '0 0 15 * *', description: 'Monthly on the 15th at midnight' },
      { expression: '0 0 1 1,4,7,10 *', description: 'Quarterly on the 1st' },
      { expression: '0 0 1 1 *', description: 'Yearly on January 1st' },
    ],
    tips: [
      'Use presets for common schedules',
      'Use the build function to construct expressions from components',
      'Always validate expressions before saving',
      'Check next execution times to verify your schedule',
    ],
  };
}

module.exports = {
  CRON_PRESETS,
  DAY_NAMES,
  DAY_NAMES_SHORT,
  MONTH_NAMES,
  validate,
  describe,
  build,
  getNextExecutions,
  getPresets,
  getPresetsGrouped,
  getCategories,
  getHelp,
  formatHour,
  formatTime,
};
