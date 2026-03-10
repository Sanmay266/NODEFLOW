# Google OAuth2 Setup Guide - BYOO (Bring Your Own OAuth)

## Overview

This system uses a **privacy-first "Bring Your Own OAuth" (BYOO)** model. Each user creates their own Google Cloud project and OAuth credentials, ensuring:

- **Full privacy**: Your Google data never touches shared OAuth apps
- **Full control**: You own your OAuth app and can revoke access anytime
- **No quotas**: Your own project means your own API quotas
- **Transparency**: You see exactly what permissions are granted

## How It Works

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    BYOO User Flow                                        │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. User adds Google Sheets node to workflow                            │
│                    ↓                                                     │
│  2. Node config shows "Connect Google Account" form                     │
│                    ↓                                                     │
│  3. User enters their OWN Google Cloud OAuth credentials                │
│     (Client ID + Client Secret from their Google Cloud project)         │
│                    ↓                                                     │
│  4. User clicks Connect → Redirected to Google consent screen           │
│                    ↓                                                     │
│  5. User approves → Google redirects back with auth code                │
│                    ↓                                                     │
│  6. Tokens + OAuth config stored encrypted (per user)                   │
│                    ↓                                                     │
│  7. User selects credential in node config                              │
│                    ↓                                                     │
│  8. Workflow execution uses stored tokens to call Google APIs           │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

## User Setup Steps (Each User Does This)

### 1. Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (e.g., "My Workflow Automation")
3. Note your project name for reference

### 2. Enable Required APIs

Go to **APIs & Services → Library** and enable:
- Google Sheets API (for spreadsheet operations)
- Gmail API (for email operations)
- Google Drive API (for file operations)
- Google Calendar API (for calendar operations)

Only enable the APIs you actually need.

### 3. Configure OAuth Consent Screen

1. Go to **APIs & Services → OAuth consent screen**
2. Choose **External** user type (or Internal for Google Workspace)
3. Fill in app information:
   - App name: Any name (e.g., "My Automation")
   - User support email: Your email
   - Developer contact: Your email
4. Add scopes for the APIs you enabled
5. Add your email as a test user (required while in testing mode)

### 4. Create OAuth Credentials

1. Go to **APIs & Services → Credentials**
2. Click **Create Credentials → OAuth client ID**
3. Application type: **Web application**
4. Name: Any name
5. **Authorized redirect URI** (IMPORTANT - copy exactly):
   - Development: `http://localhost:4000/api/oauth/google/callback`
   - Production: `https://yourdomain.com/api/oauth/google/callback`
6. Click **Create**
7. Copy the **Client ID** and **Client Secret**

### 5. Connect in the App

1. Add a Google node to your workflow
2. Click "Connect Google Account"
3. Paste your Client ID and Client Secret
4. Click Connect → Sign in with Google → Approve

## Admin Configuration (Optional)

Admins can optionally set fallback OAuth credentials in `.env`:

```env
# Optional: Fallback OAuth credentials (not recommended for privacy)
GOOGLE_CLIENT_ID=admin-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=admin-client-secret

# Required: Redirect URI (users must use this in their Google Cloud Console)
GOOGLE_REDIRECT_URI=http://localhost:4000/api/oauth/google/callback
```

The redirect URI MUST be configured in the environment so users know what to enter in their Google Cloud Console.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/oauth/google/status` | GET | Check OAuth status and get redirect URI |
| `/api/oauth/google/setup-guide` | GET | Get step-by-step setup instructions |
| `/api/oauth/google/authorize` | POST | Start OAuth flow (with user's credentials) |
| `/api/oauth/google/callback` | GET | Handle OAuth callback |
| `/api/oauth/google/refresh` | POST | Refresh access token |
| `/api/oauth/google/revoke` | POST | Revoke and delete credential |
| `/api/oauth/google/validate/:id` | GET | Validate credential |

### POST /api/oauth/google/authorize

Start OAuth flow with user-provided credentials:

```json
{
  "clientId": "user-client-id.apps.googleusercontent.com",
  "clientSecret": "user-client-secret",
  "scope": "full",
  "credentialName": "My Google Account"
}
```

Returns:
```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?...",
  "state": "csrf-token"
}
```

## Frontend Components

### CredentialSelector
Used in node config panels to select or create credentials:

```jsx
<CredentialSelector
  provider="google"
  value={config.credentialId}
  onChange={(id) => setConfig({ ...config, credentialId: id })}
  scope="sheets"  // or 'gmail', 'drive', 'calendar', 'full'
/>
```

### CredentialManager
Full credential management UI:

```jsx
<CredentialManager
  filterProvider="google"  // optional: filter by provider
  onCredentialSelect={(cred) => console.log(cred)}
/>
```

## Token Refresh

Tokens are automatically refreshed when:
1. Access token expires (checked before each API call)
2. API returns 401 Unauthorized

The `GoogleApiHelper` service handles this transparently.

## Security

- **BYOO Model**: Each user's OAuth app is completely isolated
- User's Client ID/Secret are encrypted at rest using AES-256
- Access/Refresh tokens are encrypted at rest using AES-256
- Users can revoke access at any time (both in-app and in Google Account settings)
- Each user's credentials are isolated by user ID
- No shared OAuth app means no shared risk

## Troubleshooting

### "Google OAuth not configured"
- Check that `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set

### "Invalid redirect URI"
- Ensure the redirect URI in Google Console matches exactly
- Check for trailing slashes

### "Access denied" or scope errors
- User may have denied some permissions
- Check OAuth consent screen scopes

### Token refresh fails
- User may have revoked access in Google Account settings
- Credential needs to be reconnected

## Files

| File | Description |
|------|-------------|
| `backend/services/GoogleOAuthService.js` | OAuth2 flow handling |
| `backend/services/GoogleApiHelper.js` | API calls with auto-refresh |
| `backend/routes/oauth.js` | OAuth endpoints |
| `frontend/src/components/CredentialSelector.js` | Credential dropdown |
| `frontend/src/components/CredentialManager.js` | Full credential UI |
