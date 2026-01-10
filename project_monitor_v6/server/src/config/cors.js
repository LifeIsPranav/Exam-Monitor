/**
 * CORS Configuration
 * Cross-Origin Resource Sharing settings
 */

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
        // Allow requests with no origin (like mobile apps, curl, or exam clients)
        if (!origin) {
            return callback(null, true);
        }
        
        // Check if it's an allowed admin origin
        if (allowedAdminOrigins.includes(origin)) {
            return callback(null, true);
        }
        
        // Allow any origin for client routes (exam clients can be anywhere)
        // The specific route handlers will validate client requests
        callback(null, true);
    },
    credentials: true, // Allow cookies to be sent
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Client-Version'],
    exposedHeaders: ['Set-Cookie'],
    maxAge: 86400, // Cache preflight for 24 hours
};

module.exports = corsOptions;
