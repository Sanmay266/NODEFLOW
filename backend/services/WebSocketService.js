const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

class WebSocketService {
  constructor() {
    this.wss = null;
    this.clients = new Map();
    this.userConnections = new Map(); // userId -> Set of client IDs
    this.heartbeatInterval = null;
    this.HEARTBEAT_INTERVAL = 30000; // 30 seconds
    this.CLIENT_TIMEOUT = 60000; // 60 seconds - disconnect if no pong received
  }

  initialize(server) {
    this.wss = new WebSocket.Server({ 
      server,
      path: '/ws',
      verifyClient: (info) => {
        // Basic verification - in production, verify JWT token
        return true;
      },
    });

    this.wss.on('connection', (ws, req) => {
      const clientId = uuidv4();
      const client = {
        id: clientId,
        ws,
        userId: null,
        subscriptions: new Set(),
        isAlive: true,
        lastPing: Date.now(),
        connectedAt: Date.now(),
      };

      this.clients.set(clientId, client);

      // Set up ping/pong for connection health monitoring
      ws.isAlive = true;
      ws.on('pong', () => {
        client.isAlive = true;
        client.lastPing = Date.now();
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data);
          this.handleMessage(clientId, message);
        } catch (error) {
          console.error('WebSocket message parse error:', error);
          this.sendToClient(clientId, {
            type: 'error',
            message: 'Invalid message format',
          });
        }
      });

      ws.on('close', (code, reason) => {
        console.log(`WebSocket client disconnected: ${clientId}, code: ${code}, reason: ${reason}`);
        this.handleDisconnection(clientId);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.handleDisconnection(clientId);
      });

      // Send welcome message with connection info
      this.sendToClient(clientId, {
        type: 'connected',
        clientId,
        heartbeatInterval: this.HEARTBEAT_INTERVAL,
        timestamp: new Date().toISOString(),
      });

      console.log(`WebSocket client connected: ${clientId}`);
    });

    // Start heartbeat monitoring
    this.startHeartbeat();

    console.log('WebSocket service initialized with heartbeat monitoring');
  }

  /**
   * Start heartbeat/ping-pong mechanism to detect dead connections
   */
  startHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      
      this.clients.forEach((client, clientId) => {
        // Check if client is still alive
        if (!client.isAlive) {
          console.log(`Client ${clientId} failed heartbeat check, terminating connection`);
          client.ws.terminate();
          this.handleDisconnection(clientId);
          return;
        }

        // Check for timeout (no pong received for too long)
        if (now - client.lastPing > this.CLIENT_TIMEOUT) {
          console.log(`Client ${clientId} timed out, terminating connection`);
          client.ws.terminate();
          this.handleDisconnection(clientId);
          return;
        }

        // Mark as not alive and send ping
        client.isAlive = false;
        
        if (client.ws.readyState === WebSocket.OPEN) {
          try {
            client.ws.ping();
          } catch (error) {
            console.error(`Error pinging client ${clientId}:`, error);
            this.handleDisconnection(clientId);
          }
        }
      });
    }, this.HEARTBEAT_INTERVAL);
    this.heartbeatInterval.unref?.();

    console.log(`Heartbeat monitoring started (interval: ${this.HEARTBEAT_INTERVAL}ms)`);
  }

  /**
   * Stop heartbeat monitoring
   */
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
      console.log('Heartbeat monitoring stopped');
    }
  }

  handleMessage(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    switch (message.type) {
      case 'authenticate':
        this.handleAuthentication(clientId, message);
        break;
      case 'subscribe':
        this.handleSubscription(clientId, message);
        break;
      case 'unsubscribe':
        this.handleUnsubscription(clientId, message);
        break;
      case 'ping':
        // Client-initiated ping
        client.isAlive = true;
        client.lastPing = Date.now();
        this.sendToClient(clientId, { 
          type: 'pong', 
          timestamp: new Date().toISOString(), 
        });
        break;
      case 'reconnect':
        // Handle reconnection with previous session data
        this.handleReconnection(clientId, message);
        break;
      default:
        this.sendToClient(clientId, {
          type: 'error',
          message: `Unknown message type: ${message.type}`,
        });
    }
  }

  handleAuthentication(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    // In production, verify JWT token here
    const { userId, token } = message;
    
    if (userId) {
      client.userId = userId;
      
      // Add to user connections map
      if (!this.userConnections.has(userId)) {
        this.userConnections.set(userId, new Set());
      }
      this.userConnections.get(userId).add(clientId);

      this.sendToClient(clientId, {
        type: 'authenticated',
        userId,
        timestamp: new Date().toISOString(),
      });

      console.log(`Client ${clientId} authenticated as user ${userId}`);
    } else {
      this.sendToClient(clientId, {
        type: 'error',
        message: 'Authentication failed',
      });
    }
  }

  handleReconnection(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { previousClientId, userId, subscriptions } = message;
    
    console.log(`Client ${clientId} reconnecting (previous: ${previousClientId})`);

    // Restore user ID if provided
    if (userId) {
      client.userId = userId;
      
      if (!this.userConnections.has(userId)) {
        this.userConnections.set(userId, new Set());
      }
      this.userConnections.get(userId).add(clientId);
    }

    // Restore subscriptions if provided
    if (Array.isArray(subscriptions)) {
      subscriptions.forEach(channel => {
        client.subscriptions.add(channel);
      });
    }

    this.sendToClient(clientId, {
      type: 'reconnected',
      clientId,
      userId: client.userId,
      subscriptions: Array.from(client.subscriptions),
      timestamp: new Date().toISOString(),
    });

    console.log(`Client ${clientId} reconnected successfully`);
  }

  handleSubscription(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { channel } = message;
    if (channel) {
      client.subscriptions.add(channel);
      this.sendToClient(clientId, {
        type: 'subscribed',
        channel,
        timestamp: new Date().toISOString(),
      });
      console.log(`Client ${clientId} subscribed to ${channel}`);
    }
  }

  handleUnsubscription(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { channel } = message;
    if (channel) {
      client.subscriptions.delete(channel);
      this.sendToClient(clientId, {
        type: 'unsubscribed',
        channel,
        timestamp: new Date().toISOString(),
      });
      console.log(`Client ${clientId} unsubscribed from ${channel}`);
    }
  }

  handleDisconnection(clientId) {
    const client = this.clients.get(clientId);
    if (client) {
      // Remove from user connections
      if (client.userId && this.userConnections.has(client.userId)) {
        this.userConnections.get(client.userId).delete(clientId);
        if (this.userConnections.get(client.userId).size === 0) {
          this.userConnections.delete(client.userId);
        }
      }
      
      this.clients.delete(clientId);
      console.log(`WebSocket client disconnected: ${clientId}`);
    }
  }

  sendToClient(clientId, message) {
    const client = this.clients.get(clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(JSON.stringify(message));
        return true;
      } catch (error) {
        console.error('Error sending message to client:', error);
        this.handleDisconnection(clientId);
        return false;
      }
    }
    return false;
  }

  sendToUser(userId, message) {
    const clientIds = this.userConnections.get(userId);
    if (clientIds) {
      let sentCount = 0;
      clientIds.forEach(clientId => {
        if (this.sendToClient(clientId, message)) {
          sentCount++;
        }
      });
      return sentCount > 0;
    }
    return false;
  }

  broadcast(message, channel = null) {
    let sentCount = 0;
    this.clients.forEach((client, clientId) => {
      if (!channel || client.subscriptions.has(channel)) {
        if (this.sendToClient(clientId, message)) {
          sentCount++;
        }
      }
    });
    return sentCount;
  }

  // Workflow execution events
  notifyWorkflowStarted(userId, executionId, workflowId) {
    return this.sendToUser(userId, {
      type: 'workflow_started',
      executionId,
      workflowId,
      timestamp: new Date().toISOString(),
    });
  }

  notifyWorkflowProgress(userId, executionId, nodeId, status, data = null) {
    return this.sendToUser(userId, {
      type: 'workflow_progress',
      executionId,
      nodeId,
      status,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  notifyWorkflowCompleted(userId, executionId, success, result = null, error = null) {
    return this.sendToUser(userId, {
      type: 'workflow_completed',
      executionId,
      success,
      result,
      error,
      timestamp: new Date().toISOString(),
    });
  }

  // Schedule events
  notifyScheduleExecuted(userId, scheduleId, executionId, success) {
    return this.sendToUser(userId, {
      type: 'schedule_executed',
      scheduleId,
      executionId,
      success,
      timestamp: new Date().toISOString(),
    });
  }

  // Webhook events - for instant webhook feedback in UI
  notifyWebhookTriggered(userId, webhookId, workflowId, executionId, webhookData) {
    this.sendToUser(userId, {
      type: 'webhook_triggered',
      webhookId,
      workflowId,
      executionId,
      method: webhookData.method,
      timestamp: new Date().toISOString(),
      data: {
        headers: webhookData.headers ? Object.keys(webhookData.headers) : [],
        hasBody: !!webhookData.body && Object.keys(webhookData.body).length > 0,
        queryParams: webhookData.query ? Object.keys(webhookData.query) : [],
        ip: webhookData.ip,
      },
    });
    
    // Also broadcast to webhook channel for any listeners
    this.broadcast({
      type: 'webhook_triggered',
      webhookId,
      workflowId,
      executionId,
      timestamp: new Date().toISOString(),
    }, `webhook:${webhookId}`);
  }

  // System events
  notifySystemStatus(status, message) {
    return this.broadcast({
      type: 'system_status',
      status,
      message,
      timestamp: new Date().toISOString(),
    }, 'system');
  }

  // ============================================
  // EXECUTION LOG STREAMING EVENTS
  // ============================================

  /**
   * Send a log entry to the user in real-time
   * @param {string} userId 
   * @param {string} executionId 
   * @param {Object} logEntry - Log entry with id, timestamp, level, nodeId, nodeName, message, data
   */
  notifyLogEntry(userId, executionId, logEntry) {
    return this.sendToUser(userId, {
      type: 'log',
      executionId,
      entry: logEntry,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send node status update (running, success, error)
   * @param {string} userId 
   * @param {string} executionId 
   * @param {string} nodeId 
   * @param {string} status - 'pending', 'running', 'success', 'error'
   * @param {Object} data - Optional data (inputs, outputs, error, executionTime)
   */
  notifyNodeStatus(userId, executionId, nodeId, status, data = null) {
    return this.sendToUser(userId, {
      type: 'nodeStatus',
      executionId,
      nodeId,
      status,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send execution complete event with full summary
   * @param {string} userId 
   * @param {string} executionId 
   * @param {Object} summary - Full ExecutionSummary object
   */
  notifyExecutionComplete(userId, executionId, summary) {
    return this.sendToUser(userId, {
      type: 'executionComplete',
      executionId,
      summary,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send execution progress update (completed/total nodes)
   * @param {string} userId 
   * @param {string} executionId 
   * @param {number} completedNodes 
   * @param {number} totalNodes 
   */
  notifyExecutionProgress(userId, executionId, completedNodes, totalNodes) {
    return this.sendToUser(userId, {
      type: 'executionProgress',
      executionId,
      completedNodes,
      totalNodes,
      progress: totalNodes > 0 ? (completedNodes / totalNodes) * 100 : 0,
      timestamp: new Date().toISOString(),
    });
  }

  // ============================================
  // DASHBOARD EXECUTION EVENTS (broadcast to 'executions' channel)
  // ============================================

  /**
   * Broadcast execution started event to all subscribers of 'executions' channel
   */
  broadcastExecutionStarted(executionId, workflowId, workflowName, userId) {
    const message = {
      type: 'execution_started',
      executionId,
      workflowId,
      workflowName,
      status: 'running',
      startedAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
    };
    
    // Send to specific user
    if (userId) {
      this.sendToUser(userId, message);
    }
    
    // Also broadcast to executions channel
    return this.broadcast(message, 'executions');
  }

  /**
   * Broadcast execution completed event
   */
  broadcastExecutionCompleted(executionId, workflowId, workflowName, userId, result = null) {
    const message = {
      type: 'execution_completed',
      executionId,
      workflowId,
      workflowName,
      status: 'success',
      completedAt: new Date().toISOString(),
      nodesExecuted: result?.nodesExecuted || 0,
      totalNodes: result?.totalNodes || 0,
      timestamp: new Date().toISOString(),
    };
    
    if (userId) {
      this.sendToUser(userId, message);
    }
    
    return this.broadcast(message, 'executions');
  }

  /**
   * Broadcast execution failed event
   */
  broadcastExecutionFailed(executionId, workflowId, workflowName, userId, error = null) {
    const message = {
      type: 'execution_failed',
      executionId,
      workflowId,
      workflowName,
      status: 'error',
      completedAt: new Date().toISOString(),
      error: error?.message || error || 'Unknown error',
      timestamp: new Date().toISOString(),
    };
    
    if (userId) {
      this.sendToUser(userId, message);
    }
    
    return this.broadcast(message, 'executions');
  }

  /**
   * Broadcast execution progress (nodes completed)
   */
  broadcastExecutionProgress(executionId, workflowId, nodesExecuted, totalNodes, userId) {
    const message = {
      type: 'execution_progress',
      executionId,
      workflowId,
      status: 'running',
      nodesExecuted,
      totalNodes,
      progress: totalNodes > 0 ? Math.round((nodesExecuted / totalNodes) * 100) : 0,
      timestamp: new Date().toISOString(),
    };
    
    if (userId) {
      this.sendToUser(userId, message);
    }
    
    return this.broadcast(message, 'executions');
  }

  getStats() {
    return {
      totalClients: this.clients.size,
      authenticatedUsers: this.userConnections.size,
      connections: Array.from(this.clients.values()).map(client => ({
        id: client.id,
        userId: client.userId,
        subscriptions: Array.from(client.subscriptions),
        isAlive: client.isAlive,
        connectedAt: client.connectedAt,
        lastPing: client.lastPing,
      })),
    };
  }

  /**
   * Graceful shutdown - close all connections
   */
  shutdown() {
    console.log('Shutting down WebSocket service...');
    
    this.stopHeartbeat();
    
    // Notify all clients about shutdown
    this.broadcast({
      type: 'system_shutdown',
      message: 'Server is shutting down',
      timestamp: new Date().toISOString(),
    });

    // Close all client connections
    this.clients.forEach((client, clientId) => {
      try {
        client.ws.close(1001, 'Server shutting down');
      } catch (error) {
        console.error(`Error closing client ${clientId}:`, error);
      }
    });

    // Close WebSocket server
    if (this.wss) {
      this.wss.close(() => {
        console.log('WebSocket server closed');
      });
    }

    this.clients.clear();
    this.userConnections.clear();
  }
}

// Singleton instance
const webSocketService = new WebSocketService();

module.exports = webSocketService;
