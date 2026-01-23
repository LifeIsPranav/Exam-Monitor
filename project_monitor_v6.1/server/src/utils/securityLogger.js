/**
 * Security Logger
 * Comprehensive security event logging system
 * NOTE: Superadmin actions are NEVER logged for security reasons
 */

const fs = require('fs').promises;
const path = require('path');

// Security log levels
const LOG_LEVELS = {
    INFO: 'INFO',
    WARNING: 'WARNING',
    CRITICAL: 'CRITICAL',
    ALERT: 'ALERT'
};

// Security event types
const SECURITY_EVENTS = {
    // Authentication
    LOGIN_SUCCESS: 'login_success',
    LOGIN_FAILED: 'login_failed',
    LOGIN_BLOCKED_LOCKED: 'login_blocked_account_locked',
    LOGOUT: 'logout',
    
    // Authorization
    UNAUTHORIZED_ACCESS: 'unauthorized_access_attempt',
    INSUFFICIENT_PERMISSIONS: 'insufficient_permissions',
    
    // Security Violations
    NOSQL_INJECTION_ATTEMPT: 'nosql_injection_attempt',
    MASS_ASSIGNMENT_ATTEMPT: 'mass_assignment_attempt',
    BSSID_VALIDATION_FAILED: 'bssid_validation_failed',
    INVALID_OBJECTID: 'invalid_objectid_injection',
    XSS_ATTEMPT: 'xss_attempt',
    
    // Rate Limiting
    RATE_LIMIT_EXCEEDED: 'rate_limit_exceeded',
    SUSPICIOUS_ACTIVITY: 'suspicious_activity_detected',
    
    // Account Security
    ACCOUNT_LOCKED: 'account_locked',
    ACCOUNT_UNLOCKED: 'account_unlocked',
    PASSWORD_CHANGED: 'password_changed',
    
    // Admin Actions (non-superadmin only)
    ADMIN_CREATED: 'admin_created',
    ADMIN_DELETED: 'admin_deleted',
    ADMIN_UPDATED: 'admin_updated',
    PERMISSION_GRANTED: 'permission_granted',
    PERMISSION_REVOKED: 'permission_revoked',
    
    // Data Operations
    BULK_DELETE: 'bulk_delete_operation',
    DATA_EXPORT: 'data_export',
    SENSITIVE_DATA_ACCESS: 'sensitive_data_access',
    
    // System
    CORS_VIOLATION: 'cors_violation',
    INVALID_TOKEN: 'invalid_token',
    TOKEN_EXPIRED: 'token_expired'
};

/**
 * Get security log file path
 */
const getLogFilePath = () => {
    const logDir = path.join(__dirname, '..', '..', 'logs', 'security');
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return {
        dir: logDir,
        file: path.join(logDir, `security-${date}.log`)
    };
};

/**
 * Ensure log directory exists
 */
const ensureLogDirectory = async () => {
    const { dir } = getLogFilePath();
    try {
        await fs.mkdir(dir, { recursive: true });
    } catch (error) {
        console.error('Failed to create log directory:', error);
    }
};

/**
 * Format log entry
 */
const formatLogEntry = (level, event, details, req) => {
    const timestamp = new Date().toISOString();
    const ip = req ? (req.ip || req.connection?.remoteAddress || 'unknown') : 'system';
    const userAgent = req ? (req.get('User-Agent') || 'unknown') : 'system';
    const path = req ? req.path : 'system';
    const method = req ? req.method : 'SYSTEM';
    const user = req?.user ? req.user.username : 'anonymous';
    
    const logEntry = {
        timestamp,
        level,
        event,
        ip,
        user,
        method,
        path,
        userAgent,
        details: details || {},
        nodeEnv: process.env.NODE_ENV || 'development'
    };
    
    return JSON.stringify(logEntry);
};

/**
 * Write log entry to file
 */
const writeLogToFile = async (logEntry) => {
    try {
        await ensureLogDirectory();
        const { file } = getLogFilePath();
        await fs.appendFile(file, logEntry + '\n', 'utf8');
    } catch (error) {
        console.error('Failed to write security log:', error);
    }
};

