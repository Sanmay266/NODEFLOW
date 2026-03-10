// Import all node classes
const WebhookTriggerNode = require('./nodes/WebhookTriggerNode');
const ManualTriggerNode = require('./nodes/ManualTriggerNode');
const ScheduleTriggerNode = require('./nodes/ScheduleTriggerNode');
const EmailTriggerNode = require('./nodes/EmailTriggerNode');
const ErrorTriggerNode = require('./nodes/ErrorTriggerNode');
const HttpRequestNode = require('./nodes/HttpRequestNode');
const MergeNode = require('./nodes/MergeNode');
const IfElseNode = require('./nodes/IfElseNode');
const SwitchNode = require('./nodes/SwitchNode');
const LoopNode = require('./nodes/LoopNode');
const WaitNode = require('./nodes/WaitNode');
const TelegramNode = require('./nodes/TelegramNode');
const WhatsAppNode = require('./nodes/WhatsAppNode');

// Google Apps integrations
const GoogleSheetsNode = require('./nodes/GoogleSheetsNode');
const GmailNode = require('./nodes/GmailNode');
const GoogleDriveNode = require('./nodes/GoogleDriveNode');
const GoogleCalendarNode = require('./nodes/GoogleCalendarNode');
const GoogleDocsNode = require('./nodes/GoogleDocsNode');
const GoogleTasksNode = require('./nodes/GoogleTasksNode');
const GoogleContactsNode = require('./nodes/GoogleContactsNode');
const GoogleAnalyticsNode = require('./nodes/GoogleAnalyticsNode');

// Messaging integrations
const SlackNode = require('./nodes/SlackNode');
const DiscordNode = require('./nodes/DiscordNode');

// Other integrations
const AirtableNode = require('./nodes/AirtableNode');
const NotionNode = require('./nodes/NotionNode');
const GitHubNode = require('./nodes/GitHubNode');
const GitLabNode = require('./nodes/GitLabNode');
const JiraNode = require('./nodes/JiraNode');

// New integrations
const LinkedInNode = require('./nodes/LinkedInNode');
const LinearNode = require('./nodes/LinearNode');
const HubSpotNode = require('./nodes/HubSpotNode');
const StripeNode = require('./nodes/StripeNode');
const GoogleSearchNode = require('./nodes/GoogleSearchNode');

// Processors
const JsonTransformNode = require('./nodes/JsonTransformNode');
const CodeNode = require('./nodes/CodeNode');
const SetNode = require('./nodes/SetNode');
const FilterNode = require('./nodes/FilterNodeNew');
const SplitNode = require('./nodes/SplitNode');
const AggregateNode = require('./nodes/AggregateNode');
const CsvParserNode = require('./nodes/CsvParserNode');
const DateTimeNode = require('./nodes/DateTimeNode');
const TextTransformNode = require('./nodes/TextTransformNode');
const MathNode = require('./nodes/MathNode');
const RegexNode = require('./nodes/RegexNode');

// Flow Control
const RetryNode = require('./nodes/RetryNode');
const InstagramNode = require('./nodes/InstagramNode');
const StopNode = require('./nodes/StopNode');

// HTTP
const HttpResponseNode = require('./nodes/HttpResponseNode');

// Database
const MySQLNode = require('./nodes/MySQLNode');
const MongoDBNode = require('./nodes/MongoDBNode');

// Utilities
const CompressNode = require('./nodes/CompressNode');
const EditImageNode = require('./nodes/EditImageNode');
const DropboxNode = require('./nodes/DropboxNode');
const QRCodeNode = require('./nodes/QRCodeNode');
const CompareNode = require('./nodes/CompareNode');
const YouTubeNode = require('./nodes/YouTubeNode');
const SpotifyNode = require('./nodes/SpotifyNode');
const GoogleFormsNode = require('./nodes/GoogleFormsNode');
const PayPalNode = require('./nodes/PayPalNode');
const XNode = require('./nodes/XNode');

// New nodes
const SendGridNode = require('./nodes/SendGridNode');
const MicrosoftTeamsNode = require('./nodes/MicrosoftTeamsNode');
const XmlParserNode = require('./nodes/XmlParserNode');
const CryptoNode = require('./nodes/CryptoNode');

// Base node for dynamic/generic nodes
const BaseNode = require('./BaseNode');

// Generic Node class for unknown node types
class GenericNode extends BaseNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
  }

  async executeWithResolvedConfig(config, inputs, context) {
    // Generic pass-through behavior - just return the input data
    const inputData = inputs.items && inputs.items.length > 0
      ? inputs.items[0]
      : {};

    return {
      ...inputData,
      _nodeType: this.type,
      _processedAt: new Date().toISOString(),
    };
  }

  getNodeMetadata() {
    return {
      id: this.id,
      type: this.type,
      category: 'utilities',
      name: this.type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
      description: `${this.type} node`,
      icon: '⚙️',
      color: '#6B7280',
      inputs: [{ id: 'input', name: 'Input', type: 'any', required: false }],
      outputs: [{ id: 'output', name: 'Output', type: 'any' }],
      configSchema: {},
    };
  }
}

