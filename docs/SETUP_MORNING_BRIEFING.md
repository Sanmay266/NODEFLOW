# Google Workspace Morning Briefing via Telegram — Setup Guide

## Workflow Overview
```
Manual Trigger
    ├─→ Gmail (unread emails)        ──┐
    ├─→ Google Calendar (today)       ──┤
    ├─→ Google Tasks (pending)        ──┼──→ Merge ──→ Code (compose digest) ──→ Telegram
    └─→ Google Drive (recent files)   ──┘
```

---

## Prerequisites

### 1. Google Cloud Project & OAuth Credentials
You need a **Google Cloud project** with the following APIs enabled:

| API                          | Enable URL |
|------------------------------|------------|
| Gmail API                    | https://console.cloud.google.com/apis/library/gmail.googleapis.com |
| Google Calendar API          | https://console.cloud.google.com/apis/library/calendar-json.googleapis.com |
| Google Tasks API             | https://console.cloud.google.com/apis/library/tasks.googleapis.com |
| Google Drive API             | https://console.cloud.google.com/apis/library/drive.googleapis.com |

**Steps:**
1. Go to https://console.cloud.google.com/
2. Create a new project (or use an existing one)
3. Navigate to **APIs & Services → Library** and enable all 4 APIs above
4. Go to **APIs & Services → Credentials**
5. Click **Create Credentials → OAuth 2.0 Client IDs**
6. Application type: **Web application**
7. Add authorized redirect URI: `http://localhost:4000/api/auth/google/callback`
   (adjust port to match your NodeFlow backend)
8. Save the **Client ID** and **Client Secret**

### 2. Add Google Credential in NodeFlow
1. Open NodeFlow in your browser
2. Go to **Settings → Credentials** (or the Credentials panel)
3. Click **Add Credential → Google**
4. Paste your **Client ID** and **Client Secret**
5. Click **Connect** — this will open a Google OAuth consent screen
6. Grant access to Gmail, Calendar, Tasks, and Drive
7. Note the **Credential ID** that gets created — you'll assign it to each Google node

### 3. Telegram Bot Setup
1. Open Telegram and search for **@BotFather**
2. Send `/newbot` and follow the prompts to create a bot
3. BotFather will give you a **Bot Token** like: `123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11`
4. Save this token

**Get your Chat ID:**
- **For personal chat:** Send any message to your bot, then visit:
  `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
  Look for `"chat":{"id": 123456789}` — that number is your Chat ID
- **For a group:** Add the bot to a group, send a message in the group, then check getUpdates
- **For a channel:** Add the bot as an admin to the channel, use `@channel_username` as the Chat ID

---

## Node Configuration

### Gmail Node (`gmail-1`)
```json
{
  "credentialId": "<your-google-credential-id>",
  "operation": "search",
  "query": "is:unread",
  "maxResults": 10
}
```

### Google Calendar Node (`calendar-1`)
```json
{
  "credentialId": "<your-google-credential-id>",
  "resource": "event",
  "operation": "getMany",
  "calendarId": "primary"
}
```
> To use a specific calendar, replace `"primary"` with the calendar's ID
> (found in Google Calendar → Settings → Calendar ID).

### Google Tasks Node (`tasks-1`)
```json
{
  "credentialId": "<your-google-credential-id>",
  "resource": "task",
  "taskOperation": "list",
  "taskListId": "@default",
  "showCompleted": false,
  "maxResults": 15
}
```
> `@default` uses your primary task list. To use a different list,
> first call `taskListOperation: "list"` to see available lists and their IDs.

### Google Drive Node (`drive-1`)
```json
{
  "credentialId": "<your-google-credential-id>",
  "resource": "file",
  "operation": "list",
  "folderId": "root"
}
```
> `"root"` lists files in My Drive root. Replace with a folder ID to scope results.

### Telegram Node (`telegram-1`)
```json
{
  "botToken": "<your-telegram-bot-token>",
  "action": "sendMessage",
  "chatId": "806330017",
  "message": "{{$json.digest}}",
  "parseMode": "Markdown",
  "disableWebPagePreview": true
}
```

---

## Quick Checklist Before Running

- [ ] Google Cloud project created with all 4 APIs enabled
- [ ] OAuth 2.0 credentials created (Client ID + Secret)
- [ ] Google credential added in NodeFlow and OAuth consent completed
- [ ] Credential ID assigned to all 4 Google nodes (Gmail, Calendar, Tasks, Drive)
- [ ] Telegram bot created via @BotFather
- [ ] Bot Token saved and added to the Telegram node
- [ ] Chat ID obtained and set in the Telegram node
- [ ] (If using a group/channel) Bot added as member/admin to the group/channel

---

## Running the Demo

1. Load the template: **Templates → "Google Workspace Morning Briefing via Telegram"**
2. Click each Google node and assign your saved Google credential
3. Click the Telegram node and fill in your Bot Token + Chat ID
4. Hit the **"Start Briefing"** trigger node
5. Watch the 4 Google nodes execute in parallel
6. The Merge node combines all results
7. The Code node formats a rich Markdown digest
8. The Telegram node delivers it to your chat

### Expected Telegram Output
```
📋 Morning Briefing
📅 Saturday, May 10, 2026
━━━━━━━━━━━━━━━━━━

📧 Gmail — 7 unread
  • Meeting agenda for Monday (boss@company.com)
  • Invoice #1234 (billing@vendor.com)
  ...

📅 Calendar — 3 event(s)
  • 09:00 AM — Team Standup
  • 02:00 PM — Client Demo
  • 04:30 PM — Sprint Review

✅ Tasks — 5 pending
  • Review PR #42 (due 2026-05-11)
  • Update documentation
  ...

📁 Drive — 4 recent file(s)
  • Project Proposal v2.docx
  • Budget 2026.xlsx
  ...

━━━━━━━━━━━━━━━━━━
⚡ Powered by NodeFlow
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `401 Unauthorized` on Google nodes | Re-authenticate: Settings → Credentials → reconnect Google |
| `403 Forbidden` on a specific API | Ensure that API is enabled in Google Cloud Console |
| Telegram sends nothing | Verify bot token and chat ID; make sure the bot was started (`/start`) |
| Merge node times out | Check that all 4 Google nodes are completing; a failing node blocks the merge |
| Empty digest sections | The Code node handles missing data gracefully — check individual node outputs |
