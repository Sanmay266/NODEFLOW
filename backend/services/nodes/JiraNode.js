/**
 * Jira Node
 * Interact with Jira Cloud REST API
 */

const ActionNode = require('../ActionNode');

// Dynamic import for node-fetch (ESM)
let fetch;

class JiraNode extends ActionNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
        this.operation = config.operation || 'createIssue';
        this.domain = config.domain || '';
        this.email = config.email || '';
        this.apiToken = config.apiToken || '';
    }

    async ensureFetch() {
        if (!fetch) {
            const nodeFetch = await import('node-fetch');
            fetch = nodeFetch.default;
        }
    }

    async performExecution(inputs, context) {
        let apiToken = this.apiToken;
        let domain = this.domain;
        let email = this.email;

        // Try to get credentials from credential service
        const credentials = context.getNodeCredentials?.(this.id);
        if (credentials?.data) {
            if (credentials.data.domain) domain = credentials.data.domain;
            if (credentials.data.email) email = credentials.data.email;
            if (credentials.data.apiToken) apiToken = credentials.data.apiToken;
            if (credentials.data.password) apiToken = credentials.data.password;
            if (credentials.data.token) apiToken = credentials.data.token;
        }

        const inputData = this.extractInputData(inputs);

        // Validate credentials
        if (!domain) throw new Error('Jira Domain is required');
        if (!email) throw new Error('Jira Email is required');
        if (!apiToken) throw new Error('Jira API Token is required');

        // Normalize domain
        if (!domain.startsWith('http')) {
            domain = `https://${domain}`;
        }
        // Remove trailing slash
        domain = domain.replace(/\/$/, '');

        const authBuffer = Buffer.from(`${email}:${apiToken}`).toString('base64');
        const headers = {
            'Authorization': `Basic ${authBuffer}`,
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        };

        let url = '';
        let method = 'GET';
        let body = null;

        // Process inputs
        const projectKey = this.config.projectKey || inputData.projectKey;
        const issueType = this.config.issueType || inputData.issueType || 'Task';
        const summary = this.processTemplate(this.config.summary || inputData.summary || '', inputs, context);
        const description = this.processTemplate(this.config.description || inputData.description || '', inputs, context);
        const issueIdOrKey = this.config.issueId || inputData.issueId || inputData.key;
        const jql = this.processTemplate(this.config.jql || inputData.jql || '', inputs, context);

        try {
            this.logger.log(`Performing Jira operation: ${this.operation}`);

            switch (this.operation) {
                case 'createIssue':
                    if (!projectKey) throw new Error('Project Key is required for creating an issue');
                    if (!summary) throw new Error('Summary is required for creating an issue');

                    url = `${domain}/rest/api/3/issue`;
                    method = 'POST';
                    body = {
                        fields: {
                            project: {
                                key: projectKey,
                            },
                            summary: summary,
                            description: {
                                type: 'doc',
                                version: 1,
                                content: [
                                    {
                                        type: 'paragraph',
                                        content: [
                                            {
                                                type: 'text',
                                                text: description || summary,
                                            },
                                        ],
                                    },
                                ],
                            },
                            issuetype: {
                                name: issueType,
                            },
                            ...inputData.additionalFields, // Allow passing extra fields from direct input
                        },
                    };
                    break;

                case 'updateIssue':
                    if (!issueIdOrKey) throw new Error('Issue ID or Key is required for update');

                    url = `${domain}/rest/api/3/issue/${issueIdOrKey}`;
                    method = 'PUT';
                    body = {
                        fields: {
                            ...(summary && { summary }),
                            ...(description && {
                                description: {
                                    type: 'doc',
                                    version: 1,
                                    content: [
                                        {
                                            type: 'paragraph',
                                            content: [
                                                {
                                                    type: 'text',
                                                    text: description,
                                                },
                                            ],
                                        },
                                    ],
                                },
                            }),
                            ...inputData.fields, // Flexible update
                        },
                    };
                    break;

                case 'getIssue':
                    if (!issueIdOrKey) throw new Error('Issue ID or Key is required for get');
                    url = `${domain}/rest/api/3/issue/${issueIdOrKey}`;
                    method = 'GET';
                    break;

                case 'searchIssues':
                    if (!jql) throw new Error('JQL is required for search');

                    const maxResults = inputData.maxResults || 50;
                    const enablePagination = inputData.enablePagination !== false;
                    const maxPages = inputData.maxPages || 10;

                    if (enablePagination) {
                        // Fetch all pages
                        const allIssues = [];
                        let startAt = inputData.startAt || 0;
                        let page = 1;
                        let total = 0;

                        while (page <= maxPages) {
                            url = `${domain}/rest/api/3/search`;
                            method = 'POST';
                            body = {
                                jql: jql,
                                startAt,
                                maxResults,
                                fields: inputData.fields || ['summary', 'status', 'assignee', 'created'],
                            };

                            const pageResponse = await fetch(url, {
                                method,
                                headers,
                                body: JSON.stringify(body),
                            });

                            const pageText = await pageResponse.text();
                            let pageData;

                            try {
                                pageData = JSON.parse(pageText);
                            } catch (e) {
                                pageData = { text: pageText };
                            }

                            if (!pageResponse.ok) {
                                throw new Error(`Jira API error: ${pageResponse.status} - ${JSON.stringify(pageData)}`);
                            }

                            allIssues.push(...(pageData.issues || []));
                            total = pageData.total || 0;

                            // Check if there are more pages
                            if (startAt + maxResults >= total) {
                                break;
                            }

                            startAt += maxResults;
                            page++;
                        }

                        return {
                            success: true,
                            operation: this.operation,
                            data: {
                                issues: allIssues,
                                total,
                                maxResults,
                                startAt: inputData.startAt || 0,
                                paginated: true,
                            },
                        };
                    } else {
                        url = `${domain}/rest/api/3/search`;
                        method = 'POST';
                        body = {
                            jql: jql,
                            startAt: inputData.startAt || 0,
                            maxResults,
                            fields: inputData.fields || ['summary', 'status', 'assignee', 'created'],
                        };
                    }
                    break;

                default:
                    throw new Error(`Unknown Jira operation: ${this.operation}`);
            }

            const response = await fetch(url, {
                method,
                headers,
                body: body ? JSON.stringify(body) : undefined,
            });

            const responseText = await response.text();
            let responseData;

            try {
                responseData = JSON.parse(responseText);
            } catch (e) {
                responseData = { text: responseText };
            }

            if (!response.ok) {
                throw new Error(`Jira API error: ${response.status} - ${JSON.stringify(responseData)}`);
            }

            return {
                success: true,
                operation: this.operation,
                data: responseData,
            };

        } catch (error) {
            this.logger.error('Jira operation failed', error);
            throw new Error(`Jira operation failed: ${error.message}`);
        }
    }

    getNodeMetadata() {
        return {
            ...super.getNodeMetadata(),
            name: 'Jira',
            description: 'Create and manage Jira issues',
            icon: '📋',
            color: '#0052CC', // Jira Blue
            category: 'integrations',
            configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'jira',
          label: 'Connect Credential',
          description: 'Select your saved jira credential',
          required: false
        },
                operation: {
                    type: 'select',
                    label: 'Operation',
                    options: [
                        { value: 'createIssue', label: 'Create Issue' },
                        { value: 'updateIssue', label: 'Update Issue' },
                        { value: 'getIssue', label: 'Get Issue' },
                        { value: 'searchIssues', label: 'Search (JQL)' },
                    ],
                    default: 'createIssue',
                },
                domain: {
                    type: 'string',
                    label: 'Jira Domain',
                    placeholder: 'your-domain.atlassian.net',
                    description: 'Your Jira Cloud domain (e.g. company.atlassian.net)',
                    required: true,
                },
                email: {
                    type: 'string',
                    label: 'Email',
                    required: true,
                    description: 'The email address you use to log in to Jira',
                },
                apiToken: {
                    type: 'password',
                    label: 'API Token',
                    required: true,
                    description: 'Generate an API token from your Atlassian account settings',
                },
                projectKey: {
                    type: 'string',
                    label: 'Project Key',
                    placeholder: 'PROJ',
                    showIf: { operation: 'createIssue' },
                },
                issueType: {
                    type: 'string',
                    label: 'Issue Type',
                    default: 'Task',
                    showIf: { operation: 'createIssue' },
                },
                summary: {
                    type: 'string',
                    label: 'Summary',
                    showIf: { operation: ['createIssue', 'updateIssue'] },
                },
                description: {
                    type: 'textarea',
                    label: 'Description',
                    showIf: { operation: ['createIssue', 'updateIssue'] },
                },
                issueId: {
                    type: 'string',
                    label: 'Issue Key / ID',
                    placeholder: 'PROJ-123',
                    showIf: { operation: ['updateIssue', 'getIssue'] },
                },
                jql: {
                    type: 'textarea',
                    label: 'JQL Query',
                    placeholder: 'project = PROJ AND status = "To Do"',
                    showIf: { operation: 'searchIssues' },
                },
            },
            credentials: {
                required: false,
                type: 'managed',
                provider: 'jira',
            },
        };
    }

    validateConfig(config) {
        const validOperations = ['createIssue', 'updateIssue', 'getIssue', 'searchIssues'];

        // Validate operation
        if (!config.operation) {
            throw new Error('Operation is required');
        }
        if (!validOperations.includes(config.operation)) {
            throw new Error(`Invalid operation: ${config.operation}. Must be one of: ${validOperations.join(', ')}`);
        }

        // Validate domain format
        if (config.domain && !config.domain.includes('{{')) {
            // Remove protocol if present for validation
            const domainWithoutProtocol = config.domain.replace(/^https?:\/\//, '');
            const domainPattern = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.atlassian\.net$/;
            if (!domainPattern.test(domainWithoutProtocol)) {
                throw new Error('Invalid Jira domain format. Must be like "your-domain.atlassian.net"');
            }
        }

        // Validate email format
        if (config.email && !config.email.includes('{{')) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(config.email)) {
                throw new Error('Invalid email format');
            }
        }

        // Validate createIssue operation
        if (config.operation === 'createIssue') {
            if (!config.projectKey) {
                throw new Error('Project Key is required for createIssue operation');
            }
            if (!config.summary) {
                throw new Error('Summary is required for createIssue operation');
            }
            // Validate project key format (typically uppercase letters and numbers)
            if (config.projectKey && !config.projectKey.includes('{{')) {
                const projectKeyPattern = /^[A-Z][A-Z0-9]*$/;
                if (!projectKeyPattern.test(config.projectKey)) {
                    throw new Error('Invalid Project Key format. Must be uppercase letters and numbers (e.g., PROJ)');
                }
            }
        }

        // Validate updateIssue and getIssue operations
        if ((config.operation === 'updateIssue' || config.operation === 'getIssue') && !config.issueId) {
            throw new Error(`Issue ID or Key is required for ${config.operation} operation`);
        }

        // Validate issue ID format
        if (config.issueId && !config.issueId.includes('{{')) {
            const issueIdPattern = /^[A-Z][A-Z0-9]*-\d+$/;
            if (!issueIdPattern.test(config.issueId)) {
                throw new Error('Invalid Issue ID format. Must be like "PROJ-123"');
            }
        }

        // Validate searchIssues operation
        if (config.operation === 'searchIssues' && !config.jql) {
            throw new Error('JQL query is required for searchIssues operation');
        }

        // Validate summary length
        if (config.summary && config.summary.length > 255) {
            throw new Error('Summary cannot exceed 255 characters');
        }

        // Validate description length
        if (config.description && config.description.length > 32767) {
            throw new Error('Description cannot exceed 32767 characters');
        }

        return super.validateConfig(config);
    }
}

module.exports = JiraNode;
