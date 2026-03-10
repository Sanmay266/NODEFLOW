# Google Workspace Integration Test Guide

## Overview
This guide helps you test your Google OAuth integration using the comprehensive test workflow template.

## What This Tests
The test workflow validates integration with **8 Google Workspace services**:

1. ✉️ **Gmail** - Email management
2. 📁 **Google Drive** - File storage and management
3. 📊 **Google Sheets** - Spreadsheet operations
4. 📅 **Google Calendar** - Calendar and event management
5. 📝 **Google Docs** - Document creation and editing
6. ✅ **Google Tasks** - Task management
7. 👥 **Google Contacts** - Contact management
8. 📋 **Google Forms** - Form creation and responses

## Prerequisites

### 1. Google Cloud Console Setup
Before testing, ensure you have:

- ✅ A Google Cloud Project created
- ✅ OAuth 2.0 credentials (Client ID & Client Secret)
- ✅ OAuth consent screen configured
- ✅ All required APIs enabled

### 2. Required Google APIs
Enable these APIs in Google Cloud Console:

```
- Gmail API
- Google Drive API
- Google Sheets API
- Google Calendar API
- Google Docs API
- Google Tasks API
- People API (for Contacts)
- Google Forms API
```

**How to enable:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Select your project
3. Navigate to "APIs & Services" > "Library"
4. Search for each API and click "Enable"

### 3. OAuth Scopes Required
Your OAuth consent screen should include these scopes:

```
https://www.googleapis.com/auth/gmail.readonly
https://www.googleapis.com/auth/gmail.send
https://www.googleapis.com/auth/drive
https://www.googleapis.com/auth/drive.file
https://www.googleapis.com/auth/spreadsheets
https://www.googleapis.com/auth/calendar
https://www.googleapis.com/auth/calendar.events
https://www.googleapis.com/auth/documents
https://www.googleapis.com/auth/tasks
https://www.googleapis.com/auth/contacts
https://www.googleapis.com/auth/contacts.readonly
https://www.googleapis.com/auth/forms.body
https://www.googleapis.com/auth/forms.responses.readonly
```

## Step-by-Step Testing Process

### Step 1: Create Google OAuth Credential in NodeFlow

1. Navigate to **Credentials** page in NodeFlow
2. Click **"Add Credential"** button
3. Select **"Google OAuth2"** from the credential types
4. Fill in the details:
   - **Name**: "My Google Account" (or any descriptive name)
   - **Client ID**: From Google Cloud Console
   - **Client Secret**: From Google Cloud Console
5. Click **"Authorize"** to start OAuth flow
6. Sign in with your Google account
7. Grant all requested permissions
8. Save the credential

### Step 2: Load the Test Template

1. Go to **Templates** page in NodeFlow
2. Find **"Google Workspace Integration Test"** template
3. Click **"Use Template"** button
4. The workflow will load on your canvas

### Step 3: Configure Each Node with Credentials

**IMPORTANT**: You must select your Google credential in EACH node!

For each Google node (Gmail, Drive, Sheets, Calendar, Docs, Tasks, Contacts, Forms):

1. Click on the node to open configuration panel
2. Look for **"Credential"** dropdown
3. Select your Google OAuth credential
4. Click **"Save"** or close the panel

**Quick way to verify:**
- Each Google node should show your credential name in the config panel
- If you see "No credential selected", the test will fail for that service

### Step 4: Run the Test

1. Click the **"Start Test"** trigger node (or use Execute button)
2. Watch the execution:
   - Nodes will turn **green** as they complete successfully
   - Nodes will turn **red** if they fail
   - Progress bar shows completion status

### Step 5: Review Test Results

1. Open the **Execution Panel** (slides up from bottom)
2. Go to **"Output"** tab
3. Click on **"Generate Test Report"** node
4. Review the comprehensive test report:

