# Supabase Security Fixes Guide

This guide will help you fix all the errors and warnings shown in your Supabase dashboard.

## Issues to Fix

### Errors (6 total)
1. **RLS Disabled in Public** - 6 tables missing Row Level Security:
   - `public.users`
   - `public.executions`
   - `public.workflow_schedules`
   - `public.credentials`
   - `public.executions_archive`
   - `public.workflows`

### Warnings (4 total)
1. **Function Search Path Mutable** - 3 functions need `search_path` set:
   - `public.update_updated_at_column`
   - `public.get_table_sizes`
   - `public.execute_sql`

2. **Leaked Password Protection** - Auth configuration needed

## How to Apply Fixes

### Step 1: Run the Security Fixes SQL

1. Open your Supabase Dashboard
2. Navigate to **SQL Editor** (left sidebar)
3. Click **New Query**
4. Copy the entire contents of `supabase_security_fixes.sql`
5. Paste into the SQL Editor
6. Click **Run** (or press Ctrl+Enter)

### Step 2: Enable Leaked Password Protection

This must be done through the Supabase Dashboard:

1. Go to **Authentication** → **Settings** (in left sidebar)
2. Scroll down to **Password Protection** section
3. Toggle **Enable Leaked Password Protection** to ON
4. Click **Save**

This feature checks passwords against known leaked password databases (like HaveIBeenPwned).

### Step 3: Verify Fixes

Run the verification queries at the end of `supabase_security_fixes.sql` to confirm:

```sql
-- Check RLS is enabled
SELECT 
  tablename,
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('users', 'workflows', 'executions', 'workflow_schedules', 'credentials')
ORDER BY tablename;
```

All tables should show `rls_enabled = true`.

## What Each Fix Does

### Row Level Security (RLS)

RLS ensures that users can only access their own data. Without RLS:
- ❌ Any authenticated user could read/modify other users' workflows
- ❌ Credentials could be exposed to other users
- ❌ Execution logs could be accessed by anyone

With RLS enabled:
- ✅ Users can only see their own workflows
- ✅ Credentials are isolated per user
- ✅ Execution logs are private to workflow owners

### Search Path Security

Functions without `SET search_path` are vulnerable to:
- Schema injection attacks
- Unexpected behavior from schema changes

Setting `search_path = public` ensures:
- ✅ Functions always reference the correct schema
- ✅ Protection against malicious schema manipulation

### Leaked Password Protection

When enabled:
- ✅ Prevents users from using passwords found in data breaches
- ✅ Improves overall account security
- ✅ Reduces risk of credential stuffing attacks

## Testing After Fixes

### Test RLS Policies

1. Create a test user account
2. Try to access another user's workflow:
   ```javascript
   // This should return empty or error
   const { data, error } = await supabase
     .from('workflows')
     .select('*')
     .eq('user_id', 'some-other-user-id');
   ```

3. Verify you can only see your own data:
   ```javascript
   // This should work
   const { data, error } = await supabase
     .from('workflows')
     .select('*');
   ```

### Test Password Protection

1. Try to register with a common leaked password like "password123"
2. Should receive an error about the password being compromised

## Important Notes

### Production Security

⚠️ **CRITICAL**: The `execute_sql` function is a security risk!

In production, you should:
1. Remove the `execute_sql` function entirely
2. Use Supabase's built-in query methods
3. Never allow arbitrary SQL execution from the frontend

To remove it:
```sql
DROP FUNCTION IF EXISTS public.execute_sql(TEXT, JSONB);
```

### Backend Authentication

Your Node.js backend should use a **service role key** for admin operations:
- Service role key bypasses RLS
- Never expose service role key to frontend
- Use anon key for frontend operations

### Migration Strategy

If you have existing data:
1. ✅ These fixes are non-destructive
2. ✅ Existing data remains intact
3. ✅ Policies apply immediately after creation
4. ⚠️ Test thoroughly before deploying to production

## Troubleshooting

### "Permission Denied" Errors After Enabling RLS

If your backend stops working:
1. Ensure you're using the **service role key** in backend
2. Service role key bypasses RLS for admin operations
3. Check your Supabase client initialization:

```javascript
// Backend (Node.js) - Use service role key
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // Not anon key!
);

// Frontend - Use anon key
const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);
```

### Policies Not Working

If policies don't seem to work:
1. Check `auth.uid()` is returning the correct user ID
2. Verify user is authenticated
3. Check policy conditions match your data structure

### Need to Modify Policies

To update a policy:
```sql
-- Drop old policy
DROP POLICY "policy_name" ON table_name;

-- Create new policy
CREATE POLICY "policy_name" ON table_name ...;
```

## Additional Security Recommendations

1. **Enable Email Confirmation**
   - Dashboard → Authentication → Settings
   - Require email verification for new accounts

2. **Set Password Requirements**
   - Minimum length: 8 characters
   - Require special characters
   - Already configured with leaked password protection

3. **Enable MFA (Multi-Factor Authentication)**
   - Dashboard → Authentication → Settings
   - Enable TOTP or SMS-based MFA

4. **API Rate Limiting**
   - Already implemented in your backend (`rateLimiter.js`)
   - Consider Supabase's built-in rate limiting too

5. **Audit Logging**
   - Your `audit_logs` table is already set up
   - Ensure it's being used for all sensitive operations

## Support

If you encounter issues:
1. Check Supabase logs: Dashboard → Logs
2. Review RLS policies: Dashboard → Authentication → Policies
3. Test with SQL Editor to isolate issues
4. Check your backend service role key configuration

## Summary

After applying these fixes:
- ✅ All 6 RLS errors resolved
- ✅ All 3 function search path warnings resolved
- ✅ Leaked password protection enabled
- ✅ Your database is production-ready and secure
