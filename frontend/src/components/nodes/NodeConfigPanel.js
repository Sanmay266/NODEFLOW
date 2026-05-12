/**
 * Node Configuration Panel - Custom Design
 * Three-panel layout: INPUT | CONFIG | OUTPUT
 * With integrated validation system
 * 
 * Requirements: 1.1, 1.2, 3.2, 3.5
 */

import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import {
  X,
  Play,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  CheckCircle,
  Copy,
  Link,
  MoreVertical,
  Settings
} from 'lucide-react';
import CredentialSelector from '../CredentialSelector';
import { validateNodeConfig, isFieldRequired, validateField } from '../../utils/nodeValidation';
import { FieldError, ValidationSummary, ValidationStatus } from '../ui/ValidationComponents';
import InputDataPanel from '../InputDataPanel';
import { getUpstreamNodes } from '../../utils/workflowGraph';
import { getNodeSchema } from '../../schemas';
import ExpressionEditor from '../ui/ExpressionEditor';
import { Skeleton } from '../ui/Skeleton';
import DataViewer from '../DataViewer';

// Lazy load CronBuilder for schedule triggers
const CronBuilder = lazy(() => import('../ui/CronBuilder'));

// Loading skeleton for config panel fields
const ConfigPanelSkeleton = () => (
  <div className="space-y-4 p-5">
    {/* Field 1 */}
    <div>
      <Skeleton className="h-4 w-24 mb-2" />
      <Skeleton className="h-10 w-full rounded-lg" />
    </div>
    {/* Field 2 */}
    <div>
      <Skeleton className="h-4 w-32 mb-2" />
      <Skeleton className="h-10 w-full rounded-lg" />
    </div>
    {/* Field 3 */}
    <div>
      <Skeleton className="h-4 w-20 mb-2" />
      <Skeleton className="h-24 w-full rounded-lg" />
    </div>
    {/* Field 4 */}
    <div>
      <Skeleton className="h-4 w-28 mb-2" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-16 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-14 rounded-full" />
      </div>
    </div>
  </div>
);

// Empty state for no configuration
const EmptyConfigState = ({ nodeType }) => (
  <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
    <div className="w-16 h-16 bg-gradient-to-br from-slate-100 to-slate-200 rounded-2xl flex items-center justify-center mb-4">
      <Settings className="w-8 h-8 text-slate-400" />
    </div>
    <h3 className="text-sm font-medium text-slate-700 mb-2">No Configuration Required</h3>
    <p className="text-xs text-slate-500 max-w-xs">
      This {nodeType?.replace(/-/g, ' ')} node works out of the box.
      Click "Run Step" to test it with your input data.
    </p>
  </div>
);