/**
 * Main security logging function
 * @param {string} level - Log level (INFO, WARNING, CRITICAL, ALERT)
 * @param {string} event - Security event type
 * @param {Object} details - Additional details
 * @param {Object} req - Express request object
 */
const logSecurityEvent = async (level, event, details = {}, req = null) => {
    // CRITICAL: Never log superadmin actions
    if (req?.user?.isSuperadmin) {
        return; // Silent return - no logging for superadmin
    }
    
    const logEntry = formatLogEntry(level, event, details, req);
    
    // Write to file asynchronously (don't block)
    writeLogToFile(logEntry).catch(err => {
        console.error('Security log write error:', err);
    });
    
    // Console log based on level
    const consoleMessage = `🔒 [SECURITY ${level}] ${event} | User: ${req?.user?.username || 'anonymous'} | IP: ${req?.ip || 'unknown'}`;
    
    switch (level) {
        case LOG_LEVELS.CRITICAL:
        case LOG_LEVELS.ALERT:
            console.error(consoleMessage, details);
            break;
        case LOG_LEVELS.WARNING:
            console.warn(consoleMessage, details);
            break;
        default:
            console.log(consoleMessage);
    }
};

/**
 * Convenience functions for different log levels
 */
const logInfo = (event, details, req) => {
    return logSecurityEvent(LOG_LEVELS.INFO, event, details, req);
};

const logWarning = (event, details, req) => {
    return logSecurityEvent(LOG_LEVELS.WARNING, event, details, req);
};

const logCritical = (event, details, req) => {
    return logSecurityEvent(LOG_LEVELS.CRITICAL, event, details, req);
};

const logAlert = (event, details, req) => {
    return logSecurityEvent(LOG_LEVELS.ALERT, event, details, req);
};

/**
 * Specific security event loggers
 */

const logLoginSuccess = (username, req) => {
    // Don't log if superadmin (checked in main function, but double-check)
    if (req?.user?.isSuperadmin || username === process.env.SUPERADMIN_USERNAME) {
        return;
    }
    return logInfo(SECURITY_EVENTS.LOGIN_SUCCESS, { username }, req);
};

const logLoginFailed = (username, reason, req) => {
    return logWarning(SECURITY_EVENTS.LOGIN_FAILED, { username, reason }, req);
};

const logLoginBlocked = (username, reason, req) => {
    return logAlert(SECURITY_EVENTS.LOGIN_BLOCKED_LOCKED, { username, reason }, req);
};

const logLogout = (username, req) => {
    if (req?.user?.isSuperadmin) return;
    return logInfo(SECURITY_EVENTS.LOGOUT, { username }, req);
};

const logUnauthorizedAccess = (attemptedResource, req) => {
    return logWarning(SECURITY_EVENTS.UNAUTHORIZED_ACCESS, { resource: attemptedResource }, req);
};

const logInsufficientPermissions = (requiredPermission, req) => {
    return logWarning(SECURITY_EVENTS.INSUFFICIENT_PERMISSIONS, { permission: requiredPermission }, req);
};

const logNoSQLInjectionAttempt = (field, operator, req) => {
    return logCritical(SECURITY_EVENTS.NOSQL_INJECTION_ATTEMPT, { field, operator }, req);
};

const logMassAssignmentAttempt = (field, req) => {
    return logCritical(SECURITY_EVENTS.MASS_ASSIGNMENT_ATTEMPT, { field }, req);
};

const logBSSIDValidationFailed = (bssid, req) => {
    return logWarning(SECURITY_EVENTS.BSSID_VALIDATION_FAILED, { bssid }, req);
};

const logInvalidObjectId = (id, req) => {
    return logWarning(SECURITY_EVENTS.INVALID_OBJECTID, { id }, req);
};

const logRateLimitExceeded = (endpoint, req) => {
    return logAlert(SECURITY_EVENTS.RATE_LIMIT_EXCEEDED, { endpoint }, req);
};

const logSuspiciousActivity = (activity, req) => {
    return logAlert(SECURITY_EVENTS.SUSPICIOUS_ACTIVITY, { activity }, req);
};

const logAccountLocked = (username, req) => {
    return logAlert(SECURITY_EVENTS.ACCOUNT_LOCKED, { username }, req);
};

