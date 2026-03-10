# Google OAuth Testing Guide

Quick guide to test the Google OAuth implementation and Google nodes.

---

## Prerequisites

1. **Google Cloud Project Setup:**
   ```
   - Go to: https://console.cloud.google.com
   - Create a new project
   - Enable APIs: Sheets, Gmail, Drive, Calendar
   - Configure OAuth consent screen
   - Create OAuth credentials (Web application)
   - Add redirect URI: http://localhost:4000/api/oauth/google/callback
   ```

2. **Environment Variables:**
   ```bash
   # Required
   CREDENTIAL_SECRET_KEY=your-32-byte-encryption-key
   
   # Optional (for fallback)
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:4000/api/oauth/google/callback
   ```

---

## Test 1: OAuth Status Check

```bash
curl http://localhost:4000/api/oauth/google/status
```

**Expected Response:**
```json
{
  "configured": true/false,
  "scopes": {
    "sheets": {...},
    "gmail": {...},
    "drive": {...},
    "calendar": {...},
    "full": {...}
  },
  "redirectUri": "http://localhost:4000/api/oauth/google/callback",
  "byooEnabled": true
}
```

---

## Test 2: Get Setup Guide

```bash
curl http://localhost:4000/api/oauth/google/setup-guide
```

**Expected:** Step-by-step instructions for users

---

## Test 3: Start OAuth Flow (BYOO)

```bash
curl -X POST http://localhost:4000/api/oauth/google/authorize \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "YOUR_CLIENT_ID.apps.googleusercontent.com",
    "clientSecret": "YOUR_CLIENT_SECRET",
    "scope": "full",
    "credentialName": "Test Google Account"
  }'
```

**Expected Response:**
```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?...",
  "state": "random-csrf-token"
}
```

**Next Step:** Open the `authUrl` in browser and authorize

---

## Test 4: OAuth Callback (Automatic)

After authorization, Google redirects to:
```
http://localhost:4000/api/oauth/google/callback?code=...&state=...
```

**Expected:** Redirect to `/credentials?success=true&provider=google&credentialId=...`

**Verify:** Credential is saved in database with encrypted data

---

## Test 5: List Credentials

```bash
curl http://localhost:4000/api/credentials
```

**Expected:** Array of credentials including the Google one

---

## Test 6: Validate Credential

```bash
curl http://localhost:4000/api/oauth/google/validate/CREDENTIAL_ID
```

**Expected Response:**
```json
{
  "valid": true,
  "email": "user@gmail.com",
  "expiresIn": 3599,
  "scope": "..."
}
```

---

## Test 7: Refresh Token

```bash
curl -X POST http://localhost:4000/api/oauth/google/refresh \
  -H "Content-Type: application/json" \
  -d '{"credentialId": "CREDENTIAL_ID"}'
```

**Expected Response:**
```json
{
  "success": true,
  "expiresAt": 1234567890000
}
```

---

## Test 8: Google Sheets Node

Create a workflow with Google Sheets node:

```json
{
  "nodes": [
    {
      "id": "sheets-1",
      "type": "google-sheets",
      "config": {
        "operation": "read",
        "spreadsheetId": "YOUR_SPREADSHEET_ID",
        "sheetName": "Sheet1",
        "range": "A1:Z100",
        "credentialId": "YOUR_CREDENTIAL_ID"
      }
    }
  ]
}
```

**Execute workflow and verify:**
- ✅ Reads spreadsheet data
- ✅ Returns headers and rows
- ✅ Converts to JSON objects

---

## Test 9: Gmail Node

```json
{
  "id": "gmail-1",
  "type": "gmail",
  "config": {
    "operation": "send",
    "to": "recipient@example.com",
    "subject": "Test Email",
    "body": "This is a test email from NodeFlow",
    "credentialId": "YOUR_CREDENTIAL_ID"
  }
}
```

**Verify:**
- ✅ Email sent successfully
- ✅ Returns messageId and threadId

---

## Test 10: Google Drive Node

```json
{
  "id": "drive-1",
  "type": "google-drive",
  "config": {
    "operation": "list",
    "folderId": "root",
    "credentialId": "YOUR_CREDENTIAL_ID"
  }
}
```

**Verify:**
- ✅ Lists files in Drive
- ✅ Returns file metadata

---

## Test 11: Google Calendar Node

```json
{
  "id": "calendar-1",
  "type": "google-calendar",
  "config": {
    "operation": "list",
    "calendarId": "primary",
    "maxResults": 10,
    "credentialId": "YOUR_CREDENTIAL_ID"
  }
}
```

