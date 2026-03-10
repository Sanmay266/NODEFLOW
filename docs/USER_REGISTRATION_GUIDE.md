# User Registration and Session Management Guide

## Why Only Admin Credentials Work Right Now

**The Issue**: Supabase requires email confirmation by default for new user registrations.

**What happens when a user registers:**
1. User fills out registration form
2. Backend calls Supabase `auth.signUp()`
3. Supabase creates user but marks as "unconfirmed"
4. Supabase sends confirmation email
5. **User cannot login until they click the email link**
6. User gets synced to `public.users` table only after confirmation

**Why admin@nodeflow.com works:**
- Created using admin API with `email_confirm: true`
- Automatically verified
- Synced to `public.users` table
- Can login immediately

## How to Enable User Registration for Everyone

### Option 1: Disable Email Confirmation (Recommended for Development)

This allows any user to register and login immediately without email verification.

**Steps:**

1. **Go to Supabase Dashboard**
   - Visit: https://supabase.com/dashboard
   - Select your project

2. **Navigate to Authentication Settings**
   - Click **Authentication** in left sidebar
   - Click **Settings** tab
   - Scroll to **Email Auth** section

3. **Disable Email Confirmations**
   - Find "Enable email confirmations"
   - **Toggle it OFF**
   - Click **Save**

4. **Test Registration**
   - Go to http://localhost:3000/register
   - Create a new account
   - You should be able to login immediately

### Option 2: Keep Email Confirmation (Production Setup)

If you want to keep email confirmation enabled:

**Configure Email Provider:**

1. **Supabase Dashboard** → **Authentication** → **Settings**
2. Scroll to **SMTP Settings**
3. Configure your email provider (Gmail, SendGrid, etc.)
4. Test email sending

**User Flow:**
1. User registers
2. Receives confirmation email
3. Clicks link in email
4. Account confirmed
5. Can now login

## Current Registration Code

Your registration already works correctly! Here's what it does:

```javascript
// backend/routes/auth.js
router.post('/register', async (req, res) => {
  const { email, password } = req.body;
  
  // 1. Create user in Supabase Auth
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });
  
  // 2. Sync to public.users table
  if (data.user) {
    await User.create({
      id: data.user.id,
      email: data.user.email,
      password: 'managed_by_supabase_auth'
    });
  }
  
  // 3. Return response
  if (data.session) {
    // Email confirmation disabled - immediate login
    return res.json({
      message: 'User registered successfully',
      token: data.session.access_token,
      user: { id: data.user.id, email: data.user.email }
    });
  } else {
    // Email confirmation enabled - must verify
    return res.json({
      message: 'Registration successful. Please check your email for confirmation link.',
      user: { id: data.user.id, email: data.user.email }
    });
  }
});
```

## Session Management

Your app already has proper session management:

### How Sessions Work:

1. **Login**:
   - User enters credentials
   - Backend validates with Supabase
   - Returns JWT token
   - Frontend stores token in `localStorage`

2. **Authenticated Requests**:
   - Frontend sends token in `Authorization` header
   - Backend validates token with Supabase
   - Extracts user info from token

3. **Token Expiration**:
   - Tokens expire after a set time
   - API interceptor catches 401 errors
   - Automatically redirects to login
   - Clears invalid token

### Token Storage:

```javascript
// After login
localStorage.setItem('token', response.token);
localStorage.setItem('user', JSON.stringify(response.user));

// On every API request
const token = localStorage.getItem('token');
config.headers.Authorization = `Bearer ${token}`;

// On logout or expiration
localStorage.removeItem('token');
localStorage.removeItem('user');
```

### Session Persistence:

- ✅ Sessions persist across page refreshes
- ✅ Sessions persist across browser tabs
- ✅ Sessions expire after inactivity
- ✅ Invalid tokens automatically cleared

## Testing User Registration

### Test New User Registration:

1. **Disable email confirmation** (see Option 1 above)

2. **Register a new user**:
   ```
   Navigate to: http://localhost:3000/register
   Email: test@example.com
   Password: testpassword123
   ```

3. **Login with new user**:
   ```
   Navigate to: http://localhost:3000/login
   Email: test@example.com
   Password: testpassword123
   ```

4. **Verify session**:
   - Open browser console (F12)
   - Run: `localStorage.getItem('token')`
   - Should see JWT token
   - Run: `localStorage.getItem('user')`
   - Should see user object

### Test Multiple Users:

Each user gets their own:
- ✅ Unique session token
- ✅ Separate workflow data
- ✅ Individual user profile
- ✅ Isolated permissions

## Summary

**Current State:**
- ✅ Registration code works
- ✅ Session management implemented
- ✅ Token expiration handling
- ❌ Email confirmation blocks new users

**To Enable Registration:**
1. Disable email confirmation in Supabase (2 minutes)
2. Test registration at `/register`
3. All users can now create accounts and login

**Admin Credentials (for testing):**
- Email: `admin@nodeflow.com`
- Password: `adminpassword123`
- This is just a test user, not special permissions

**Every user has equal access** - there's no difference between admin and regular users in terms of functionality. The "admin" name is just for the test account.
