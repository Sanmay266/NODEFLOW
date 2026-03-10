const rateLimit = require('express-rate-limit');

const isDevelopment = process.env.NODE_ENV !== 'production' || process.env.DISABLE_RATE_LIMIT === 'true';

/**
 * General API rate limiter
 * Development: 1000 requests per 15 minutes (very permissive for testing)
 * Production: 100 requests per 15 minutes per IP
 */
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: isDevelopment ? 1000 : 100, // Much more permissive in development
    message: {
        error: 'Too many requests from this IP, please try again later.',
        retryAfter: '15 minutes',
    },
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    skip: (req) => {
        // Skip rate limiting for localhost in development
        if (isDevelopment && (req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1')) {
            return true;
        }
        return false;
    },
});

/**
 * Strict rate limiter for authentication endpoints
 * Development: 100 requests per 15 minutes (permissive for testing)
 * Production: 5 requests per 15 minutes
 */
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: isDevelopment ? 100 : 5, // More lenient in development
    message: {
        error: 'Too many authentication attempts, please try again later.',
        retryAfter: '15 minutes',
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // Don't count successful requests
    skip: (req) => {
        // Skip rate limiting for localhost in development
        if (isDevelopment && (req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1')) {
            return true;
        }
        return false;
    },
});

/**
 * Workflow execution rate limiter
 * Development: 100 executions per minute (permissive for testing)
 * Production: 20 executions per minute per IP
 */
const executionLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: isDevelopment ? 100 : 20,
    message: {
        error: 'Too many workflow executions, please slow down.',
        retryAfter: '1 minute',
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        if (isDevelopment && (req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1')) {
            return true;
        }
        return false;
    },
});

/**
 * Webhook rate limiter
 * Development: 500 requests per minute (permissive for testing)
 * Production: 100 requests per minute per IP (webhooks can be high volume)
 */
const webhookLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: isDevelopment ? 500 : 100,
    message: {
        error: 'Webhook rate limit exceeded.',
        retryAfter: '1 minute',
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        if (isDevelopment && (req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1')) {
            return true;
        }
        return false;
    },
});

module.exports = {
    apiLimiter,
    authLimiter,
    executionLimiter,
    webhookLimiter,
};
