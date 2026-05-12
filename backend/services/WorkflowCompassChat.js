/**
 * Workflow Compass Chat Service
 * 
 * Provides conversational AI interface for workflow analysis and assistance.
 * Users can ask questions about their workflows and get contextual answers.
 * 
 * Features:
 * - Natural language workflow explanation
 * - Error debugging assistance
 * - Node and connection suggestions
 * - Performance optimization tips
 * - Conversation history management
 */

const logger = require('../utils/logger');
const WorkflowCompass = require('./WorkflowCompass');

// In-memory conversation storage (can be upgraded to Redis/DB later)
const conversations = new Map();

// Conversation cleanup interval (30 minutes)
const CONVERSATION_TTL = 30 * 60 * 1000;

class WorkflowCompassChat {
  constructor() {
    this.compass = WorkflowCompass;

    // Cleanup old conversations periodically
    const cleanupInterval = setInterval(() => this.cleanupOldConversations(), 5 * 60 * 1000);
    cleanupInterval.unref?.();
  }

  /**
   * Send a chat message and get AI response
   */
  async sendMessage(workflowId, message, conversationId = null, llmConfig = {}, onChunk = null) {
    try {
      // Get or create conversation
      const conversation = conversationId
        ? this.getConversation(conversationId)
        : this.createConversation(workflowId);

      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Add user message to history
      conversation.messages.push({
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      });

      // Get workflow data
      const workflow = conversation.workflowSnapshot;

      if (!workflow) {
        throw new Error('Workflow data is missing from this conversation. Please start a new chat session.');
      }

      // Run quick analysis if not already done
      if (!conversation.analysis) {
        conversation.analysis = this.compass.quickAnalyze(workflow);
      }

      // Build context and get AI response
      const context = this.buildContext(workflow, conversation, message);

      let aiResponse;
      if (onChunk) {
        const config = this.compass.setConfig ? this.compass.setConfig(llmConfig) : llmConfig;
        if (!config.apiKey) {
          aiResponse = this.generateFallbackResponse(context);
          if (onChunk) onChunk(aiResponse.reply);
        } else {
          let fullReply = '';
          const chunkHandler = (chunk) => {
            fullReply += chunk;
            onChunk(chunk);
          };

          await this.compass.callLLMStream(this.buildChatPrompt(context), config, chunkHandler);
          aiResponse = this.parseAIResponse(fullReply, context);
        }
      } else {
        aiResponse = await this.getAIResponse(context, llmConfig);
      }

      // Add assistant message to history
      conversation.messages.push({
        role: 'assistant',
        content: aiResponse.reply,
        timestamp: new Date().toISOString(),
      });

      // Update conversation metadata
      conversation.updatedAt = new Date().toISOString();
      conversation.lastActivity = Date.now();

      // Save conversation
      conversations.set(conversation.id, conversation);

      return {
        conversationId: conversation.id,
        reply: aiResponse.reply,
        suggestions: aiResponse.suggestions || [],
        followUpQuestions: aiResponse.followUpQuestions || [],
        referencedNodes: aiResponse.referencedNodes || [],
        rateLimitInfo: this.compass.getLastRateLimitInfo ? this.compass.getLastRateLimitInfo() : null,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Chat message failed', { error: error.message, workflowId, message });
      throw error;
    }
  }

  /**
   * Create a new conversation
   */
  createConversation(workflowId, workflow = null) {
    const conversationId = `conv-${workflowId}-${Date.now()}`;

    const conversation = {
      id: conversationId,
      workflowId,
      workflowSnapshot: workflow,
      messages: [],
      analysis: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastActivity: Date.now(),
    };

    conversations.set(conversationId, conversation);
    return conversation;
  }

  /**
   * Get existing conversation
   */
  getConversation(conversationId) {
    return conversations.get(conversationId);
  }

  /**
   * Get all conversations for a workflow
   */
  getWorkflowConversations(workflowId) {
    const workflowConversations = [];

    for (const [id, conv] of conversations.entries()) {
      if (conv.workflowId === workflowId) {
        workflowConversations.push({
          id: conv.id,
          title: this.generateConversationTitle(conv),
          messageCount: conv.messages.length,
          createdAt: conv.createdAt,
          updatedAt: conv.updatedAt,
        });
      }
    }

    return workflowConversations.sort((a, b) =>
      new Date(b.updatedAt) - new Date(a.updatedAt),
    );
  }

  /**
   * Get conversation history
   */
  getConversationHistory(conversationId) {
    const conversation = conversations.get(conversationId);
    if (!conversation) return null;

    return {
      id: conversation.id,
      workflowId: conversation.workflowId,
      messages: conversation.messages,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    };
  }

  /**
   * Delete a conversation
   */
  deleteConversation(conversationId) {
    return conversations.delete(conversationId);
  }

  /**
   * Clear all conversations for a workflow
   */
  clearWorkflowConversations(workflowId) {
    let deleted = 0;
    for (const [id, conv] of conversations.entries()) {
      if (conv.workflowId === workflowId) {
        conversations.delete(id);
        deleted++;
      }
    }
    return deleted;
  }

  /**
   * Build context for AI
   */
  buildContext(workflow, conversation, userMessage) {
    const analysis = conversation.analysis || {};

    // Build comprehensive context
    return {
      workflow: {
        name: workflow.name || 'Untitled Workflow',
        description: workflow.description || '',
        nodes: (workflow.nodes || []).map(n => ({
          id: n.id,
          type: n.type || n.data?.type,
          name: n.data?.name || n.id,
          config: this.sanitizeConfig(n.data?.config),
        })),
        connections: (workflow.connections || []).map(c => ({
          from: c.source,
          to: c.target,
          fromHandle: c.sourceHandle,
          toHandle: c.targetHandle,
        })),
        stats: analysis.stats || {},
      },
      analysis: {
        healthScore: analysis.healthScore,
        issues: (analysis.issues || []).map(i => ({
          type: i.type,
          category: i.category,
          nodeId: i.nodeId,
          nodeName: i.nodeName,
          message: i.message,
          suggestion: i.suggestion,
        })),
        risks: analysis.risks || [],
        suggestions: analysis.suggestions || [],
      },
      conversationHistory: conversation.messages.slice(-10), // Last 10 messages for context
      userMessage,
    };
  }

  /**
   * Get AI response
   */
  async getAIResponse(context, llmConfig) {
    const config = this.compass.setConfig(llmConfig);

    if (!config.apiKey) {
      // Return helpful response without AI
      return this.generateFallbackResponse(context);
    }

    try {
      const prompt = this.buildChatPrompt(context);
      const response = await this.compass.callLLM(prompt, config);
      return this.parseAIResponse(response, context);
    } catch (error) {
      logger.error('AI response failed', { error: error.message });
      return this.generateFallbackResponse(context);
    }
  }

  /**
   * Build chat prompt for LLM
   */
  buildChatPrompt(context) {
    const { workflow, analysis, conversationHistory, userMessage } = context;

    // System prompt
    const systemPrompt = `You are an expert workflow automation assistant for NodeFlow, a visual workflow automation platform. You help users understand, debug, and improve their workflows.

CAPABILITIES:
- Explain workflows in plain English
- Debug errors and suggest fixes
- Recommend nodes and connections
- Suggest performance improvements
- Identify security and reliability issues
- Answer questions about workflow logic

RESPONSE STYLE:
- Be conversational and helpful
- Use emojis sparingly (✅ ❌ 💡 ⚠️ 🔧)
- Reference specific nodes by name in square brackets: [NodeName]
- Provide actionable suggestions
- Keep responses concise but complete
- Use markdown extensively for formatting (use tables for comparisons or data, checklists for steps, bolding for emphasis)
- Highlight code with backticks. If providing code examples, use full markdown code blocks with language tags (e.g., \`\`\`javascript).
- Structure long responses with clear headings (H2/H3) and organized sections to improve readability.

When suggesting nodes, use this format:
**Suggested Node**: [NodeType] - Reason why

When referencing existing nodes, use: [NodeName] (the UI will make these clickable)`;

    // Build conversation context
    let conversationContext = '';
    if (conversationHistory.length > 0) {
      conversationContext = '\n\nCONVERSATION HISTORY:\n';
      conversationHistory.forEach(msg => {
        conversationContext += `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}\n`;
      });
    }

    // Build workflow context
    const workflowContext = `
WORKFLOW INFORMATION:
Name: ${workflow.name}
${workflow.description ? `Description: ${workflow.description}` : ''}
Nodes: ${workflow.nodes.length}
Connections: ${workflow.connections.length}
Complexity: ${workflow.stats.complexity || 'unknown'}

NODES:
${workflow.nodes.map(n => `- [${n.name}] (${n.type}): ${JSON.stringify(n.config)}`).join('\n')}

CONNECTIONS:
${workflow.connections.map(c => `- ${this.getNodeName(workflow.nodes, c.from)} → ${this.getNodeName(workflow.nodes, c.to)}`).join('\n')}

HEALTH SCORE: ${analysis.healthScore?.score || 'N/A'}/100 (${analysis.healthScore?.label || 'Unknown'})

DETECTED ISSUES (${analysis.issues?.length || 0}):
${(analysis.issues || []).slice(0, 5).map(i => `- [${i.type.toUpperCase()}] ${i.nodeName ? `[${i.nodeName}]` : ''} ${i.message}`).join('\n')}

RISKS (${analysis.risks?.length || 0}):
${(analysis.risks || []).slice(0, 3).map(r => `- [${r.severity.toUpperCase()}] ${r.message}`).join('\n')}
`;

    // Combine everything
    return `${systemPrompt}

${workflowContext}
${conversationContext}

USER QUESTION: ${userMessage}

Provide a helpful, conversational response. If suggesting nodes or referencing existing nodes, use the [NodeName] format.`;
  }

  /**
   * Parse AI response
   */
  parseAIResponse(response, context) {
    try {
      // Try to parse as JSON first (if LLM returns structured response)
      const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[1]);
        return {
          reply: parsed.reply || response,
          suggestions: parsed.suggestions || [],
          followUpQuestions: parsed.followUpQuestions || [],
          referencedNodes: this.extractNodeReferences(parsed.reply || response, context.workflow.nodes),
        };
      }
    } catch (e) {
      // Not JSON, treat as plain text
    }