**Verify:**
- ✅ Lists calendar events
- ✅ Returns event details

---

## Test 12: Token Expiry & Refresh

1. Wait for token to expire (or manually set expiresAt to past)
2. Execute workflow with Google node
3. **Expected:** Token automatically refreshed before API call

---

## Test 13: Revoke Credential

```bash
curl -X POST http://localhost:4000/api/oauth/google/revoke \
  -H "Content-Type: application/json" \
  -d '{"credentialId": "CREDENTIAL_ID"}'
```

**Expected:**
- ✅ Token revoked at Google
- ✅ Credential deleted from database
- ✅ Returns `{"success": true}`

---

## Common Issues & Solutions

### Issue: "OAuth credentials required"
**Solution:** User needs to provide their own Google Cloud OAuth credentials (BYOO model)

### Issue: "Invalid redirect URI"
**Solution:** Ensure redirect URI in Google Console matches exactly: `http://localhost:4000/api/oauth/google/callback`

### Issue: "Token expired and refresh failed"
**Solution:** User needs to reconnect their Google account

### Issue: "Credential not found"
**Solution:** Check that credential was saved correctly in database

### Issue: "Failed to encrypt credential"
**Solution:** Ensure `CREDENTIAL_SECRET_KEY` is set in environment

---

## Manual Testing Checklist

### OAuth Flow:
- [ ] Can check OAuth status
- [ ] Can get setup guide
- [ ] Can start OAuth flow with user credentials
- [ ] Google consent screen appears
- [ ] Callback saves credential successfully
- [ ] Credential appears in list
- [ ] Can validate credential
- [ ] Can refresh token
- [ ] Can revoke credential

### Google Sheets:
- [ ] Read spreadsheet
- [ ] Append rows
- [ ] Update rows
- [ ] Clear range
- [ ] Lookup rows
- [ ] Create spreadsheet
- [ ] List sheets

### Gmail:
- [ ] Send email (text)
- [ ] Send email (HTML)
- [ ] Reply to email
- [ ] List messages
- [ ] Get message
- [ ] Search messages
- [ ] Mark as read
- [ ] Mark as unread
- [ ] Trash message
- [ ] Add label
- [ ] Remove label
- [ ] Get labels

### Google Drive:
- [ ] List files
- [ ] Get file metadata
- [ ] Download file
- [ ] Upload file
- [ ] Create folder
- [ ] Update file
- [ ] Delete file
- [ ] Copy file
- [ ] Move file
- [ ] Share file
- [ ] Search files

### Google Calendar:
- [ ] List events
- [ ] Get event
- [ ] Create event (timed)
- [ ] Create event (all-day)
- [ ] Update event
- [ ] Delete event
- [ ] Quick add
- [ ] List calendars
- [ ] Free/busy query

---

## Automated Test Script

```javascript
// test-google-oauth.js
const axios = require('axios');

const BASE_URL = 'http://localhost:4000';

async function testOAuthFlow() {
  console.log('Testing Google OAuth...');
  
  // 1. Check status
  const status = await axios.get(`${BASE_URL}/api/oauth/google/status`);
  console.log('✅ OAuth status:', status.data);
  
  // 2. Start OAuth (requires user credentials)
  // This would redirect to Google, so manual testing required
  
  // 3. List credentials
  const creds = await axios.get(`${BASE_URL}/api/credentials`);
  console.log('✅ Credentials:', creds.data.length);
  
  // 4. Validate credential (if exists)
  if (creds.data.length > 0) {
    const credId = creds.data[0].id;
    const validation = await axios.get(`${BASE_URL}/api/oauth/google/validate/${credId}`);
    console.log('✅ Validation:', validation.data);
  }
  
  console.log('All tests passed!');
}

testOAuthFlow().catch(console.error);
```

---

## Security Testing

### Test Encryption:
1. Create credential
2. Check database - data should be encrypted (hex string with colons)
3. Retrieve credential - data should be decrypted correctly

### Test CSRF Protection:
1. Try to use callback with invalid state token
2. Should fail with "Invalid or expired state token"

### Test Token Isolation:
1. Create credentials for two different users
2. Verify User A cannot access User B's credentials

---

## Performance Testing

### Test Token Refresh:
1. Create 10 workflows with Google nodes
2. Execute all simultaneously
3. Verify token refresh doesn't cause race conditions

### Test API Rate Limits:
1. Execute workflow with 100 Google Sheets operations
2. Verify proper error handling if rate limited

---

**Last Updated:** December 24, 2025
