/**
 * Security Middleware
 * Input validation and sanitization for server routes
 */

const rateLimit = require('express-rate-limit');

// Input sanitization function
const sanitizeString = (str) => {
    if (typeof str !== 'string') return str;
    
    return str
        .replace(/[<>"'&]/g, '') // Remove potential XSS characters
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim()
        .substring(0, 1000); // Limit length
};

// Validate and sanitize request body
const validateAndSanitizeInput = (req, res, next) => {
    if (req.body && typeof req.body === 'object') {
        for (const key in req.body) {
            if (typeof req.body[key] === 'string') {
                req.body[key] = sanitizeString(req.body[key]);
            }
        }
    }
    
    if (req.query && typeof req.query === 'object') {
        for (const key in req.query) {
            if (typeof req.query[key] === 'string') {
                req.query[key] = sanitizeString(req.query[key]);
            }
        }
    }
    
    next();
};

// IP-based rate limiting for suspicious activities
const suspiciousActivityLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 5, // Very limited attempts
    message: { error: 'Suspicious activity detected. Access temporarily restricted.' },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
});

// Validate admin permissions more strictly
const validateAdminAccess = async (req, res, next) => {
    // Check if user has valid session and recent activity
    if (req.user) {
        const now = new Date();
        const tokenIat = new Date(req.user.iat * 1000);
        const hoursSinceToken = (now - tokenIat) / (1000 * 60 * 60);
        
        // Force re-authentication after 8 hours
        if (hoursSinceToken > 8) {
            return res.status(401).json({ 
                error: 'Session expired. Please login again.',
                requiresReauth: true 
            });
        }
        
        // Add activity timestamp
        req.user.lastActivity = now;
    }
    
    next();
};

// Security headers middleware
const securityHeaders = (req, res, next) => {
    // Prevent embedding in frames (clickjacking protection)
    res.setHeader('X-Frame-Options', 'DENY');
    
    // Prevent MIME type sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');
    
    // Referrer policy for privacy
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    
    // Prevent XSS attacks
    res.setHeader('X-XSS-Protection', '1; mode=block');
    
    next();
};

// Request logging for security monitoring
const securityLogger = (req, res, next) => {
    const clientIP = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('User-Agent') || 'Unknown';
    const method = req.method;
    const url = req.originalUrl;
    
    // Log suspicious patterns (only actual attack vectors)
    const suspiciousPatterns = [
        /\.\.[\/\\]/, // Directory traversal attempts
        /<script[^>]*>/i, // XSS script injection
        /javascript:/i, // Javascript protocol in URLs
        /on\w+\s*=/i, // Event handler injection (onclick=, onerror=, etc)
        /union\s+(all\s+)?select/i, // SQL injection attempts
        /;\s*drop\s+table/i, // SQL drop table
        /;\s*delete\s+from/i, // SQL delete
        /eval\s*\(/i, // Code injection via eval
        /exec\s*\(/i, // Code execution
        /system\s*\(/i, // System command execution
        /\/etc\/passwd/i, // Linux password file access
        /\/windows\/system32/i, // Windows system file access
        /\.\.(\/|\\)/, // Path traversal
        /%00/, // Null byte injection
        /base64_decode/i, // Potential payload decoding
    ];
    
    const isSuspicious = suspiciousPatterns.some(pattern => 
        pattern.test(url) || pattern.test(JSON.stringify(req.body))
    );
    
    if (isSuspicious) {
        console.warn(`[SECURITY] Suspicious request from ${clientIP}: ${method} ${url}`, {
            userAgent,
            body: req.body,
            query: req.query
        });
    }
    
    next();
};

module.exports = {
    validateAndSanitizeInput,
    suspiciousActivityLimiter,
    validateAdminAccess,
    securityHeaders,
    securityLogger
};