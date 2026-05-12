const express = require('express');
const { authenticateToken, validate, validationRules } = require('../middleware');
const schedulerService = require('../services/SchedulerService');
const { body } = require('express-validator');
const cron = require('node-cron');

const router = express.Router();

// ============================================
// CRON EXPRESSION PRESETS & HELPERS
// ============================================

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
 * Describe a cron expression in human-readable format
 */
function describeCronExpression(expression) {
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
 * Format hour for display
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
 * Build a cron expression from components
 */
function buildCronExpression(options) {
  const {
    minute = '*',
    hour = '*',
    dayOfMonth = '*',
    month = '*',
    dayOfWeek = '*',
  } = options;

  return `${minute} ${hour} ${dayOfMonth} ${month} ${dayOfWeek}`;
}

/**
 * Calculate next N execution times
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
 * @swagger
 * /scheduler/schedules:
 *   get:
 *     summary: Get user's workflow schedules
 *     tags: [Scheduler]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of workflow schedules
 */
router.get('/schedules', authenticateToken, async (req, res) => {
  try {
    // Load schedules from database (this also updates the cache)
    const schedules = await schedulerService.loadUserSchedules(req.user.id);

    const formattedSchedules = schedules.map(schedule => ({
      id: schedule.id,
      workflow_id: schedule.workflow_id,
      name: schedule.name,
      cron_expression: schedule.cron_expression,
      timezone: schedule.timezone,
      is_active: schedule.is_active,
      max_executions: schedule.max_executions,
      execution_count: schedule.execution_count,
      next_execution: schedule.next_execution,
      workflow_name: schedule.workflow?.name,
      created_at: schedule.created_at,
    }));

    res.json(formattedSchedules);
  } catch (error) {
    console.error('Error fetching schedules:', error);
    res.status(500).json({ error: 'Failed to fetch schedules' });
  }
});

/**
 * @swagger
 * /scheduler/schedules:
 *   post:
 *     summary: Create workflow schedule
 *     tags: [Scheduler]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - workflow_id
 *               - cron_expression
 *             properties:
 *               workflow_id:
 *                 type: string
 *                 format: uuid
 *               name:
 *                 type: string
 *               cron_expression:
 *                 type: string
 *                 description: Cron expression (e.g., "0 9 * * 1-5" for weekdays at 9 AM)
 *               timezone:
 *                 type: string
 *                 default: UTC
 *               max_executions:
 *                 type: integer
 *                 description: Maximum number of executions (null for unlimited)
 *     responses:
 *       201:
 *         description: Schedule created successfully
 *       400:
 *         description: Validation error
 */
router.post('/schedules',
  authenticateToken,
  [
    body('workflow_id').isUUID().withMessage('Valid workflow ID is required'),
    body('name').optional().trim().isLength({ min: 1, max: 255 }),
    body('cron_expression').notEmpty().withMessage('Cron expression is required'),
    body('timezone').optional().isString(),
    body('max_executions').optional().isInt({ min: 1 }),
    validate,
  ],
  async (req, res) => {
    try {
      const scheduleData = {
        ...req.body,
        user_id: req.user.id,
      };

      const schedule = await schedulerService.createSchedule(scheduleData);

      res.status(201).json({
        id: schedule.id,
        workflow_id: schedule.workflow_id,
        name: schedule.name,
        cron_expression: schedule.cron_expression,
        timezone: schedule.timezone,
        is_active: schedule.is_active,
        max_executions: schedule.max_executions,
        next_execution: schedule.next_execution,
      });
    } catch (error) {
      console.error('Error creating schedule:', error);
      res.status(400).json({ error: error.message });
    }
  },
);

/**
 * @swagger
 * /scheduler/schedules/{id}:
 *   put:
 *     summary: Update workflow schedule
 *     tags: [Scheduler]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               cron_expression:
 *                 type: string
 *               timezone:
 *                 type: string
 *               is_active:
 *                 type: boolean
 *               max_executions:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Schedule updated successfully
 *       404:
 *         description: Schedule not found
 */
router.put('/schedules/:id',
  authenticateToken,
  [
    validationRules.idParam,
    body('name').optional().trim().isLength({ min: 1, max: 255 }),
    body('cron_expression').optional().notEmpty(),
    body('timezone').optional().isString(),
    body('enabled').optional().isBoolean(),
    body('is_active').optional().isBoolean(),
    body('max_executions').optional().isInt({ min: 1 }),
    validate,
  ],
  async (req, res) => {
    try {
      const scheduleId = req.params.id;
      const schedules = await schedulerService.loadUserSchedules(req.user.id);
      const schedule = schedules.find(s => s.id === scheduleId);

      if (!schedule) {
        return res.status(404).json({ error: 'Schedule not found' });
      }

      const updatedSchedule = await schedulerService.updateSchedule(scheduleId, req.body);

      res.json({
        id: updatedSchedule.id,
        workflow_id: updatedSchedule.workflow_id,
        name: updatedSchedule.name,
        cron_expression: updatedSchedule.cron_expression,
        timezone: updatedSchedule.timezone,
        is_active: updatedSchedule.is_active,
        max_executions: updatedSchedule.max_executions,
        next_execution: updatedSchedule.next_execution,
      });
    } catch (error) {
      console.error('Error updating schedule:', error);
      res.status(400).json({ error: error.message });
    }
  },
);

/**
 * @swagger
 * /scheduler/schedules/{id}:
 *   delete:
 *     summary: Delete workflow schedule
 *     tags: [Scheduler]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Schedule deleted successfully
 *       404:
 *         description: Schedule not found
 */
router.delete('/schedules/:id',
  authenticateToken,
  [validationRules.idParam, validate],
  async (req, res) => {
    try {
      const scheduleId = req.params.id;
      const schedules = await schedulerService.loadUserSchedules(req.user.id);
      const schedule = schedules.find(s => s.id === scheduleId);

      if (!schedule) {
        return res.status(404).json({ error: 'Schedule not found' });
      }

      await schedulerService.deleteSchedule(scheduleId);

      res.json({ message: 'Schedule deleted successfully' });
    } catch (error) {
      console.error('Error deleting schedule:', error);
      res.status(500).json({ error: 'Failed to delete schedule' });
    }
  },
);

/**
 * @swagger
 * /scheduler/schedules/{id}/toggle:
 *   post:
 *     summary: Toggle schedule active status
 *     tags: [Scheduler]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Schedule status toggled
 *       404:
 *         description: Schedule not found
 */
router.post('/schedules/:id/toggle',
  authenticateToken,
  [validationRules.idParam, validate],
  async (req, res) => {
    try {
      const scheduleId = req.params.id;
      const schedules = await schedulerService.loadUserSchedules(req.user.id);
      const schedule = schedules.find(s => s.id === scheduleId);

      if (!schedule) {
        return res.status(404).json({ error: 'Schedule not found' });
      }

      const updatedSchedule = await schedulerService.updateSchedule(scheduleId, {
        enabled: !schedule.enabled,
      });

      res.json({
        id: updatedSchedule.id,
        is_active: updatedSchedule.is_active,
        message: `Schedule ${updatedSchedule.is_active ? 'activated' : 'deactivated'}`,
      });
    } catch (error) {
      console.error('Error toggling schedule:', error);
      res.status(500).json({ error: 'Failed to toggle schedule' });
    }
  },
);

/**
 * @swagger
 * /scheduler/cron/presets:
 *   get:
 *     summary: Get available cron expression presets
 *     tags: [Scheduler]
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [minutes, hourly, daily, weekly, business, monthly, quarterly, yearly]
 *         description: Filter presets by category
 *     responses:
 *       200:
 *         description: List of cron presets
 */
router.get('/cron/presets', (req, res) => {
  const { category } = req.query;
  
  let presets = Object.entries(CRON_PRESETS).map(([key, value]) => ({
    id: key,
    ...value,
  }));

  if (category) {
    presets = presets.filter(p => p.category === category);
  }

  // Group by category
  const grouped = presets.reduce((acc, preset) => {
    if (!acc[preset.category]) {
      acc[preset.category] = [];
    }
    acc[preset.category].push(preset);
    return acc;
  }, {});

  res.json({
    presets,
    grouped,
    categories: ['minutes', 'hourly', 'daily', 'weekly', 'business', 'monthly', 'quarterly', 'yearly'],
  });
});

/**
 * @swagger
 * /scheduler/cron/validate:
 *   post:
 *     summary: Validate cron expression and get description
 *     tags: [Scheduler]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - expression
 *             properties:
 *               expression:
 *                 type: string
 *               timezone:
 *                 type: string
 *                 default: UTC
 *     responses:
 *       200:
 *         description: Cron expression validation result with description and next executions
 */
router.post('/cron/validate',
  [
    body('expression').notEmpty().withMessage('Cron expression is required'),
    validate,
  ],
  async (req, res) => {
    try {
      const { expression, timezone = 'UTC' } = req.body;
      const trimmed = expression.trim();
      const isValid = cron.validate(trimmed);

      if (!isValid) {
        return res.json({
          valid: false,
          expression: trimmed,
          error: 'Invalid cron expression syntax',
          help: {
            format: '* * * * * (minute hour day-of-month month day-of-week)',
            examples: [
              { expression: '*/5 * * * *', description: 'Every 5 minutes' },
              { expression: '0 9 * * 1-5', description: 'Weekdays at 9 AM' },
              { expression: '0 0 1 * *', description: 'Monthly on the 1st' },
            ],
          },
        });
      }

      const description = describeCronExpression(trimmed);
      const nextExecutions = getNextExecutions(trimmed, 5, timezone);

      res.json({
        valid: true,
        expression: trimmed,
        description,
        timezone,
        nextExecutions,
      });
    } catch (error) {
      res.json({
        valid: false,
        expression: req.body.expression,
        error: error.message,
      });
    }
  },
);

/**
 * @swagger
 * /scheduler/cron/build:
 *   post:
 *     summary: Build a cron expression from components
 *     tags: [Scheduler]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               minute:
 *                 type: string
 *                 description: Minute field (0-59 or wildcards)
 *               hour:
 *                 type: string
 *                 description: Hour field (0-23 or wildcards)
 *               dayOfMonth:
 *                 type: string
 *                 description: Day of month field (1-31 or wildcards)
 *               month:
 *                 type: string
 *                 description: Month field (1-12 or wildcards)
 *               dayOfWeek:
 *                 type: string
 *                 description: Day of week field (0-6 where 0 is Sunday)
 *               timezone:
 *                 type: string
 *                 default: UTC
 *     responses:
 *       200:
 *         description: Built cron expression with validation
 */
router.post('/cron/build',
  async (req, res) => {
    try {
      const { minute, hour, dayOfMonth, month, dayOfWeek, timezone = 'UTC' } = req.body;

      const expression = buildCronExpression({
        minute: minute || '*',
        hour: hour || '*',
        dayOfMonth: dayOfMonth || '*',
        month: month || '*',
        dayOfWeek: dayOfWeek || '*',
      });

      const isValid = cron.validate(expression);

      if (!isValid) {
        return res.status(400).json({
          valid: false,
          expression,
          error: 'The built expression is invalid. Check your input values.',
        });
      }

      const description = describeCronExpression(expression);
      const nextExecutions = getNextExecutions(expression, 5, timezone);

      res.json({
        valid: true,
        expression,
        description,
        timezone,
        nextExecutions,
        components: {
          minute: minute || '*',
          hour: hour || '*',
          dayOfMonth: dayOfMonth || '*',
          month: month || '*',
          dayOfWeek: dayOfWeek || '*',
        },
      });
    } catch (error) {
      res.status(400).json({
        valid: false,
        error: error.message,
      });
    }
  },
);

/**
 * @swagger
 * /scheduler/cron/describe:
 *   post:
 *     summary: Get human-readable description of a cron expression
 *     tags: [Scheduler]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - expression
 *             properties:
 *               expression:
 *                 type: string
 *     responses:
 *       200:
 *         description: Human-readable description
 */
router.post('/cron/describe',
  [
    body('expression').notEmpty().withMessage('Cron expression is required'),
    validate,
  ],
  async (req, res) => {
    try {
      const { expression } = req.body;
      const trimmed = expression.trim();
      const isValid = cron.validate(trimmed);

      res.json({
        expression: trimmed,
        valid: isValid,
        description: isValid ? describeCronExpression(trimmed) : 'Invalid expression',
      });
    } catch (error) {
      res.status(400).json({
        error: error.message,
      });
    }
  },
);

/**
 * @swagger
 * /scheduler/cron/next:
 *   post:
 *     summary: Get next execution times for a cron expression
 *     tags: [Scheduler]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - expression
 *             properties:
 *               expression:
 *                 type: string
 *               count:
 *                 type: integer
 *                 default: 5
 *                 minimum: 1
 *                 maximum: 20
 *               timezone:
 *                 type: string
 *                 default: UTC
 *     responses:
 *       200:
 *         description: Next execution times
 */
router.post('/cron/next',
  [
    body('expression').notEmpty().withMessage('Cron expression is required'),
    body('count').optional().isInt({ min: 1, max: 20 }),
    validate,
  ],
  async (req, res) => {
    try {
      const { expression, count = 5, timezone = 'UTC' } = req.body;
      const trimmed = expression.trim();
      const isValid = cron.validate(trimmed);

      if (!isValid) {
        return res.status(400).json({
          valid: false,
          expression: trimmed,
          error: 'Invalid cron expression',
        });
      }

      const nextExecutions = getNextExecutions(trimmed, Math.min(count, 20), timezone);

      res.json({
        expression: trimmed,
        description: describeCronExpression(trimmed),
        timezone,
        count: nextExecutions.length,
        nextExecutions,
      });
    } catch (error) {
      res.status(400).json({
        error: error.message,
      });
    }
  },
);

/**
 * @swagger
 * /scheduler/cron/help:
 *   get:
 *     summary: Get cron expression syntax help
 *     tags: [Scheduler]
 *     responses:
 *       200:
 *         description: Cron syntax help and examples
 */
router.get('/cron/help', (req, res) => {
  res.json({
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
      'Use presets for common schedules - call GET /scheduler/cron/presets',
      'Use the builder endpoint to construct expressions - POST /scheduler/cron/build',
      'Always validate expressions before saving - POST /scheduler/cron/validate',
      'Check next execution times to verify your schedule - POST /scheduler/cron/next',
    ],
  });
});

module.exports = router;
