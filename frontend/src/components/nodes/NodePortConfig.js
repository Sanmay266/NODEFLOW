/**
 * Node Port Configuration System
 * Inspired by n8n - smart port allocation based on node type
 * Not all nodes need error ports!
 */

// Port type definitions
export const PORT_TYPES = {
  MAIN: 'main',
  ERROR: 'error',
  CONDITIONAL: 'conditional',
  TRIGGER: 'trigger'
};

// Port configuration templates
export const PORT_CONFIGS = {
  // Triggers - no inputs, single output
  trigger: {
    inputs: [],
    outputs: [
      { id: 'trigger', name: 'Trigger', type: PORT_TYPES.TRIGGER }
    ]
  },
  
  // Actions with error handling (external APIs, can fail)
  'action-with-error': {
    inputs: [
      { id: 'input', name: 'Input', type: PORT_TYPES.MAIN }
    ],
    outputs: [
      { id: 'success', name: 'Success', type: PORT_TYPES.MAIN },
      { id: 'error', name: 'Error', type: PORT_TYPES.ERROR }
    ]
  },
  
  // Simple processors (pure data operations, rarely fail)
  processor: {
    inputs: [
      { id: 'input', name: 'Input', type: PORT_TYPES.MAIN }
    ],
    outputs: [
      { id: 'output', name: 'Output', type: PORT_TYPES.MAIN }
    ]
  },
  
  // If/Else conditional branching
  'if-else': {
    inputs: [
      { id: 'input', name: 'Input', type: PORT_TYPES.MAIN }
    ],
    outputs: [
      { id: 'true', name: 'True', type: PORT_TYPES.CONDITIONAL },
      { id: 'false', name: 'False', type: PORT_TYPES.CONDITIONAL }
    ]
  },
  
  // Switch with multiple cases
  switch: {
    inputs: [
      { id: 'input', name: 'Input', type: PORT_TYPES.MAIN }
    ],
    outputs: [
      { id: 'case1', name: 'Case 1', type: PORT_TYPES.CONDITIONAL },
      { id: 'case2', name: 'Case 2', type: PORT_TYPES.CONDITIONAL },
      { id: 'case3', name: 'Case 3', type: PORT_TYPES.CONDITIONAL },
      { id: 'default', name: 'Default', type: PORT_TYPES.CONDITIONAL }
    ]
  },
  
  // Merge with multiple inputs
  merge: {
    inputs: [
      { id: 'input1', name: 'Input 1', type: PORT_TYPES.MAIN },
      { id: 'input2', name: 'Input 2', type: PORT_TYPES.MAIN }
    ],
    outputs: [
      { id: 'output', name: 'Output', type: PORT_TYPES.MAIN }
    ]
  },
  
  // Loop node
  loop: {
    inputs: [
      { id: 'input', name: 'Input', type: PORT_TYPES.MAIN }
    ],
    outputs: [
      { id: 'loop', name: 'Loop Item', type: PORT_TYPES.MAIN },
      { id: 'done', name: 'Done', type: PORT_TYPES.CONDITIONAL }
    ]
  }
};

// Node type to port config mapping
export const NODE_PORT_MAPPING = {
  // Triggers
  'webhook-trigger': 'trigger',
  'schedule-trigger': 'trigger',
  'manual-trigger': 'trigger',
  'email-trigger': 'trigger',
  
  // Actions with error handling (external APIs)
  'http-request': 'action-with-error',
  'gmail': 'action-with-error',
  'google-sheets': 'action-with-error',
  'google-drive': 'action-with-error',
  'google-calendar': 'action-with-error',
  'slack': 'action-with-error',
  'discord': 'action-with-error',
  'database': 'action-with-error',
  'airtable': 'action-with-error',
  'notion': 'action-with-error',
  'github': 'action-with-error',
  'stripe': 'action-with-error',
  'twilio': 'action-with-error',
  'sendgrid': 'action-with-error',
  'telegram': 'action-with-error',
  'whatsapp': 'action-with-error',
  
  // Processors (no error port - pure data operations)
  'json-transform': 'processor',
  'set': 'processor',
  'filter': 'processor',
  'sort': 'processor',
  'limit': 'processor',
  'aggregate': 'processor',
  'code': 'processor',
  'split': 'processor',
  'wait': 'processor',
  'no-op': 'processor',
  
  // Flow control
  'if-else': 'if-else',
  'switch': 'switch',
  'merge': 'merge',
  'loop': 'loop'
};

// Port styling by type
export const PORT_STYLES = {
  [PORT_TYPES.MAIN]: {
    background: '#94a3b8',
    border: '#64748b',
    hoverBg: '#64748b',
    label: 'Main'
  },
  [PORT_TYPES.ERROR]: {
    background: '#ef4444',
    border: '#dc2626',
    hoverBg: '#dc2626',
    label: 'Error'
  },
  [PORT_TYPES.CONDITIONAL]: {
    background: '#3b82f6',
    border: '#2563eb',
    hoverBg: '#2563eb',
    label: 'Conditional'
  },
  [PORT_TYPES.TRIGGER]: {
    background: '#10b981',
    border: '#059669',
    hoverBg: '#059669',
    label: 'Trigger'
  }
};

/**
 * Get port configuration for a node type
 * @param {string} nodeType - The node type
 * @returns {object} Port configuration with inputs and outputs
 */
export const getPortConfig = (nodeType) => {
  const configKey = NODE_PORT_MAPPING[nodeType];
  
  if (configKey && PORT_CONFIGS[configKey]) {
    return PORT_CONFIGS[configKey];
  }
  
  // Default fallback - processor style (single in, single out)
  return PORT_CONFIGS.processor;
};

/**
 * Get port style for a port type
 * @param {string} portType - The port type
 * @returns {object} Style configuration
 */
export const getPortStyle = (portType) => {
  return PORT_STYLES[portType] || PORT_STYLES[PORT_TYPES.MAIN];
};

/**
 * Check if a node type has error handling
 * @param {string} nodeType - The node type
 * @returns {boolean} True if node has error port
 */
export const hasErrorPort = (nodeType) => {
  const config = getPortConfig(nodeType);
  return config.outputs.some(output => output.type === PORT_TYPES.ERROR);
};

/**
 * Check if a node type is a trigger
 * @param {string} nodeType - The node type
 * @returns {boolean} True if node is a trigger
 */
export const isTriggerNode = (nodeType) => {
  return NODE_PORT_MAPPING[nodeType] === 'trigger';
};

/**
 * Get input/output counts for a node type
 * @param {string} nodeType - The node type
 * @returns {object} { inputCount, outputCount }
 */
export const getPortCounts = (nodeType) => {
  const config = getPortConfig(nodeType);
  return {
    inputCount: config.inputs.length,
    outputCount: config.outputs.length
  };
};

// Export for backward compatibility with existing code
export const DEFAULT_NODE_IO = {};

// Build DEFAULT_NODE_IO from port configs for backward compatibility
Object.keys(NODE_PORT_MAPPING).forEach(nodeType => {
  const config = getPortConfig(nodeType);
  DEFAULT_NODE_IO[nodeType] = {
    inputs: config.inputs,
    outputs: config.outputs
  };
});
