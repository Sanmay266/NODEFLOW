import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../utils/api';
import ScheduleList from './ScheduleList';
import ScheduleForm from './ScheduleForm';
import Card from './ui/Card';
import {
  Calendar, Clock, Play, Pause, Plus, RefreshCw, Search,
  CheckCircle2, XCircle, Activity, AlertCircle
} from 'lucide-react';

const SchedulerPanel = () => {
  const [schedules, setSchedules] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [runningSchedule, setRunningSchedule] = useState(null);

  useEffect(() => {
    loadData({ initialLoad: true });
  }, []);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  const loadData = async ({ initialLoad = false } = {}) => {
    try {
      if (initialLoad) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      const [schedulesResponse, workflowsResponse] = await Promise.all([
        api.get('/scheduler/schedules'),
        api.get('/workflows')
      ]);

      setSchedules(schedulesResponse.data || []);
      const wfData = workflowsResponse.data;
      setWorkflows(wfData?.workflows || wfData || []);
      setError(null);
    } catch (err) {
      console.error('Error loading scheduler data:', err);
      setError('Failed to load scheduler data');
    } finally {
      if (initialLoad) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  };

  const stats = useMemo(() => {
    const active = schedules.filter(s => s.is_active).length;
    const inactive = schedules.filter(s => !s.is_active).length;
    const totalExecutions = schedules.reduce((sum, s) => sum + (s.execution_count || 0), 0);
    const nextExecution = schedules
      .filter(s => s.is_active && s.next_execution)
      .sort((a, b) => new Date(a.next_execution) - new Date(b.next_execution))[0];

    return { active, inactive, total: schedules.length, totalExecutions, nextExecution };
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    return schedules.filter(schedule => {
      const matchesSearch = !searchQuery ||
        schedule.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        schedule.workflow_name?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFilter = filterStatus === 'all' ||
        (filterStatus === 'active' && schedule.is_active) ||
        (filterStatus === 'inactive' && !schedule.is_active);

      return matchesSearch && matchesFilter;
    });
  }, [schedules, searchQuery, filterStatus]);

  const handleCreateSchedule = () => {
    setEditingSchedule(null);
    setShowForm(true);
  };

  const handleEditSchedule = (schedule) => {
    setEditingSchedule(schedule);
    setShowForm(true);
  };

  const handleDeleteSchedule = async (scheduleId) => {
    if (!window.confirm('Are you sure you want to delete this schedule?')) return;

    try {
      await api.delete(`/scheduler/schedules/${scheduleId}`);
      setSuccessMessage('Schedule deleted successfully');
      await loadData();
    } catch (err) {
      setError('Failed to delete schedule');
    }
  };

  const handleToggleSchedule = async (scheduleId) => {
    try {
      const response = await api.post(`/scheduler/schedules/${scheduleId}/toggle`);
      setSuccessMessage(response.data.message);
      await loadData();
    } catch (err) {
      setError('Failed to toggle schedule');
    }
  };

  const handleRunNow = async (schedule) => {
    try {
      setRunningSchedule(schedule.id);
      await api.post(`/workflows/${schedule.workflow_id}/execute`, {
        triggerData: { type: 'manual', source: 'scheduler_run_now' }
      });
      setSuccessMessage(`Workflow "${schedule.workflow_name || schedule.name}" started`);
    } catch (err) {
      setError('Failed to run workflow');
    } finally {
      setRunningSchedule(null);
    }
  };

  const handleFormSubmit = async (scheduleData) => {
    try {
      if (editingSchedule) {
        await api.put(`/scheduler/schedules/${editingSchedule.id}`, scheduleData);
        setSuccessMessage('Schedule updated successfully');
      } else {
        await api.post('/scheduler/schedules', scheduleData);
        setSuccessMessage('Schedule created successfully');
      }
      setShowForm(false);
      setEditingSchedule(null);
      await loadData();
    } catch (err) {
      throw new Error(err?.message || err?.data?.error || 'Failed to save schedule');
    }
  };

  const formatNextExecution = (date) => {
    if (!date) return 'Not scheduled';
    const d = new Date(date);
    const now = new Date();
    const diff = d - now;

    if (diff < 0) return 'Overdue';
    if (diff < 60000) return 'Less than a minute';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} min`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours`;
    return d.toLocaleDateString();
  };

  if (loading) {
    return null;
  }

  return (
    <div className="p-8 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-semibold text-foreground">Scheduler</h1>
            {stats.active > 0 && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-green-50 text-green-700 rounded-full text-xs font-medium">
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                {stats.active} Active
              </div>
            )}
            {refreshing && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-secondary text-muted-foreground rounded-full text-xs font-medium">
                <RefreshCw size={12} className="animate-spin" />
                Refreshing
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Automate your workflows with scheduled executions
          </p>
        </div>
        <button
          onClick={handleCreateSchedule}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium text-sm shadow-sm hover:bg-primary/90 transition-all"
        >
          <Plus size={16} />
          New Schedule
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <Card className="p-4 border border-border/50 bg-white shadow-sm">
          <div className="flex flex-col">
            <p className="text-xs text-muted-foreground mb-2">Active Schedules</p>
            <h3 className="text-2xl font-semibold text-foreground">{stats.active}</h3>
          </div>
        </Card>
        <Card className="p-4 border border-border/50 bg-white shadow-sm">
          <div className="flex flex-col">
            <p className="text-xs text-muted-foreground mb-2">Paused</p>
            <h3 className="text-2xl font-semibold text-foreground">{stats.inactive}</h3>
          </div>
        </Card>
        <Card className="p-4 border border-border/50 bg-white shadow-sm">
          <div className="flex flex-col">
            <p className="text-xs text-muted-foreground mb-2">Total Executions</p>
            <h3 className="text-2xl font-semibold text-foreground">{stats.totalExecutions}</h3>
          </div>
        </Card>
        <Card className="p-4 border border-border/50 bg-white shadow-sm">
          <div className="flex flex-col">
            <p className="text-xs text-muted-foreground mb-2">Next Execution</p>
            <h3 className="text-lg font-semibold text-foreground">
              {formatNextExecution(stats.nextExecution?.next_execution)}
            </h3>
          </div>
        </Card>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
          <AlertCircle size={18} className="text-red-600" />
          <span className="text-sm text-red-700">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto p-1 hover:bg-red-100 rounded">
            <XCircle size={16} className="text-red-600" />
          </button>
        </div>
      )}
      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3">
          <CheckCircle2 size={18} className="text-green-600" />
          <span className="text-sm text-green-700">{successMessage}</span>
        </div>
      )}

      {showForm ? (
        <ScheduleForm
          schedule={editingSchedule}
          workflows={workflows}
          onSubmit={handleFormSubmit}
          onCancel={() => { setShowForm(false); setEditingSchedule(null); }}
        />
      ) : (
        <>
          {/* Search and Filters */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <input
                  type="text"
                  placeholder="Search schedules..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-secondary/50 rounded-lg p-1">
                {['all', 'active', 'inactive'].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setFilterStatus(filter)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${filterStatus === filter
                        ? 'bg-white text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    {filter.charAt(0).toUpperCase() + filter.slice(1)}
                  </button>
                ))}
              </div>
              <button
                onClick={loadData}
                disabled={refreshing}
                className="p-2 border border-border/50 rounded-lg hover:bg-secondary transition-colors disabled:opacity-60"
                title="Refresh"
              >
                <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* Schedule List */}
          <ScheduleList
            schedules={filteredSchedules}
            workflows={workflows}
            onEdit={handleEditSchedule}
            onDelete={handleDeleteSchedule}
            onToggle={handleToggleSchedule}
            onRunNow={handleRunNow}
            runningSchedule={runningSchedule}
          />
        </>
      )}
    </div>
  );
};

export default SchedulerPanel;
