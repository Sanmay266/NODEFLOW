# Supabase Security Fixes - Quick Start

## 🚨 Issues Found
- **6 Errors**: RLS not enabled on tables
- **4 Warnings**: Function security issues + password protection

## ⚡ Quick Fix (5 minutes)

### Step 1: Run SQL Script
1. Open Supabase Dashboard → **SQL Editor**
2. Click **New Query**
3. Copy & paste from: `supabase_security_fixes.sql`
4. Click **Run** ✅

### Step 2: Enable Password Protection
1. Go to **Authentication** → **Settings**
2. Find **Password Protection** section
3. Toggle **ON** ✅
4. Click **Save**

### Step 3: Verify
Run this query in SQL Editor:
```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('users', 'workflows', 'executions', 'credentials');
```

All should show `rowsecurity = true` ✅

## 📋 What Was Fixed

| Issue | Fix | Impact |
|-------|-----|--------|
| RLS disabled on 6 tables | Enabled RLS + created policies | Users can only access their own data |
| Function search_path not set | Added `SET search_path = public` | Protected against schema injection |
| Password protection disabled | Enabled in Auth settings | Blocks leaked passwords |

## ⚠️ Important Notes

### Backend Configuration
Your Node.js backend **must use service role key**:

```javascript
// ✅ CORRECT - Backend
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY  // Service role bypasses RLS
);

// ✅ CORRECT - Frontend
const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY  // Anon key respects RLS
);
```

### Testing
After applying fixes:
1. ✅ Backend should work normally (uses service role)
2. ✅ Frontend users can only see their own workflows
3. ✅ Credentials are isolated per user
4. ✅ Weak passwords are rejected

## 🔒 Security Checklist

- [x] RLS enabled on all tables
- [x] RLS policies created for all operations
- [x] Function search_path secured
- [x] Leaked password protection enabled
- [ ] Service role key configured in backend
- [ ] Anon key configured in frontend
- [ ] Test with multiple user accounts

## 📚 Full Documentation

See `SUPABASE_SECURITY_FIXES.md` for:
- Detailed explanations
- Troubleshooting guide
- Additional security recommendations
- Testing procedures

## 🆘 Troubleshooting

**"Permission denied" errors after enabling RLS?**
→ Check you're using service role key in backend

**Policies not working?**
→ Verify `auth.uid()` returns correct user ID

**Need to modify policies?**
→ Drop and recreate: `DROP POLICY "name" ON table; CREATE POLICY...`

## ✅ Success Criteria

All these should be true:
- ✅ No errors in Supabase dashboard
- ✅ No warnings in Supabase dashboard  
- ✅ Backend API works normally
- ✅ Users can't access other users' data
- ✅ Weak passwords are rejected

---

**Time to fix**: ~5 minutes  
**Difficulty**: Easy  
**Risk**: Low (non-destructive changes)
