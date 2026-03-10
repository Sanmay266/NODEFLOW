# Migration Checklist: Performance & WebSocket Upgrades

## 📋 Pre-Migration Checklist

### Environment Setup
- [ ] Backup current codebase
- [ ] Create feature branch: `git checkout -b feature/performance-websocket-upgrades`
- [ ] Ensure all tests pass: `npm test`
- [ ] Document current performance metrics (use React DevTools Profiler)

### Dependencies
- [ ] Verify Node.js version >= 14.x
- [ ] Verify React version >= 18.x
- [ ] Install/update dependencies: `npm install`

---

## 🔧 Backend Migration (30 minutes)

### Step 1: Update WebSocket Service (5 minutes)
- [ ] Backup existing `backend/services/WebSocketService.js`
- [ ] Replace with new version (already done)
- [ ] Review configuration settings:
  ```javascript
  this.HEARTBEAT_INTERVAL = 30000; // Adjust if needed
  this.CLIENT_TIMEOUT = 60000; // Adjust if needed
  ```

### Step 2: Test Backend Changes (10 minutes)
- [ ] Start server: `npm run dev`
- [ ] Check console for "WebSocket service initialized with heartbeat monitoring"
- [ ] Run WebSocket tests: `npm test -- test/websocket-reconnection-test.js`
- [ ] Verify all tests pass

### Step 3: Update Server Shutdown (5 minutes)
- [ ] Verify graceful shutdown in `backend/server.js`:
  ```javascript
  const gracefulShutdown = async () => {
    await webSocketService.shutdown(); // Should be present
    // ... rest of shutdown logic
  };
  ```

### Step 4: Monitor Backend (10 minutes)
- [ ] Start server and monitor logs
- [ ] Connect a test client
- [ ] Verify heartbeat messages in logs
- [ ] Check connection stats: `webSocketService.getStats()`

---

## 🎨 Frontend Migration (45 minutes)

### Step 1: Add WebSocket Service (10 minutes)
- [ ] Copy `frontend/src/services/websocketService.js` (already done)
- [ ] Review configuration settings:
  ```javascript
  this.maxReconnectAttempts = 10; // Adjust if needed
  this.reconnectDelay = 1000; // Adjust if needed
  this.maxReconnectDelay = 30000; // Adjust if needed
  ```

### Step 2: Add Performance Hooks (5 minutes)
- [ ] Copy `frontend/src/hooks/usePerformance.js` (already done)
- [ ] Verify imports work: `import { useDebounce } from './hooks/usePerformance'`

### Step 3: Integrate WebSocket in App (10 minutes)
- [ ] Open `frontend/src/App.js`
- [ ] Add WebSocket initialization:
  ```javascript
  import websocketService from './services/websocketService';
  import { useEffect } from 'react';

  function App() {
    useEffect(() => {
      const userId = localStorage.getItem('userId') || 'anonymous';
      websocketService.connect('ws://localhost:4000/ws', userId);

      websocketService.on('connected', () => {
        console.log('✅ WebSocket connected');
      });

      websocketService.on('reconnecting', (data) => {
        console.log(`🔄 Reconnecting... attempt ${data.attempt}`);
      });

      return () => {
        websocketService.disconnect();
      };
    }, []);

    return <YourApp />;
  }
  ```

### Step 4: Update Component Imports (15 minutes)
- [ ] Update `WorkflowDesigner.js`:
  ```javascript
  // Before:
  import WorkflowCanvas from './components/nodes/WorkflowCanvas';
  
  // After:
  import WorkflowCanvas from './components/nodes/WorkflowCanvas.optimized';
  ```

- [ ] Update other files using heavy components:
  - [ ] `WorkflowCanvas` → `WorkflowCanvas.optimized`
  - [ ] `NodeConfigPanel` → `NodeConfigPanel.optimized`
  - [ ] `Dashboard` → `Dashboard.optimized`

### Step 5: Add Performance Hooks to Components (5 minutes)
- [ ] Identify components with frequent updates
- [ ] Add debouncing to search inputs:
  ```javascript
  import { useDebounce } from './hooks/usePerformance';
  
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  ```

---

## 🧪 Testing Phase (30 minutes)

### Functional Testing
- [ ] Start both backend and frontend
- [ ] Open browser console
- [ ] Verify WebSocket connection message appears
- [ ] Test basic workflow operations
- [ ] Verify no console errors

### Reconnection Testing
- [ ] Connect to application
- [ ] Stop backend server
- [ ] Observe reconnection attempts in console
- [ ] Restart backend server
- [ ] Verify automatic reconnection
- [ ] Test that application works normally after reconnection

### Message Queue Testing
- [ ] Connect to application
- [ ] Stop backend server
- [ ] Trigger actions that send WebSocket messages
- [ ] Restart backend server
- [ ] Verify queued messages are sent

### Performance Testing
- [ ] Open React DevTools Profiler
- [ ] Record interaction with WorkflowCanvas
- [ ] Compare render counts before/after optimization
- [ ] Verify 60%+ reduction in re-renders
- [ ] Test search input debouncing

### Load Testing
- [ ] Open multiple browser tabs (5-10)
- [ ] Connect all to WebSocket
- [ ] Verify all connections work
- [ ] Check backend stats: `webSocketService.getStats()`
- [ ] Stop/start server and verify all reconnect

