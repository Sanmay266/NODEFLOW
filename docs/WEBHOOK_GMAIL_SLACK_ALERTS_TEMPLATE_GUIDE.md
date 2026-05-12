# Webhook to Slack & Gmail Alerts Template Guide

## What This Workflow Does

This template receives an external webhook, adds a timestamp, formats the alert message, posts the alert into Slack, and conditionally sends an email if the alert is high priority.

This is a compact notification workflow that is easy to explain because it shows an event-driven trigger, message formatting, a Slack notification, and a severity-based escalation path.

## Main Flow Summary

1. Receive a webhook payload.
2. Stamp the payload with the current time.
3. Format the alert for human-readable delivery.
4. Post the message to Slack.
5. Check whether the alert is high priority.
6. If high priority, send an email to the on-call address.

## Node-By-Node Explanation

### 1. `webhook-1` | Webhook Trigger | Receive Alert

This node listens for an incoming HTTP request and starts the workflow when an alert payload arrives.

What to tell your guide:
This is the event entry point. The workflow does nothing until an external system sends an alert to this webhook.

### 2. `date-time-1` | Date Time | Stamp Time

This node adds a formatted timestamp to the payload. It standardizes the alert time so downstream messages include a readable time reference.

What to tell your guide:
This makes every alert easier to audit because the time is normalized before the message is sent.

### 3. `code-1` | Code | Format Alert

This node extracts fields such as source, severity, message, and details from the incoming payload and turns them into a formatted alert message.

Typical output from this node includes:
1. `formatted_message` for Slack delivery.
2. `severity` for routing logic.
3. `raw_event` for traceability.

What to tell your guide:
This is the transformation step that turns machine data into a message a human can read quickly.

### 4. `slack-1` | Slack | Post to Slack

This node posts the formatted message into the `#alerts` Slack channel using the configured Slack connection or webhook.

Key behavior:
1. Sends the message text created in the previous node.
2. Uses an alert-style bot identity.
3. Delivers the notification to a team-visible channel.

What to tell your guide:
This is the broadcast step where the alert becomes visible to the operations team in real time.

### 5. `if-else-1` | If/Else | Is High Priority?

This node checks the alert severity. If severity is `high`, the workflow takes the escalation path. Otherwise, it stops after Slack delivery.

What to tell your guide:
This keeps the workflow efficient because not every alert needs an email escalation.

### 6. `gmail-1` | Gmail | Email On-Call

This node sends an email to the on-call contact when the alert is marked as high priority.

What to tell your guide:
Slack gives team visibility, but email adds a second escalation layer for urgent alerts.

## Execution Logic

The execution path is linear until the final decision point:

1. Webhook enters the workflow.
2. Timestamp is added.
3. Message is formatted.
4. Slack notification is sent.
5. Severity is evaluated.
6. Only high-severity alerts continue to Gmail.

## How To Explain The Workflow In One Sentence

This workflow turns incoming webhook events into team notifications by posting every alert to Slack and escalating only the high-priority ones through Gmail.

## Best Talking Points For Your Guide

1. It is an event-driven workflow, not a scheduled one.
2. It separates formatting from delivery, which makes the alert easier to reuse across channels.
3. Slack is the default notification path.
4. Gmail is the escalation path for urgent cases.