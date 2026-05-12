import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { X, Check, AlertCircle, Loader2, Clock, Calendar } from 'lucide-react';

const ScheduleForm = ({ schedule, workflows, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    workflow_id: '',
    name: '',
    cron_expression: '0 9 * * 1-5',
    timezone: 'UTC',
    max_executions: '',
    is_active: true
  });
  const [cronPreview, setCronPreview] = useState('');
  const [validating, setValidating] = useState(false);
  const [cronValid, setCronValid] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const commonCronExpressions = [
    { value: '* * * * *', label: 'Every 1 min' },
    { value: '*/5 * * * *', label: 'Every 5 min' },
    { value: '*/15 * * * *', label: 'Every 15 min' },
    { value: '0 * * * *', label: 'Hourly' },
    { value: '0 */6 * * *', label: 'Every 6 hours' },
    { value: '0 0 * * *', label: 'Daily midnight' },
    { value: '0 9 * * *', label: 'Daily 9 AM' },
    { value: '0 9 * * 1-5', label: 'Weekdays 9 AM' },
    { value: '0 0 * * 0', label: 'Weekly Sunday' },
    { value: '0 0 1 * *', label: 'Monthly 1st' }
  ];

  const timezones = [
    'UTC', 'America/New_York', 'America/Los_Angeles', 'America/Chicago',
    'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo',
    'Asia/Shanghai', 'Asia/Kolkata', 'Australia/Sydney'
  ];

  useEffect(() => {
    if (schedule) {
      setFormData({
        workflow_id: schedule.workflow_id || '',
        name: schedule.name || '',
        cron_expression: schedule.cron_expression || '0 9 * * 1-5',
        timezone: schedule.timezone || 'UTC',
        max_executions: schedule.max_executions || '',
        is_active: schedule.is_active !== false
      });
    }
  }, [schedule]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      validateCronExpression(formData.cron_expression);
    }, 400);
    return () => clearTimeout(debounce);
  }, [formData.cron_expression]);

  const validateCronExpression = async (expression) => {
    if (!expression.trim()) {
      setCronValid(false);
      setCronPreview('');
      return;
    }

    setValidating(true);
    try {
      const response = await api.post('/scheduler/cron/validate', {
        expression: expression.trim()
      });
      setCronValid(response.data.valid);
      setCronPreview(response.data.description || '');
    } catch (err) {
      setCronValid(false);
      setCronPreview('Invalid expression');
    } finally {
      setValidating(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!cronValid) {
      setError('Please enter a valid cron expression');
      return;
    }

    if (!formData.workflow_id) {
      setError('Please select a workflow');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await onSubmit({
        ...formData,
        max_executions: formData.max_executions ? parseInt(formData.max_executions) : null
      });
    } catch (err) {
      setError(err.message || 'Failed to save schedule');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-border/50 rounded-xl p-6 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            {schedule ? 'Edit Schedule' : 'Create New Schedule'}
          </h3>
          <p className="text-sm text-muted-foreground">
            Configure automated workflow execution
          </p>
        </div>
        <button
          onClick={onCancel}
          className="p-2 hover:bg-secondary rounded-lg transition-colors"
        >
          <X size={20} className="text-muted-foreground" />
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle size={16} className="text-red-600" />
          <span className="text-sm text-red-700">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Workflow Selection */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Workflow *
          </label>
          <select
            name="workflow_id"
            value={formData.workflow_id}
            onChange={handleInputChange}
            required
            className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Select a workflow</option>
            {workflows.map(workflow => (
              <option key={workflow.id} value={workflow.id}>
                {workflow.name}
              </option>
            ))}
          </select>
        </div>

        {/* Schedule Name */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Schedule Name
          </label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleInputChange}
            placeholder="e.g., Daily Report Generation"
            className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* Cron Expression */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Schedule Expression *
            {validating && (
              <span className="ml-2 text-xs text-muted-foreground">Validating...</span>
            )}
            {!validating && (
              <span className={`ml-2 text-xs ${cronValid ? 'text-green-600' : 'text-red-600'}`}>
                {cronValid ? '✓ Valid' : '✗ Invalid'}
              </span>
            )}
          </label>
          <input
            type="text"
            name="cron_expression"
            value={formData.cron_expression}
            onChange={handleInputChange}
            placeholder="0 9 * * 1-5"
            required
            className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono ${
              cronValid ? 'border-border/50' : 'border-red-300'
            }`}
          />
          {cronPreview && (
            <p className="mt-1.5 text-xs text-muted-foreground bg-secondary/50 px-3 py-1.5 rounded">
              {cronPreview}
            </p>
          )}
          
          {/* Quick Select */}
          <div className="mt-3">
            <p className="text-xs text-muted-foreground mb-2">Quick select:</p>
            <div className="flex flex-wrap gap-1.5">
              {commonCronExpressions.map(preset => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, cron_expression: preset.value }))}
                  className={`px-2.5 py-1 text-xs rounded-full border transition-all ${
                    formData.cron_expression === preset.value
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-white text-muted-foreground border-border/50 hover:border-primary hover:text-foreground'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Timezone and Max Executions */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Timezone
            </label>
            <select
              name="timezone"
              value={formData.timezone}
              onChange={handleInputChange}
              className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {timezones.map(tz => (
                <option key={tz} value={tz}>{tz.replace('_', ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Max Executions
            </label>
            <input
              type="number"
              name="max_executions"
              value={formData.max_executions}
              onChange={handleInputChange}
              placeholder="Unlimited"
              min="1"
              className="w-full px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        {/* Active Toggle */}
        <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
          <div>
            <p className="text-sm font-medium text-foreground">Start immediately</p>
            <p className="text-xs text-muted-foreground">Enable schedule right after creation</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleInputChange}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
          </label>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/50">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground border border-border/50 rounded-lg hover:bg-secondary transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !cronValid}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check size={16} />
                {schedule ? 'Update Schedule' : 'Create Schedule'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ScheduleForm;
