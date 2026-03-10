# Complete Google Cloud Console Setup Guide for NodeFlow

## Overview
This guide walks you through every step needed in Google Cloud Console to set up OAuth 2.0 credentials for NodeFlow's Google integrations.

**Time Required:** 15-20 minutes  
**Cost:** Free (Google Cloud free tier)

---

## Table of Contents
1. [Create Google Cloud Project](#step-1-create-google-cloud-project)
2. [Enable Required APIs](#step-2-enable-required-apis)
3. [Configure OAuth Consent Screen](#step-3-configure-oauth-consent-screen)
4. [Create OAuth 2.0 Credentials](#step-4-create-oauth-20-credentials)
5. [Copy Credentials to NodeFlow](#step-5-copy-credentials-to-nodeflow)
6. [Verification & Testing](#step-6-verification--testing)
7. [Troubleshooting](#troubleshooting)

---

## Step 1: Create Google Cloud Project

### 1.1 Access Google Cloud Console
1. Go to https://console.cloud.google.com
2. Sign in with your Google account
3. If this is your first time, accept the Terms of Service

### 1.2 Create New Project
1. Click the **project dropdown** at the top of the page (next to "Google Cloud")
2. Click **"NEW PROJECT"** button in the top right
3. Fill in project details:
   - **Project name:** `NodeFlow Integration` (or any name you prefer)
   - **Organization:** Leave as "No organization" (unless you have one)
   - **Location:** Leave as default
4. Click **"CREATE"**
5. Wait 10-30 seconds for project creation
6. Click **"SELECT PROJECT"** when prompted (or select it from the dropdown)

**✅ Checkpoint:** You should see your project name in the top bar

---

## Step 2: Enable Required APIs

You need to enable 8 Google APIs for full NodeFlow functionality.

### 2.1 Access API Library
1. In the left sidebar, click **"APIs & Services"**
2. Click **"Library"**
3. You'll see the API Library with thousands of APIs

### 2.2 Enable Each API (Repeat for all 8)

#### API 1: Gmail API
1. In the search box, type: `Gmail API`
2. Click on **"Gmail API"** from results
3. Click the blue **"ENABLE"** button
4. Wait for "API enabled" confirmation (5-10 seconds)
5. Click the **back arrow** or **"Library"** to return

#### API 2: Google Drive API
1. Search: `Google Drive API`
2. Click **"Google Drive API"**
3. Click **"ENABLE"**
4. Return to Library

#### API 3: Google Sheets API
1. Search: `Google Sheets API`
2. Click **"Google Sheets API"**
3. Click **"ENABLE"**
4. Return to Library

#### API 4: Google Calendar API
1. Search: `Google Calendar API`
2. Click **"Google Calendar API"**
3. Click **"ENABLE"**
4. Return to Library

#### API 5: Google Docs API
1. Search: `Google Docs API`
2. Click **"Google Docs API"**
3. Click **"ENABLE"**
4. Return to Library

#### API 6: Google Tasks API
1. Search: `Tasks API`
2. Click **"Tasks API"**
3. Click **"ENABLE"**
4. Return to Library

#### API 7: People API (for Contacts)
1. Search: `People API`
2. Click **"People API"** (also called "Google People API")
3. Click **"ENABLE"**
4. Return to Library

#### API 8: Google Forms API
1. Search: `Google Forms API`
2. Click **"Google Forms API"**
3. Click **"ENABLE"**
4. Done!

### 2.3 Verify All APIs Are Enabled
1. Go to **"APIs & Services"** > **"Enabled APIs & services"**
2. You should see all 8 APIs listed:
   - Gmail API
   - Google Drive API
   - Google Sheets API
   - Google Calendar API
   - Google Docs API
   - Tasks API
   - People API
   - Google Forms API

**✅ Checkpoint:** All 8 APIs show as "Enabled"

---

## Step 3: Configure OAuth Consent Screen

This screen is what users see when authorizing your application.

### 3.1 Access OAuth Consent Screen
1. In left sidebar: **"APIs & Services"** > **"OAuth consent screen"**
2. You'll see options for User Type

### 3.2 Choose User Type
**For Testing/Personal Use:**
- Select **"External"**
- Click **"CREATE"**

**Why External?**
- "Internal" requires a Google Workspace organization
- "External" works for personal Google accounts
- You can publish it later if needed

### 3.3 Configure App Information (Page 1)

Fill in the following fields:

**App Information:**
- **App name:** `NodeFlow` (or your app name)
- **User support email:** Select your email from dropdown
- **App logo:** (Optional - skip for now)

**App Domain (Optional but Recommended):**
- **Application home page:** `http://localhost:3000` (or your domain)
- **Application privacy policy link:** (Skip for testing)
- **Application terms of service link:** (Skip for testing)

**Authorized Domains:**
- Leave empty for localhost testing
- For production, add your domain (e.g., `yourdomain.com`)

**Developer Contact Information:**
- **Email addresses:** Enter your email

Click **"SAVE AND CONTINUE"**

### 3.4 Configure Scopes (Page 2)

This is the most important step - it defines what permissions your app requests.

1. Click **"ADD OR REMOVE SCOPES"** button
2. A panel will slide in from the right

**Manually Add These Scopes:**

In the "Manually add scopes" text box at the bottom, paste these URLs one at a time and click "ADD TO TABLE":

```https://www.googleapis.com/auth/gmail.readonly

https://www.googleapis.com/auth/gmail.send
https://www.googleapis.com/auth/gmail.modify
https://www.googleapis.com/auth/drive
https://www.googleapis.com/auth/drive.file
https://www.googleapis.com/auth/drive.readonly
https://www.googleapis.com/auth/spreadsheets
https://www.googleapis.com/auth/spreadsheets.readonly
https://www.googleapis.com/auth/calendar
https://www.googleapis.com/auth/calendar.events
https://www.googleapis.com/auth/calendar.readonly
https://www.googleapis.com/auth/documents
https://www.googleapis.com/auth/documents.readonly
https://www.googleapis.com/auth/tasks
https://www.googleapis.com/auth/tasks.readonly
https://www.googleapis.com/auth/contacts
https://www.googleapis.com/auth/contacts.readonly
https://www.googleapis.com/auth/forms.body
https://www.googleapis.com/auth/forms.body.readonly
https://www.googleapis.com/auth/forms.responses.readonly
https://www.googleapis.com/auth/userinfo.email
https://www.googleapis.com/auth/userinfo.profile
```

**Alternative Method - Filter and Select:**
You can also use the filter box to find and check these scopes:
- Type "gmail" → Check Gmail scopes
- Type "drive" → Check Drive scopes
- Type "sheets" → Check Sheets scopes
- And so on...

3. After adding all scopes, click **"UPDATE"** at the bottom
4. Verify you see all scopes listed in the table
5. Click **"SAVE AND CONTINUE"**

**✅ Checkpoint:** You should see 20+ scopes listed

### 3.5 Test Users (Page 3)

Since your app is in "Testing" mode, you need to add test users.

1. Click **"ADD USERS"**
2. Enter email addresses (one per line):
   - Your own email
   - Any other Google accounts you want to test with
3. Click **"ADD"**
4. Click **"SAVE AND CONTINUE"**

**Note:** Only these email addresses can authorize your app while in testing mode.

> [!IMPORTANT]
> **CRITICAL STEP:** You must add **EVERY** Google account email you plan to sign in with.
> If you try to sign in with an account that is not on this list, you will get a "Access blocked" or "Failed to get user info" error.
> This includes personal Gmails, work emails, or specific testing accounts you created.

### 3.6 Summary (Page 4)
1. Review all settings
2. Click **"BACK TO DASHBOARD"**

**✅ Checkpoint:** OAuth consent screen shows "Testing" status

---

## Step 4: Create OAuth 2.0 Credentials

Now create the actual Client ID and Client Secret.

### 4.1 Access Credentials Page
1. In left sidebar: **"APIs & Services"** > **"Credentials"**
2. Click **"+ CREATE CREDENTIALS"** at the top
3. Select **"OAuth client ID"**

### 4.2 Configure OAuth Client

**Application type:**
- Select **"Web application"**

**Name:**
- Enter: `NodeFlow OAuth Client` (or any descriptive name)

**Authorized JavaScript origins:**
Click **"+ ADD URI"** and add:
```
http://localhost:3000
```

If you have a production domain, also add:
```
https://yourdomain.com
```

**Authorized redirect URIs:**
Click **"+ ADD URI"** and add these URIs:

For local development:
```
http://localhost:3000/api/oauth/callback
http://localhost:5000/api/oauth/callback
```

For production (replace with your domain):
```
https://yourdomain.com/api/oauth/callback
```

**Important:** The redirect URI must exactly match what NodeFlow uses!

### 4.3 Create Credentials
1. Click **"CREATE"**
2. A popup will appear with your credentials

**✅ Checkpoint:** You see a popup with "OAuth client created"

---

## Step 5: Copy Credentials to NodeFlow

### 5.1 Save Your Credentials

From the popup, you'll see:
- **Your Client ID:** `123456789-abc123.apps.googleusercontent.com`
- **Your Client Secret:** `GOCSPX-abc123xyz789`

**IMPORTANT:** 
- Copy both values immediately
- Store them securely (password manager recommended)
- You can always retrieve them later from the Credentials page

### 5.2 Download JSON (Optional but Recommended)
1. Click **"DOWNLOAD JSON"** button in the popup
2. Save the file as `google-oauth-credentials.json`
3. Store it securely (DO NOT commit to Git!)

### 5.3 Close the Popup
Click **"OK"** to close the popup

### 5.4 View Credentials Anytime
To retrieve credentials later:
1. Go to **"APIs & Services"** > **"Credentials"**
2. Find your OAuth 2.0 Client ID in the list
3. Click the **pencil icon** (edit) or the **name**
4. Your Client ID is visible
5. Click **"Show Client Secret"** to reveal it

---

## Step 6: Verification & Testing

### 6.1 Verify Google Cloud Setup

**Checklist:**
- [ ] Project created and selected
- [ ] All 8 APIs enabled
- [ ] OAuth consent screen configured
- [ ] Scopes added (20+ scopes)
- [ ] Test users added
- [ ] OAuth client created
- [ ] Client ID and Secret copied

### 6.2 Test in NodeFlow

Now use your credentials in NodeFlow:

1. **Open NodeFlow** → Go to **Credentials** page
2. Click **"Add Credential"**
3. Select **"Google OAuth2"**
4. Fill in:
   - **Name:** "My Google Account"
   - **Client ID:** Paste your Client ID
   - **Client Secret:** Paste your Client Secret
5. Click **"Authorize"** or **"Connect"**
6. You'll be redirected to Google sign-in
7. Sign in with a test user email
8. Review permissions and click **"Allow"**
9. You'll be redirected back to NodeFlow
10. Credential should show as "Connected" ✅

### 6.3 Run Integration Test

Use the test template I created:
1. Go to **Templates** in NodeFlow
2. Load **"Google Workspace Integration Test"**
3. Select your credential in each Google node
4. Run the workflow
5. Check results - all 8 services should pass!

---

## Common Issues & Solutions

### Issue: "Access blocked: This app's request is invalid"

**Cause:** Redirect URI mismatch

**Solution:**
1. Go to Credentials page in Google Cloud Console
2. Edit your OAuth client
3. Verify redirect URI exactly matches: `http://localhost:3000/api/oauth/callback`
4. Check for typos, extra spaces, or wrong port
5. Save and try again

### Issue: "Error 403: access_denied"

**Cause:** Email not added as test user

**Solution:**
1. Go to OAuth consent screen
2. Click "Test users" section
3. Add your email address
4. Try authorizing again

### Issue: "API not enabled" error

**Cause:** Specific API not enabled

**Solution:**
1. Check error message for which API
2. Go to API Library
3. Search for that specific API
4. Click "ENABLE"
5. Wait 1-2 minutes for propagation

### Issue: "Insufficient permissions" or "Scope not granted"

**Cause:** Missing OAuth scope

**Solution:**
1. Go to OAuth consent screen
2. Click "EDIT APP"
3. Go to "Scopes" page
4. Add the missing scope
5. Save changes
6. Re-authorize in NodeFlow (may need to delete and recreate credential)

### Issue: "Failed to get user info"

**Cause:** The Google account you signed in with is NOT in the "Test users" list.

**Solution:**
1. Go to **Google Cloud Console** > **OAuth consent screen**.
2. Look at the **Test users** section.
3. Check if the email address you are using to sign in is listed there.
4. If not, click **"+ ADD USERS"** and add it.
5. Save and try connecting again.

### Issue: Can't find Client Secret

**Solution:**
1. Go to Credentials page
2. Find your OAuth 2.0 Client ID
3. Click the name or edit icon
4. Client Secret is visible (click "Show" if hidden)
5. Copy it again

5. Save and try connecting again.

### Issue: "That email is not a Google Account"

**Cause:** You are trying to test with an email address that is not a valid Google Account.

**Solution:**
Google OAuth **REQUIRES** a Google Account.
*   **Existing Gmail:** Use `myname@gmail.com`.
*   **Non-Gmail:** You can create a Google Account *using* your existing email (e.g., `test@yahoo.com`) here: [Create Google Account](https://accounts.google.com/signup) > "Use my current email address instead".
*   **Recommendation:** Create a new, free Gmail account just for testing: `my-app-test@gmail.com`.

### Issue: "Redirect URI mismatch" in production

**Cause:** Production domain not added

**Solution:**
1. Edit OAuth client in Google Cloud Console
2. Add your production domain to:
   - Authorized JavaScript origins: `https://yourdomain.com`
   - Authorized redirect URIs: `https://yourdomain.com/api/oauth/callback`
3. Save and redeploy

---

## Security Best Practices

### 1. Protect Your Credentials
- ❌ Never commit Client Secret to Git
- ❌ Never share credentials publicly
- ✅ Use environment variables
- ✅ Store in password manager
- ✅ Rotate credentials periodically

### 2. Limit Scopes
- Only request scopes you actually need
- Remove unused scopes to reduce risk
- Review scope list periodically

### 3. Monitor Usage
- Check Google Cloud Console > APIs & Services > Dashboard
- Monitor API quotas and usage
- Set up billing alerts (if using paid features)

### 4. Production Considerations
- Use separate projects for dev/staging/production
- Verify your app before going public
- Add proper privacy policy and terms of service
- Use HTTPS only in production
- Implement proper error handling

---

## Production Deployment Checklist

When moving to production:

- [ ] Create separate Google Cloud project for production
- [ ] Enable all required APIs in production project
- [ ] Configure OAuth consent screen with production details
- [ ] Add production domain to authorized origins
- [ ] Add production redirect URI
- [ ] Update privacy policy and terms of service links
- [ ] Consider publishing OAuth consent screen (removes "unverified app" warning)
- [ ] Set up monitoring and logging
- [ ] Configure API quotas and billing
- [ ] Test thoroughly with production credentials
- [ ] Document credential rotation process
- [ ] Set up backup credentials

---

## Quick Reference: Direct Links

### Enable APIs (Direct Links)
- [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com)
- [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)
- [Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com)
- [Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)
- [Docs API](https://console.cloud.google.com/apis/library/docs.googleapis.com)
- [Tasks API](https://console.cloud.google.com/apis/library/tasks.googleapis.com)
- [People API](https://console.cloud.google.com/apis/library/people.googleapis.com)
- [Forms API](https://console.cloud.google.com/apis/library/forms.googleapis.com)

### Console Pages
- [Projects](https://console.cloud.google.com/projectselector2)
- [API Library](https://console.cloud.google.com/apis/library)
- [OAuth Consent Screen](https://console.cloud.google.com/apis/credentials/consent)
- [Credentials](https://console.cloud.google.com/apis/credentials)
- [Enabled APIs](https://console.cloud.google.com/apis/dashboard)

---

## Summary

You've now completed:
1. ✅ Created a Google Cloud Project
2. ✅ Enabled 8 Google APIs
3. ✅ Configured OAuth consent screen with 20+ scopes
4. ✅ Created OAuth 2.0 credentials (Client ID & Secret)
5. ✅ Ready to connect NodeFlow to Google services!

**Next Steps:**
1. Use your Client ID and Secret in NodeFlow
2. Create a Google OAuth credential
3. Test with the integration test workflow
4. Start building your Google automation workflows!

**Need Help?**
- Check the [GOOGLE_INTEGRATION_TEST_GUIDE.md](./GOOGLE_INTEGRATION_TEST_GUIDE.md) for NodeFlow-specific setup
- Review [backend/GOOGLE_OAUTH_SETUP.md](./backend/GOOGLE_OAUTH_SETUP.md) for technical details
- Google's OAuth documentation: https://developers.google.com/identity/protocols/oauth2

---

**Total Time:** ~15-20 minutes  
**Difficulty:** Beginner-friendly  
**Cost:** Free (Google Cloud free tier)

Happy automating! 🚀
