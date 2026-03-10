import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { NotificationProvider } from './components/NotificationProvider';
import ErrorBoundary from './components/ErrorBoundary';
import AuthContext from './contexts/AuthContext';
import './App.css';

// ============================================================================
// STATIC IMPORTS (first-visit + frequently used authenticated pages)
// ============================================================================
import LandingPage from './components/LandingPage';
import Login from './components/Login';
import Templates from './components/Templates';
import CredentialManager from './components/CredentialManager';
import Settings from './components/Settings';
import SchedulerPage from './components/SchedulerPage';

// ============================================================================
// LAZY LOAD HEAVY ROUTES (loaded on demand after login)
// ============================================================================
const Dashboard = lazy(() => import(/* webpackChunkName: "dashboard" */ './components/Dashboard'));
const WorkflowDesigner = lazy(() => import(/* webpackChunkName: "workflow-designer" */ './components/WorkflowDesigner'));
const WorkflowList = lazy(() => import(/* webpackChunkName: "workflow-list" */ './components/WorkflowList'));
const WorkflowSettings = lazy(() => import(/* webpackChunkName: "workflow-settings" */ './components/WorkflowSettings'));
const ExecutionMonitor = lazy(() => import(/* webpackChunkName: "execution-monitor" */ './components/ExecutionMonitor'));
const AdminDashboard = lazy(() => import(/* webpackChunkName: "admin-dashboard" */ './components/admin/AdminDashboard'));
const UserManagement = lazy(() => import(/* webpackChunkName: "admin-users" */ './components/admin/UserManagement'));
const AdminSettings = lazy(() => import(/* webpackChunkName: "admin-settings" */ './components/admin/AdminSettings'));
const AuditLogs = lazy(() => import(/* webpackChunkName: "admin-audit" */ './components/admin/AuditLogs'));

// ============================================================================
// COMPLETE ResizeObserver Error Suppression
// This error is benign and occurs in React apps with complex layouts (ReactFlow)
// It does NOT affect functionality - it's a browser timing issue
// ============================================================================

// Method 1: Override ResizeObserver globally before any component loads
if (typeof window !== 'undefined') {
  // Store original ResizeObserver
  const OriginalResizeObserver = window.ResizeObserver;

  // Create a debounced ResizeObserver that prevents the loop error
  window.ResizeObserver = class ResizeObserver extends OriginalResizeObserver {
    constructor(callback) {
      super((entries, observer) => {
        // Use requestAnimationFrame to batch observations
        window.requestAnimationFrame(() => {
          if (!Array.isArray(entries) || !entries.length) {
            return;
          }
          callback(entries, observer);
        });
      });
    }
  };

  // Method 2: Suppress the error event and add global error tracking
  const errorHandler = (event) => {
    // Suppress ResizeObserver errors
    if (event.message?.includes('ResizeObserver loop') ||
      event.message?.includes('ResizeObserver loop completed')) {
      event.stopImmediatePropagation();
      event.preventDefault();
      return true;
    }

    // Log other errors for debugging (in production, send to error tracking service)
    if (process.env.NODE_ENV === 'production') {
      // Could integrate with Sentry, LogRocket, etc.
      console.error('[Global Error]', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        timestamp: new Date().toISOString()
      });
    }
  };

  window.addEventListener('error', errorHandler, true);

  // Method 3: Global unhandled rejection handler
  window.addEventListener('unhandledrejection', (event) => {
    // Suppress ResizeObserver related rejections
    if (event.reason?.message?.includes('ResizeObserver')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    // Log unhandled promise rejections
    console.error('[Unhandled Promise Rejection]', {
      reason: event.reason?.message || event.reason,
      stack: event.reason?.stack,
      timestamp: new Date().toISOString()
    });

    // In production, you might want to report this to an error tracking service
    // but don't crash the app
  }, true);
}




