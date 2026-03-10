/**
 * Admin Dashboard - System Overview
 * 
 * Following n8n's approach: Admins manage system settings and users,
 * but do NOT have access to view other users' workflow content.
 * This respects user privacy and data ownership.
 */

import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import {
  Users,
  Activity,
  Server,
  Database,
  Clock,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Zap,
  HardDrive,
  Cpu,
  BarChart3,
  RefreshCw
} from 'lucide-react';
import { api } from '../../utils/api';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [statsData, healthData] = await Promise.all([
        api.admin.stats.get().catch(() => null),
        api.admin.health.get().catch(() => null)
      ]);
      setStats(statsData);
      setHealth(healthData);
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Mock data for demo (replace with real API data)
  const mockStats = stats || {
    totalUsers: 12,
    activeUsers: 8,
    totalWorkflows: 45,
    activeWorkflows: 23,
    totalExecutions: 1250,
    executionsToday: 87,
    successRate: 94.5,
    avgExecutionTime: 2.3
  };

  const mockHealth = health || {
    status: 'healthy',
    uptime: '5d 12h 34m',
    database: 'connected',
    redis: 'connected',
    memory: { used: 512, total: 2048 },
    cpu: 23
  };

  const StatCard = ({ icon: Icon, label, value, subValue, trend }) => (
    <Card className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground font-medium">{label}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
          {subValue && (
            <p className="text-xs text-muted-foreground mt-1">{subValue}</p>
          )}
        </div>
        <div className="p-3 rounded-xl bg-primary/10">
          <Icon size={24} className="text-primary" />
        </div>
      </div>
      {trend && (
        <div className="flex items-center gap-1 mt-3 text-xs">
          <TrendingUp size={12} className="text-green-500" />
          <span className="text-green-600 font-medium">{trend}</span>
          <span className="text-muted-foreground">vs last week</span>
        </div>
      )}
    </Card>
  );

  const HealthIndicator = ({ label, status, icon: Icon }) => {
    const isHealthy = status === 'connected' || status === 'healthy' || status === 'ok';
    return (
      <div className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
        <div className="flex items-center gap-3">
          <Icon size={16} className="text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          {isHealthy ? (
            <CheckCircle size={14} className="text-green-500" />
          ) : (
            <XCircle size={14} className="text-red-500" />
          )}
          <span className={`text-sm ${isHealthy ? 'text-green-600' : 'text-red-600'}`}>
            {status}
          </span>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <RefreshCw className="animate-spin text-muted-foreground" size={24} />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            System overview and health monitoring
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-lg font-medium text-sm hover:bg-secondary/80 transition-all disabled:opacity-50"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Privacy Notice */}
      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="text-blue-600 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-blue-800">Privacy-First Administration</p>
            <p className="text-xs text-blue-600 mt-1">
              As an admin, you can manage users and system settings, but you cannot view 
              individual workflow content. Workflows remain private to their owners.
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          icon={Users}
          label="Total Users"
          value={mockStats.totalUsers}
          subValue={`${mockStats.activeUsers} active`}
          trend="+12%"
        />
        <StatCard
          icon={Zap}
          label="Total Workflows"
          value={mockStats.totalWorkflows}
          subValue={`${mockStats.activeWorkflows} active`}
          trend="+8%"
        />
        <StatCard
          icon={Activity}
          label="Executions Today"
          value={mockStats.executionsToday}
          subValue={`${mockStats.totalExecutions} total`}
          trend="+23%"
        />
        <StatCard
          icon={BarChart3}
          label="Success Rate"
          value={`${mockStats.successRate}%`}
          subValue={`Avg ${mockStats.avgExecutionTime}s`}
        />
      </div>

      {/* Health & System Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* System Health */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Server size={20} className="text-primary" />
              System Health
            </h2>
            <Badge variant={mockHealth.status === 'healthy' ? 'success' : 'destructive'}>
              {mockHealth.status}
            </Badge>
          </div>
          <div className="flex flex-col">
            <HealthIndicator label="Database" status={mockHealth.database} icon={Database} />
            <HealthIndicator label="Cache (Redis)" status={mockHealth.redis} icon={HardDrive} />
            <div className="flex items-center justify-between py-3 border-b border-border/50">
              <div className="flex items-center gap-3">
                <Clock size={16} className="text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">Uptime</span>
              </div>
              <span className="text-sm text-muted-foreground font-mono">{mockHealth.uptime}</span>
            </div>
          </div>
        </Card>

        {/* Resource Usage */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Cpu size={20} className="text-primary" />
            Resource Usage
          </h2>
          
          {/* Memory */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">Memory</span>
              <span className="text-sm text-muted-foreground">
                {mockHealth.memory.used}MB / {mockHealth.memory.total}MB
              </span>
            </div>
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all"
                style={{ width: `${(mockHealth.memory.used / mockHealth.memory.total) * 100}%` }}
              />
            </div>
          </div>

          {/* CPU */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">CPU</span>
              <span className="text-sm text-muted-foreground">{mockHealth.cpu}%</span>
            </div>
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  mockHealth.cpu > 80 ? 'bg-red-500' : mockHealth.cpu > 60 ? 'bg-yellow-500' : 'bg-green-500'
                }`}
                style={{ width: `${mockHealth.cpu}%` }}
              />
            </div>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminDashboard;
