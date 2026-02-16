/**
 * Rate Limiting Configuration
 * Protect API endpoints from abuse
 */

const rateLimit = require('express-rate-limit');
const { logRateLimitExceeded } = require('../utils/securityLogger');

// Rate limit handler - logs security event
const rateLimitHandler = (req, res) => {
    const endpoint = req.path;
    logRateLimitExceeded(endpoint, req);
    
    res.status(429).json({ 
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: req.rateLimit?.resetTime || 'unknown'
    });
};

// General API limiter
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 2000, // limit each IP to 2000 requests per windowMs
    message: { error: 'Too many requests, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler
});

// Stricter rate limiting for auth endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // limit each IP to 20 login attempts per windowMs
    message: { error: 'Too many login attempts, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    handler: rateLimitHandler
});

// Rate limiting for client submissions (generous for exam clients)
const clientLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 60, // limit each IP to 60 requests per minute
    message: { error: 'Too many requests, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler
});

module.exports = {
    generalLimiter,
    authLimiter,
    clientLimiter
};