// Minimal loading fallback with smooth transition
const LoadingFallback = () => (
  <div style={{
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  }}>
    <div style={{
      width: '40px',
      height: '40px',
      border: '3px solid #e2e8f0',
      borderTop: '3px solid #3b82f6',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    }} />
    <style>{`
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

// Minimal inline loading fallback
const InlineLoadingFallback = () => (
  <div style={{
    minHeight: '200px',
    background: 'transparent',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  }}>
    <div style={{
      width: '24px',
      height: '24px',
      border: '2px solid #e2e8f0',
      borderTop: '2px solid #3b82f6',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    }} />
  </div>
);

// Auth context is imported from contexts/AuthContext.js

// Private Route wrapper component
const PrivateRoute = ({ children }) => {
  const { token } = React.useContext(AuthContext);
  return token ? children : <Navigate to="/login" replace />;
};

function App() {
  // Auth state
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  // Prefetch core chunks once user is authenticated so navigation is instant
  useEffect(() => {
    if (token) {
      // Prefetch the most common pages in the background
      import(/* webpackChunkName: "dashboard" */ './components/Dashboard');
      import(/* webpackChunkName: "workflow-list" */ './components/WorkflowList');
      import(/* webpackChunkName: "workflow-designer" */ './components/WorkflowDesigner');
    }
  }, [token]);

  // Method 4: Console.error suppression for ResizeObserver (catches any remaining logs)
  useEffect(() => {
    const resizeObserverPattern = /ResizeObserver/i;

    // Override console.error
    const originalConsoleError = console.error;
    console.error = (...args) => {
      const message = args[0];
      if (typeof message === 'string' && resizeObserverPattern.test(message)) {
        return; // Suppress ResizeObserver errors
      }
      if (message instanceof Error && resizeObserverPattern.test(message.message)) {
        return; // Suppress ResizeObserver Error objects
      }
      originalConsoleError.apply(console, args);
    };

    // Override console.warn as well (some browsers log as warning)
    const originalConsoleWarn = console.warn;
    console.warn = (...args) => {
      const message = args[0];
      if (typeof message === 'string' && resizeObserverPattern.test(message)) {
        return;
      }
      originalConsoleWarn.apply(console, args);
    };

    return () => {
      console.error = originalConsoleError;
      console.warn = originalConsoleWarn;
    };
  }, []);

  useEffect(() => {

    // Check for existing session
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
  }, []);

  // Initialize dark mode from localStorage
  useEffect(() => {
    const darkMode = localStorage.getItem('nodeflow-dark-mode');
    if (darkMode === 'true') {
      document.documentElement.classList.add('dark');
    }
  }, []);

  const login = (token, userData) => {
    setToken(token);
    setUser(userData);
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Redirect to login page after logout
    window.location.href = '/login';
  };

  return (
    <ErrorBoundary>
      <NotificationProvider>
        <AuthContext.Provider value={{ user, token, login, logout }}>
          <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <div className="App">
              <Routes>
                {/* Landing/Auth routes - statically imported for instant first paint */}
                <Route path="/" element={token ? <Navigate to="/dashboard" /> : <LandingPage />} />
                <Route path="/login" element={token ? <Navigate to="/dashboard" /> : <Login />} />
                <Route path="/register" element={token ? <Navigate to="/dashboard" /> : <Login />} />

                {/* Core routes - lazy loaded, shown with fallback after login */}
                <Route path="/dashboard" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><Dashboard /></Suspense></PrivateRoute>} />
                <Route path="/workflows" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><WorkflowList /></Suspense></PrivateRoute>} />
                <Route path="/workflows/:id/designer" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><WorkflowDesigner key={window.location.pathname} /></Suspense></PrivateRoute>} />
                <Route path="/workflows/new/designer" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><WorkflowDesigner /></Suspense></PrivateRoute>} />
                <Route path="/workflows/:id/settings" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><WorkflowSettings /></Suspense></PrivateRoute>} />
                <Route path="/workflows/:id/executions" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><ExecutionMonitor /></Suspense></PrivateRoute>} />
                <Route path="/credentials" element={<PrivateRoute><CredentialManager /></PrivateRoute>} />
                <Route path="/templates" element={<PrivateRoute><Templates /></PrivateRoute>} />
                <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />
                <Route path="/scheduler" element={<PrivateRoute><SchedulerPage /></PrivateRoute>} />

                {/* Admin routes - lazy loaded since rarely used */}
                <Route path="/admin" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><AdminDashboard /></Suspense></PrivateRoute>} />
                <Route path="/admin/users" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><UserManagement /></Suspense></PrivateRoute>} />
                <Route path="/admin/audit" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><AuditLogs /></Suspense></PrivateRoute>} />
                <Route path="/admin/settings" element={<PrivateRoute><Suspense fallback={<LoadingFallback />}><AdminSettings /></Suspense></PrivateRoute>} />
              </Routes>
            </div>
          </Router>
        </AuthContext.Provider>
      </NotificationProvider>
    </ErrorBoundary>
  );
}

export default App;
export { AuthContext, LoadingFallback, InlineLoadingFallback };
