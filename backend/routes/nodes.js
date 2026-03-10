/**
 * Node API Routes
 * Provides node metadata and operations for the frontend
 */

const express = require('express');
const NodeFactory = require('../services/NodeFactory');
const { authenticateToken } = require('../middleware');

const router = express.Router();

// Get all available node types
router.get('/types', authenticateToken, (req, res) => {
  try {
    const nodeTypes = NodeFactory.getAvailableNodeTypes();
    res.json(nodeTypes);
  } catch (error) {
    console.error('Error fetching node types:', error);
    res.status(500).json({ error: 'Failed to fetch node types' });
  }
});

// Get metadata for a specific node type
router.get('/metadata/:nodeType', authenticateToken, (req, res) => {
  try {
    const { nodeType } = req.params;
    const metadata = NodeFactory.getNodeMetadata(nodeType);
    
    if (!metadata) {
      return res.status(404).json({ error: 'Node type not found' });
    }
    
    res.json(metadata);
  } catch (error) {
    console.error(`Error fetching metadata for ${req.params.nodeType}:`, error);
    res.status(500).json({ error: 'Failed to fetch node metadata' });
  }
});

// Get all node metadata
router.get('/metadata', authenticateToken, (req, res) => {
  try {
    const metadata = NodeFactory.getAllNodeMetadata();
    res.json(metadata);
  } catch (error) {
    console.error('Error fetching all node metadata:', error);
    res.status(500).json({ error: 'Failed to fetch node metadata' });
  }
});

// Get nodes organized by category
router.get('/categories', authenticateToken, (req, res) => {
  try {
    const categories = NodeFactory.getNodesByCategory();
    res.json(categories);
  } catch (error) {
    console.error('Error fetching nodes by category:', error);
    res.status(500).json({ error: 'Failed to fetch node categories' });
  }
});

// Validate node configuration
router.post('/validate/:nodeType', authenticateToken, (req, res) => {
  try {
    const { nodeType } = req.params;
    const { config } = req.body;
    
    NodeFactory.validateNodeConfig(nodeType, config);
    
    res.json({
      valid: true,
      nodeType,
      config,
    });
  } catch (error) {
    console.error(`Error validating config for ${req.params.nodeType}:`, error);
    res.status(400).json({
      valid: false,
      error: error.message,
      nodeType: req.params.nodeType,
    });
  }
});

// Create a node instance (for testing)
router.post('/create', authenticateToken, (req, res) => {
  try {
    const { id, type, config } = req.body;
    
    if (!id || !type) {
      return res.status(400).json({ error: 'Node ID and type are required' });
    }
    
    const node = NodeFactory.createNode(id, type, config || {});
    
    res.json({
      success: true,
      node: {
        id: node.id,
        type: node.type,
        config: node.config,
        metadata: node.getNodeMetadata(),
        status: node.getStatus(),
      },
    });
  } catch (error) {
    console.error('Error creating node:', error);
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

// Get node status (for monitoring)
router.get('/status/:nodeId', authenticateToken, (req, res) => {
  try {
    // This would typically get status from a running workflow
    // For now, return a mock status
    const { nodeId } = req.params;
    
    res.json({
      nodeId,
      status: 'idle',
      lastExecution: null,
      executionCount: 0,
      successRate: '100%',
    });
  } catch (error) {
    console.error(`Error fetching status for node ${req.params.nodeId}:`, error);
    res.status(500).json({ error: 'Failed to fetch node status' });
  }
});

module.exports = router;
