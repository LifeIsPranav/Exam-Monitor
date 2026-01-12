/**
 * CORS Configuration
 * Cross-Origin Resource Sharing settings
 */

const { logCORSViolation } = require('../utils/securityLogger');

// Allowed origins for admin dashboard (add production URLs here)
const allowedAdminOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
    process.env.ADMIN_ORIGIN, // From env for production
].filter(Boolean);

const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like Python desktop clients, mobile apps, Postman, curl)
        // Desktop applications don't send an Origin header
        if (!origin) {
            return callback(null, true);
        }
        
        // Check if the origin is in the allowed admin origins list
        if (allowedAdminOrigins.includes(origin)) {
            return callback(null, true);
        }
        
        // Reject all other origins (browser-based requests from unauthorized domains)
        console.warn(`🚫 CORS blocked request from unauthorized origin: ${origin}`);
        
        // Log CORS violation (create minimal req object for logging)
        logCORSViolation(origin, { ip: 'unknown', path: 'unknown', method: 'unknown' });
        
        callback(new Error('Not allowed by CORS'));
    },
    credentials: true, // Allow cookies to be sent
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Client-Version'],
    exposedHeaders: ['Set-Cookie'],
    maxAge: 86400, // Cache preflight for 24 hours
};

module.exports = corsOptions;
