/**
 * Visual Cron Builder Component
 * Provides an intuitive UI for building cron expressions with preview
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Calendar, Clock, ChevronDown, Info } from 'lucide-react';

// Parse cron expression to human-readable format
const parseCronToHuman = (cron) => {
  if (!cron) return 'Not configured';
  
  const parts = cron.split(' ');
  if (parts.length !== 5) return 'Invalid cron expression';
  
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
  
  // Common patterns
  if (cron === '* * * * *') return 'Every minute';
  if (cron === '0 * * * *') return 'Every hour';
  if (cron === '0 0 * * *') return 'Every day at midnight';
  if (cron === '0 0 * * 0') return 'Every Sunday at midnight';
  if (cron === '0 0 1 * *') return 'First day of every month at midnight';
  
  // Build description
  let desc = '';
  
  // Minutes
  if (minute === '*') {
    desc += 'Every minute';
  } else if (minute.includes('/')) {
    desc += `Every ${minute.split('/')[1]} minutes`;
  } else if (minute.includes(',')) {
    desc += `At minutes ${minute}`;
  } else {
    desc += `At minute ${minute}`;
  }
  
  // Hours
  if (hour !== '*') {
    if (hour.includes('/')) {
      desc += `, every ${hour.split('/')[1]} hours`;
    } else if (hour.includes(',')) {
      desc += `, at hours ${hour}`;
    } else {
      const h = parseInt(hour);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      desc += `, at ${h12}:${minute.padStart(2, '0')} ${ampm}`;
    }
  }
  
  // Day of month
  if (dayOfMonth !== '*') {
    if (dayOfMonth.includes('/')) {
      desc += `, every ${dayOfMonth.split('/')[1]} days`;
    } else {
      desc += `, on day ${dayOfMonth}`;
    }
  }
  
  // Month
  if (month !== '*') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (month.includes(',')) {
      const monthNames = month.split(',').map(m => months[parseInt(m) - 1]).join(', ');
      desc += `, in ${monthNames}`;
    } else {
      desc += `, in ${months[parseInt(month) - 1]}`;
    }
  }
  
  // Day of week
  if (dayOfWeek !== '*') {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (dayOfWeek.includes(',')) {
      const dayNames = dayOfWeek.split(',').map(d => days[parseInt(d)]).join(', ');
      desc += `, on ${dayNames}`;
    } else {
      desc += `, on ${days[parseInt(dayOfWeek)]}`;
    }
  }
  
  return desc;
};

// Calculate next N run times
const getNextRunTimes = (cron, count = 5) => {
  if (!cron) return [];
  
  const parts = cron.split(' ');
  if (parts.length !== 5) return [];
  
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
  const now = new Date();
  const runs = [];
  let current = new Date(now);
  
  // Simple calculation for common patterns
  for (let i = 0; i < 1000 && runs.length < count; i++) {
    current = new Date(current.getTime() + 60000); // Add 1 minute
    
    const m = current.getMinutes();
    const h = current.getHours();
    const dom = current.getDate();
    const mon = current.getMonth() + 1;
    const dow = current.getDay();
    
    // Check if matches
    const matchMinute = minute === '*' || minute === String(m) || 
      (minute.includes('/') && m % parseInt(minute.split('/')[1]) === 0) ||
      (minute.includes(',') && minute.split(',').includes(String(m)));
    
    const matchHour = hour === '*' || hour === String(h) ||
      (hour.includes('/') && h % parseInt(hour.split('/')[1]) === 0) ||
      (hour.includes(',') && hour.split(',').includes(String(h)));
    
    const matchDom = dayOfMonth === '*' || dayOfMonth === String(dom) ||
      (dayOfMonth.includes('/') && dom % parseInt(dayOfMonth.split('/')[1]) === 0);
    
    const matchMonth = month === '*' || month === String(mon) ||
      (month.includes(',') && month.split(',').includes(String(mon)));
    
    const matchDow = dayOfWeek === '*' || dayOfWeek === String(dow) ||
      (dayOfWeek.includes(',') && dayOfWeek.split(',').includes(String(dow)));
    
    if (matchMinute && matchHour && matchDom && matchMonth && matchDow) {
      runs.push(new Date(current));
    }
  }
  
  return runs;
};

// Preset schedules
const PRESETS = [
  { label: 'Every minute', cron: '* * * * *', icon: '⚡' },
  { label: 'Every 5 minutes', cron: '*/5 * * * *', icon: '🕐' },
  { label: 'Every 15 minutes', cron: '*/15 * * * *', icon: '🕐' },
  { label: 'Every 30 minutes', cron: '*/30 * * * *', icon: '🕐' },
  { label: 'Every hour', cron: '0 * * * *', icon: '🕐' },
  { label: 'Every 6 hours', cron: '0 */6 * * *', icon: '🕕' },
  { label: 'Every 12 hours', cron: '0 */12 * * *', icon: '🕛' },
  { label: 'Daily at midnight', cron: '0 0 * * *', icon: '📅' },
  { label: 'Daily at 9 AM', cron: '0 9 * * *', icon: '☀️' },
  { label: 'Daily at 6 PM', cron: '0 18 * * *', icon: '🌙' },
  { label: 'Weekly (Sunday)', cron: '0 0 * * 0', icon: '📆' },
  { label: 'Weekly (Monday)', cron: '0 0 * * 1', icon: '📆' },
  { label: 'Monthly (1st)', cron: '0 0 1 * *', icon: '🗓️' },
  { label: 'Weekdays at 9 AM', cron: '0 9 * * 1-5', icon: '💼' },
];