// NodeFlow Node Factory - Modern ReactFlow-compatible node system
class NodeFactory {
  static nodeClasses = {
    // Triggers
    'webhook-trigger': WebhookTriggerNode,
    'manual-trigger': ManualTriggerNode,
    'schedule-trigger': ScheduleTriggerNode,
    'email-trigger': EmailTriggerNode,
    'error-trigger': ErrorTriggerNode,

    // Actions
    'http-request': HttpRequestNode,
    'telegram': TelegramNode,
    'whatsapp': WhatsAppNode,

    // Google Apps
    'google-sheets': GoogleSheetsNode,
    'gmail': GmailNode,
    'google-drive': GoogleDriveNode,
    'google-calendar': GoogleCalendarNode,
    'google-docs': GoogleDocsNode,
    'google-tasks': GoogleTasksNode,
    'google-contacts': GoogleContactsNode,
    'google-analytics': GoogleAnalyticsNode,

    // Messaging
    'slack': SlackNode,
    'discord': DiscordNode,
    'instagram': InstagramNode,

    // Integrations
    'airtable': AirtableNode,
    'notion': NotionNode,
    'github': GitHubNode,
    'gitlab': GitLabNode,
    'linkedin': LinkedInNode,
    'linear': LinearNode,
    'hubspot': HubSpotNode,
    'stripe': StripeNode,
    'google-search': GoogleSearchNode,

    // Processors
    'merge': MergeNode,
    'if-else': IfElseNode,
    'switch': SwitchNode,
    'loop': LoopNode,
    'wait': WaitNode,
    'json-transform': JsonTransformNode,
    'code': CodeNode,
    'set': SetNode,
    'filter': FilterNode,
    'split': SplitNode,
    'aggregate': AggregateNode,
    'csv-parser': CsvParserNode,
    'date-time': DateTimeNode,
    'text-transform': TextTransformNode,
    'math': MathNode,
    'regex': RegexNode,

    // Flow Control
    'retry': RetryNode,
    'stop': StopNode,

    // HTTP
    'http-response': HttpResponseNode,

    // Integrations (New)
    'jira': JiraNode,
    'postgres': require('./nodes/PostgresNode'),
    'aws-s3': require('./nodes/S3Node'),
    'mysql': MySQLNode,
    'mongodb': MongoDBNode,

    // Utilities
    'compress': CompressNode,
    'edit-image': EditImageNode,
    'dropbox': DropboxNode,
    'qr-code': QRCodeNode,
    'compare': CompareNode,
    'youtube': YouTubeNode,
    'spotify': SpotifyNode,
    'google-forms': GoogleFormsNode,
    'paypal': PayPalNode,
    'x': XNode,
    
    // New nodes
    'sendgrid': SendGridNode,
    'microsoft-teams': MicrosoftTeamsNode,
    'xml-parser': XmlParserNode,
    'crypto': CryptoNode,
  };

  // Dynamic node class cache for auto-discovered nodes
  static dynamicNodeClasses = {};

  static createNode(id, type, config) {
    let NodeClass = this.nodeClasses[type] || this.dynamicNodeClasses[type];

    // If node type not found, try to dynamically load it
    if (!NodeClass) {
      NodeClass = this.tryLoadNodeClass(type);
    }

    // If still not found, use GenericNode as fallback
    if (!NodeClass) {
      console.warn(`Unknown node type: ${type}, using GenericNode`);
      NodeClass = GenericNode;
    }

    return new NodeClass(id, type, config);
  }

  // Try to dynamically load a node class from the nodes directory
  static tryLoadNodeClass(type) {
    try {
      // Convert type to PascalCase filename (e.g., 'my-custom-node' -> 'MyCustomNodeNode')
      const className = type
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join('') + 'Node';

      const NodeClass = require(`./nodes/${className}`);

      // Cache for future use
      this.dynamicNodeClasses[type] = NodeClass;
      console.log(`Dynamically loaded node: ${type}`);

      return NodeClass;
    } catch (error) {
      // Node file doesn't exist, return null
      return null;
    }
  }

  // Register a new node type at runtime
  static registerNodeClass(type, NodeClass) {
    this.nodeClasses[type] = NodeClass;
    console.log(`Registered node type: ${type}`);
  }

  // Get available node types (including dynamically loaded ones)
  static getAvailableNodeTypes() {
    return [...new Set([
      ...Object.keys(this.nodeClasses),
      ...Object.keys(this.dynamicNodeClasses),
    ])];
  }

  // Get node metadata for UI
  static getNodeMetadata(type) {
    let NodeClass = this.nodeClasses[type] || this.dynamicNodeClasses[type];

    // Try to dynamically load if not found
    if (!NodeClass) {
      NodeClass = this.tryLoadNodeClass(type);
    }

    // Use GenericNode for unknown types
    if (!NodeClass) {
      NodeClass = GenericNode;
    }

    // Create a temporary instance to get metadata
    const tempNode = new NodeClass('temp', type, {});
    return tempNode.getNodeMetadata();
  }

  // Get all node metadata for UI
  static getAllNodeMetadata() {
    const metadata = {};

    for (const [type, NodeClass] of Object.entries(this.nodeClasses)) {
      try {
        const tempNode = new NodeClass('temp', type, {});
        metadata[type] = tempNode.getNodeMetadata();
      } catch (error) {
        console.error(`Error getting metadata for ${type}:`, error.message);
      }
    }

    return metadata;
  }

  // Get nodes by category
  static getNodesByCategory() {
    const categories = {
      triggers: [],
      actions: [],
      integrations: [],
      processors: [],
      'flow-control': [],
      messaging: [],
      utilities: [],
    };

    const allMetadata = this.getAllNodeMetadata();

    for (const [type, metadata] of Object.entries(allMetadata)) {
      const category = metadata.category || 'utilities';
      if (categories[category]) {
        categories[category].push({ type, ...metadata });
      } else {
        // If category doesn't exist, add to utilities
        categories.utilities.push({ type, ...metadata });
      }
    }

    return categories;
  }

  // Validate node configuration
  static validateNodeConfig(type, config) {
    const NodeClass = this.nodeClasses[type];

    if (!NodeClass) {
      throw new Error(`Unknown node type: ${type}`);
    }

    const tempNode = new NodeClass('temp', type, config);
    return tempNode.validateConfig(config);
  }
}

module.exports = NodeFactory;