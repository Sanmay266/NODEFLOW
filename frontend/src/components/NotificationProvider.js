import React, { createContext, useContext, useReducer, useCallback } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';

// Notification Context
const NotificationContext = createContext();

// Notification types
export const NOTIFICATION_TYPES = {
  SUCCESS: 'success',
  ERROR: 'error',
  INFO: 'info',
  WARNING: 'warning'
};

// Notification reducer
const notificationReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_NOTIFICATION':
      return [
        ...state,
        {
          id: Date.now(),
          ...action.payload,
          timestamp: new Date().toISOString()
        }
      ];
    case 'REMOVE_NOTIFICATION':
      return state.filter(notification => notification.id !== action.payload);
    case 'CLEAR_ALL':
      return [];
    default:
      return state;
  }
};

// Notification Provider Component
export const NotificationProvider = ({ children }) => {
  const [notifications, dispatch] = useReducer(notificationReducer, []);

  const removeNotification = useCallback((id) => {
    dispatch({ type: 'REMOVE_NOTIFICATION', payload: id });
  }, []);

  const addNotification = useCallback((notification) => {
    const id = Date.now();
    dispatch({ type: 'ADD_NOTIFICATION', payload: { ...notification, id } });
    
    // Auto-remove after delay (unless it's an error)
    if (notification.type !== NOTIFICATION_TYPES.ERROR) {
      setTimeout(() => {
        dispatch({ type: 'REMOVE_NOTIFICATION', payload: id });
      }, notification.duration || 5000);
    }
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  // Convenience methods - memoized to prevent re-renders
  const success = useCallback((message, options = {}) => {
    addNotification({
      type: NOTIFICATION_TYPES.SUCCESS,
      message,
      ...options
    });
  }, [addNotification]);

  const error = useCallback((message, options = {}) => {
    addNotification({
      type: NOTIFICATION_TYPES.ERROR,
      message,
      duration: 0, // Don't auto-remove errors
      ...options
    });
  }, [addNotification]);

  const info = useCallback((message, options = {}) => {
    addNotification({
      type: NOTIFICATION_TYPES.INFO,
      message,
      ...options
    });
  }, [addNotification]);

  const warning = useCallback((message, options = {}) => {
    addNotification({
      type: NOTIFICATION_TYPES.WARNING,
      message,
      ...options
    });
  }, [addNotification]);

  // Memoize the context value to prevent unnecessary re-renders
  const value = React.useMemo(() => ({
    notifications,
    addNotification,
    removeNotification,
    clearAll,
    success,
    error,
    info,
    warning
  }), [notifications, addNotification, removeNotification, clearAll, success, error, info, warning]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <NotificationContainer />
    </NotificationContext.Provider>
  );
};

// Hook to use notifications
export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

// Notification Container Component
const NotificationContainer = () => {
  const { notifications, removeNotification } = useNotifications();

  const getIcon = (type) => {
    switch (type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return <CheckCircle size={20} />;
      case NOTIFICATION_TYPES.ERROR:
        return <AlertCircle size={20} />;
      case NOTIFICATION_TYPES.WARNING:
        return <AlertTriangle size={20} />;
      case NOTIFICATION_TYPES.INFO:
      default:
        return <Info size={20} />;
    }
  };

  const getStyles = (type) => {
    const baseStyles = {
      padding: '16px 20px',
      borderRadius: '8px',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '12px',
      minWidth: '320px',
      maxWidth: '480px',
      border: '1px solid',
      background: 'white',
      animation: 'slideIn 0.3s ease-out',
      marginBottom: '8px'
    };

    switch (type) {
      case NOTIFICATION_TYPES.SUCCESS:
        return {
          ...baseStyles,
          borderColor: '#10b981',
          background: '#f0fdf4',
          color: '#065f46'
        };
      case NOTIFICATION_TYPES.ERROR:
        return {
          ...baseStyles,
          borderColor: '#ef4444',
          background: '#fef2f2',
          color: '#991b1b'
        };
      case NOTIFICATION_TYPES.WARNING:
        return {
          ...baseStyles,
          borderColor: '#f59e0b',
          background: '#fffbeb',
          color: '#92400e'
        };
      case NOTIFICATION_TYPES.INFO:
      default:
        return {
          ...baseStyles,
          borderColor: '#3b82f6',
          background: '#eff6ff',
          color: '#1e40af'
        };
    }
  };

  if (notifications.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end'
      }}
    >
      <style>
        {`
          @keyframes slideIn {
            from {
              opacity: 0;
              transform: translateX(100%);
            }
            to {
              opacity: 1;
              transform: translateX(0);
            }
          }
          
          @keyframes fadeOut {
            from {
              opacity: 1;
              transform: translateX(0);
            }
            to {
              opacity: 0;
              transform: translateX(100%);
            }
          }
        `}
      </style>
      
      {notifications.map((notification) => (
        <div
          key={notification.id}
          style={getStyles(notification.type)}
        >
          {/* Icon */}
          <div style={{ 
            flexShrink: 0,
            marginTop: '2px'
          }}>
            {getIcon(notification.type)}
          </div>
          
          {/* Content */}
          <div style={{ flex: 1 }}>
            {notification.title && (
              <div style={{
                fontWeight: '600',
                fontSize: '14px',
                marginBottom: '4px'
              }}>
                {notification.title}
              </div>
            )}
            <div style={{ fontSize: '14px', lineHeight: '1.5' }}>
              {notification.message}
            </div>
            {notification.details && (
              <div style={{
                fontSize: '12px',
                marginTop: '8px',
                opacity: 0.8
              }}>
                {notification.details}
              </div>
            )}
          </div>
          
          {/* Close Button */}
          <button
            onClick={() => removeNotification(notification.id)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px',
              color: 'inherit',
              opacity: 0.7,
              transition: 'opacity 0.2s',
              flexShrink: 0
            }}
            onMouseEnter={(e) => e.target.style.opacity = '1'}
            onMouseLeave={(e) => e.target.style.opacity = '0.7'}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};

export default NotificationProvider;