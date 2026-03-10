class WebSocketClient {
  constructor() {
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.listeners = new Map();
    this.isConnected = false;
    this.userId = null;
    this.subscriptions = new Set();
  }

  connect(userId = null) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.hostname}:4000/ws`;
        
        this.ws = new WebSocket(wsUrl);
        this.userId = userId;

        this.ws.onopen = () => {
          this.isConnected = true;
          this.reconnectAttempts = 0;
          
          // Authenticate if userId provided
          if (userId) {
            this.authenticate(userId);
          }
          
          // Resubscribe to channels
          this.subscriptions.forEach(channel => {
            this.subscribe(channel);
          });

          this.emit('connected');
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('WebSocket message parse error:', error);
          }
        };

        this.ws.onclose = (event) => {
          this.isConnected = false;
          this.emit('disconnected', { code: event.code, reason: event.reason });
          
          if (!event.wasClean && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect();
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.emit('error', error);
          reject(error);
        };

      } catch (error) {
        console.error('WebSocket connection error:', error);
        reject(error);
      }
    });
  }

  disconnect() {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
      this.isConnected = false;
    }
  }

  scheduleReconnect() {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    setTimeout(() => {
      if (!this.isConnected) {
        this.connect(this.userId).catch(console.error);
      }
    }, delay);
  }

  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
      return true;
    }
    return false;
  }

  authenticate(userId, token = null) {
    return this.send({
      type: 'authenticate',
      userId,
      token
    });
  }

  subscribe(channel) {
    this.subscriptions.add(channel);
    return this.send({
      type: 'subscribe',
      channel
    });
  }

  unsubscribe(channel) {
    this.subscriptions.delete(channel);
    return this.send({
      type: 'unsubscribe',
      channel
    });
  }

  ping() {
    return this.send({
      type: 'ping'
    });
  }

  handleMessage(message) {
    const { type } = message;
    
    switch (type) {
      case 'connected':
        this.emit('connected', message);
        break;
      case 'authenticated':
        this.emit('authenticated', message);
        break;
      case 'subscribed':
        this.emit('subscribed', message);
        break;
      case 'unsubscribed':
        this.emit('unsubscribed', message);
        break;
      case 'workflow_started':
        this.emit('workflowStarted', message);
        break;
      case 'workflow_progress':
        this.emit('workflowProgress', message);
        break;
      case 'workflow_completed':
        this.emit('workflowCompleted', message);
        break;
      case 'schedule_executed':
        this.emit('scheduleExecuted', message);
        break;
      case 'webhook_triggered':
        this.emit('webhookTriggered', message);
        break;
      case 'log':
        this.emit('logEntry', message);
        break;
      case 'nodeStatus':
        this.emit('nodeStatus', message);
        break;
      case 'executionComplete':
        this.emit('executionComplete', message);
        break;
      case 'executionProgress':
        this.emit('executionProgress', message);
        break;
      case 'system_status':
        this.emit('systemStatus', message);
        break;
      case 'pong':
        this.emit('pong', message);
        break;
      case 'error':
        this.emit('error', message);
        break;
      default:
        // Unknown message type - silently ignore
        break;
    }
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  emit(event, data = null) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('WebSocket event callback error:', error);
        }
      });
    }
  }

  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      readyState: this.ws ? this.ws.readyState : WebSocket.CLOSED,
      reconnectAttempts: this.reconnectAttempts,
      subscriptions: Array.from(this.subscriptions)
    };
  }

  // Check if connected (used by WorkflowDesigner)
  // Note: this shadows the isConnected property but provides method access
  checkConnected() {
    return this.ws && this.ws.readyState === WebSocket.OPEN;
  }
}

// Singleton instance
const webSocketClient = new WebSocketClient();

export default webSocketClient;