---

## 📊 Performance Validation (15 minutes)

### Measure Performance Improvements
- [ ] Use React DevTools Profiler
- [ ] Record baseline metrics (before optimization)
- [ ] Record new metrics (after optimization)
- [ ] Document improvements:
  ```
  Component: WorkflowCanvas
  Before: ___ re-renders
  After: ___ re-renders
  Improvement: ___% reduction
  ```

### Verify WebSocket Reliability
- [ ] Test reconnection 10 times
- [ ] Verify 100% success rate
- [ ] Test message queuing
- [ ] Verify no lost messages
- [ ] Test heartbeat mechanism
- [ ] Verify dead connections are detected

---

## 🚀 Deployment Checklist (20 minutes)

### Pre-Deployment
- [ ] All tests pass
- [ ] Performance improvements verified
- [ ] Reconnection tested successfully
- [ ] Code reviewed by team
- [ ] Documentation updated

### Staging Deployment
- [ ] Deploy to staging environment
- [ ] Run smoke tests
- [ ] Monitor WebSocket connections
- [ ] Check error logs
- [ ] Verify performance metrics

### Production Deployment
- [ ] Create deployment plan
- [ ] Schedule maintenance window (if needed)
- [ ] Deploy backend first
- [ ] Deploy frontend
- [ ] Monitor connections and performance
- [ ] Have rollback plan ready

### Post-Deployment
- [ ] Monitor error rates
- [ ] Check WebSocket connection stats
- [ ] Verify reconnection works in production
- [ ] Monitor performance metrics
- [ ] Gather user feedback

---

## 🐛 Troubleshooting Guide

### Issue: WebSocket Not Connecting
**Symptoms**: No connection message in console
**Solutions**:
- [ ] Check server is running
- [ ] Verify WebSocket URL is correct
- [ ] Check firewall/proxy settings
- [ ] Review server logs for errors

### Issue: Reconnection Not Working
**Symptoms**: No reconnection attempts after disconnect
**Solutions**:
- [ ] Check `maxReconnectAttempts` not reached
- [ ] Verify reconnection logic in console
- [ ] Check for JavaScript errors
- [ ] Review WebSocket service configuration

### Issue: Performance Not Improving
**Symptoms**: Still seeing many re-renders
**Solutions**:
- [ ] Verify optimized components are imported
- [ ] Check React DevTools Profiler
- [ ] Ensure props are properly memoized
- [ ] Review component comparison functions

### Issue: Messages Not Being Queued
**Symptoms**: Messages lost during disconnection
**Solutions**:
- [ ] Check message type (ping/pong not queued)
- [ ] Verify queue size limit not reached
- [ ] Check message age (> 5 minutes dropped)
- [ ] Review console logs for queue status

---

## 📝 Rollback Plan

### If Issues Occur:

#### Backend Rollback
1. [ ] Stop server
2. [ ] Restore backup of `WebSocketService.js`
3. [ ] Restart server
4. [ ] Verify connections work

#### Frontend Rollback
1. [ ] Revert component imports to original versions
2. [ ] Remove WebSocket service initialization
3. [ ] Rebuild: `npm run build`
4. [ ] Deploy previous version

#### Database Rollback
- [ ] No database changes required (no rollback needed)

---

## ✅ Sign-Off Checklist

### Development Team
- [ ] Code reviewed and approved
- [ ] All tests passing
- [ ] Performance improvements verified
- [ ] Documentation complete

### QA Team
- [ ] Functional testing complete
- [ ] Performance testing complete
- [ ] Reconnection testing complete
- [ ] Load testing complete

### DevOps Team
- [ ] Deployment plan reviewed
- [ ] Monitoring configured
- [ ] Rollback plan tested
- [ ] Production deployment approved

---

## 📞 Support Contacts

### During Migration:
- **Technical Lead**: [Name]
- **Backend Developer**: [Name]
- **Frontend Developer**: [Name]
- **DevOps Engineer**: [Name]

### Documentation:
- Full Guide: `PERFORMANCE_WEBSOCKET_UPGRADES.md`
- Quick Start: `QUICK_START_PERFORMANCE_WEBSOCKET.md`
- Summary: `PERFORMANCE_WEBSOCKET_SUMMARY.md`

---

## 🎉 Success Criteria

Migration is successful when:
- [ ] All tests pass
- [ ] 60%+ reduction in component re-renders
- [ ] WebSocket reconnection works automatically
- [ ] No lost messages during disconnections
- [ ] No increase in error rates
- [ ] User experience is smooth and responsive
- [ ] Production deployment is stable

---

**Estimated Total Time**: 2-3 hours
**Recommended Team Size**: 2-3 developers
**Risk Level**: Low (can be rolled back easily)

---

## 📅 Timeline

### Day 1: Backend Migration
- Morning: Update WebSocket service
- Afternoon: Test and verify

### Day 2: Frontend Migration
- Morning: Add WebSocket service and performance hooks
- Afternoon: Update component imports

### Day 3: Testing
- Morning: Functional and performance testing
- Afternoon: Load testing and validation

### Day 4: Deployment
- Morning: Deploy to staging
- Afternoon: Deploy to production

---

**Status**: Ready for migration
**Last Updated**: [Current Date]
**Version**: 1.0.0
