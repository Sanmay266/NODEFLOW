# Supabase Configuration for NodeFlow

## Email Confirmation Settings

By default, Supabase requires email confirmation for new user registrations. For development/testing, you have two options:

### Option 1: Disable Email Confirmation (Recommended for Development)

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Navigate to **Authentication** → **Settings**
4. Scroll to **Email Auth**
5. **Disable** "Enable email confirmations"
6. Click **Save**

After this change, new users will be automatically confirmed and can login immediately after registration.

### Option 2: Use Admin API for User Creation

For production or if you want to keep email confirmation enabled, you can create users via the admin API with auto-confirmation:

```javascript
const { data, error } = await supabase.auth.admin.createUser({
  email: userEmail,
  password: userPassword,
  email_confirm: true // Auto-confirm
});
```

## Current Setup

The registration endpoint (`/api/auth/register`) already includes:
- ✅ Automatic sync to `public.users` table
- ✅ Error handling for sync failures
- ✅ Session token return when available

## Testing

Run the test script to verify new user registration:

```bash
node test-new-user-registration.js
```

This will:
1. Create a new user with auto-confirmation
2. Sync to public.users table
3. Test login
4. Test workflow API access

## Troubleshooting

**Issue**: "Please check your email for confirmation link"
- **Solution**: Disable email confirmation in Supabase dashboard (Option 1 above)

**Issue**: "User not found" when accessing workflows
- **Solution**: User exists in auth but not in public.users. Run `node sync-user.js` to sync existing users.
