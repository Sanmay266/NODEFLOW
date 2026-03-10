/**
 * ExecutionCostService
 * Tracks and calculates execution costs based on node types and execution time
 */

const { SecureLogger } = require('../utils/securityUtils');

// Cost rates per node type (in credits/execution)
const NODE_COST_RATES = {
  // Triggers (free)
  'webhook-trigger': 0,
  'schedule-trigger': 0,
  'manual-trigger': 0,
  
  // Basic nodes (low cost)
  'set': 0.1,
  'if-else': 0.1,
  'switch': 0.1,
  'filter': 0.1,
  'split': 0.1,
  'merge': 0.1,
  'aggregate': 0.1,
  'compare': 0.1,
  
  // Transform nodes (low cost)
  'json-transform': 0.2,
  'text-transform': 0.2,
  'date-time': 0.2,
  'math': 0.2,
  'regex': 0.2,
  'csv-parser': 0.2,
  'compress': 0.3,
  
  // Code execution (medium cost)
  'code': 0.5,
  
  // HTTP/API calls (medium cost)
  'http-request': 0.5,
  'http-response': 0.1,

  // Database nodes (medium cost)
  'mysql': 0.5,
  'mongodb': 0.5,
  'postgres': 0.5,
  
  // External services (higher cost)
  'slack': 1.0,
  'discord': 1.0,
  'telegram': 1.0,
  'whatsapp': 1.0,
  'email': 1.0,
  
  // Google services (higher cost)
  'gmail': 1.0,
  'google-sheets': 1.0,
  'google-drive': 1.0,
  'google-calendar': 1.0,
  'google-docs': 1.0,
  'google-forms': 1.0,
  'google-search': 1.0,
  
  // Social/Media (higher cost)
  'youtube': 1.0,
  'spotify': 1.0,
  'x': 1.0,
  'instagram': 1.0,
  'linkedin': 1.0,
  
  // Business services (higher cost)
  'github': 1.0,
  'notion': 1.0,
  'airtable': 1.0,
  'hubspot': 1.0,
  'stripe': 1.0,
  'paypal': 1.0,
  'dropbox': 1.0,
  
  // Image/Media processing (higher cost)
  'edit-image': 2.0,
  'qr-code': 0.5,
  
  // Default for unknown nodes
  'default': 0.5,
};

// Time-based cost (credits per second of execution)
const TIME_COST_RATE = 0.01;

class ExecutionCostService {
  constructor() {
    this.logger = new SecureLogger('ExecutionCostService');
  }

  /**
   * Calculate cost for a single node execution
   */
  calculateNodeCost(nodeType, executionTimeMs) {
    const baseCost = NODE_COST_RATES[nodeType] || NODE_COST_RATES['default'];
    const timeCost = (executionTimeMs / 1000) * TIME_COST_RATE;
    return Math.round((baseCost + timeCost) * 100) / 100;
  }

  /**
   * Calculate total cost for a workflow execution
   */
  calculateExecutionCost(nodeResults) {
    let totalCost = 0;
    const breakdown = [];

    for (const [nodeId, result] of Object.entries(nodeResults)) {
      const nodeType = result.nodeType || 'default';
      const executionTime = result.executionTime || 0;
      const nodeCost = this.calculateNodeCost(nodeType, executionTime);
      
      totalCost += nodeCost;
      breakdown.push({
        nodeId,
        nodeType,
        executionTime,
        cost: nodeCost,
      });
    }

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      breakdown,
      nodeCount: breakdown.length,
    };
  }

  /**
   * Get cost estimate for a workflow (before execution)
   */
  estimateWorkflowCost(nodes) {
    let estimatedCost = 0;
    const estimates = [];

    for (const node of nodes) {
      const nodeType = node.type || node.data?.type || 'default';
      const baseCost = NODE_COST_RATES[nodeType] || NODE_COST_RATES['default'];
      
      estimatedCost += baseCost;
      estimates.push({
        nodeId: node.id,
        nodeType,
        estimatedCost: baseCost,
      });
    }

    return {
      estimatedCost: Math.round(estimatedCost * 100) / 100,
      estimates,
      nodeCount: nodes.length,
      note: 'Actual cost may vary based on execution time',
    };
  }

  /**
   * Get cost rates for all node types
   */
  getCostRates() {
    return { ...NODE_COST_RATES };
  }

  /**
   * Format cost for display
   */
  formatCost(cost) {
    if (cost === 0) return 'Free';
    if (cost < 1) return `${cost} credits`;
    return `${cost.toFixed(2)} credits`;
  }
}

module.exports = new ExecutionCostService();