const logAccountUnlocked = (username, unlockedBy, req) => {
    if (req?.user?.isSuperadmin) return;
    return logInfo(SECURITY_EVENTS.ACCOUNT_UNLOCKED, { username, unlockedBy }, req);
};

const logPasswordChanged = (username, changedBy, req) => {
    if (req?.user?.isSuperadmin) return;
    return logInfo(SECURITY_EVENTS.PASSWORD_CHANGED, { username, changedBy }, req);
};

const logDataExport = (dataType, recordCount, req) => {
    if (req?.user?.isSuperadmin) return;
    return logInfo(SECURITY_EVENTS.DATA_EXPORT, { dataType, recordCount }, req);
};

const logBulkDelete = (collection, count, req) => {
    if (req?.user?.isSuperadmin) return;
    return logWarning(SECURITY_EVENTS.BULK_DELETE, { collection, count }, req);
};

const logCORSViolation = (origin, req) => {
    return logWarning(SECURITY_EVENTS.CORS_VIOLATION, { origin }, req);
};

const logInvalidToken = (reason, req) => {
    return logWarning(SECURITY_EVENTS.INVALID_TOKEN, { reason }, req);
};

/**
 * Get security logs (for admin viewing)
 */
const getSecurityLogs = async (filters = {}) => {
    const { file } = getLogFilePath();
    
    try {
        const data = await fs.readFile(file, 'utf8');
        const logs = data.trim().split('\n')
            .filter(line => line)
            .map(line => {
                try {
                    return JSON.parse(line);
                } catch {
                    return null;
                }
            })
            .filter(log => log !== null);
        
        // Apply filters
        let filtered = logs;
        
        if (filters.level) {
            filtered = filtered.filter(log => log.level === filters.level);
        }
        
        if (filters.event) {
            filtered = filtered.filter(log => log.event === filters.event);
        }
        
        if (filters.user) {
            filtered = filtered.filter(log => log.user === filters.user);
        }
        
        if (filters.startDate) {
            filtered = filtered.filter(log => new Date(log.timestamp) >= new Date(filters.startDate));
        }
        
        if (filters.endDate) {
            filtered = filtered.filter(log => new Date(log.timestamp) <= new Date(filters.endDate));
        }
        
        // Sort by timestamp descending (newest first)
        filtered.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        
        return filtered;
    } catch (error) {
        if (error.code === 'ENOENT') {
            return []; // No logs yet
        }
        throw error;
    }
};

/**
 * Clean up old log files (keep last 90 days)
 */
const cleanupOldLogs = async () => {
    const { dir } = getLogFilePath();
    const retentionDays = 90;
    
    try {
        const files = await fs.readdir(dir);
        const now = new Date();
        
        for (const file of files) {
            if (file.startsWith('security-') && file.endsWith('.log')) {
                const filePath = path.join(dir, file);
                const stats = await fs.stat(filePath);
                const ageInDays = (now - stats.mtime) / (1000 * 60 * 60 * 24);
                
                if (ageInDays > retentionDays) {
                    await fs.unlink(filePath);
                    console.log(`Deleted old security log: ${file}`);
                }
            }
        }
    } catch (error) {
        console.error('Failed to cleanup old logs:', error);
    }
};

module.exports = {
    LOG_LEVELS,
    SECURITY_EVENTS,
    logSecurityEvent,
    logInfo,
    logWarning,
    logCritical,
    logAlert,
    
    // Specific event loggers
    logLoginSuccess,
    logLoginFailed,
    logLoginBlocked,
    logLogout,
    logUnauthorizedAccess,
    logInsufficientPermissions,
    logNoSQLInjectionAttempt,
    logMassAssignmentAttempt,
    logBSSIDValidationFailed,
    logInvalidObjectId,
    logRateLimitExceeded,
    logSuspiciousActivity,
    logAccountLocked,
    logAccountUnlocked,
    logPasswordChanged,
    logDataExport,
    logBulkDelete,
    logCORSViolation,
    logInvalidToken,
    
    // Utility functions
    getSecurityLogs,
    cleanupOldLogs
};
