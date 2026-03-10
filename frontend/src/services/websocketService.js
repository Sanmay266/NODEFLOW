/**
 * WebSocket Service with Automatic Reconnection
 * Features:
 * - Exponential backoff reconnection
 * - Connection health monitoring
 * - Message queue for offline scenarios
 * - Heartbeat/ping-pong mechanism
 */

class WebSocketService {
  constructor() {
    this.ws = null;
    this.clientId = null;
    this.userId = null;
    this.subscriptions = new Set();
    this.messageQueue = [];
    this.eventHandlers = new Map();
    
    // Connection state
    this.isConnected = false;
    this.isConnecting = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000; // Start with 1 second
    this.maxReconnectDelay = 30000; // Max 30 seconds
    this.reconnectTimer = null;
    
    // Heartbeat
    this.heartbeatInterval = null;
    this.heartbeatTimeout = null;
    this.serverHeartbeatInterval = 30000; // Will be updated from server
    this.missedHeartbeats = 0;
    this.maxMissedHeartbeats = 3;
    
    // Message queue settings
    this.maxQueueSize = 100;
  }

  /**
   * Connect to WebSocket server
   */
  connect(url = null, userId = null) {
    // Use provided URL, environment variable, or fallback to localhost
    const wsUrl = url || process.env.REACT_APP_WS_URL || 'ws://localhost:4000/ws';
    
    if (this.isConnecting || this.isConnected) {
      console.log('WebSocket already connected or connecting');
      return;
    }

    this.isConnecting = true;
    this.userId = userId;

    try {
      console.log(`Connecting to WebSocket: ${url}`);
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        
        this.emit('connected', { clientId: this.clientId });
        this.startHeartbeat();
        this.processMessageQueue();
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.emit('error', error);
      };

      this.ws.onclose = (event) => {
        console.log(`WebSocket closed: code=${event.code}, reason=${event.reason}`);
        this.isConnected = false;
        this.isConnecting = false;
        
        this.stopHeartbeat();
        this.emit('disconnected', { code: event.code, reason: event.reason });
        
        if (event.code !== 1000 && event.code !== 1001) {
          this.scheduleReconnect();
        }
      };

    } catch (error) {
      console.error('Error creating WebSocket connection:', error);
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      this.emit('reconnect_failed', { attempts: this.reconnectAttempts });
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts),
      this.maxReconnectDelay
    );

    console.log(`Scheduling reconnection attempt ${this.reconnectAttempts + 1} in ${delay}ms`);
    this.emit('reconnecting', { attempt: this.reconnectAttempts + 1, delay });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.reconnect();
    }, delay);
  }

  reconnect() {
    console.log(`Reconnecting... (attempt ${this.reconnectAttempts})`);
    
    if (this.ws) {
      try {
        this.ws.close();
      } catch (error) {
        console.error('Error closing existing connection:', error);
      }
      this.ws = null;
    }

    const url = process.env.REACT_APP_WS_URL || 'ws://localhost:4000/ws';
    this.connect(url, this.userId);

    if (this.isConnected && this.clientId) {
      this.send({
        type: 'reconnect',
        previousClientId: this.clientId,
        userId: this.userId,
        subscriptions: Array.from(this.subscriptions)
      });
    }
  }

  startHeartbeat() {
    this.stopHeartbeat();
    
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected) {
        this.send({ type: 'ping' });
        
        this.heartbeatTimeout = setTimeout(() => {
          this.missedHeartbeats++;
          console.warn(`Missed heartbeat ${this.missedHeartbeats}/${this.maxMissedHeartbeats}`);
          
          if (this.missedHeartbeats >= this.maxMissedHeartbeats) {
            console.error('Connection appears dead, forcing reconnection');
            this.forceReconnect();
          }
        }, 5000);
      }
    }, this.serverHeartbeatInterval);
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }
    this.missedHeartbeats = 0;
  }

  forceReconnect() {
    console.log('Forcing reconnection...');
    this.stopHeartbeat();
    
    if (this.ws) {
      try {
        this.ws.close();
      } catch (error) {
        console.error('Error closing connection:', error);
      }
    }
    
    this.isConnected = false;
    this.scheduleReconnect();
  }

  handleMessage(message) {
    const { type } = message;

    switch (type) {
      case 'connected':
        this.clientId = message.clientId;
        this.serverHeartbeatInterval = message.heartbeatInterval || 30000;
        
        if (this.userId) {
          this.authenticate(this.userId);
        }
        
        this.subscriptions.forEach(channel => {
          this.subscribe(channel);
        });
        break;

      case 'authenticated':
        console.log('Authenticated as user:', message.userId);
        this.emit('authenticated', message);
        break;

      case 'reconnected':
        console.log('Reconnected successfully');
        this.clientId = message.clientId;
        this.emit('reconnected', message);
        break;

      case 'pong':
        this.missedHeartbeats = 0;
        if (this.heartbeatTimeout) {
          clearTimeout(this.heartbeatTimeout);
          this.heartbeatTimeout = null;
        }
        break;

      case 'subscribed':
        console.log('Subscribed to channel:', message.channel);
        this.emit('subscribed', message);
        break;

      case 'unsubscribed':
        console.log('Unsubscribed from channel:', message.channel);
        this.emit('unsubscribed', message);
        break;

      case 'error':
        console.error('WebSocket error:', message.message);
        this.emit('error', message);
        break;

      case 'system_shutdown':
        console.warn('Server is shutting down');
        this.emit('system_shutdown', message);
        this.maxReconnectAttempts = 0;
        break;

      default:
        this.emit(type, message);
        break;
    }
  }

  send(message) {
    if (this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(message));
        return true;
      } catch (error) {
        console.error('Error sending message:', error);
        this.queueMessage(message);
        return false;
      }
    } else {
      this.queueMessage(message);
      return false;
    }
  }

  queueMessage(message) {
    if (message.type === 'ping' || message.type === 'pong') {
      return;
    }

    if (this.messageQueue.length >= this.maxQueueSize) {
      console.warn('Message queue full, dropping oldest message');
      this.messageQueue.shift();
    }

    this.messageQueue.push({
      message,
      timestamp: Date.now()
    });

    console.log(`Message queued (${this.messageQueue.length} in queue)`);
  }

  processMessageQueue() {
    if (this.messageQueue.length === 0) {
      return;
    }

    console.log(`Processing ${this.messageQueue.length} queued messages`);

    const messages = [...this.messageQueue];
    this.messageQueue = [];

    messages.forEach(({ message, timestamp }) => {
      if (Date.now() - timestamp > 5 * 60 * 1000) {
        console.warn('Dropping old queued message:', message.type);
        return;
      }

      this.send(message);
    });
  }

  authenticate(userId, token = null) {
    this.userId = userId;
    this.send({
      type: 'authenticate',
      userId,
      token
    });
  }

  subscribe(channel) {
    this.subscriptions.add(channel);
    this.send({
      type: 'subscribe',
      channel
    });
  }

  unsubscribe(channel) {
    this.subscriptions.delete(channel);
    this.send({
      type: 'unsubscribe',
      channel
    });
  }

  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event).push(handler);
  }

  off(event, handler) {
    if (!this.eventHandlers.has(event)) {
      return;
    }
    const handlers = this.eventHandlers.get(event);
    const index = handlers.indexOf(handler);
    if (index !== -1) {
      handlers.splice(index, 1);
    }
  }

  emit(event, data) {
    if (!this.eventHandlers.has(event)) {
      return;
    }
    this.eventHandlers.get(event).forEach(handler => {
      try {
        handler(data);
      } catch (error) {
        console.error(`Error in event handler for ${event}:`, error);
      }
    });
  }

  disconnect() {
    console.log('Disconnecting WebSocket...');
    this.maxReconnectAttempts = 0;
    this.stopHeartbeat();
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client disconnect');
      } catch (error) {
        console.error('Error closing WebSocket:', error);
      }
      this.ws = null;
    }
    
    this.isConnected = false;
    this.isConnecting = false;
  }

  getConnectionState() {
    return {
      isConnected: this.isConnected,
      isConnecting: this.isConnecting,
      reconnectAttempts: this.reconnectAttempts,
      queuedMessages: this.messageQueue.length,
      subscriptions: Array.from(this.subscriptions)
    };
  }
}

// Singleton instance
const websocketService = new WebSocketService();

export default websocketService;
