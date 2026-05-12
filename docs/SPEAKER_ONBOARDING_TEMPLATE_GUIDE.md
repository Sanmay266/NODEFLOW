# Automated Event Speaker Onboarding Template Guide

## What This Workflow Does

This template automates the onboarding of an event speaker. It starts with speaker details, logs the speaker into a tracking sheet, emails the speaker a welcome pack, checks whether the speaker needs AV support, alerts the AV team if needed, merges the branches back together, generates document requirements, and finishes the workflow.

This template is useful for explaining multi-system coordination because it touches tracking, messaging, conditional branching, and document preparation in one flow.

## Main Flow Summary

1. Start the onboarding workflow manually.
2. Load a sample speaker profile.
3. Send speaker data into multiple parallel branches.
4. Log the speaker to Google Sheets.
5. Email the speaker a welcome pack.
6. Check whether AV support is needed.
7. If needed, notify the AV team through WhatsApp.
8. Mark the AV status.
9. Merge the AV branches.
10. Build the required document specification list.
11. Finish the workflow.

## Node-By-Node Explanation

### 1. `trigger-1` | Manual Trigger | Manual Trigger

This node starts the onboarding process manually.

What to tell your guide:
This makes the onboarding flow easy to demo and easy to rerun for testing.

### 2. `set-1` | Set | Mock Speaker Data

This node injects the sample speaker payload, including values like speaker name, email, phone number, talk topic, event date, and whether the speaker needs AV equipment.

What to tell your guide:
This is the input preparation node. It creates the speaker profile that every later step depends on.

## Parallel Work Started From Speaker Data

After `set-1`, the workflow splits into multiple parallel branches.

### 3. `sheets-1` | Google Sheets | Log to Tracker

This node appends the speaker information to a Google Sheet, which acts as the event operations tracker.

Typical tracked values include:
1. Speaker name.
2. Topic.
3. Email.
4. Status such as pending assets.

What to tell your guide:
This branch gives the operations team a live administrative record of the speaker.

### 4. `gmail-1` | Gmail | Send Welcome Pack

This node emails the speaker with onboarding instructions, such as welcome information and directions for uploading slides or other materials.

What to tell your guide:
This branch handles the speaker-facing communication automatically.

### 5. `if-av` | If/Else | Needs AV Eq?

This node checks the `needsAV` field to determine whether the speaker requires special AV handling.

What to tell your guide:
This is the operational decision point in the workflow.

## AV Branching Logic

If AV support is needed, the workflow follows the alert path. If not, it marks that no AV work is required.

### 6. `whatsapp-av` | WhatsApp | Alert AV Team

This node sends a WhatsApp message to the internal AV team when the speaker needs special equipment.

What to tell your guide:
This is an internal coordination step that keeps technical teams informed without manual follow-up.

### 7. `set-av-done` | Set | AV Alerted

This node marks the speaker record with an AV status such as `Alerted` after the AV notification is sent.

What to tell your guide:
This creates a clear state marker showing that the AV team has already been notified.

### 8. `set-no-av` | Set | Skip AV

This node marks the speaker as not requiring AV support.

What to tell your guide:
This is the clean non-escalation path when extra technical support is unnecessary.

### 9. `merge-av` | Merge | Rejoin AV Paths

This node merges the AV-needed and no-AV paths back into one flow.

What to tell your guide:
The workflow branches for decision-making and then rejoins so the rest of the onboarding can continue in one place.

### 10. `code-docs` | Code | Build Doc Specs

This node creates the required document checklist for the speaker. That includes items such as:
1. Headshot requirements.
2. Bio requirements.
3. Final slide deck requirements.

What to tell your guide:
This is the preparation step that turns operational status into a concrete list of speaker deliverables.

### 11. `stop-1` | Stop | Finish

This node ends the workflow with a success message after onboarding tasks are complete.

What to tell your guide:
This marks the end of the orchestration and makes the workflow result explicit.

## Execution Pattern To Explain

This workflow is best explained as a mix of parallel coordination and conditional escalation.

1. One branch logs the speaker.
2. One branch communicates with the speaker.
3. One branch evaluates AV requirements.
4. The AV branch conditionally escalates to the internal team.
5. The workflow rejoins and builds the final document requirements.

## How To Explain The Workflow In One Sentence

This workflow takes a speaker profile, updates the operations tracker, contacts the speaker, conditionally alerts the AV team, and produces the final onboarding requirements.

## Best Talking Points For Your Guide

1. It shows parallel execution clearly because one speaker profile feeds multiple teams and systems at once.
2. It combines external communication and internal operational coordination.
3. It uses conditional logic only where needed, which keeps the design simple.
4. It ends by generating a structured deliverables checklist, not just sending notifications.