**Successful Test Report:**
```json
{
  "testName": "Google Workspace Integration Test",
  "totalTests": 8,
  "passed": 8,
  "failed": 0,
  "successRate": "100%",
  "overallStatus": "✅ ALL TESTS PASSED",
  "message": "Google OAuth integration is working perfectly!",
  "details": [
    { "service": "Gmail API", "status": "✅ PASSED" },
    { "service": "Google Drive API", "status": "✅ PASSED" },
    { "service": "Google Sheets API", "status": "✅ PASSED" },
    { "service": "Google Calendar API", "status": "✅ PASSED" },
    { "service": "Google Docs API", "status": "✅ PASSED" },
    { "service": "Google Tasks API", "status": "✅ PASSED" },
    { "service": "Google Contacts API", "status": "✅ PASSED" },
    { "service": "Google Forms API", "status": "✅ PASSED" }
  ]
}
```

## Understanding Test Results

### ✅ All Tests Passed (100% Success)
**What it means:**
- Your Google OAuth credential is properly configured
- All APIs are enabled and accessible
- All required scopes are granted
- You can use any Google node in your workflows

**Next steps:**
- Start building workflows with Google nodes!
- Your credential is ready for production use

### ⚠️ Partial Success (Some Tests Failed)
**What it means:**
- Some Google services are working, others are not
- Likely missing API enablement or scopes

**Common causes:**
1. **Specific API not enabled** - Enable the failing API in Google Cloud Console
2. **Missing OAuth scope** - Add required scope and re-authenticate
3. **API quota exceeded** - Check quotas in Google Cloud Console
4. **Credential not selected** - Verify credential is selected in the failing node

**How to fix:**
1. Check which services failed in the test report
2. For each failed service:
   - Verify the API is enabled in Google Cloud Console
   - Check the OAuth scopes include requirements for that service
   - Ensure credential is selected in that node
3. Re-run the test

### ❌ All Tests Failed (0% Success)
**What it means:**
- OAuth credential is not working at all
- Fundamental configuration issue

**Common causes:**
1. **Credential not selected in nodes** - Most common issue!
2. **Invalid Client ID/Secret** - Credentials from Google Cloud are wrong
3. **OAuth token expired** - Need to re-authenticate
4. **APIs not enabled** - No APIs enabled in Google Cloud Console

**How to fix:**
1. **First, check credential selection:**
   - Open each Google node
   - Verify your credential is selected in the dropdown
   - This fixes 90% of "all failed" issues!

2. **If still failing, verify credential:**
   - Go to Credentials page
   - Check your Google OAuth credential exists
   - Try re-authenticating (delete and recreate if needed)

3. **Verify Google Cloud setup:**
   - Check Client ID and Secret are correct
   - Ensure OAuth consent screen is configured
   - Enable all required APIs

## Troubleshooting Common Issues

### Issue: "No credential selected" error
**Solution:**
- Open each Google node configuration
- Select your Google OAuth credential from dropdown
- Save the configuration

### Issue: "Insufficient permissions" or "Access denied"
**Solution:**
- Check OAuth scopes in Google Cloud Console
- Add missing scopes to OAuth consent screen
- Re-authenticate to grant new permissions

### Issue: "API not enabled" error
**Solution:**
- Go to Google Cloud Console > APIs & Services > Library
- Search for the specific API (e.g., "Gmail API")
- Click "Enable"
- Wait 1-2 minutes for propagation
- Re-run the test

### Issue: "Invalid credentials" error
**Solution:**
- Verify Client ID and Client Secret are correct
- Check for extra spaces or characters
- Regenerate credentials in Google Cloud if needed
- Delete and recreate the credential in NodeFlow

### Issue: "Token expired" error
**Solution:**
- Go to Credentials page
- Find your Google OAuth credential
- Click "Re-authorize" or delete and recreate
- Complete the OAuth flow again

### Issue: Some nodes show "undefined" or empty results
**Solution:**
- This might be normal if you have no data (e.g., no forms created)
- Check the specific service to see if you have data
- The test still passes if the API call succeeds, even with empty results

## What Each Node Tests

### Gmail Node
- **Operation**: List messages from inbox
- **Tests**: Gmail API access, email reading permissions
- **Expected**: Returns list of recent emails (or empty array if inbox is empty)