const DAYS_OF_WEEK = [
  { value: '0', label: 'Sun', fullLabel: 'Sunday' },
  { value: '1', label: 'Mon', fullLabel: 'Monday' },
  { value: '2', label: 'Tue', fullLabel: 'Tuesday' },
  { value: '3', label: 'Wed', fullLabel: 'Wednesday' },
  { value: '4', label: 'Thu', fullLabel: 'Thursday' },
  { value: '5', label: 'Fri', fullLabel: 'Friday' },
  { value: '6', label: 'Sat', fullLabel: 'Saturday' },
];

const CronBuilder = ({ value, onChange, showPreview = true }) => {
  const [mode, setMode] = useState('simple'); // 'simple', 'advanced', 'presets'
  const [simpleConfig, setSimpleConfig] = useState({
    frequency: 'hourly', // 'minutely', 'hourly', 'daily', 'weekly', 'monthly'
    minute: '0',
    hour: '9',
    dayOfMonth: '1',
    daysOfWeek: ['1'], // Monday
    interval: '1',
  });
  
  // Parse initial value
  useEffect(() => {
    if (value) {
      // Try to detect simple patterns
      const preset = PRESETS.find(p => p.cron === value);
      if (preset) {
        setMode('presets');
      }
    }
  }, [value]);
  
  // Build cron from simple config
  const buildCronFromSimple = useCallback(() => {
    const { frequency, minute, hour, dayOfMonth, daysOfWeek, interval } = simpleConfig;
    
    switch (frequency) {
      case 'minutely':
        return interval === '1' ? '* * * * *' : `*/${interval} * * * *`;
      case 'hourly':
        return interval === '1' ? `${minute} * * * *` : `${minute} */${interval} * * *`;
      case 'daily':
        return `${minute} ${hour} * * *`;
      case 'weekly':
        return `${minute} ${hour} * * ${daysOfWeek.join(',')}`;
      case 'monthly':
        return `${minute} ${hour} ${dayOfMonth} * *`;
      default:
        return '0 * * * *';
    }
  }, [simpleConfig]);
  
  // Update parent when simple config changes
  useEffect(() => {
    if (mode === 'simple') {
      const newCron = buildCronFromSimple();
      if (newCron !== value) {
        onChange(newCron);
      }
    }
  }, [simpleConfig, mode, buildCronFromSimple, onChange, value]);
  
  // Human readable description
  const humanReadable = useMemo(() => parseCronToHuman(value), [value]);
  
  // Next run times
  const nextRuns = useMemo(() => getNextRunTimes(value, 5), [value]);
  
  const handleSimpleChange = (field, val) => {
    setSimpleConfig(prev => ({ ...prev, [field]: val }));
  };
  
  const handlePresetSelect = (cron) => {
    onChange(cron);
  };
  
  const handleAdvancedChange = (newCron) => {
    onChange(newCron);
  };
  
  return (
    <div className="space-y-4">
      {/* Mode Tabs */}
      <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
        <button
          type="button"
          onClick={() => setMode('simple')}
          className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
            mode === 'simple' 
              ? 'bg-white text-indigo-600 shadow-sm' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Simple
        </button>
        <button
          type="button"
          onClick={() => setMode('presets')}
          className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
            mode === 'presets' 
              ? 'bg-white text-indigo-600 shadow-sm' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Presets
        </button>
        <button
          type="button"
          onClick={() => setMode('advanced')}
          className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
            mode === 'advanced' 
              ? 'bg-white text-indigo-600 shadow-sm' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Advanced
        </button>
      </div>

      {/* Simple Mode */}
      {mode === 'simple' && (
        <div className="space-y-4">
          {/* Frequency */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Run</label>
            <div className="relative">
              <select
                value={simpleConfig.frequency}
                onChange={(e) => handleSimpleChange('frequency', e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm appearance-none cursor-pointer focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
              >
                <option value="minutely">Every X minutes</option>
                <option value="hourly">Every X hours</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>
          
          {/* Interval for minutely/hourly */}
          {(simpleConfig.frequency === 'minutely' || simpleConfig.frequency === 'hourly') && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Every
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max={simpleConfig.frequency === 'minutely' ? 59 : 23}
                  value={simpleConfig.interval}
                  onChange={(e) => handleSimpleChange('interval', e.target.value)}
                  className="w-20 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
                <span className="text-sm text-slate-600">
                  {simpleConfig.frequency === 'minutely' ? 'minute(s)' : 'hour(s)'}
                </span>
              </div>
            </div>
          )}
          
          {/* Time for hourly */}
          {simpleConfig.frequency === 'hourly' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">At minute</label>
              <input
                type="number"
                min="0"
                max="59"
                value={simpleConfig.minute}
                onChange={(e) => handleSimpleChange('minute', e.target.value)}
                className="w-20 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
              />
            </div>
          )}
          
          {/* Time for daily/weekly/monthly */}
          {['daily', 'weekly', 'monthly'].includes(simpleConfig.frequency) && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">At time</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={simpleConfig.hour}
                  onChange={(e) => handleSimpleChange('hour', e.target.value)}
                  className="w-16 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
                <span className="text-slate-400">:</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={simpleConfig.minute}
                  onChange={(e) => handleSimpleChange('minute', e.target.value)}
                  className="w-16 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
                <span className="text-xs text-slate-500">
                  ({parseInt(simpleConfig.hour) >= 12 ? 
                    `${parseInt(simpleConfig.hour) % 12 || 12}:${simpleConfig.minute.padStart(2, '0')} PM` : 
                    `${parseInt(simpleConfig.hour) || 12}:${simpleConfig.minute.padStart(2, '0')} AM`})
                </span>
              </div>
            </div>
          )}
          
          {/* Days of week for weekly */}
          {simpleConfig.frequency === 'weekly' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">On days</label>
              <div className="flex flex-wrap gap-1">
                {DAYS_OF_WEEK.map(day => (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => {
                      const current = simpleConfig.daysOfWeek;
                      const newDays = current.includes(day.value)
                        ? current.filter(d => d !== day.value)
                        : [...current, day.value].sort();
                      if (newDays.length > 0) {
                        handleSimpleChange('daysOfWeek', newDays);
                      }
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                      simpleConfig.daysOfWeek.includes(day.value)
                        ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                        : 'bg-slate-100 text-slate-600 border border-slate-200 hover:border-indigo-300'
                    }`}
                    title={day.fullLabel}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {/* Day of month for monthly */}
          {simpleConfig.frequency === 'monthly' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">On day</label>
              <div className="relative">
                <select
                  value={simpleConfig.dayOfMonth}
                  onChange={(e) => handleSimpleChange('dayOfMonth', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm appearance-none cursor-pointer focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                    <option key={day} value={day}>
                      {day}{day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} of the month
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Presets Mode */}
      {mode === 'presets' && (
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map(preset => (
            <button
              key={preset.cron}
              type="button"
              onClick={() => handlePresetSelect(preset.cron)}
              className={`flex items-center gap-2 px-3 py-2 text-left text-xs rounded-lg transition-all ${
                value === preset.cron
                  ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50'
              }`}
            >
              <span>{preset.icon}</span>
              <span className="truncate">{preset.label}</span>
            </button>
          ))}
        </div>
      )}
      
      {/* Advanced Mode */}
      {mode === 'advanced' && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Cron Expression
            </label>
            <input
              type="text"
              value={value || ''}
              onChange={(e) => handleAdvancedChange(e.target.value)}
              placeholder="* * * * *"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
            />
          </div>
          
          <div className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg">
            <Info className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-slate-500">
              <p className="font-medium mb-1">Format: minute hour day month weekday</p>
              <p>* = any, */n = every n, n,m = specific values</p>
              <p className="mt-1">Example: <code className="bg-slate-200 px-1 rounded">0 9 * * 1-5</code> = 9 AM on weekdays</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Preview Section */}
      {showPreview && value && (
        <div className="mt-4 p-3 bg-gradient-to-r from-indigo-50 to-violet-50 border border-indigo-100 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <span className="text-sm font-medium text-indigo-700">{humanReadable}</span>
          </div>
          
          {nextRuns.length > 0 && (
            <div className="mt-2">
              <p className="text-xs text-indigo-600 font-medium mb-1">Next runs:</p>
              <div className="space-y-0.5">
                {nextRuns.slice(0, 3).map((run, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-indigo-600">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {run.toLocaleDateString('en-US', { 
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <div className="mt-2 pt-2 border-t border-indigo-200">
            <code className="text-xs text-indigo-500 font-mono">{value}</code>
          </div>
        </div>
      )}
    </div>
  );
};

export default CronBuilder;