const NodeConfigPanel = ({
  node,
  onClose,
  onSave,
  onExecute,
  // New props for workflow context - Requirements 1.1
  workflow = null,
  connections = [],
  executionContext = {},
  onExecuteUpstream = null,
  onMockDataChange = null
}) => {
  const [config, setConfig] = useState({});
  const [activeTab, setActiveTab] = useState('parameters');
  const [nodeMetadata, setNodeMetadata] = useState(null);
  const [showPasswords, setShowPasswords] = useState({});
  const [isExecuting, setIsExecuting] = useState(false);
  const [outputData, setOutputData] = useState(null);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);

  // Validation state
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showValidationSummary, setShowValidationSummary] = useState(false);

  // Collapsible sections state for object fields
  const [collapsedSections, setCollapsedSections] = useState({});

  // Input panel state - Requirements 1.1, 2.1, 3.2
  const [isExecutingUpstream, setIsExecutingUpstream] = useState(false);
  const [upstreamExecutionError, setUpstreamExecutionError] = useState(null);

  // Calculate upstream nodes when panel opens - Requirements 1.1
  const upstreamNodesData = useMemo(() => {
    if (!node || !workflow?.nodes) return [];

    const upstreamNodes = getUpstreamNodes(node.id, workflow.nodes, connections);

    // Enrich with execution data and mock data
    return upstreamNodes.map(upstreamNode => {
      // Check for mock data first (mock data takes precedence) - Requirements 3.2
      const mockData = node.data?.mockInputs?.[upstreamNode.nodeId];
      const executionData = executionContext?.nodeOutputs?.[upstreamNode.nodeId];

      return {
        ...upstreamNode,
        outputData: mockData !== undefined ? mockData : executionData?.data ?? null,
        hasExecuted: mockData !== undefined || !!executionData,
        executedAt: executionData?.executedAt,
        isMockData: mockData !== undefined
      };
    });
  }, [node, workflow?.nodes, connections, executionContext]);

  // Get current mock data for the node
  const currentMockData = node?.data?.mockInputs || null;

  // Loading state for metadata
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(true);

  // Load node metadata
  const loadNodeMetadata = useCallback(async () => {
    setIsLoadingMetadata(true);

    // Try centralized schema first (preferred source of truth)
    const schema = getNodeSchema(node.type);
    if (schema && schema.configSchema) {
      setNodeMetadata({
        name: schema.name,
        description: schema.description,
        configSchema: schema.configSchema,
        category: schema.category,
        icon: schema.icon,
        color: schema.color,
        // Optional extras used by a more robust config panel
        groups: schema.groups || null,
        examples: schema.examples || null,
        validation: schema.validation || null
      });
      setIsLoadingMetadata(false);
      return;
    }

    // Fall back to API call
    try {
      const token = localStorage.getItem('token');
      const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';
      const response = await fetch(`${apiBaseUrl}/api/nodes/metadata/${node.type}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        setNodeMetadata(await response.json());
        setIsLoadingMetadata(false);
        return;
      }
    } catch (error) {
      console.warn('Failed to load metadata:', error.message);
    }

    // Final fallback to hardcoded metadata
    setNodeMetadata(createFallbackMetadata(node.type));
    setIsLoadingMetadata(false);
  }, [node?.type]);

  useEffect(() => {
    if (node) {
      setConfig(node.data?.config || {});
      setErrors({});
      setTouched({});
      loadNodeMetadata();
    }
  }, [node, loadNodeMetadata]);

  // Validate entire config
  const validateConfig = useCallback(() => {
    if (!node) return { valid: true, errors: [], fieldErrors: {} };
    return validateNodeConfig(node.type, config);
  }, [node, config]);

  // Validate single field on blur
  const handleFieldBlur = useCallback((fieldName) => {
    setTouched(prev => ({ ...prev, [fieldName]: true }));

    if (node) {
      const result = validateField(node.type, fieldName, config[fieldName], config);
      setErrors(prev => {
        if (result.valid) {
          const { [fieldName]: removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, [fieldName]: result.message };
      });
    }
  }, [node, config]);

  // Check if field is required
  const checkFieldRequired = useCallback((fieldName) => {
    if (!node) return false;
    return isFieldRequired(node.type, fieldName, config);
  }, [node, config]);

  // Handle executing upstream nodes - Requirements 2.1, 2.2, 2.3, 2.4
  const handleExecuteUpstream = useCallback(async () => {
    if (!onExecuteUpstream || !node) return;

    setIsExecutingUpstream(true);
    setUpstreamExecutionError(null);

    try {
      await onExecuteUpstream(node.id);
    } catch (err) {
      setUpstreamExecutionError(err.message || 'Failed to execute upstream nodes');
    } finally {
      setIsExecutingUpstream(false);
    }
  }, [onExecuteUpstream, node]);

  // Handle setting mock data - Requirements 3.2, 3.5
  const handleSetMockData = useCallback((mockData) => {
    if (!node || !onMockDataChange) return;

    // Store mock data in node config
    const updatedMockInputs = {
      ...(node.data?.mockInputs || {}),
      // For simplicity, store as a single mock input object
      // In a more complex implementation, this could be keyed by upstream node ID
      _mock: mockData
    };

    const updatedNode = {
      ...node,
      data: {
        ...node.data,
        mockInputs: updatedMockInputs
      }
    };

    if (onSave) {
      onSave(updatedNode);
    }

    if (onMockDataChange) {
      onMockDataChange(node.id, updatedMockInputs);
    }
  }, [node, onSave, onMockDataChange]);

  // Handle clearing mock data - Requirements 3.4
  const handleClearMockData = useCallback(() => {
    if (!node) return;

    const updatedNode = {
      ...node,
      data: {
        ...node.data,
        mockInputs: null
      }
    };

    if (onSave) {
      onSave(updatedNode);
    }

    if (onMockDataChange) {
      onMockDataChange(node.id, null);
    }
  }, [node, onSave, onMockDataChange]);

  // Build upstream data context for expression editor autocomplete
  const buildUpstreamDataContext = useCallback(() => {
    const context = {};

    // Add mock data if available
    if (currentMockData?._mock) {
      context._mock = currentMockData._mock;
      context.$json = currentMockData._mock;
    }

    // Add upstream node data
    for (const upstreamNode of upstreamNodesData) {
      if (upstreamNode.outputData) {
        context[upstreamNode.nodeName] = {
          data: upstreamNode.outputData,
          nodeType: upstreamNode.nodeType
        };

        // Set $json to first upstream node's data if not already set
        if (!context.$json) {
          context.$json = upstreamNode.outputData;
        }
      }
    }

    // Add execution context data
    if (executionContext?.nodeOutputs) {
      for (const [nodeId, output] of Object.entries(executionContext.nodeOutputs)) {
        const nodeName = workflow?.nodes?.find(n => n.id === nodeId)?.data?.name || nodeId;
        if (!context[nodeName]) {
          context[nodeName] = {
            data: output.data,
            nodeType: output.nodeType
          };
        }
      }
    }

    return context;
  }, [currentMockData, upstreamNodesData, executionContext, workflow?.nodes]);

  // Handle field click to copy path expression - Requirements 1.5
  const handleFieldClick = useCallback((fieldPath) => {
    navigator.clipboard.writeText(fieldPath).then(() => {
      // Successfully copied
    }).catch(err => {
      console.error('Failed to copy:', err);
    });
  }, []);

  const createFallbackMetadata = (nodeType) => {
    const schemas = {
      'http-request': {
        method: { type: 'select', label: 'Method', options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], default: 'GET' },
        url: { type: 'string', label: 'URL', required: true, placeholder: 'http://example.com/index.html' },
        authentication: { type: 'select', label: 'Authentication', options: [{ value: 'none', label: 'None' }, { value: 'basic', label: 'Basic Auth' }, { value: 'bearer', label: 'Bearer Token' }], default: 'none' },
        sendQueryParams: { type: 'toggle', label: 'Send Query Parameters', default: false },
        sendHeaders: { type: 'toggle', label: 'Send Headers', default: false },
        sendBody: { type: 'toggle', label: 'Send Body', default: false },
        body: { type: 'textarea', label: 'Body', showIf: { sendBody: true } }
      },
      'google-sheets': {
        credentialId: { type: 'credential', label: 'Credential to connect with', required: true, provider: 'google', scope: 'full' },
        resource: { type: 'select', label: 'Resource', options: [{ value: 'sheet', label: 'Sheet Within Document' }, { value: 'spreadsheet', label: 'Spreadsheet' }], default: 'sheet' },
        operation: { type: 'select', label: 'Operation', options: [{ value: 'read', label: 'Read Rows' }, { value: 'append', label: 'Append Rows' }, { value: 'update', label: 'Update Rows' }, { value: 'clear', label: 'Clear' }, { value: 'create', label: 'Create' }], default: 'read' },
        spreadsheetId: { type: 'string', label: 'Document', required: true, placeholder: 'Enter spreadsheet ID' },
        sheetName: { type: 'string', label: 'Sheet', default: 'Sheet1' },
        range: { type: 'string', label: 'Range', placeholder: 'A1:Z1000', showIf: { operation: ['read', 'update', 'clear'] } }
      },
      'gmail': {
        credentialId: { type: 'credential', label: 'Credential to connect with', required: true, provider: 'google', scope: 'full' },
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'send', label: 'Send Email' },
            { value: 'reply', label: 'Reply to Email' },
            { value: 'list', label: 'List Messages' },
            { value: 'get', label: 'Get Message' },
            { value: 'search', label: 'Search Messages' },
            { value: 'markRead', label: 'Mark as Read' },
            { value: 'markUnread', label: 'Mark as Unread' },
            { value: 'trash', label: 'Trash Message' },
            { value: 'addLabel', label: 'Add Label' },
            { value: 'removeLabel', label: 'Remove Label' },
            { value: 'getLabels', label: 'List Labels' }
          ],
          default: 'send'
        },
        // Send / Reply
        to: { type: 'string', label: 'To', placeholder: 'recipient@example.com', showIf: { operation: 'send' } },
        cc: { type: 'string', label: 'CC', showIf: { operation: 'send' } },
        bcc: { type: 'string', label: 'BCC', showIf: { operation: 'send' } },
        subject: { type: 'string', label: 'Subject', showIf: { operation: 'send' } },
        body: { type: 'textarea', label: 'Body', showIf: { operation: ['send', 'reply'] } },
        bodyType: { type: 'select', label: 'Body Type', options: ['text', 'html'], default: 'text', showIf: { operation: ['send', 'reply'] } },

        // Get / Modify
        messageId: { type: 'string', label: 'Message ID', showIf: { operation: ['get', 'reply', 'markRead', 'markUnread', 'trash', 'addLabel', 'removeLabel'] } },

        // List / Search
        query: { type: 'string', label: 'Search Query', placeholder: 'from:example@gmail.com', showIf: { operation: 'search' } },
        maxResults: { type: 'number', label: 'Max Results', default: 10, showIf: { operation: ['list', 'search'] } },

        // Labels
        labelName: { type: 'string', label: 'Label Name', showIf: { operation: ['addLabel', 'removeLabel'] } }
      },
      'google-drive': {
        credentialId: { type: 'credential', label: 'Credential to connect with', required: true, provider: 'google', scope: 'full' },
        resource: { type: 'select', label: 'Resource', options: [{ value: 'file', label: 'File' }, { value: 'folder', label: 'Folder' }], default: 'file' },
        operation: { type: 'select', label: 'Operation', options: [{ value: 'list', label: 'List' }, { value: 'download', label: 'Download' }, { value: 'upload', label: 'Upload' }, { value: 'delete', label: 'Delete' }], default: 'list' },
        folderId: { type: 'string', label: 'Folder', placeholder: 'root' }
      },
      'google-calendar': {
        credentialId: { type: 'credential', label: 'Credential to connect with', required: true, provider: 'google', scope: 'full' },
        resource: { type: 'select', label: 'Resource', options: [{ value: 'event', label: 'Event' }, { value: 'calendar', label: 'Calendar' }], default: 'event' },
        operation: { type: 'select', label: 'Operation', options: [{ value: 'create', label: 'Create' }, { value: 'get', label: 'Get' }, { value: 'getMany', label: 'Get Many' }, { value: 'delete', label: 'Delete' }], default: 'getMany' },
        calendarId: { type: 'string', label: 'Calendar', default: 'primary' },
        summary: { type: 'string', label: 'Title', showIf: { operation: 'create' } },
        start: { type: 'string', label: 'Start', placeholder: '2024-01-15T09:00:00', showIf: { operation: 'create' } },
        end: { type: 'string', label: 'End', placeholder: '2024-01-15T10:00:00', showIf: { operation: 'create' } }
      },
      'webhook-trigger': {
        webhookUrl: { type: 'webhookUrl', label: 'Webhook URL', description: 'Send requests to this URL to trigger the workflow' },
        path: { type: 'string', label: 'Custom Path', placeholder: '/my-webhook', description: 'Optional custom path suffix' },
        method: { type: 'select', label: 'HTTP Method', options: ['GET', 'POST', 'PUT', 'DELETE'], default: 'POST' },
        authentication: { type: 'select', label: 'Authentication', options: [{ value: 'none', label: 'None' }, { value: 'header', label: 'Header Auth' }, { value: 'basic', label: 'Basic Auth' }], default: 'none' },
        responseMode: { type: 'select', label: 'Response Mode', options: [{ value: 'onReceived', label: 'Respond immediately' }, { value: 'lastNode', label: 'Respond with last node output' }], default: 'onReceived' }
      },
      'manual-trigger': {
        notice: { type: 'info', label: 'When clicking "Test workflow", the execution will start from this node' }
      },
      'schedule-trigger': {
        scheduleMode: { type: 'select', label: 'Schedule Type', options: [{ value: 'simple', label: 'Simple Interval' }, { value: 'cron', label: 'Cron Expression' }], default: 'simple' },
        rule: { type: 'select', label: 'Trigger Interval', options: [{ value: 'seconds', label: 'Seconds' }, { value: 'minutes', label: 'Minutes' }, { value: 'hours', label: 'Hours' }, { value: 'days', label: 'Days' }], default: 'hours', showIf: { scheduleMode: 'simple' } },
        interval: { type: 'number', label: 'Every', default: 1, min: 1, showIf: { scheduleMode: 'simple' } },
        cronExpression: { type: 'cronBuilder', label: 'Schedule', showIf: { scheduleMode: 'cron' } },
        timezone: {
          type: 'select', label: 'Timezone', options: [
            { value: 'UTC', label: 'UTC' },
            { value: 'America/New_York', label: 'Eastern Time (US)' },
            { value: 'America/Chicago', label: 'Central Time (US)' },
            { value: 'America/Denver', label: 'Mountain Time (US)' },
            { value: 'America/Los_Angeles', label: 'Pacific Time (US)' },
            { value: 'Europe/London', label: 'London (UK)' },
            { value: 'Europe/Paris', label: 'Paris (EU)' },
            { value: 'Europe/Berlin', label: 'Berlin (EU)' },
            { value: 'Asia/Tokyo', label: 'Tokyo (Japan)' },
            { value: 'Asia/Shanghai', label: 'Shanghai (China)' },
            { value: 'Asia/Kolkata', label: 'India (IST)' },
            { value: 'Australia/Sydney', label: 'Sydney (AU)' }
          ], default: 'UTC'
        },
        startImmediately: { type: 'toggle', label: 'Run immediately on activation', default: false }
      },
      'if-else': {
        combineOperation: { type: 'select', label: 'Combine', options: [{ value: 'all', label: 'AND' }, { value: 'any', label: 'OR' }], default: 'all' }
      },
      'switch': {
        mode: { type: 'select', label: 'Mode', options: [{ value: 'rules', label: 'Rules' }, { value: 'expression', label: 'Expression' }], default: 'rules' },
        value1: { type: 'string', label: 'Value 1', placeholder: '={{ $json.status }}' }
      },
      'loop': {
        items: { type: 'string', label: 'Items', placeholder: '={{ $json.items }}' }
      },
      'merge': {
        mode: { type: 'select', label: 'Mode', options: [{ value: 'append', label: 'Append' }, { value: 'combine', label: 'Combine' }, { value: 'chooseBranch', label: 'Choose Branch' }], default: 'append' }
      },
      'wait': {
        resume: { type: 'select', label: 'Resume', options: [{ value: 'timeInterval', label: 'After Time Interval' }, { value: 'webhook', label: 'On Webhook Call' }, { value: 'condition', label: 'On Condition' }], default: 'timeInterval' },
        amount: { type: 'number', label: 'Wait Amount', default: 1, showIf: { resume: 'timeInterval' } },
        unit: { type: 'select', label: 'Wait Unit', options: ['seconds', 'minutes', 'hours', 'days'], default: 'hours', showIf: { resume: 'timeInterval' } },
        maxWaitTime: { type: 'number', label: 'Max Wait Time (ms)', default: 300000, min: 1000, description: 'Timeout if condition/webhook is not met', showIf: { resume: ['webhook', 'condition'] } }
      },
      'telegram': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'sendMessage', label: 'Send Message' }, { value: 'editMessage', label: 'Edit Message' }], default: 'sendMessage' },
        chatId: { type: 'string', label: 'Chat ID', required: true },
        text: { type: 'textarea', label: 'Text', showIf: { operation: 'sendMessage' } }
      },
      'whatsapp': {
        credentialId: { type: 'credential', label: 'WhatsApp Credential', required: false, provider: 'whatsapp' },
        operation: { type: 'select', label: 'Operation', options: [{ value: 'send', label: 'Send' }, { value: 'sendTemplate', label: 'Send Template' }], default: 'send' },
        recipientPhoneNumber: { type: 'string', label: 'Recipient Phone', required: true, placeholder: '+1234567890' },
        textBody: { type: 'textarea', label: 'Message', showIf: { operation: 'send' } }
      },
      'email-trigger': {
        mailbox: { type: 'select', label: 'Mailbox', options: ['INBOX', 'SENT', 'DRAFTS'], default: 'INBOX' },
        downloadAttachments: { type: 'toggle', label: 'Download Attachments', default: false }
      },
      // New messaging nodes
      'slack': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'postMessage', label: 'Post Message' }, { value: 'updateMessage', label: 'Update Message' }, { value: 'postToChannel', label: 'Post to Channel' }], default: 'postMessage' },
        webhookUrl: { type: 'password', label: 'Webhook URL', required: true, placeholder: 'https://hooks.slack.com/services/...' },
        channel: { type: 'string', label: 'Channel', placeholder: '#general', showIf: { operation: 'postToChannel' } },
        message: { type: 'textarea', label: 'Message', required: true, placeholder: 'Hello from NodeFlow!' },
        username: { type: 'string', label: 'Username Override', placeholder: 'Bot Name' }
      },
      'discord': {
        webhookUrl: { type: 'password', label: 'Webhook URL', required: true, placeholder: 'https://discord.com/api/webhooks/...' },
        content: { type: 'textarea', label: 'Message Content', required: true, placeholder: 'Hello from NodeFlow!' },
        username: { type: 'string', label: 'Username Override', placeholder: 'Bot Name' },
        embedTitle: { type: 'string', label: 'Embed Title', placeholder: 'Optional embed title' },
        embedDescription: { type: 'textarea', label: 'Embed Description', placeholder: 'Optional embed description' },
        embedColor: { type: 'string', label: 'Embed Color', placeholder: '#5865F2', description: 'Hex color code' }
      },
      // New integration nodes
      'airtable': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'list', label: 'List Records' }, { value: 'get', label: 'Get Record' }, { value: 'create', label: 'Create Record' }, { value: 'update', label: 'Update Record' }, { value: 'delete', label: 'Delete Record' }], default: 'list' },
        apiKey: { type: 'password', label: 'API Key', required: true, placeholder: 'Airtable API key' },
        baseId: { type: 'string', label: 'Base ID', required: true, placeholder: 'appXXXXXXXXXXXXXX' },
        tableName: { type: 'string', label: 'Table Name', required: true, placeholder: 'Table 1' },
        recordId: { type: 'string', label: 'Record ID', showIf: { operation: ['get', 'update', 'delete'] } }
      },
      'notion': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'createPage', label: 'Create Page' }, { value: 'updatePage', label: 'Update Page' }, { value: 'getPage', label: 'Get Page' }, { value: 'queryDatabase', label: 'Query Database' }, { value: 'search', label: 'Search' }], default: 'createPage' },
        apiKey: { type: 'password', label: 'Integration Token', required: true, placeholder: 'Notion integration token' },
        databaseId: { type: 'string', label: 'Database ID', showIf: { operation: 'queryDatabase' } },
        pageId: { type: 'string', label: 'Page ID', showIf: { operation: ['getPage', 'updatePage'] } },
        title: { type: 'string', label: 'Page Title', showIf: { operation: 'createPage' } },
        content: { type: 'textarea', label: 'Page Content', showIf: { operation: ['createPage', 'updatePage'] } }
      },
      'github': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'createIssue', label: 'Create Issue' }, { value: 'createPR', label: 'Create Pull Request' }, { value: 'addComment', label: 'Add Comment' }, { value: 'getRepo', label: 'Get Repository' }, { value: 'listIssues', label: 'List Issues' }], default: 'createIssue' },
        token: { type: 'password', label: 'Personal Access Token', required: true, placeholder: 'GitHub PAT with repo access' },
        owner: { type: 'string', label: 'Repository Owner', required: true, placeholder: 'username or org' },
        repo: { type: 'string', label: 'Repository Name', required: true, placeholder: 'repo-name' },
        title: { type: 'string', label: 'Issue/PR Title', showIf: { operation: ['createIssue', 'createPR'] } },
        body: { type: 'textarea', label: 'Description', showIf: { operation: ['createIssue', 'createPR', 'addComment'] } },
        issueNumber: { type: 'number', label: 'Issue Number', showIf: { operation: 'addComment' } }
      },
      // New processor nodes
      'json-transform': {
        transformType: { type: 'select', label: 'Transform Type', options: [{ value: 'jsonata', label: 'JSONata Expression' }, { value: 'jmespath', label: 'JMESPath Query' }, { value: 'custom', label: 'Custom Transform' }], default: 'jsonata' },
        expression: { type: 'textarea', label: 'Expression', required: true, placeholder: '$.items[*].{name: name, value: price}', description: 'JSONata or JMESPath expression' }
      },
      'code': {
        code: { type: 'code', label: 'JavaScript Code', required: true, placeholder: 'return { result: inputs.value * 2 };', description: 'Return the output data' },
        timeout: { type: 'number', label: 'Timeout (ms)', default: 5000, min: 100, max: 30000 }
      },
      'set': {
        mode: { type: 'select', label: 'Mode', options: [{ value: 'set', label: 'Set Values' }, { value: 'add', label: 'Add Fields' }, { value: 'remove', label: 'Remove Fields' }], default: 'set' },
        fields: { type: 'json', label: 'Fields', placeholder: '{"newField": "value", "count": 42}', description: 'Fields to set/add/remove' }
      },
      'filter': {
        filterType: { type: 'select', label: 'Filter Type', options: [{ value: 'condition', label: 'By Condition' }, { value: 'field', label: 'By Field Value' }], default: 'condition' },
        condition: { type: 'textarea', label: 'Condition', placeholder: 'item.value > 10', showIf: { filterType: 'condition' } },
        field: { type: 'string', label: 'Field Path', placeholder: 'status', showIf: { filterType: 'field' } },
        value: { type: 'string', label: 'Expected Value', showIf: { filterType: 'field' } }
      },
      'split': {
        arrayField: { type: 'string', label: 'Array Field Path', placeholder: 'items or data.list', description: 'Path to array in input data' },
        batchSize: { type: 'number', label: 'Batch Size', default: 1, min: 1, description: 'Process items in batches' }
      },
      'csv-parser': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'parse', label: 'Parse CSV to JSON' }, { value: 'stringify', label: 'JSON to CSV' }], default: 'parse' },
        data: { type: 'string', label: 'Data', required: true, placeholder: 'CSV String or JSON Array' },
        delimiter: { type: 'string', label: 'Delimiter', default: ',', placeholder: ',' },
        hasHeader: { type: 'toggle', label: 'Has Header Row', default: true }
      },
      'date-time': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'format', label: 'Format Date' }, { value: 'add', label: 'Add Time' }, { value: 'subtract', label: 'Subtract Time' }, { value: 'diff', label: 'Date Difference' }], default: 'format' },
        date: { type: 'string', label: 'Date', required: true, placeholder: '2023-01-01 or now' },
        format: { type: 'string', label: 'Format', default: 'YYYY-MM-DD HH:mm:ss', showIf: { operation: 'format' } },
        amount: { type: 'number', label: 'Amount', default: 1, showIf: { operation: ['add', 'subtract'] } },
        unit: { type: 'select', label: 'Unit', options: ['seconds', 'minutes', 'hours', 'days', 'months', 'years'], default: 'days', showIf: { operation: ['add', 'subtract', 'diff'] } },
        date2: { type: 'string', label: 'Second Date', showIf: { operation: 'diff' } }
      },
      'text-transform': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'upper', label: 'To Uppercase' }, { value: 'lower', label: 'To Lowercase' }, { value: 'trim', label: 'Trim Whitespace' }, { value: 'split', label: 'Split String' }, { value: 'join', label: 'Join Array' }, { value: 'replace', label: 'Replace Text' }], default: 'upper' },
        text: { type: 'string', label: 'Input Text/Array', required: true },
        separator: { type: 'string', label: 'Separator', default: ',', showIf: { operation: ['split', 'join'] } },
        searchValue: { type: 'string', label: 'Find', showIf: { operation: 'replace' } },
        replaceValue: { type: 'string', label: 'Replace With', showIf: { operation: 'replace' } }
      },
      'xml-parser': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'toJson', label: 'XML to JSON' }, { value: 'toXml', label: 'JSON to XML' }], default: 'toJson' },
        data: { type: 'string', label: 'Input Data', required: true, placeholder: '<root>...</root>' }
      },
      'aggregate': {
        operation: { type: 'select', label: 'Operation', options: [{ value: 'sum', label: 'Sum' }, { value: 'average', label: 'Average' }, { value: 'count', label: 'Count' }, { value: 'min', label: 'Minimum' }, { value: 'max', label: 'Maximum' }, { value: 'collect', label: 'Collect All' }], default: 'collect' },
        field: { type: 'string', label: 'Field to Aggregate', placeholder: 'value', showIf: { operation: ['sum', 'average', 'min', 'max'] } },
        groupBy: { type: 'string', label: 'Group By Field', placeholder: 'category', description: 'Optional field to group by' }
      },
      'postgres': {
        connectionString: { type: 'password', label: 'Connection String', required: true, placeholder: 'postgresql://user:pass@host:5432/db' },
        operation: { type: 'select', label: 'Operation', options: [{ value: 'executeQuery', label: 'Execute Query' }], default: 'executeQuery' },
        query: { type: 'code', label: 'SQL Query', required: true, placeholder: 'SELECT * FROM users' },
        parameters: { type: 'json', label: 'Parameters (JSON Array)', placeholder: '[1, "test"]' }
      },
      'aws-s3': {
        accessKeyId: { type: 'password', label: 'Access Key ID', required: true },
        secretAccessKey: { type: 'password', label: 'Secret Access Key', required: true },
        region: { type: 'select', label: 'Region', options: ['us-east-1', 'us-west-1', 'eu-west-1', 'ap-south-1'], default: 'us-east-1' },
        bucket: { type: 'string', label: 'Bucket Name', required: true },
        operation: { type: 'select', label: 'Operation', options: [{ value: 'listObjects', label: 'List Objects' }, { value: 'getObject', label: 'Download File' }, { value: 'putObject', label: 'Upload File' }, { value: 'deleteObject', label: 'Delete File' }], default: 'listObjects' },
        key: { type: 'string', label: 'File Key', showIf: { operation: ['getObject', 'putObject', 'deleteObject'] } }
      }
    };
    return { name: nodeType.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), configSchema: schemas[nodeType] || {} };
  };

  const handleConfigChange = (field, value) => {
    const newConfig = { ...config, [field]: value };
    setConfig(newConfig);

    // Validate field if it was touched
    if (touched[field]) {
      const result = validateField(node.type, field, value, newConfig);
      setErrors(prev => {
        if (result.valid) {
          const { [field]: removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, [field]: result.message };
      });
    }

    if (onSave) {
      console.log('[NodeConfigPanel] onSave called with code:', newConfig.code ? newConfig.code.substring(0, 30) + '...' : 'no-code');
      onSave({ ...node, data: { ...node.data, config: newConfig } });
    }
  };

  const handleExecuteStep = async () => {
    // Validate before executing
    const validation = validateConfig();
    if (!validation.valid) {
      setErrors(validation.fieldErrors);
      setShowValidationSummary(true);
      // Mark all fields as touched
      const allTouched = {};
      Object.keys(validation.fieldErrors).forEach(field => {
        allTouched[field] = true;
      });
      setTouched(prev => ({ ...prev, ...allTouched }));
      return;
    }

    setIsExecuting(true);
    setOutputData(null);
    setShowValidationSummary(false);

    try {
      if (onExecute) {
        const result = await onExecute(node);
        setOutputData(result);
      }
    } catch (err) {
      setOutputData({ error: err.message });
    } finally {
      setIsExecuting(false);
    }
  };

  const checkShowCondition = (showIf, currentConfig) => {
    if (!showIf) return true;

    // Handle multiple operation fields (e.g., trackOperation, playerOperation)
    // If a field ends with 'Operation', only check it if the corresponding resource is selected
    const operationFields = Object.keys(showIf).filter(key => key.endsWith('Operation'));
    const hasMultipleOperations = operationFields.length > 1;

    for (const [field, expectedValue] of Object.entries(showIf)) {
      // Get actual value or default to the schema's default value for this field
      // We don't have direct access to the full schema here, but we can check if it's undefined
      // and if the expected value includes undefined or if we should just compare undefined.
      // A better approach is to let the calling render field provide the effective config.
      const actualValue = currentConfig[field];

      // Special handling for operation fields when multiple exist
      if (hasMultipleOperations && field.endsWith('Operation')) {
        // Extract resource name from operation field (e.g., 'trackOperation' -> 'track')
        const resourceName = field.replace('Operation', '');
        const currentResource = currentConfig.resource;

        // Only check this operation field if it matches the current resource
        if (currentResource !== resourceName) {
          continue; // Skip this condition
        }
      }

      // Standard condition checking
      if (Array.isArray(expectedValue)) {
        if (!expectedValue.includes(actualValue)) return false;
      } else if (typeof expectedValue === 'boolean') {
        if (Boolean(actualValue) !== expectedValue) return false;
      } else {
        if (actualValue !== expectedValue) return false;
      }
    }
    return true;
  };

  const renderField = (fieldName, fieldConfig) => {
    // Provide effective config with defaults applied for showIf validation
    const effectiveConfig = { ...config };
    if (Object.keys(effectiveConfig).length === 0 && nodeMetadata?.configSchema) {
      // If config is empty, apply all defaults from schema
      Object.entries(nodeMetadata.configSchema).forEach(([k, v]) => {
        if (effectiveConfig[k] === undefined && v.default !== undefined) {
          effectiveConfig[k] = v.default;
        }
      });
    } else if (nodeMetadata?.configSchema) {
      Object.entries(nodeMetadata.configSchema).forEach(([k, v]) => {
        if (effectiveConfig[k] === undefined && v.default !== undefined) {
          effectiveConfig[k] = v.default;
        }
      });
    }

    if (!checkShowCondition(fieldConfig.showIf, effectiveConfig)) return null;
    const value = config[fieldName] ?? fieldConfig.default ?? '';
    const fieldError = touched[fieldName] ? errors[fieldName] : null;
    const isRequired = checkFieldRequired(fieldName) || fieldConfig.required;
    const hasError = !!fieldError;
    const isValid = touched[fieldName] && !hasError && value;

    const isFilterCondition = node?.type === 'filter' && fieldName === 'condition';
    const isCodeNodeMainCodeField = node?.type === 'code' && fieldName === 'code';

    // Dynamic input classes based on validation state
    const getInputClasses = (baseClasses = '') => {
      if (hasError) {
        return `${baseClasses} bg-red-50 border-2 border-red-300 focus:border-red-500 focus:ring-2 focus:ring-red-500/20`;
      }
      if (isValid) {
        return `${baseClasses} bg-green-50 border border-green-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/20`;
      }
      return `${baseClasses} bg-slate-50 border border-slate-200 hover:border-indigo-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20`;
    };

    return (
      <div key={fieldName} className="mb-4">
        {fieldConfig.type !== 'toggle' && fieldConfig.type !== 'info' && (
          <label className="block text-sm font-medium text-slate-600 mb-2">
            {fieldConfig.label}
            {isRequired && <span className="text-red-500 ml-0.5">*</span>}
            {isValid && <CheckCircle className="inline w-3.5 h-3.5 text-green-500 ml-1.5" />}
          </label>
        )}

        {fieldConfig.type === 'credential' && (
          <CredentialSelector
            provider={fieldConfig.provider || fieldConfig.credentialType}
            value={value}
            onChange={(v) => handleConfigChange(fieldName, v)}
            required={isRequired}
            scope={fieldConfig.scope}
          />
        )}

        {fieldConfig.type === 'select' && (
          <div className="relative">
            <select
              value={value}
              onChange={(e) => handleConfigChange(fieldName, e.target.value)}
              onBlur={() => handleFieldBlur(fieldName)}
              className={`w-full px-3 py-2.5 rounded-lg text-sm appearance-none cursor-pointer outline-none transition-all ${getInputClasses()}`}
            >
              {fieldConfig.options?.map((opt) => (
                <option key={typeof opt === 'string' ? opt : opt.value} value={typeof opt === 'string' ? opt : opt.value}>
                  {typeof opt === 'string' ? opt : opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>
        )}

        {fieldConfig.type === 'string' && !fieldConfig.noExpression && (
          <ExpressionEditor
            value={value}
            onChange={(v) => handleConfigChange(fieldName, v)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            upstreamData={buildUpstreamDataContext()}
            nodeNames={upstreamNodesData.map(n => n.nodeName)}
            showPreview={true}
          />
        )}

        {fieldConfig.type === 'string' && fieldConfig.noExpression && (
          <input
            type="text"
            value={value}
            onChange={(e) => handleConfigChange(fieldName, e.target.value)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            className={`w-full px-3 py-2.5 rounded-lg text-sm outline-none transition-all ${getInputClasses()}`}
          />
        )}

        {fieldConfig.type === 'password' && (
          <div className="relative">
            <input
              type={showPasswords[fieldName] ? 'text' : 'password'}
              value={value}
              onChange={(e) => handleConfigChange(fieldName, e.target.value)}
              onBlur={() => handleFieldBlur(fieldName)}
              className={`w-full px-3 py-2.5 pr-10 rounded-lg text-sm outline-none transition-all ${getInputClasses()}`}
            />
            <button type="button" onClick={() => setShowPasswords(p => ({ ...p, [fieldName]: !p[fieldName] }))} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-500 transition-colors">
              {showPasswords[fieldName] ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        )}

        {fieldConfig.type === 'number' && (
          <input
            type="number"
            value={value}
            onChange={(e) => handleConfigChange(fieldName, Number(e.target.value))}
            onBlur={() => handleFieldBlur(fieldName)}
            className={`w-full px-3 py-2.5 rounded-lg text-sm outline-none transition-all ${getInputClasses()}`}
          />
        )}

        {/* Expression field - always shows expression editor */}
        {fieldConfig.type === 'expression' && (
          <ExpressionEditor
            value={value}
            onChange={(v) => handleConfigChange(fieldName, v)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder || 'Enter expression...'}
            upstreamData={buildUpstreamDataContext()}
            nodeNames={upstreamNodesData.map(n => n.nodeName)}
            multiline={fieldConfig.multiline}
            showPreview={true}
          />
        )}

        {isFilterCondition && (
          <textarea
            value={value}
            onChange={(e) => handleConfigChange(fieldName, e.target.value)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            rows={3}
            className={`w-full px-3 py-2.5 rounded-lg text-sm resize-none outline-none transition-all ${getInputClasses()}`}
          />
        )}

        {fieldConfig.type === 'textarea' && !fieldConfig.noExpression && !isFilterCondition && (
          <ExpressionEditor
            value={value}
            onChange={(v) => handleConfigChange(fieldName, v)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            upstreamData={buildUpstreamDataContext()}
            nodeNames={upstreamNodesData.map(n => n.nodeName)}
            multiline={true}
            showPreview={true}
          />
        )}

        {fieldConfig.type === 'textarea' && fieldConfig.noExpression && !isFilterCondition && (
          <textarea
            value={value}
            onChange={(e) => handleConfigChange(fieldName, e.target.value)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            rows={3}
            className={`w-full px-3 py-2.5 rounded-lg text-sm resize-none outline-none transition-all ${getInputClasses()}`}
          />
        )}

        {/* Code editor field with expression support */}
        {fieldConfig.type === 'code' && (
          <ExpressionEditor
            value={value}
            onChange={(v) => handleConfigChange(fieldName, v)}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            upstreamData={buildUpstreamDataContext()}
            nodeNames={upstreamNodesData.map(n => n.nodeName)}
            multiline={true}
            showPreview={!isCodeNodeMainCodeField}
            allowExpressionToggle={!isCodeNodeMainCodeField}
            className="font-mono"
          />
        )}

        {/* JSON field */}
        {fieldConfig.type === 'json' && (
          <textarea
            value={typeof value === 'object' ? JSON.stringify(value, null, 2) : value}
            onChange={(e) => {
              try {
                const parsed = JSON.parse(e.target.value);
                handleConfigChange(fieldName, parsed);
              } catch {
                handleConfigChange(fieldName, e.target.value);
              }
            }}
            onBlur={() => handleFieldBlur(fieldName)}
            placeholder={fieldConfig.placeholder}
            rows={4}
            className={`w-full px-3 py-2.5 rounded-lg text-sm font-mono resize-y outline-none transition-all ${getInputClasses()}`}
          />
        )}

        {/* Key-Value pairs field */}
        {fieldConfig.type === 'keyvalue' && (
          <div className="space-y-2">
            {(Array.isArray(value) ? value : []).map((item, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={item.key || ''}
                  onChange={(e) => {
                    const newValue = [...(Array.isArray(value) ? value : [])];
                    newValue[idx] = { ...newValue[idx], key: e.target.value };
                    handleConfigChange(fieldName, newValue);
                  }}
                  placeholder="Key"
                  className="flex-1 px-2 py-1.5 rounded text-sm bg-slate-50 border border-slate-200"
                />
                <input
                  type="text"
                  value={item.value || ''}
                  onChange={(e) => {
                    const newValue = [...(Array.isArray(value) ? value : [])];
                    newValue[idx] = { ...newValue[idx], value: e.target.value };
                    handleConfigChange(fieldName, newValue);
                  }}
                  placeholder="Value"
                  className="flex-1 px-2 py-1.5 rounded text-sm bg-slate-50 border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    const newValue = (Array.isArray(value) ? value : []).filter((_, i) => i !== idx);
                    handleConfigChange(fieldName, newValue);
                  }}
                  className="px-2 text-red-500 hover:text-red-700"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const newValue = [...(Array.isArray(value) ? value : []), { key: '', value: '' }];
                handleConfigChange(fieldName, newValue);
              }}
              className="text-sm text-indigo-600 hover:text-indigo-800"
            >
              + Add {fieldConfig.label || 'Item'}
            </button>
          </div>
        )}

        {/* Conditions field for IF/Else */}
        {fieldConfig.type === 'conditions' && (
          <div className="space-y-2">
            {(Array.isArray(value) ? value : []).map((condition, idx) => (
              <div key={idx} className="flex gap-2 items-center p-2 bg-slate-50 rounded-lg">
                <input
                  type="text"
                  value={condition.field || ''}
                  onChange={(e) => {
                    const newValue = [...(Array.isArray(value) ? value : [])];
                    newValue[idx] = { ...newValue[idx], field: e.target.value };
                    handleConfigChange(fieldName, newValue);
                  }}
                  placeholder="Field"
                  className="flex-1 px-2 py-1.5 rounded text-sm bg-white border border-slate-200"
                />
                <select
                  value={condition.operator || 'equals'}
                  onChange={(e) => {
                    const newValue = [...(Array.isArray(value) ? value : [])];
                    newValue[idx] = { ...newValue[idx], operator: e.target.value };
                    handleConfigChange(fieldName, newValue);
                  }}
                  className="px-2 py-1.5 rounded text-sm bg-white border border-slate-200"
                >
                  <option value="equals">equals</option>
                  <option value="notEquals">not equals</option>
                  <option value="contains">contains</option>
                  <option value="greaterThan">greater than</option>
                  <option value="lessThan">less than</option>
                  <option value="isEmpty">is empty</option>
                  <option value="isNotEmpty">is not empty</option>
                </select>
                <input
                  type="text"
                  value={condition.value || ''}
                  onChange={(e) => {
                    const newValue = [...(Array.isArray(value) ? value : [])];
                    newValue[idx] = { ...newValue[idx], value: e.target.value };
                    handleConfigChange(fieldName, newValue);
                  }}
                  placeholder="Value"
                  className="flex-1 px-2 py-1.5 rounded text-sm bg-white border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    const newValue = (Array.isArray(value) ? value : []).filter((_, i) => i !== idx);
                    handleConfigChange(fieldName, newValue);
                  }}
                  className="px-2 text-red-500 hover:text-red-700"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const newValue = [...(Array.isArray(value) ? value : []), { field: '', operator: 'equals', value: '' }];
                handleConfigChange(fieldName, newValue);
              }}
              className="text-sm text-indigo-600 hover:text-indigo-800"
            >
              + Add Condition
            </button>
          </div>
        )}

        {/* Show field error */}
        {fieldError && <FieldError error={fieldError} />}

        {fieldConfig.type === 'toggle' && (
          <div className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded-lg">
            <span className="text-sm text-slate-700">{fieldConfig.label}</span>
            <button type="button" onClick={() => handleConfigChange(fieldName, !value)} className={`relative w-11 h-6 rounded-full transition-all duration-200 ${value ? 'bg-gradient-to-r from-indigo-500 to-violet-500' : 'bg-slate-300'}`}>
              <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow-md transition-transform duration-200 ${value ? 'translate-x-5' : ''}`} />
            </button>
          </div>
        )}

        {/* Multiselect field */}
        {fieldConfig.type === 'multiselect' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {fieldConfig.options?.map((opt) => {
                const optValue = typeof opt === 'string' ? opt : opt.value;
                const optLabel = typeof opt === 'string' ? opt : opt.label;
                const isSelected = Array.isArray(value) && value.includes(optValue);
                return (
                  <button
                    key={optValue}
                    type="button"
                    onClick={() => {
                      const currentValues = Array.isArray(value) ? value : [];
                      const newValues = isSelected
                        ? currentValues.filter(v => v !== optValue)
                        : [...currentValues, optValue];
                      handleConfigChange(fieldName, newValues);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all ${isSelected
                      ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-200 hover:border-indigo-300'
                      }`}
                  >
                    {optLabel}
                  </button>
                );
              })}
            </div>
            {fieldConfig.description && (
              <p className="text-xs text-slate-400">{fieldConfig.description}</p>
            )}
          </div>
        )}

        {/* Object field (collapsible section with nested properties) */}
        {fieldConfig.type === 'object' && fieldConfig.properties && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setCollapsedSections(prev => ({ ...prev, [fieldName]: !prev[fieldName] }))}
              className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 transition-colors"
            >
              <span className="text-sm font-medium text-slate-700">{fieldConfig.label}</span>
              {collapsedSections[fieldName] ? (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {!collapsedSections[fieldName] && (
              <div className="p-3 space-y-3 bg-white border-t border-slate-200">
                {Object.entries(fieldConfig.properties).map(([propName, propConfig]) => {
                  const propValue = config[fieldName]?.[propName] ?? propConfig.default ?? '';

                  // Check showIf condition for nested properties
                  if (propConfig.showIf) {
                    const parentConfig = { ...(config[fieldName] || {}) };
                    // Apply defaults for nested properties if undefined
                    Object.entries(fieldConfig.properties).forEach(([k, v]) => {
                      if (parentConfig[k] === undefined && v.default !== undefined) {
                        parentConfig[k] = v.default;
                      }
                    });

                    if (!checkShowCondition(propConfig.showIf, parentConfig)) return null;
                  }

                  return (
                    <div key={propName}>
                      {propConfig.type !== 'toggle' && (
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                          {propConfig.label}
                        </label>
                      )}

                      {propConfig.type === 'toggle' && (
                        <div className="flex items-center justify-between py-1.5">
                          <div>
                            <span className="text-sm text-slate-700">{propConfig.label}</span>
                            {propConfig.description && (
                              <p className="text-xs text-slate-400 mt-0.5">{propConfig.description}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const newObjectValue = { ...(config[fieldName] || {}), [propName]: !propValue };
                              handleConfigChange(fieldName, newObjectValue);
                            }}
                            className={`relative w-10 h-5 rounded-full transition-all duration-200 ${propValue ? 'bg-gradient-to-r from-indigo-500 to-violet-500' : 'bg-slate-300'}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow-md transition-transform duration-200 ${propValue ? 'translate-x-5' : ''}`} />
                          </button>
                        </div>
                      )}

                      {propConfig.type === 'number' && (
                        <div>
                          <input
                            type="number"
                            value={propValue}
                            min={propConfig.min}
                            max={propConfig.max}
                            onChange={(e) => {
                              const newObjectValue = { ...(config[fieldName] || {}), [propName]: Number(e.target.value) };
                              handleConfigChange(fieldName, newObjectValue);
                            }}
                            className="w-full px-2.5 py-1.5 rounded text-sm bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 outline-none transition-all"
                          />
                          {propConfig.description && (
                            <p className="text-xs text-slate-400 mt-1">{propConfig.description}</p>
                          )}
                        </div>
                      )}

                      {propConfig.type === 'string' && (
                        <div>
                          <input
                            type="text"
                            value={propValue}
                            placeholder={propConfig.placeholder}
                            onChange={(e) => {
                              const newObjectValue = { ...(config[fieldName] || {}), [propName]: e.target.value };
                              handleConfigChange(fieldName, newObjectValue);
                            }}
                            className="w-full px-2.5 py-1.5 rounded text-sm bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 outline-none transition-all"
                          />
                          {propConfig.description && (
                            <p className="text-xs text-slate-400 mt-1">{propConfig.description}</p>
                          )}
                        </div>
                      )}

                      {propConfig.type === 'code' && (
                        <div>
                          <textarea
                            value={propValue}
                            placeholder={propConfig.placeholder}
                            onChange={(e) => {
                              const newObjectValue = { ...(config[fieldName] || {}), [propName]: e.target.value };
                              handleConfigChange(fieldName, newObjectValue);
                            }}
                            rows={3}
                            className="w-full px-2.5 py-1.5 rounded text-sm font-mono bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 outline-none transition-all resize-y"
                          />
                          {propConfig.description && (
                            <p className="text-xs text-slate-400 mt-1">{propConfig.description}</p>
                          )}
                        </div>
                      )}

                      {propConfig.type === 'multiselect' && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-1.5">
                            {propConfig.options?.map((opt) => {
                              const optValue = typeof opt === 'string' ? opt : opt.value;
                              const optLabel = typeof opt === 'string' ? opt : opt.label;
                              const currentValues = Array.isArray(propValue) ? propValue : [];
                              const isSelected = currentValues.includes(optValue);
                              return (
                                <button
                                  key={optValue}
                                  type="button"
                                  onClick={() => {
                                    const newValues = isSelected
                                      ? currentValues.filter(v => v !== optValue)
                                      : [...currentValues, optValue];
                                    const newObjectValue = { ...(config[fieldName] || {}), [propName]: newValues };
                                    handleConfigChange(fieldName, newObjectValue);
                                  }}
                                  className={`px-2 py-1 text-xs font-medium rounded transition-all ${isSelected
                                    ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200 hover:border-indigo-300'
                                    }`}
                                >
                                  {optLabel}
                                </button>
                              );
                            })}
                          </div>
                          {propConfig.description && (
                            <p className="text-xs text-slate-400">{propConfig.description}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {fieldConfig.type === 'info' && (
          <div className="flex items-start gap-2 p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-sm text-indigo-700">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>{fieldConfig.label}</span>
          </div>
        )}

        {/* Cron Builder for schedule triggers */}
        {fieldConfig.type === 'cronBuilder' && (
          <Suspense fallback={<div className="p-4 text-center text-slate-400 text-sm">Loading scheduler...</div>}>
            <CronBuilder
              value={value || '0 * * * *'}
              onChange={(newCron) => handleConfigChange(fieldName, newCron)}
              showPreview={true}
            />
          </Suspense>
        )}

        {/* Webhook URL display for webhook triggers */}
        {fieldConfig.type === 'webhookUrl' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-lg">
              <Link className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <code className="flex-1 text-xs text-emerald-700 font-mono break-all">
                {`${process.env.REACT_APP_API_URL || 'http://localhost:4000'}/api/webhook/${config.webhookId || node?.id || 'save-workflow-first'}`}
              </code>
              <button
                type="button"
                onClick={() => {
                  const url = `${process.env.REACT_APP_API_URL || 'http://localhost:4000'}/api/webhook/${config.webhookId || node?.id || 'save-workflow-first'}`;
                  navigator.clipboard.writeText(url);
                  // Show toast notification
                  const toast = document.createElement('div');
                  toast.className = 'fixed bottom-4 right-4 bg-emerald-600 text-white px-4 py-2 rounded-lg shadow-lg z-50';
                  toast.textContent = 'Webhook URL copied!';
                  document.body.appendChild(toast);
                  setTimeout(() => toast.remove(), 2000);
                }}
                className="p-1.5 hover:bg-emerald-100 rounded transition-colors"
                title="Copy URL"
              >
                <Copy className="w-4 h-4 text-emerald-600" />
              </button>
            </div>
            {fieldConfig.description && (
              <p className="text-xs text-slate-500">{fieldConfig.description}</p>
            )}
            <div className="flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-amber-700">
                {config.webhookId
                  ? 'This webhook is active. Send HTTP requests to the URL above to trigger the workflow.'
                  : 'Save the workflow first to generate and activate this webhook URL.'}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (!node) return null;

  const hasCredentialError = nodeMetadata?.configSchema?.credentialId && !config.credentialId;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
      {/* Three-panel layout */}
      <div className="relative flex h-[600px] max-h-[90vh] w-[1100px] max-w-[95vw] bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">

        {/* INPUT Panel - Requirements 1.1, 1.2, 6.1 */}
        <div className="w-[250px] bg-gradient-to-b from-slate-50 to-slate-100 border-r border-slate-200 flex flex-col">
          <InputDataPanel
            nodeId={node.id}
            nodeType={node.type}
            nodeName={node.data?.name || nodeMetadata?.name || node.type}
            upstreamNodes={upstreamNodesData}
            mockData={currentMockData}
            isLoading={isExecutingUpstream}
            executionError={upstreamExecutionError}
            onExecutePrevious={handleExecuteUpstream}
            onSetMockData={handleSetMockData}
            onClearMockData={handleClearMockData}
            onFieldClick={handleFieldClick}
            lastUpdated={executionContext?.lastUpdated}
          />
        </div>

        {/* CENTER Config Panel */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-white to-slate-50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/25">
                <span className="text-lg">{node.type.includes('google') ? '🔵' : node.type.includes('trigger') ? '⚡' : '⚙️'}</span>
              </div>
              <div>
                <div className="flex items-center gap-2 group">
                  <input
                    type="text"
                    value={node.data?.name || nodeMetadata?.name || node.type}
                    onChange={(e) => {
                      if (onSave) {
                        onSave({ ...node, data: { ...node.data, name: e.target.value } });
                      }
                    }}
                    className="font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none transition-colors px-1 -mx-1"
                    placeholder="Enter node name..."
                  />
                  <Pencil className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <p className="text-xs text-slate-400">{node.type}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Validation Status */}
              <ValidationStatus
                isValid={Object.keys(errors).length === 0}
                isValidating={false}
                errorCount={Object.keys(errors).length}
              />

              <button
                onClick={handleExecuteStep}
                disabled={isExecuting}
                className={`flex items-center gap-2 px-4 py-2 text-white text-sm font-medium rounded-xl transition-all shadow-lg disabled:opacity-50 ${Object.keys(errors).length > 0
                  ? 'bg-gradient-to-r from-gray-400 to-gray-500 shadow-gray-500/25'
                  : 'bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 shadow-indigo-500/25'
                  }`}
              >
                {isExecuting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Run Step
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-200 bg-white px-4">
            <button onClick={() => setActiveTab('parameters')} className={`px-4 py-3 text-sm font-medium transition-all relative ${activeTab === 'parameters' ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}>
              Parameters
              {activeTab === 'parameters' && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full" />}
            </button>
            <button onClick={() => setActiveTab('settings')} className={`px-4 py-3 text-sm font-medium transition-all relative ${activeTab === 'settings' ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}>
              Settings
              {activeTab === 'settings' && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full" />}
            </button>
            <button type="button" className="flex items-center gap-1 px-4 py-3 text-sm text-slate-400 hover:text-indigo-500 ml-auto transition-colors">
              Docs <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 bg-gradient-to-b from-white to-slate-50/50">
            {/* Validation Summary */}
            {showValidationSummary && Object.keys(errors).length > 0 && (
              <ValidationSummary
                errors={errors}
                onDismiss={() => setShowValidationSummary(false)}
              />
            )}

            {/* Loading State */}
            {activeTab === 'parameters' && isLoadingMetadata && (
              <ConfigPanelSkeleton />
            )}

            {/* Empty Config State */}
            {activeTab === 'parameters' && !isLoadingMetadata && nodeMetadata?.configSchema && Object.keys(nodeMetadata.configSchema).length === 0 && (
              <EmptyConfigState nodeType={node?.type} />
            )}

            {activeTab === 'parameters' && !isLoadingMetadata && nodeMetadata?.configSchema && Object.keys(nodeMetadata.configSchema).length > 0 && (
              <div className="space-y-5">
                {/* If the schema defines groups, render grouped sections; otherwise fall back to flat rendering */}
                {Array.isArray(nodeMetadata.groups) && nodeMetadata.groups.length > 0 ? (
                  <>
                    {nodeMetadata.groups.map((group) => {
                      const groupFields = Object.entries(nodeMetadata.configSchema).filter(([, fieldConfig]) => fieldConfig.group === group.id);
                      if (groupFields.length === 0) return null;
                      return (
                        <div key={group.id} className="border border-slate-200 rounded-xl bg-white/70 shadow-sm">
                          <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
                            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                              {group.label || group.id}
                            </h3>
                            {group.description && (
                              <span className="text-[11px] text-slate-400">{group.description}</span>
                            )}
                          </div>
                          <div className="px-3 pt-3 pb-2">
                            {groupFields.map(([fieldName, fieldConfig]) => renderField(fieldName, fieldConfig))}
                          </div>
                        </div>
                      );
                    })}
                    {/* Render any fields without a group at the end */}
                    {Object.entries(nodeMetadata.configSchema)
                      .filter(([, fieldConfig]) => !fieldConfig.group)
                      .length > 0 && (
                        <div className="border border-slate-200 rounded-xl bg-white/70 shadow-sm">
                          <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/80">
                            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Other Parameters</h3>
                          </div>
                          <div className="px-3 pt-3 pb-2">
                            {Object.entries(nodeMetadata.configSchema)
                              .filter(([, fieldConfig]) => !fieldConfig.group)
                              .map(([fieldName, fieldConfig]) => renderField(fieldName, fieldConfig))}
                          </div>
                        </div>
                      )}
                  </>
                ) : (
                  // Legacy schemas without groups: flat render
                  <div className="space-y-4">
                    {Object.entries(nodeMetadata.configSchema).map(([k, v]) => renderField(k, v))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-5">
                {/* Settings Header with Menu */}
                <div className="flex items-center justify-between -mt-2 mb-3">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Node Settings</h3>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowSettingsMenu(!showSettingsMenu)}
                      className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <MoreVertical className="w-4 h-4 text-slate-400" />
                    </button>
                    {showSettingsMenu && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setShowSettingsMenu(false)}
                        />
                        <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-20">
                          <button
                            type="button"
                            onClick={() => {
                              // Reset all settings to default
                              onSave?.({ ...node, data: { ...node.data, settings: {} } });
                              setShowSettingsMenu(false);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            Reset to Defaults
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              // Copy settings as JSON
                              navigator.clipboard.writeText(JSON.stringify(node.data?.settings || {}, null, 2));
                              setShowSettingsMenu(false);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            Copy Settings JSON
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Always Output Data */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-slate-600">Always Output Data</label>
                    <button className="text-slate-400 hover:text-slate-600 transition-colors" title="When enabled, this node will always output data even if it fails">
                      <AlertCircle className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSave?.({ ...node, data: { ...node.data, settings: { ...node.data?.settings, alwaysOutputData: !node.data?.settings?.alwaysOutputData } } })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${node.data?.settings?.alwaysOutputData ? 'bg-indigo-500' : 'bg-slate-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${node.data?.settings?.alwaysOutputData ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                {/* Execute Once */}
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600">Execute Once</label>
                  <button
                    type="button"
                    onClick={() => onSave?.({ ...node, data: { ...node.data, settings: { ...node.data?.settings, executeOnce: !node.data?.settings?.executeOnce } } })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${node.data?.settings?.executeOnce ? 'bg-indigo-500' : 'bg-slate-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${node.data?.settings?.executeOnce ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                {/* Retry On Fail */}
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600">Retry On Fail</label>
                  <button
                    type="button"
                    onClick={() => onSave?.({ ...node, data: { ...node.data, settings: { ...node.data?.settings, retryOnFail: !node.data?.settings?.retryOnFail } } })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${node.data?.settings?.retryOnFail ? 'bg-indigo-500' : 'bg-slate-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${node.data?.settings?.retryOnFail ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                {/* On Error */}
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">On Error</label>
                  <div className="relative">
                    <select
                      value={node.data?.settings?.onError || 'stopWorkflow'}
                      onChange={(e) => onSave?.({ ...node, data: { ...node.data, settings: { ...node.data?.settings, onError: e.target.value } } })}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm appearance-none cursor-pointer outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                    >
                      <option value="stopWorkflow">Stop Workflow</option>
                      <option value="continueRegularOutput">Continue with Regular Output</option>
                      <option value="continueErrorOutput">Continue with Error Output</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">Notes</label>
                  <textarea
                    value={node.data?.notes || ''}
                    onChange={(e) => onSave?.({ ...node, data: { ...node.data, notes: e.target.value } })}
                    placeholder="Add notes about this node..."
                    rows={4}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm resize-none outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  />
                </div>

                {/* Display Note in Flow */}
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600">Display Note in Flow?</label>
                  <button
                    type="button"
                    onClick={() => onSave?.({ ...node, data: { ...node.data, settings: { ...node.data?.settings, displayNote: !node.data?.settings?.displayNote } } })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${node.data?.settings?.displayNote ? 'bg-indigo-500' : 'bg-slate-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${node.data?.settings?.displayNote ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Error Banner */}
          {hasCredentialError && (
            <div className="mx-4 mb-4 flex items-start gap-3 p-4 bg-gradient-to-r from-rose-50 to-red-50 border border-rose-200 rounded-xl">
              <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-4 h-4 text-rose-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-rose-800">Missing credentials</p>
                <p className="text-sm text-rose-600">Please connect an account to use this node</p>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/80 text-xs text-slate-400">
            💡 View raw requests in your browser's developer console
          </div>
        </div>

        {/* OUTPUT Panel */}
        <div className="w-[280px] bg-gradient-to-b from-slate-50 to-slate-100 border-l border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-white/80 backdrop-blur-sm flex items-center justify-between">
            <h3 className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Output</h3>
            <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
          <div className="flex-1 overflow-auto p-3">
            {outputData ? (
              <DataViewer
                data={outputData}
                maxHeight={450}
                searchable={true}
                showHeader={true}
                showStats={true}
                rootPrefix="$json"
                emptyMessage="No output data"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-2xl flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <p className="text-sm text-slate-500 mb-2">Run this node to see output</p>
                <button className="text-sm text-indigo-500 hover:text-indigo-600 font-medium transition-colors">or set mock data</button>
              </div>
            )}
          </div>
        </div>

        {/* Close button */}
        <button onClick={onClose} className="absolute top-3 right-3 p-2 bg-white/80 hover:bg-slate-100 rounded-xl transition-all shadow-sm border border-slate-200 hover:border-slate-300">
          <X className="w-5 h-5 text-slate-500" />
        </button>
      </div>
    </div>
  );
};

// Wrap with React.memo to prevent unnecessary re-renders
// Only re-render when node, workflow, or execution context actually changes
export default React.memo(NodeConfigPanel, (prevProps, nextProps) => {
  // Re-render if node changed
  if (prevProps.node?.id !== nextProps.node?.id) return false;
  if (JSON.stringify(prevProps.node?.data?.config) !== JSON.stringify(nextProps.node?.data?.config)) return false;

  // Re-render if execution context outputs changed for this node
  const prevOutput = prevProps.executionContext?.nodeOutputs?.[prevProps.node?.id];
  const nextOutput = nextProps.executionContext?.nodeOutputs?.[nextProps.node?.id];
  if (prevOutput !== nextOutput) return false;

  // Re-render if execution status changed
  const prevStatus = prevProps.executionContext?.nodeStatus?.[prevProps.node?.id];
  const nextStatus = nextProps.executionContext?.nodeStatus?.[nextProps.node?.id];
  if (prevStatus !== nextStatus) return false;

  // Skip re-render - props are effectively equal
  return true;
});
