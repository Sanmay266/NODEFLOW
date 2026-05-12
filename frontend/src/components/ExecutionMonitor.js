import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import AuthContext from '../contexts/AuthContext';
import { api } from '../utils/api';
import { useNotifications } from './NotificationProvider';
import { 
  Workflow, 
  LogOut,
  Activity,
  Clock,
  CheckCircle,
  XCircle,
  Play,
  RefreshCw
} from 'lucide-react';

const ExecutionMonitor = () => {
  const { id } = useParams();
  const { user, logout } = useContext(AuthContext);
  const notifications = useNotifications();
  const [workflow, setWorkflow] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [selectedExecution, setSelectedExecution] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [workflowData, executionsData] = await Promise.all([
        api.workflows.get(id),
        api.workflows.getExecutions(id)
      ]);
      const executionItems = executionsData?.executions || executionsData || [];
      
      setWorkflow(workflowData);
      setExecutions(executionItems);
      
      if (executionItems.length > 0) {
        setSelectedExecution((current) => {
          if (!current) {
            return executionItems[0];
          }

          return executionItems.find((execution) => execution.id === current.id) || executionItems[0];
        });
      } else {
        setSelectedExecution(null);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      notifications.error('Failed to load execution data', {
        details: error.message
      });
    } finally {
      setLoading(false);
    }
  }, [id, notifications]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const refreshTimer = setInterval(() => {
      fetchData();
    }, 15000);

    return () => clearInterval(refreshTimer);
  }, [fetchData]);

  const executeWorkflow = async () => {
    try {
      setLoading(true);
      notifications.info('Starting workflow execution...');
      await api.workflows.execute(id);
      notifications.success('Workflow execution started successfully');
      // Refresh executions after a short delay
      setTimeout(fetchData, 1000);
    } catch (error) {
      console.error('Error executing workflow:', error);
      notifications.error('Failed to execute workflow', {
        details: error.message
      });
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'running':
        return <Activity size={16} style={{ color: '#2ed573' }} />;
      case 'completed':
        return <CheckCircle size={16} style={{ color: '#26d061' }} />;
      case 'failed':
        return <XCircle size={16} style={{ color: '#ff4757' }} />;
      default:
        return <Clock size={16} style={{ color: '#666' }} />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'running':
        return '#2ed573';
      case 'completed':
        return '#26d061';
      case 'failed':
        return '#ff4757';
      default:
        return '#666';
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading execution monitor...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Navigation */}
      <nav className="navbar">
        <Link to="/dashboard" className="navbar-brand">
          <Workflow size={24} style={{ marginRight: '8px' }} />
          NodeFlow
        </Link>
        <ul className="navbar-nav">
          <li><Link to="/dashboard">Dashboard</Link></li>
          <li><Link to="/workflows">Workflows</Link></li>
          <li><span style={{ color: '#667eea', fontWeight: 600 }}>Executions</span></li>
          <li>
            <span style={{ marginRight: '1rem', color: '#666' }}>
              Welcome, {user?.email}
            </span>
            <button 
              className="btn btn-secondary"
              onClick={logout}
              style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
            >
              <LogOut size={16} />
              Logout
            </button>
          </li>
        </ul>
      </nav>

      <div style={{ display: 'flex', height: 'calc(100vh - 80px)' }}>
        {/* Left Sidebar - Executions List */}
        <div style={{ 
          width: '350px', 
          background: 'white', 
          borderRight: '1px solid #e0e0e0',
          overflow: 'auto'
        }}>
          <div style={{ padding: '1.5rem', borderBottom: '1px solid #e0e0e0' }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 style={{ margin: 0 }}>Executions</h3>
              <div className="d-flex gap-2">
                <button 
                  className="btn btn-secondary"
                  onClick={fetchData}
                  style={{ fontSize: '0.8rem', padding: '0.5rem' }}
                >
                  <RefreshCw size={14} />
                </button>
                <button 
                  className="btn btn-success"
                  onClick={executeWorkflow}
                  style={{ fontSize: '0.8rem', padding: '0.5rem 1rem' }}
                >
                  <Play size={14} />
                  Run
                </button>
              </div>
            </div>
            {workflow && (
              <p style={{ color: '#666', fontSize: '0.9rem', margin: 0 }}>
                {workflow.name}
              </p>
            )}
          </div>

          <div style={{ padding: '1rem' }}>
            {executions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
                <Activity size={32} style={{ marginBottom: '1rem', opacity: 0.5 }} />
                <p>No executions yet</p>
                <button 
                  className="btn btn-primary"
                  onClick={executeWorkflow}
                  style={{ fontSize: '0.9rem' }}
                >
                  <Play size={16} />
                  Run First Execution
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {executions.map((execution) => (
                  <div
                    key={execution.id}
                    onClick={() => setSelectedExecution(execution)}
                    style={{
                      padding: '1rem',
                      border: selectedExecution?.id === execution.id ? '2px solid #667eea' : '1px solid #e0e0e0',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      background: selectedExecution?.id === execution.id ? '#f8f9ff' : 'white'
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div className="d-flex align-items-center gap-2">
                        {getStatusIcon(execution.status)}
                        <span 
                          style={{ 
                            fontSize: '0.9rem', 
                            fontWeight: 600,
                            color: getStatusColor(execution.status)
                          }}
                        >
                          {execution.status.charAt(0).toUpperCase() + execution.status.slice(1)}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#666' }}>
                        {new Date(execution.started_at).toLocaleTimeString()}
                      </span>
                    </div>
                    
                    <div style={{ fontSize: '0.8rem', color: '#666' }}>
                      Started: {new Date(execution.started_at).toLocaleString()}
                    </div>
                    
                    {execution.completed_at && (
                      <div style={{ fontSize: '0.8rem', color: '#666' }}>
                        Completed: {new Date(execution.completed_at).toLocaleString()}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Main Content - Execution Details */}
        <div style={{ flex: 1, background: '#f8f9fa', overflow: 'auto' }}>
          {selectedExecution ? (
            <div style={{ padding: '2rem' }}>
              <div className="card" style={{ marginBottom: '2rem' }}>
                <div className="card-header">
                  <div className="d-flex justify-content-between align-items-center">
                    <h2 className="card-title">
                      Execution Details
                    </h2>
                    <div className="d-flex align-items-center gap-2">
                      {getStatusIcon(selectedExecution.status)}
                      <span 
                        style={{ 
                          fontSize: '1.1rem', 
                          fontWeight: 600,
                          color: getStatusColor(selectedExecution.status)
                        }}
                      >
                        {selectedExecution.status.charAt(0).toUpperCase() + selectedExecution.status.slice(1)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="row">
                  <div className="col-6">
                    <div className="form-group">
                      <label className="form-label">Execution ID</label>
                      <div style={{ 
                        padding: '0.75rem', 
                        background: '#f8f9fa', 
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        fontSize: '0.9rem'
                      }}>
                        {selectedExecution.id}
                      </div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="form-group">
                      <label className="form-label">Workflow ID</label>
                      <div style={{ 
                        padding: '0.75rem', 
                        background: '#f8f9fa', 
                        borderRadius: '6px',
                        fontFamily: 'monospace',
                        fontSize: '0.9rem'
                      }}>
                        {selectedExecution.workflow_id}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="row">
                  <div className="col-6">
                    <div className="form-group">
                      <label className="form-label">Started At</label>
                      <div style={{ 
                        padding: '0.75rem', 
                        background: '#f8f9fa', 
                        borderRadius: '6px',
                        fontSize: '0.9rem'
                      }}>
                        {new Date(selectedExecution.started_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="form-group">
                      <label className="form-label">Completed At</label>
                      <div style={{ 
                        padding: '0.75rem', 
                        background: '#f8f9fa', 
                        borderRadius: '6px',
                        fontSize: '0.9rem'
                      }}>
                        {selectedExecution.completed_at 
                          ? new Date(selectedExecution.completed_at).toLocaleString()
                          : 'In progress...'
                        }
                      </div>
                    </div>
                  </div>
                </div>

                {selectedExecution.completed_at && selectedExecution.started_at && (
                  <div className="form-group">
                    <label className="form-label">Duration</label>
                    <div style={{ 
                      padding: '0.75rem', 
                      background: '#f8f9fa', 
                      borderRadius: '6px',
                      fontSize: '0.9rem'
                    }}>
                      {Math.round(
                        (new Date(selectedExecution.completed_at) - new Date(selectedExecution.started_at)) / 1000
                      )} seconds
                    </div>
                  </div>
                )}
              </div>

              {/* Execution Logs */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Execution Logs</h3>
                  <p className="card-subtitle">Detailed execution timeline</p>
                </div>

                <div style={{ 
                  background: '#1a1a1a', 
                  color: '#fff', 
                  padding: '1.5rem',
                  borderRadius: '8px',
                  fontFamily: 'monospace',
                  fontSize: '0.9rem',
                  maxHeight: '400px',
                  overflow: 'auto',
                  lineHeight: 1.6
                }}>
                  {selectedExecution.logs && selectedExecution.logs.length > 0 ? (
                    selectedExecution.logs.map((log, index) => (
                      <div key={index} style={{ marginBottom: '0.5rem' }}>
                        <span style={{ color: '#888' }}>
                          [{new Date().toLocaleTimeString()}]
                        </span>
                        <span style={{ marginLeft: '1rem' }}>{log}</span>
                      </div>
                    ))
                  ) : (
                    <div style={{ color: '#888', fontStyle: 'italic' }}>
                      No logs available for this execution
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ 
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#666'
            }}>
              <Activity size={64} style={{ marginBottom: '2rem', opacity: 0.3 }} />
              <h3>Select an execution to view details</h3>
              <p>Choose an execution from the list on the left to see its logs and status</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExecutionMonitor;