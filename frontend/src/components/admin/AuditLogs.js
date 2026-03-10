/**
 * Audit Logs - System Activity Tracking
 * 
 * Shows system-level events without exposing workflow content.
 * Tracks: user logins, role changes, system config changes, etc.
 */

import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from './AdminLayout';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import {
  ScrollText,
  Search,
  Filter,
  Download,
  RefreshCw,
  User,
  Settings,
  Shield,
  LogIn,
  LogOut,
  UserPlus,
  UserMinus,
  Key,
  AlertTriangle,
  Clock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { api } from '../../utils/api';

// Event type configuration
const EVENT_TYPES = {
  'user.login': { icon: LogIn, label: 'Login', color: 'text-green-600', bg: 'bg-green-50' },
  'user.logout': { icon: LogOut, label: 'Logout', color: 'text-gray-600', bg: 'bg-gray-50' },
  'user.created': { icon: UserPlus, label: 'User Created', color: 'text-blue-600', bg: 'bg-blue-50' },
  'user.deleted': { icon: UserMinus, label: 'User Deleted', color: 'text-red-600', bg: 'bg-red-50' },
  'user.role_changed': { icon: Shield, label: 'Role Changed', color: 'text-purple-600', bg: 'bg-purple-50' },
  'settings.updated': { icon: Settings, label: 'Settings Updated', color: 'text-orange-600', bg: 'bg-orange-50' },
  'credential.created': { icon: Key, label: 'Credential Created', color: 'text-cyan-600', bg: 'bg-cyan-50' },
  'credential.deleted': { icon: Key, label: 'Credential Deleted', color: 'text-red-600', bg: 'bg-red-50' },
  'security.failed_login': { icon: AlertTriangle, label: 'Failed Login', color: 'text-red-600', bg: 'bg-red-50' },
  'workflow.created': { icon: User, label: 'Workflow Created', color: 'text-blue-600', bg: 'bg-blue-50' },
  'workflow.deleted': { icon: User, label: 'Workflow Deleted', color: 'text-red-600', bg: 'bg-red-50' },
};

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const logsPerPage = 20;

  // Mock audit logs for demo
  const mockLogs = [
    { id: 1, event: 'user.login', userId: 'user-1', userEmail: 'john@example.com', ip: '192.168.1.1', timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(), details: {} },
    { id: 2, event: 'user.role_changed', userId: 'user-2', userEmail: 'jane@example.com', ip: '192.168.1.2', timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(), details: { oldRole: 'member', newRole: 'admin', changedBy: 'admin@example.com' } },
    { id: 3, event: 'settings.updated', userId: 'admin-1', userEmail: 'admin@example.com', ip: '192.168.1.3', timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(), details: { setting: 'smtp_enabled', oldValue: false, newValue: true } },
    { id: 4, event: 'user.created', userId: 'user-3', userEmail: 'new@example.com', ip: '192.168.1.1', timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(), details: { createdBy: 'admin@example.com' } },
    { id: 5, event: 'security.failed_login', userId: null, userEmail: 'unknown@example.com', ip: '10.0.0.1', timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(), details: { reason: 'Invalid password', attempts: 3 } },
    { id: 6, event: 'credential.created', userId: 'user-1', userEmail: 'john@example.com', ip: '192.168.1.1', timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(), details: { credentialType: 'slack', name: 'Slack Bot' } },
    { id: 7, event: 'workflow.created', userId: 'user-1', userEmail: 'john@example.com', ip: '192.168.1.1', timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(), details: { workflowName: 'Daily Report' } },
    { id: 8, event: 'user.logout', userId: 'user-2', userEmail: 'jane@example.com', ip: '192.168.1.2', timestamp: new Date(Date.now() - 1000 * 60 * 240).toISOString(), details: {} },
  ];

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      try {
        // Try to fetch from API, fall back to mock data
        const data = await api.admin.audit.list({ page, limit: logsPerPage, event: eventFilter !== 'all' ? eventFilter : undefined }).catch(() => null);
        if (data?.logs) {
          setLogs(data.logs);
          setTotalPages(data.totalPages || 1);
        } else {
          setLogs(mockLogs);
          setTotalPages(1);
        }
      } catch (err) {
        setLogs(mockLogs);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, [page, eventFilter]);

  // Filter logs by search term
  const filteredLogs = useMemo(() => {
    if (!searchTerm) return logs;
    const term = searchTerm.toLowerCase();
    return logs.filter(log =>
      log.userEmail?.toLowerCase().includes(term) ||
      log.ip?.includes(term) ||
      EVENT_TYPES[log.event]?.label.toLowerCase().includes(term)
    );
  }, [logs, searchTerm]);

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleExport = () => {
    const exportData = filteredLogs.map(log => ({
      timestamp: log.timestamp,
      event: EVENT_TYPES[log.event]?.label || log.event,
      user: log.userEmail,
      ip: log.ip,
      details: JSON.stringify(log.details)
    }));
    
    const csv = [
      ['Timestamp', 'Event', 'User', 'IP Address', 'Details'],
      ...exportData.map(row => [row.timestamp, row.event, row.user, row.ip, row.details])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const LogRow = ({ log }) => {
    const eventConfig = EVENT_TYPES[log.event] || { icon: ScrollText, label: log.event, color: 'text-gray-600', bg: 'bg-gray-50' };
    const Icon = eventConfig.icon;

    return (
      <tr className="hover:bg-secondary/20 transition-colors">
        <td className="p-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${eventConfig.bg}`}>
              <Icon size={16} className={eventConfig.color} />
            </div>
            <div>
              <span className="font-medium text-sm text-foreground">{eventConfig.label}</span>
              {log.details && Object.keys(log.details).length > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {log.details.oldRole && log.details.newRole && (
                    <span>{log.details.oldRole} → {log.details.newRole}</span>
                  )}
                  {log.details.setting && (
                    <span>{log.details.setting}: {String(log.details.newValue)}</span>
                  )}
                  {log.details.credentialType && (
                    <span>{log.details.credentialType}: {log.details.name}</span>
                  )}
                  {log.details.workflowName && (
                    <span>"{log.details.workflowName}"</span>
                  )}
                  {log.details.reason && (
                    <span className="text-red-600">{log.details.reason}</span>
                  )}
                </p>
              )}
            </div>
          </div>
        </td>
        <td className="p-4">
          <span className="text-sm text-foreground">{log.userEmail || '-'}</span>
        </td>
        <td className="p-4">
          <span className="text-sm text-muted-foreground font-mono">{log.ip}</span>
        </td>
        <td className="p-4">
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Clock size={12} />
            {formatTimestamp(log.timestamp)}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <AdminLayout>
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Audit Logs</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track system activity and security events
          </p>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-lg font-medium text-sm hover:bg-secondary/80 transition-all"
        >
          <Download size={16} />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input
            type="text"
            placeholder="Search by user, IP..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-muted-foreground" />
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-border/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 bg-background"
          >
            <option value="all">All Events</option>
            <option value="user.login">Logins</option>
            <option value="user.role_changed">Role Changes</option>
            <option value="settings.updated">Settings Changes</option>
            <option value="security.failed_login">Failed Logins</option>
            <option value="credential.created">Credentials</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <Card className="overflow-hidden bg-white shadow-none border border-border/50">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <RefreshCw className="animate-spin text-muted-foreground" size={24} />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-secondary/50 border-b border-border/50">
                  <tr>
                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Event</th>
                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">User</th>
                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">IP Address</th>
                    <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {filteredLogs.map((log) => (
                    <LogRow key={log.id} log={log} />
                  ))}
                </tbody>
              </table>
            </div>

            {filteredLogs.length === 0 && (
              <div className="p-12 text-center text-muted-foreground">
                No audit logs found matching your criteria.
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-border/50">
                <span className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-2 rounded-lg hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="p-2 rounded-lg hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </AdminLayout>
  );
};

export default AuditLogs;
