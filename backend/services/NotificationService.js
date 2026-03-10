/**
 * NotificationService
 * Handles execution notifications via email, webhooks (Slack, Discord), and in-app
 */

const { SecureLogger } = require('../utils/securityUtils');

class NotificationService {
  constructor() {
    this.logger = new SecureLogger('NotificationService');
  }

  /**
   * Send notification on workflow execution completion
   * @param {Object} execution - Execution details
   * @param {Object} settings - User notification settings
   */
  async notifyExecutionComplete(execution, settings) {
    if (!settings) return;

    const { status, workflowName, executionId, error, duration } = execution;
    const isFailure = status === 'failed' || status === 'error';
    const isSuccess = status === 'completed' || status === 'success';

    // Check if notification should be sent based on settings
    if (isFailure && !settings.executionFailures) return;
    if (isSuccess && !settings.executionSuccess) return;

    const promises = [];

    // Send Slack notification
    if (settings.slackWebhook) {
      promises.push(this.sendSlackNotification(settings.slackWebhook, {
        status,
        workflowName,
        executionId,
        error,
        duration,
      }));
    }

    // Send Discord notification
    if (settings.discordWebhook) {
      promises.push(this.sendDiscordNotification(settings.discordWebhook, {
        status,
        workflowName,
        executionId,
        error,
        duration,
      }));
    }

    // Send email notification
    if (settings.emailEnabled && settings.email) {
      promises.push(this.sendEmailNotification(settings.email, {
        status,
        workflowName,
        executionId,
        error,
        duration,
      }));
    }

    // Execute all notifications in parallel
    const results = await Promise.allSettled(promises);
    
    // Log any failures
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        this.logger.warn('Notification failed', { error: result.reason?.message });
      }
    });

    return results;
  }

  /**
   * Send Slack webhook notification
   */
  async sendSlackNotification(webhookUrl, data) {
    const { status, workflowName, executionId, error, duration } = data;
    const isFailure = status === 'failed' || status === 'error';

    const color = isFailure ? '#dc2626' : '#16a34a';
    const emoji = isFailure ? ':x:' : ':white_check_mark:';
    const statusText = isFailure ? 'Failed' : 'Completed';

    const payload = {
      username: 'NodeFlow',
      icon_emoji: ':robot_face:',
      attachments: [{
        color,
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: `${emoji} Workflow ${statusText}`,
              emoji: true,
            },
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*Workflow:*\n${workflowName || 'Unknown'}`,
              },
              {
                type: 'mrkdwn',
                text: `*Status:*\n${statusText}`,
              },
              {
                type: 'mrkdwn',
                text: `*Execution ID:*\n\`${executionId}\``,
              },
              {
                type: 'mrkdwn',
                text: `*Duration:*\n${this.formatDuration(duration)}`,
              },
            ],
          },
        ],
      }],
    };

    // Add error details if failed
    if (isFailure && error) {
      payload.attachments[0].blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Error:*\n\`\`\`${error.substring(0, 500)}\`\`\``,
        },
      });
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Slack webhook failed: ${response.statusText}`);
    }

    this.logger.log('Slack notification sent', { executionId, status });
    return { success: true, channel: 'slack' };
  }

  /**
   * Send Discord webhook notification
   */
  async sendDiscordNotification(webhookUrl, data) {
    const { status, workflowName, executionId, error, duration } = data;
    const isFailure = status === 'failed' || status === 'error';

    const color = isFailure ? 0xdc2626 : 0x16a34a;
    const emoji = isFailure ? '❌' : '✅';
    const statusText = isFailure ? 'Failed' : 'Completed';

    const payload = {
      username: 'NodeFlow',
      embeds: [{
        title: `${emoji} Workflow ${statusText}`,
        color,
        fields: [
          { name: 'Workflow', value: workflowName || 'Unknown', inline: true },
          { name: 'Status', value: statusText, inline: true },
          { name: 'Duration', value: this.formatDuration(duration), inline: true },
          { name: 'Execution ID', value: `\`${executionId}\``, inline: false },
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'NodeFlow Automation' },
      }],
    };

    // Add error details if failed
    if (isFailure && error) {
      payload.embeds[0].fields.push({
        name: 'Error',
        value: `\`\`\`${error.substring(0, 500)}\`\`\``,
        inline: false,
      });
    }

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok && response.status !== 204) {
      throw new Error(`Discord webhook failed: ${response.statusText}`);
    }

    this.logger.log('Discord notification sent', { executionId, status });
    return { success: true, channel: 'discord' };
  }

  /**
   * Send email notification (placeholder - requires email service integration)
   */
  async sendEmailNotification(email, data) {
    const { status, workflowName, executionId, error, duration } = data;
    const isFailure = status === 'failed' || status === 'error';
    const statusText = isFailure ? 'Failed' : 'Completed';

    // Check for email service configuration
    const emailServiceUrl = process.env.EMAIL_SERVICE_URL;
    const emailApiKey = process.env.EMAIL_API_KEY;

    if (!emailServiceUrl || !emailApiKey) {
      this.logger.warn('Email service not configured, skipping email notification');
      return { success: false, channel: 'email', reason: 'not_configured' };
    }

    const subject = `[NodeFlow] Workflow ${statusText}: ${workflowName || 'Unknown'}`;
    const htmlBody = this.generateEmailHtml(data);

    try {
      const response = await fetch(emailServiceUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${emailApiKey}`,
        },
        body: JSON.stringify({
          to: email,
          subject,
          html: htmlBody,
        }),
      });

      if (!response.ok) {
        throw new Error(`Email service failed: ${response.statusText}`);
      }

      this.logger.log('Email notification sent', { executionId, email });
      return { success: true, channel: 'email' };
    } catch (err) {
      this.logger.error('Email notification failed', { error: err.message });
      throw err;
    }
  }

  /**
   * Generate HTML email body
   */
  generateEmailHtml(data) {
    const { status, workflowName, executionId, error, duration } = data;
    const isFailure = status === 'failed' || status === 'error';
    const statusText = isFailure ? 'Failed' : 'Completed';
    const statusColor = isFailure ? '#dc2626' : '#16a34a';
    const statusEmoji = isFailure ? '❌' : '✅';

    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
    .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .header { background: ${statusColor}; color: white; padding: 24px; text-align: center; }
    .header h1 { margin: 0; font-size: 24px; }
    .content { padding: 24px; }
    .field { margin-bottom: 16px; }
    .field-label { font-size: 12px; color: #666; text-transform: uppercase; margin-bottom: 4px; }
    .field-value { font-size: 16px; color: #333; }
    .error-box { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin-top: 16px; }
    .error-box pre { margin: 0; font-size: 12px; color: #991b1b; white-space: pre-wrap; word-break: break-all; }
    .footer { padding: 16px 24px; background: #f9fafb; text-align: center; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${statusEmoji} Workflow ${statusText}</h1>
    </div>
    <div class="content">
      <div class="field">
        <div class="field-label">Workflow</div>
        <div class="field-value">${workflowName || 'Unknown'}</div>
      </div>
      <div class="field">
        <div class="field-label">Execution ID</div>
        <div class="field-value" style="font-family: monospace;">${executionId}</div>
      </div>
      <div class="field">
        <div class="field-label">Duration</div>
        <div class="field-value">${this.formatDuration(duration)}</div>
      </div>
      <div class="field">
        <div class="field-label">Timestamp</div>
        <div class="field-value">${new Date().toLocaleString()}</div>
      </div>
      ${isFailure && error ? `
      <div class="error-box">
        <div class="field-label">Error Details</div>
        <pre>${error.substring(0, 1000)}</pre>
      </div>
      ` : ''}
    </div>
    <div class="footer">
      Sent by NodeFlow Automation
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  /**
   * Format duration in human-readable format
   */
  formatDuration(ms) {
    if (!ms || ms < 0) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}m ${seconds}s`;
  }
}

module.exports = new NotificationService();
