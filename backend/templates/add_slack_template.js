const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'workflow-templates.json');
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

// Remove if it already exists from a previous failed run
data.templates = data.templates.filter(t => t.id !== 'template-slack-gmail-alerts');

data.templates.push({
    id: 'template-slack-gmail-alerts',
    name: 'Webhook to Slack & Gmail Alerts',
    description: 'Receive external webhooks, post updates to Slack, and send Gmail alerts for high-priority events.',
    category: 'Communication',
    icon: 'bell',
    difficulty: 'intermediate',
    estimatedTime: '10 min',
    tags: ['webhook', 'slack', 'gmail', 'notifications', 'routing'],
    useCases: [
        'System monitoring alerts',
        'Customer support routing',
        'High-priority notifications'
    ],
    workflow: {
        name: 'Webhook to Slack & Gmail Alerts',
        description: 'Process incoming webhooks and alert teams via Slack and Email',
        nodes: [
            {
                id: 'webhook-1',
                type: 'webhook-trigger',
                position: { x: 100, y: 300 },
                data: {
                    name: 'Receive Alert',
                    description: 'Listens for POST requests',
                    category: 'triggers',
                    config: {
                        allowedMethods: ['POST'],
                        authentication: 'none',
                        responseMode: 'immediate'
                    }
                }
            },
            {
                id: 'date-time-1',
                type: 'date-time',
                position: { x: 400, y: 300 },
                data: {
                    name: 'Stamp Time',
                    description: 'Add current timestamp',
                    category: 'actions',
                    config: {
                        action: 'getCurrent',
                        format: 'YYYY-MM-DD HH:mm:ss',
                        timezone: 'UTC'
                    }
                }
            },
            {
                id: 'code-1',
                type: 'code',
                position: { x: 700, y: 300 },
                data: {
                    name: 'Format Alert',
                    description: 'Extract and format data',
                    category: 'actions',
                    config: {
                        language: 'javascript',
                        code: `const payload = $input.data?.body || {
  source: 'Monitoring API',
  severity: 'high',
  message: 'Disk space critical on server-db-01',
  details: 'Only 2% remaining'
};

const timestamp = $input.formatted || new Date().toISOString();

return {
  formatted_message: '*[' + payload.severity.toUpperCase() + '] Alert from ' + payload.source + '*\\n_' + timestamp + '_\\n\\n' + payload.message + '\\n> ' + payload.details,
  severity: payload.severity,
  raw_event: payload
};`
                    }
                }
            },
            {
                id: 'slack-1',
                type: 'slack',
                position: { x: 1000, y: 300 },
                data: {
                    name: 'Post to Slack',
                    description: 'Send to #alerts channel',
                    category: 'integrations',
                    config: {
                        resource: 'message',
                        operation: 'send',
                        channel: '#alerts',
                        message: '{{ $json.formatted_message }}',
                        username: 'AlertBot',
                        iconEmoji: ':rotating_light:'
                    }
                }
            },
            {
                id: 'if-else-1',
                type: 'if-else',
                position: { x: 1300, y: 300 },
                data: {
                    name: 'Is High Priority?',
                    description: 'Check severity level',
                    category: 'logic',
                    config: {
                        conditions: {
                            operator: 'AND',
                            rules: [
                                {
                                    field: '{{ $json.severity }}',
                                    operator: 'equals',
                                    value: 'high',
                                    type: 'string'
                                }
                            ]
                        }
                    }
                }
            },
            {
                id: 'gmail-1',
                type: 'gmail',
                position: { x: 1600, y: 200 },
                data: {
                    name: 'Email On-Call',
                    description: 'Send critical email',
                    category: 'integrations',
                    config: {
                        operation: 'send',
                        to: 'oncall@example.com',
                        subject: 'CRITICAL ALERT: {{ $json.raw_event.message }}',
                        bodyType: 'text',
                        body: '{{ $json.formatted_message }}'
                    }
                }
            }
        ],
        connections: [
            { id: 'conn-1', source: 'webhook-1', target: 'date-time-1', sourceHandle: 'output', targetHandle: 'input' },
            { id: 'conn-2', source: 'date-time-1', target: 'code-1', sourceHandle: 'output', targetHandle: 'input' },
            { id: 'conn-3', source: 'code-1', target: 'slack-1', sourceHandle: 'output', targetHandle: 'input' },
            { id: 'conn-4', source: 'code-1', target: 'if-else-1', sourceHandle: 'output', targetHandle: 'input' },
            { id: 'conn-5', source: 'if-else-1', target: 'gmail-1', sourceHandle: 'true', targetHandle: 'input' }
        ]
    }
});

fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
console.log('Successfully injected Slack/Gmail template');