### Google Drive Node
- **Operation**: List files
- **Tests**: Drive API access, file listing permissions
- **Expected**: Returns list of files in your Drive

### Google Sheets Node
- **Operation**: Create new spreadsheet
- **Tests**: Sheets API access, spreadsheet creation permissions
- **Expected**: Creates a new test spreadsheet and returns its ID

### Google Calendar Node
- **Operation**: List upcoming events
- **Tests**: Calendar API access, event reading permissions
- **Expected**: Returns list of upcoming calendar events

### Google Docs Node
- **Operation**: Create new document
- **Tests**: Docs API access, document creation permissions
- **Expected**: Creates a new test document and returns its ID

### Google Tasks Node
- **Operation**: List task lists
- **Tests**: Tasks API access, task reading permissions
- **Expected**: Returns list of your task lists

### Google Contacts Node
- **Operation**: List contacts
- **Tests**: People API access, contact reading permissions
- **Expected**: Returns list of your contacts

### Google Forms Node
- **Operation**: List forms
- **Tests**: Forms API access, form reading permissions
- **Expected**: Returns list of forms you've created

## Advanced: Testing Specific Operations

After the basic integration test passes, you can test specific operations:

### Test Gmail Send
Create a workflow with:
```
Manual Trigger → Gmail (Send Email) → Check Output
```

### Test Drive Upload
Create a workflow with:
```
Manual Trigger → Set (file data) → Google Drive (Upload) → Check Output
```

### Test Sheets Write
Create a workflow with:
```
Manual Trigger → Set (data) → Google Sheets (Append Row) → Check Output
```

### Test Calendar Create Event
Create a workflow with:
```
Manual Trigger → Google Calendar (Create Event) → Check Output
```

## Best Practices

1. **Test in Development First**
   - Use a test Google account for initial testing
   - Don't use production data during testing

2. **Monitor API Quotas**
   - Check Google Cloud Console for API usage
   - Be aware of daily quotas for each API

3. **Secure Your Credentials**
   - Never share Client ID/Secret publicly
   - Use environment variables in production
   - Rotate credentials periodically

4. **Handle Errors Gracefully**
   - Add error handling nodes in production workflows
   - Use retry logic for transient failures
   - Log errors for debugging

5. **Test Regularly**
   - Run integration tests after credential updates
   - Test before deploying new workflows
   - Verify after Google API changes

## Production Checklist

Before using Google nodes in production:

- [ ] All 8 services pass the integration test
- [ ] OAuth credential is properly secured
- [ ] All required APIs are enabled
- [ ] OAuth consent screen is verified (if applicable)
- [ ] API quotas are sufficient for your use case
- [ ] Error handling is implemented in workflows
- [ ] Backup credentials are available
- [ ] Team members know how to troubleshoot issues

## Support Resources

- **NodeFlow Documentation**: Check `/backend/GOOGLE_OAUTH_SETUP.md`
- **Google Cloud Console**: https://console.cloud.google.com
- **Google API Documentation**: https://developers.google.com/apis-explorer
- **OAuth 2.0 Guide**: https://developers.google.com/identity/protocols/oauth2

## Quick Reference: API Enablement Links

Direct links to enable APIs in Google Cloud Console:

- [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com)
- [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)
- [Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com)
- [Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)
- [Docs API](https://console.cloud.google.com/apis/library/docs.googleapis.com)
- [Tasks API](https://console.cloud.google.com/apis/library/tasks.googleapis.com)
- [People API](https://console.cloud.google.com/apis/library/people.googleapis.com)
- [Forms API](https://console.cloud.google.com/apis/library/forms.googleapis.com)

---

## Summary

This comprehensive test workflow helps you verify that your Google OAuth integration is working correctly across all Google Workspace services. By following this guide, you can:

1. ✅ Validate your OAuth credential setup
2. ✅ Confirm all required APIs are enabled
3. ✅ Test each Google service integration
4. ✅ Identify and fix configuration issues
5. ✅ Build confidence in your Google workflows

**Remember**: The most common issue is forgetting to select the credential in each node. Always double-check this first!

Happy automating with Google Workspace! 🚀
