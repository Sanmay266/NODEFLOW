import React from 'react';
import { 
  Play, Pause, Edit2, Trash2, Clock, Calendar, Zap, 
  CheckCircle2, AlertCircle, Loader2, Settings
} from 'lucide-react';
import Badge from './ui/Badge';

const ScheduleList = ({ 
  schedules, 
  workflows, 
  onEdit, 
  onDelete, 
  onToggle,
  onRunNow,
  runningSchedule
}) => {
  const getWorkflowName = (workflowId) => {
    const workflow = workflows.find(w => w.id === workflowId);
    return workflow ? workflow.name : 'Unknown Workflow';
  };

  const formatNextExecution = (nextExecution) => {
    if (!nextExecution) return 'Not scheduled';
    
    const date = new Date(nextExecution);
    const now = new Date();
    const diff = date - now;
    
    if (diff < 0) return 'Overdue';
    if (diff < 60000) return 'In less than a minute';
    if (diff < 3600000) {
      const mins = Math.floor(diff / 60000);
      return `In ${mins} min`;
    }
    if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `In ${hours} hour${hours > 1 ? 's' : ''}`;
    }
    return date.toLocaleDateString();
  };

  const formatCronExpression = (cronExpression) => {
    const descriptions = {
      '* * * * *': 'Every 1 minute',
      '*/5 * * * *': 'Every 5 minutes',
      '*/15 * * * *': 'Every 15 minutes',
      '*/30 * * * *': 'Every 30 minutes',
      '0 * * * *': 'Every hour',
      '0 */2 * * *': 'Every 2 hours',
      '0 */6 * * *': 'Every 6 hours',
      '0 0 * * *': 'Daily at midnight',
      '0 9 * * *': 'Daily at 9:00 AM',
      '0 9 * * 1-5': 'Weekdays at 9:00 AM',
      '0 0 * * 0': 'Weekly on Sunday',
      '0 0 1 * *': 'Monthly on 1st'
    };
    return descriptions[cronExpression] || cronExpression;
  };

  if (schedules.length === 0) {
    return (
      <div className="p-12 text-center border-dashed border-2 border-border/60 bg-transparent rounded-lg">
        <div className="w-16 h-16 bg-secondary rounded-2xl flex items-center justify-center text-muted-foreground mx-auto mb-4">
          <Calendar size={32} />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">No Scheduled Workflows</h3>
        <p className="text-muted-foreground mb-4 max-w-xs mx-auto">
          Create your first schedule to automate workflow executions
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {schedules.map(schedule => {
        const isRunning = runningSchedule === schedule.id;
        
        return (
          <div
            key={schedule.id}
            className={`flex items-center justify-between p-4 border border-border/50 rounded-lg hover:bg-secondary/30 transition-all group ${
              !schedule.is_active ? 'opacity-60' : ''
            }`}
          >
            <div className="flex items-center gap-4 flex-1">
              <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                <Clock size={18} className="text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-medium text-foreground truncate">
                    {schedule.name || 'Unnamed Schedule'}
                  </h4>
                  {schedule.is_active ? (
                    <Badge variant="success" className="text-xs">Active</Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">Paused</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {getWorkflowName(schedule.workflow_id)} • {formatCronExpression(schedule.cron_expression)}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Next execution */}
              <div className="hidden md:flex flex-col items-end">
                <span className="text-xs text-muted-foreground">Next run</span>
                <span className="text-sm font-medium text-foreground">
                  {formatNextExecution(schedule.next_execution)}
                </span>
              </div>

              {/* Execution count */}
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Runs</span>
                <Badge variant="secondary" className="text-xs">
                  {schedule.execution_count || 0}
                  {schedule.max_executions && ` / ${schedule.max_executions}`}
                </Badge>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => { e.stopPropagation(); onRunNow(schedule); }}
                  disabled={isRunning}
                  className="p-2 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-primary"
                  title="Run now"
                >
                  {isRunning ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Zap size={16} />
                  )}
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onToggle(schedule.id); }}
                  className={`p-2 hover:bg-secondary rounded-lg transition-colors ${
                    schedule.is_active 
                      ? 'text-muted-foreground hover:text-amber-600' 
                      : 'text-muted-foreground hover:text-green-600'
                  }`}
                  title={schedule.is_active ? 'Pause' : 'Activate'}
                >
                  {schedule.is_active ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onEdit(schedule); }}
                  className="p-2 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground"
                  title="Edit"
                >
                  <Edit2 size={16} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(schedule.id); }}
                  className="p-2 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ScheduleList;
