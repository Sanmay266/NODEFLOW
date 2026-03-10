/**
 * Application configuration module
 * Centralizes all configuration settings with environment variable support
 */

// Validate required environment variables in production
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required in production');
}

// JWT Configuration
const JWT_CONFIG = {
  secret: process.env.JWT_SECRET || 'dev-secret-key-change-in-production',
  expiresIn: process.env.JWT_EXPIRES_IN || '7d', // 7 days for development
  algorithm: 'HS256',
};

// Email Configuration
const EMAIL_CONFIG = {
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'your-email@gmail.com',
    pass: process.env.EMAIL_PASS || 'your-app-password',
  },
  from: process.env.EMAIL_FROM || process.env.EMAIL_USER || 'noreply@nodeflow.com',
};

// Server Configuration
const SERVER_CONFIG = {
  port: parseInt(process.env.PORT) || 4000,
  host: process.env.HOST || 'localhost',
  // API Base URL for internal use and documentation
  apiBaseUrl: process.env.API_BASE_URL || `http://localhost:${parseInt(process.env.PORT) || 4000}`,
  cors: {
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);

      const allowedOrigins = [process.env.FRONTEND_URL || 'http://localhost:3000'];

      // In development, allow any localhost origin
      if (isProduction === false) {
        // Check if origin is localhost or 127.0.0.1
        if (origin.match(/^http:\/\/localhost:\d+$/) || origin.match(/^http:\/\/127\.0\.0\.1:\d+$/)) {
          return callback(null, true);
        }
      }

      if (allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
  },
};


module.exports = {
  JWT_CONFIG,
  EMAIL_CONFIG,
  SERVER_CONFIG,
};