    // Extract node references from text
    const referencedNodes = this.extractNodeReferences(response, context.workflow.nodes);

    // Generate follow-up questions based on context
    const followUpQuestions = this.generateFollowUpQuestions(context, response);

    return {
      reply: response,
      suggestions: [],
      followUpQuestions,
      referencedNodes,
    };
  }

  /**
   * Extract node references from text
   */
  extractNodeReferences(text, nodes) {
    const references = [];
    const nodeNames = nodes.map(n => n.name);

    // Find all [NodeName] patterns
    const matches = text.matchAll(/\[([^\]]+)\]/g);
    for (const match of matches) {
      const nodeName = match[1];
      const node = nodes.find(n => n.name === nodeName);
      if (node) {
        references.push(node.id);
      }
    }

    return [...new Set(references)]; // Remove duplicates
  }

  /**
   * Generate follow-up questions
   */
  generateFollowUpQuestions(context, response) {
    const questions = [];
    const { workflow, analysis } = context;

    // Based on issues
    if (analysis.issues?.length > 0) {
      questions.push('How can I fix these issues?');
    }

    // Based on workflow complexity
    if (workflow.nodes.length > 5) {
      questions.push('How can I optimize this workflow?');
    }

    // Based on response content
    if (response.toLowerCase().includes('error')) {
      questions.push("What's causing this error?");
    }

    if (response.toLowerCase().includes('node')) {
      questions.push('What other nodes should I consider?');
    }

    return questions.slice(0, 3); // Max 3 follow-up questions
  }

  /**
   * Generate fallback response (when no AI available)
   */
  generateFallbackResponse(context) {
    const { workflow, analysis, userMessage } = context;
    const lowerMessage = userMessage.toLowerCase();

    let reply = '';

    // Pattern matching for common questions
    if (lowerMessage.includes('what') && (lowerMessage.includes('workflow') || lowerMessage.includes('do'))) {
      // Explain workflow
      const triggers = workflow.nodes.filter(n => n.type?.includes('trigger'));
      const actions = workflow.nodes.filter(n => !n.type?.includes('trigger'));

      reply = `**${workflow.name}**\n\n`;
      reply += `This workflow has ${workflow.nodes.length} nodes and ${workflow.connections.length} connections.\n\n`;

      if (triggers.length > 0) {
        reply += `**Triggered by**: ${triggers.map(t => `[${t.name}]`).join(', ')}\n\n`;
      }

      if (actions.length > 0) {
        reply += `**Actions**: ${actions.slice(0, 5).map(a => `[${a.name}]`).join(', ')}${actions.length > 5 ? '...' : ''}\n\n`;
      }

      reply += `Health Score: ${analysis.healthScore?.score || 'N/A'}/100 ✅`;
    } else if (lowerMessage.includes('error') || lowerMessage.includes('issue') || lowerMessage.includes('problem')) {
      // Issues
      const errors = analysis.issues?.filter(i => i.type === 'error') || [];
      const warnings = analysis.issues?.filter(i => i.type === 'warning') || [];

      if (errors.length === 0 && warnings.length === 0) {
        reply = 'No issues detected! Your workflow looks good. ✅';
      } else {
        reply = '**Detected Issues**:\n\n';

        if (errors.length > 0) {
          reply += `**Errors** (${errors.length}):\n`;
          errors.slice(0, 3).forEach(e => {
            reply += `- ${e.nodeName ? `[${e.nodeName}]` : ''} ${e.message}\n`;
          });
          reply += '\n';
        }

        if (warnings.length > 0) {
          reply += `**Warnings** (${warnings.length}):\n`;
          warnings.slice(0, 3).forEach(w => {
            reply += `- ${w.nodeName ? `[${w.nodeName}]` : ''} ${w.message}\n`;
          });
        }
      }
    } else if (lowerMessage.includes('improve') || lowerMessage.includes('optimize') || lowerMessage.includes('better')) {
      // Suggestions
      if (analysis.suggestions?.length > 0) {
        reply = '**Improvement Suggestions**:\n\n';
        analysis.suggestions.slice(0, 3).forEach((s, i) => {
          reply += `${i + 1}. ${s.message} (${s.impact} impact)\n`;
        });
      } else {
        reply = 'Your workflow is well-structured! No major improvements needed at this time. ✅';
      }
    } else if (lowerMessage.includes('node') || lowerMessage.includes('add')) {
      // Node suggestions
      reply = '**Node Suggestions**:\n\n';

      const nodeTypes = workflow.nodes.map(n => n.type);

      if (!nodeTypes.includes('error-trigger')) {
        reply += '- **Error Handler**: Add error handling for reliability\n';
      }

      if (!nodeTypes.some(t => ['slack', 'telegram', 'discord'].includes(t))) {
        reply += '- **Notification**: Add notifications for workflow status\n';
      }

      if (!nodeTypes.includes('if-else') && workflow.nodes.length > 2) {
        reply += '- **IF Condition**: Add conditional logic for different scenarios\n';
      }
    } else {
      // Generic response
      reply = 'I can help you with:\n\n';
      reply += '- 📖 Explaining what your workflow does\n';
      reply += '- 🔍 Finding and fixing issues\n';
      reply += '- 💡 Suggesting improvements\n';
      reply += '- 🎯 Recommending nodes to add\n\n';
      reply += '**Tip**: Configure an AI provider in settings for more detailed assistance!';
    }

    return {
      reply,
      suggestions: [],
      followUpQuestions: [
        'What issues does my workflow have?',
        'How can I improve this workflow?',
        'What nodes should I add?',
      ],
      referencedNodes: this.extractNodeReferences(reply, workflow.nodes),
    };
  }

  /**
   * Generate conversation title from first message
   */
  generateConversationTitle(conversation) {
    if (conversation.messages.length === 0) {
      return 'New Conversation';
    }

    const firstMessage = conversation.messages[0].content;
    const title = firstMessage.length > 50
      ? firstMessage.substring(0, 50) + '...'
      : firstMessage;

    return title;
  }

  /**
   * Get node name by ID
   */
  getNodeName(nodes, nodeId) {
    const node = nodes.find(n => n.id === nodeId);
    return node ? node.name : nodeId;
  }

  /**
   * Sanitize config (remove secrets)
   */
  sanitizeConfig(config) {
    if (!config) return {};
    const sanitized = { ...config };
    const sensitiveKeys = ['password', 'secret', 'token', 'apiKey', 'api_key', 'accessToken', 'botToken'];
    sensitiveKeys.forEach(key => {
      if (sanitized[key]) sanitized[key] = '[REDACTED]';
    });
    return sanitized;
  }

  /**
   * Cleanup old conversations
   */
  cleanupOldConversations() {
    const now = Date.now();
    let cleaned = 0;

    for (const [id, conv] of conversations.entries()) {
      if (now - conv.lastActivity > CONVERSATION_TTL) {
        conversations.delete(id);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info(`Cleaned up ${cleaned} old conversations`);
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      totalConversations: conversations.size,
      conversations: Array.from(conversations.values()).map(c => ({
        id: c.id,
        workflowId: c.workflowId,
        messageCount: c.messages.length,
        age: Date.now() - new Date(c.createdAt).getTime(),
      })),
    };
  }
}

module.exports = new WorkflowCompassChat();
