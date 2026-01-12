/**
 * Exam Monitor Server
 * Express + MongoDB backend for exam monitoring system
 */

require('dotenv').config();

// Validate environment variables before starting server
const { validateEnvironment } = require('./utils/validation');
validateEnvironment();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');

// Configuration
const helmetConfig = require('./config/helmet');
const corsOptions = require('./config/cors');
const { generalLimiter, authLimiter, clientLimiter } = require('./config/rateLimiting');
const { httpsRedirect, configureHelmet, logHTTPSStatus } = require('./middleware/httpsEnforcement');

// Routes
const authRoutes = require('./routes/auth');
const clientRoutes = require('./routes/client');
const adminRoutes = require('./routes/admin');
const adminsRoutes = require('./routes/admins');
const flaglistRoutes = require('./routes/flaglist');
const settingsRoutes = require('./routes/settings');
const buildsRoutes = require('./routes/builds');
const registrationsRoutes = require('./routes/registrations');
const ipWhitelistRoutes = require('./routes/ip-whitelist');
const ipBlacklistRoutes = require('./routes/ip-blacklist');
const bssidRoutes = require('./routes/bssid');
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

// HTTPS enforcement (production only)
app.use(httpsRedirect);

// Security middleware - helmet for various HTTP headers
app.use(configureHelmet());

// Cookie parser for secure cookie handling
app.use(cookieParser(process.env.COOKIE_SECRET || process.env.JWT_SECRET));

// CORS configuration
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

// NoSQL injection protection - sanitize user input
// Removes prohibited characters from query strings and request bodies
app.use(mongoSanitize({
    replaceWith: '_', // Replace prohibited characters with underscore
    onSanitize: ({ req, key }) => {
        console.warn(`🛡️  NoSQL injection attempt sanitized: ${key} in ${req.path}`);
        console.warn(`   IP: ${req.ip}, Method: ${req.method}`);
    }
}));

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
app.use('/api/ip-blacklist', validateAdminAccess, ipBlacklistRoutes);
app.use('/api/bssid', validateAdminAccess, bssidRoutes);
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
            logHTTPSStatus();
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });
