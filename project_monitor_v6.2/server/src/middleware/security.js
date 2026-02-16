/**
 * Security Middleware
 * Input validation and sanitization for server routes
 */

const rateLimit = require('express-rate-limit');
const {
    logNoSQLInjectionAttempt,
    logMassAssignmentAttempt,
    logBSSIDValidationFailed
} = require('../utils/securityLogger');

// Input sanitization function
const sanitizeString = (str) => {
    if (typeof str !== 'string') return str;
    
    return str
        .replace(/[<>"'&]/g, '') // Remove potential XSS characters
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim()
        .substring(0, 1000); // Limit length
};

// BSSID/MAC address validation
const isValidBSSID = (bssid) => {
    if (!bssid || typeof bssid !== 'string') return false;
    
    // Valid MAC/BSSID formats:
    // - XX:XX:XX:XX:XX:XX (colon separated)
    // - XX-XX-XX-XX-XX-XX (hyphen separated)
    // Where XX is a hexadecimal pair (00-FF)
    const bssidRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    return bssidRegex.test(bssid.trim());
};

// Validate BSSID fields in request
const validateBSSIDFields = (obj, path = '') => {
    if (obj === null || obj === undefined) return;
    
    if (typeof obj === 'object' && !Array.isArray(obj)) {
        for (const key in obj) {
            // Check if field name suggests it's a BSSID/MAC address
            const isBSSIDField = /bssid|mac/i.test(key);
            
            if (isBSSIDField && typeof obj[key] === 'string' && obj[key].trim()) {
                if (!isValidBSSID(obj[key])) {
                    throw new Error(`Invalid ${key} format. Expected XX:XX:XX:XX:XX:XX or XX-XX-XX-XX-XX-XX`);
                }
            }
            
            // Recursively check nested objects
            if (typeof obj[key] === 'object' && obj[key] !== null) {
                validateBSSIDFields(obj[key], `${path}.${key}`);
            }
        }
    } else if (Array.isArray(obj)) {
        // Check each element in array
        obj.forEach((item, index) => {
            if (typeof item === 'object' && item !== null) {
                validateBSSIDFields(item, `${path}[${index}]`);
            }
        });
    }
};

// Mass assignment protection - detect dangerous fields
const preventMassAssignment = (obj, path = '', req = null) => {
    if (obj === null || obj === undefined) return;
    
    // Dangerous fields that should never be modifiable via user input
    const protectedFields = [
        // System fields
        '_id', '__v', 'id',
        // Security fields
        'isSuperadmin', 'superadmin',
        // Internal state fields
        'failedLoginAttempts', 'lockedUntil',
        // Timestamp fields (should be system-managed)
        'createdAt', 'updatedAt', 'lastLogin',
        // Mongoose internal
        '__t', '$__', 'isNew'
    ];
    
    // Role/permission fields that require special handling
    const sensitiveFields = [
        'role', 'permissions', 'isActive', 'createdBy'
    ];
    
    if (typeof obj === 'object' && !Array.isArray(obj)) {
        for (const key in obj) {
            const lowerKey = key.toLowerCase();
            
            // Block absolutely protected fields
            if (protectedFields.some(field => lowerKey === field.toLowerCase())) {
                // Log security event
                if (req) {
                    logMassAssignmentAttempt(key, req);
                }
                throw new Error(`Mass assignment attempt detected: '${key}' field cannot be modified via user input`);
            }
            
            // Warn about sensitive fields (logged but allowed, as validation handles these)
            if (sensitiveFields.some(field => lowerKey === field.toLowerCase())) {
                console.warn(`⚠️  Sensitive field '${key}' in user input - ensure proper authorization`);
            }
            
            // Recursively check nested objects
            if (typeof obj[key] === 'object' && obj[key] !== null) {
                preventMassAssignment(obj[key], `${path}.${key}`, req);
            }
        }
    } else if (Array.isArray(obj)) {
        obj.forEach((item, index) => {
            if (typeof item === 'object' && item !== null) {
                preventMassAssignment(item, `${path}[${index}]`, req);
            }
        });
    }
};

// NoSQL injection prevention - detect and reject dangerous operators
const preventNoSQLInjection = (obj, path = '', req = null) => {
    if (obj === null || obj === undefined) return obj;
    
    // Dangerous MongoDB operators that should never come from user input
    const dangerousOperators = [
        '$where', '$function', '$accumulator', '$expr',
        '$jsonSchema', '$regex', '$text', '$mod'
    ];
    
    if (typeof obj === 'object') {
        for (const key in obj) {
            // Block dangerous operators in user input
            if (dangerousOperators.includes(key)) {
                // Log security event
                if (req) {
                    logNoSQLInjectionAttempt(path || key, key, req);
                }
                throw new Error(`Potential NoSQL injection detected: ${key} operator not allowed in user input`);
            }
            
            // Recursively check nested objects
            if (typeof obj[key] === 'object' && obj[key] !== null) {
                preventNoSQLInjection(obj[key], `${path}.${key}`, req);
            }
        }
    }
    
    return obj;
};

// Validate and sanitize request body
const validateAndSanitizeInput = (req, res, next) => {
    try {
        // Check for NoSQL injection attempts in body, query, and params
        if (req.body && typeof req.body === 'object') {
            preventNoSQLInjection(req.body, 'body', req);
            preventMassAssignment(req.body, 'body', req);
            validateBSSIDFields(req.body);
            
            for (const key in req.body) {
                if (typeof req.body[key] === 'string') {
                    req.body[key] = sanitizeString(req.body[key]);
                }
            }
        }
        
        if (req.query && typeof req.query === 'object') {
            preventNoSQLInjection(req.query, 'query', req);
            preventMassAssignment(req.query, 'query', req);
            validateBSSIDFields(req.query);
            
            for (const key in req.query) {
                if (typeof req.query[key] === 'string') {
                    req.query[key] = sanitizeString(req.query[key]);
                }
            }
        }
        
        if (req.params && typeof req.params === 'object') {
            preventNoSQLInjection(req.params, 'params', req);
        }
        
        next();
    } catch (error) {
        console.warn(`🚨 Security validation failed: ${error.message}`);
        console.warn(`   IP: ${req.ip}, Path: ${req.path}, Method: ${req.method}`);
        
        // Determine error type for appropriate response
        if (error.message.includes('BSSID') || error.message.includes('MAC')) {
            logBSSIDValidationFailed(error.message, req);
            return res.status(400).json({ 
                error: 'Invalid BSSID/MAC address format',
                message: error.message
            });
        }
        
        if (error.message.includes('Mass assignment')) {
            return res.status(400).json({ 
                error: 'Invalid field in request',
                message: 'Request contains protected fields that cannot be modified'
            });
        }
        
        return res.status(400).json({ 
            error: 'Invalid request format detected',
            message: 'Request contains potentially dangerous operators'
        });
    }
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