/**
 * Exam Monitor Server
 * Express + MongoDB backend for exam monitoring system
 */

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const clientRoutes = require('./routes/client');
const adminRoutes = require('./routes/admin');
const adminsRoutes = require('./routes/admins');
const flaglistRoutes = require('./routes/flaglist');
const settingsRoutes = require('./routes/settings');
const buildsRoutes = require('./routes/builds');
const registrationsRoutes = require('./routes/registrations');
const ipWhitelistRoutes = require('./routes/ip-whitelist');
const adminLogsRoutes = require('./routes/admin-logs');
const permissionRequestsRoutes = require('./routes/permission-requests');

// Security middleware
const { 
    validateAndSanitizeInput, 
    validateAdminAccess,
    securityHeaders,
    securityLogger
} = require('./middleware/security');

const app = express();

// Trust proxy - needed for rate limiting and secure cookies behind reverse proxy
app.set('trust proxy', 1);

// Security middleware - helmet for various HTTP headers
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "blob:"],
        },
    },
    crossOriginEmbedderPolicy: false, // Allow embedding for admin dashboard
}));

// Cookie parser for secure cookie handling
app.use(cookieParser(process.env.COOKIE_SECRET || process.env.JWT_SECRET));

// Rate limiting - general API limiter
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 2000, // limit each IP to 2000 requests per windowMs
    message: { error: 'Too many requests, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Stricter rate limiting for auth endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // limit each IP to 20 login attempts per windowMs
    message: { error: 'Too many login attempts, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
});

// Rate limiting for client submissions (generous for exam clients)
const clientLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 60, // limit each IP to 60 requests per minute
    message: { error: 'Too many requests, please try again later' },
    standardHeaders: true,
    legacyHeaders: false,
});

// CORS configuration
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

app.use(cors(corsOptions));

// Apply general rate limiter to all routes
app.use(generalLimiter);

// Apply security middleware
app.use(securityHeaders);
app.use(securityLogger);
app.use(validateAndSanitizeInput);

// Body parser with size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Routes with specific rate limiters
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/client', clientLimiter, clientRoutes);
app.use('/api/admin', validateAdminAccess, adminRoutes);
app.use('/api/admins', validateAdminAccess, adminsRoutes);
app.use('/api/flaglist', validateAdminAccess, flaglistRoutes);
app.use('/api/settings', validateAdminAccess, settingsRoutes);
app.use('/api/admin', validateAdminAccess, buildsRoutes);
app.use('/api/registrations', validateAdminAccess, registrationsRoutes);
app.use('/api/ip-whitelist', validateAdminAccess, ipWhitelistRoutes);
app.use('/api/admin-logs', validateAdminAccess, adminLogsRoutes);
app.use('/api/permission-requests', validateAdminAccess, permissionRequestsRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Security: Hide server implementation details
app.disable('x-powered-by');

// Security: Prevent API enumeration - catch all unhandled API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
});

// Security: Prevent directory enumeration - catch all non-API routes
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Resource not found' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    
    // Don't leak error details in production
    if (process.env.NODE_ENV === 'production') {
        res.status(500).json({ error: 'Internal server error' });
    } else {
        res.status(500).json({ error: err.message, stack: err.stack });
    }
});

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('Connected to MongoDB');
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server running on port ${PORT} (all interfaces)`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });
