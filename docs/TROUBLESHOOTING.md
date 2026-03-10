# NodeFlow Troubleshooting Guide

## ❌ Problem: Cannot Access Workflow Page (403 Error)

### Symptoms:
- Logged in successfully but cannot access `/workflows` page
- Getting 403 Forbidden or 401 Unauthorized errors
- Token appears to be present but not working
- Redirected back to login page

### Root Causes:
1. **Expired JWT Token** - Token has exceeded its expiration time
2. **Invalid Token Format** - Token is malformed or corrupted
3. **JWT Secret Mismatch** - Server JWT secret changed after token was issued
4. **Token Not Sent** - Frontend not including token in requests
5. **CORS Issues** - Browser blocking requests

---

## 🔧 Quick Fixes (Try in Order)

### Fix 1: Clear Browser Storage and Re-login
```javascript
// Open browser console (F12) and run:
localStorage.clear();
sessionStorage.clear();
// Then refresh page and login again
```

### Fix 2: Check Token in Browser Console
```javascript
// Check if token exists:
console.log('Token:', localStorage.getItem('token'));

// Check if token is valid format (should have 3 parts separated by dots):
const token = localStorage.getItem('token');
console.log('Token parts:', token ? token.split('.').length : 'No token');
// Should output: Token parts: 3
```

### Fix 3: Verify Backend is Running
```bash
# Check if backend is accessible:
curl http://localhost:4000/api/health

# Or in browser, visit:
# http://localhost:4000/api/health
```

### Fix 4: Use the Debug Helper
1. Open `auth-debug.html` in your browser
2. Click "Check Auth Status"
3. Click "Test Access" to verify workflow access
4. If fails, click "Clear Auth Data" and login again

---

## 🛠️ Detailed Solutions

### Solution A: Re-authenticate with Fresh Token

**Steps:**
1. **Logout completely:**
   ```javascript
   // In browser console:
   localStorage.removeItem('token');
   localStorage.removeItem('user');
   window.location.href = '/login';
   ```

2. **Clear all browser data:**
   - Chrome: Settings → Privacy → Clear browsing data
   - Firefox: Options → Privacy → Clear Data
   - Or use Incognito/Private mode

3. **Login again** with your credentials

4. **Verify token is saved:**
   ```javascript
   console.log(localStorage.getItem('token'));
   ```

### Solution B: Check Backend JWT Configuration

**File:** `backend/config/index.js`

Ensure JWT_SECRET is consistent:
```javascript
const JWT_CONFIG = {
  secret: process.env.JWT_SECRET || 'dev-secret-key-change-in-production',
  expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  algorithm: 'HS256'
};
```

**If you changed JWT_SECRET:**
- All existing tokens become invalid
- Users must re-login to get new tokens

### Solution C: Verify Token is Being Sent

**File:** `frontend/src/utils/api.js`

Check the request interceptor:
```javascript
this.client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('Token attached:', token.substring(0, 20) + '...');
    } else {
      console.warn('No token found in localStorage!');
    }
    return config;
  },
  (error) => Promise.reject(error)
);
```

### Solution D: Check Network Requests

1. Open browser DevTools (F12)
2. Go to Network tab
3. Try accessing workflows page
4. Look for the request to `/api/workflows`
5. Check:
   - **Request Headers**: Should have `Authorization: Bearer <token>`
   - **Response Status**: 200 (success) or 401/403 (auth error)
   - **Response Body**: Error message if failed

### Solution E: Bypass Authentication (Development Only)

**Use the bypass endpoint for testing:**

```javascript
// In browser console or Postman:
fetch('http://localhost:4000/api/bypass/bypass', {
  method: 'POST'
})
.then(r => r.json())
.then(data => {
  localStorage.setItem('token', data.token);
  localStorage.setItem('user', JSON.stringify(data.user));
  console.log('Bypass token set!');
  window.location.reload();
});
```

---

## 🔍 Diagnostic Commands

### Check Server Status
```bash
# Run from project root:
node diagnose-auth-issue.js
```

### Check Database
```bash
# Verify database exists and has users:
cd backend
ls -la workflows.db  # Should show file size

# Or on Windows:
dir workflows.db
```

### Test API Directly
```bash
# Test health endpoint:
curl http://localhost:4000/api/health

# Test login:
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Test workflows (replace TOKEN with actual token):
curl http://localhost:4000/api/workflows \
  -H "Authorization: Bearer TOKEN"
```

---

## 🐛 Common Error Messages

### "Invalid or expired token"
**Cause:** Token has expired or JWT secret changed
**Fix:** Clear localStorage and login again

### "Access token required"
**Cause:** Token not being sent in request headers
**Fix:** Check if token exists in localStorage

### "Network error - Please check your connection"
**Cause:** Backend server not running or wrong URL
**Fix:** Start backend with `npm start`

### "Failed to fetch workflows"
**Cause:** Database query error or user has no workflows
**Fix:** Check backend logs, create a test workflow

---

## 📋 Prevention Checklist

- [ ] Backend server is running on port 4000
- [ ] Frontend is running on port 3000
- [ ] Database file exists: `backend/workflows.db`
- [ ] JWT_SECRET is set in `.env` or using default
- [ ] Token expiration is reasonable (24h default)
- [ ] CORS is properly configured
- [ ] Browser allows localStorage
- [ ] No browser extensions blocking requests

---

## 🚀 Quick Start After Fix

1. **Start Backend:**
   ```bash
   npm start
   # Or for development:
   npm run dev
   ```

2. **Start Frontend:**
   ```bash
   cd frontend
   npm start
   ```

3. **Access Application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:4000
   - Debug Helper: Open `auth-debug.html`

4. **Create Test Account:**
   - Go to http://localhost:3000/register
   - Email: `test@example.com`
   - Password: `password123`

5. **Verify Access:**
   - Login with credentials
   - Navigate to Workflows page
   - Should see empty list or existing workflows

---

## 📞 Still Having Issues?

### Enable Debug Logging

**Backend (`backend/server.js`):**
```javascript
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  console.log('Headers:', req.headers.authorization);
  next();
});
```

**Frontend (`frontend/src/utils/api.js`):**
```javascript
this.client.interceptors.request.use((config) => {
  console.log('API Request:', config.method.toUpperCase(), config.url);
  console.log('Token:', localStorage.getItem('token') ? 'Present' : 'Missing');
  return config;
});
```

### Check Browser Console
1. Open DevTools (F12)
2. Go to Console tab
3. Look for red error messages
4. Check for CORS errors
5. Verify API calls are being made

### Check Backend Logs
1. Look at terminal where backend is running
2. Check for error messages
3. Verify requests are reaching server
4. Check authentication middleware logs

---

## 🎯 Success Indicators

You'll know it's working when:
- ✅ Can login without errors
- ✅ Token is saved in localStorage
- ✅ Workflows page loads successfully
- ✅ Can create new workflows
- ✅ Can execute workflows
- ✅ No 401/403 errors in Network tab
- ✅ Backend logs show successful requests

---

**Last Updated:** 2025-10-01
**Version:** 1.0.0
