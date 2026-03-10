const express = require('express');
const cors = require('cors');
const http = require('http');
const helmet = require('helmet');
const compression = require('compression');
const { SERVER_CONFIG } = require('./config');
const routes = require('./routes');
const webSocketService = require('./services/WebSocketService');
const schedulerService = require('./services/SchedulerService');
const workerService = require('./services/WorkerService');
const logger = require('./utils/logger');
const { apiLimiter } = require('./middleware/rateLimiter');
const auditService = require('./services/AuditService');
// New advanced services
const executionScheduler = require('./services/ExecutionScheduler');
const executionCleanupService = require('./services/ExecutionCleanupService');
// Initialize Supabase client
require('./config/supabase');

const app = express();

// HTTPS enforcement middleware (production only, explicit opt-in)
if (process.env.NODE_ENV === 'production' && process.env.ENFORCE_HTTPS === 'true') {
  app.use((req, res, next) => {
    // Check if request is secure
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      return next();
    }

    // Redirect HTTP to HTTPS
    const httpsUrl = `https://${req.hostname}${req.url}`;
    logger.warn('Redirecting HTTP to HTTPS', { originalUrl: req.url });
    return res.redirect(301, httpsUrl);
  });
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
  hsts: process.env.NODE_ENV === 'production' ? {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  } : false,
}));

// Response compression middleware (70% bandwidth reduction)
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6, // Balance between speed and compression ratio
  threshold: 1024, // Only compress responses larger than 1KB
}));

// CORS middleware
app.use(cors(SERVER_CONFIG.cors));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting for all API routes
app.use('/api', apiLimiter);

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  next();
});

// API Routes
app.use('/api', routes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'NodeFlow API Server',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: '/api/auth',
      workflows: '/api/workflows',
      executions: '/api/executions',
      health: '/api/health',
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
  });
});

// Global error handler
app.use((err, req, res, _next) => {
  // Log error with winston
  logger.error('Request error', {
    message: err.message,
    stack: err.stack,
    code: err.code,
    status: err.status,
    path: req.path,
    method: req.method,
    userId: req.user?.id,
  });

  // Return error to client
  const isDevelopment = process.env.NODE_ENV === 'development';

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(isDevelopment && { stack: err.stack }),
  });
});

// Global unhandled rejection handler - prevents crashes from unhandled promises
process.on('unhandledRejection', (reason, _promise) => {
  logger.error('Unhandled Promise Rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
  // Don't exit - log and continue
});

// Global uncaught exception handler
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', {
    message: error.message,
    stack: error.stack,
  });
  // For uncaught exceptions, it's safer to exit after logging
  // The process manager (PM2, Docker, etc.) should restart the process
  process.exit(1);
});

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket service
webSocketService.initialize(server);

// Start scheduler service
schedulerService.initialize().catch(console.error);

// Start worker service for background job processing
workerService.start().catch(console.error);

// Start execution scheduler for workflow scheduling
executionScheduler.start().catch(console.error);

// Start execution cleanup service
executionCleanupService.start();

// Log system startup
auditService.log({
  eventType: 'system.startup',
  resource: 'server',
  metadata: {
    port: SERVER_CONFIG.port,
    env: process.env.NODE_ENV || 'development',
  },
}).catch(console.error);

// Graceful shutdown
const gracefulShutdown = async () => {
  console.log('\nReceived shutdown signal. Graceful shutdown...');
  try {
    // Log shutdown
    await auditService.log({
      eventType: 'system.shutdown',
      resource: 'server',
      metadata: { reason: 'graceful' },
    });

    await schedulerService.stop();

    // Stop execution scheduler
    executionScheduler.stop();

    // Stop execution cleanup service
    executionCleanupService.stop();

    // Shutdown services
    const { nodePool, cacheService, tracingService } = require('./services');
    nodePool.shutdown();
    cacheService.shutdown();
    tracingService.shutdown();
    auditService.shutdown();

    server.close(() => {
      console.log('✅ Server closed');
      process.exit(0);
    });
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

// Start server
const PORT = SERVER_CONFIG.port;
server.listen(PORT, () => {
  logger.info(`🚀 NodeFlow API Server running on port ${PORT}`);
  logger.info(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`📚 API Documentation: http://localhost:${PORT}/api/health`);
  logger.info(`🔌 WebSocket endpoint: ws://localhost:${PORT}/ws`);
  logger.info(`⏰ Server started at: ${new Date().toISOString()}`);
});

module.exports = app;
