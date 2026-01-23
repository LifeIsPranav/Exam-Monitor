/**
 * Auth Middleware
 * JWT token verification for protected routes
 * Supports both Authorization header and secure cookies
 */

const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const AdminLog = require('../models/AdminLog');

const authMiddleware = async (req, res, next) => {
    // Try to get token from Authorization header first
    let token = null;
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }
    
    // If no header token, try to get from signed cookie
    if (!token && req.signedCookies && req.signedCookies.authToken) {
        token = req.signedCookies.authToken;
    }
    
    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // For superadmin, use decoded data directly (not in database)
        if (decoded.isSuperadmin || decoded._id === 'superadmin') {
            req.user = {
                ...decoded,
                isSuperadmin: true,
                role: 'superadmin',
                permissions: decoded.permissions || {}
            };
            return next();
        }
        
        // Fetch full admin details from database for role and permissions
        if (decoded._id) {
            const admin = await Admin.findById(decoded._id);
            if (admin) {
                req.user = {
                    ...decoded,
                    role: admin.role,
                    permissions: admin.permissions || {},
                    isSuperadmin: false
                };
            } else {
                // Admin not found in database
                if (req.signedCookies && req.signedCookies.authToken) {
                    res.clearCookie('authToken', { path: '/', signed: true });
                }
                return res.status(401).json({ error: 'User not found' });
            }
        } else {
            req.user = decoded;
        }
        
        next();
    } catch (error) {
        // Clear invalid cookie if present
        if (req.signedCookies && req.signedCookies.authToken) {
            res.clearCookie('authToken', { path: '/', signed: true });
        }
        return res.status(401).json({ error: 'Invalid token' });
    }
};

// Middleware to require superadmin role
const superAdminMiddleware = (req, res, next) => {
    if (req.user && req.user.role === 'superadmin') {
        next();
    } else {
        return res.status(403).json({ error: 'Superadmin access required' });
    }
};

// Middleware to require platform_admin or superadmin role
const platformAdminMiddleware = (req, res, next) => {
    if (req.user && (req.user.isSuperadmin || req.user.role === 'platform_admin')) {
        next();
    } else {
        return res.status(403).json({ error: 'Platform admin access required' });
    }
};

// Middleware to check if user can write to a protected resource
// Normal admins need specific permission, platform_admin and superadmin can always write
const requireWritePermission = (permissionType) => {
    return async (req, res, next) => {
        // Superadmin and platform_admin always have write access
        if (req.user.isSuperadmin || req.user.role === 'platform_admin') {
            return next();
        }

        // Check if normal admin has the specific permission
        const permKey = permissionType === 'ip_whitelist' ? 'ipWhitelist' : permissionType === 'bssid_pool' ? 'bssidPool' : 'registrations';
        
        if (req.user.permissions && req.user.permissions[permKey]) {
            return next();
        }

        return res.status(403).json({ 
            error: 'Permission denied',
            message: `You don't have write permission for ${permissionType.replace(/_/g, ' ')}. Please request access from a platform administrator.`,
            requiresPermission: true,
            permissionType
        });
    };
};

// Middleware to log admin actions (logs ALL actions except superadmin)
const logAdminAction = (action, detailsText = '') => {
    return async (req, res, next) => {
        // Store original end function
        const originalEnd = res.end;
        const originalJson = res.json;
        
        // Override res.json to capture response
        res.json = function(data) {
            res.jsonData = data;
            return originalJson.call(this, data);
        };
        
        // Override res.end to log after response
        res.end = async function(...args) {
            // Log for all admins except superadmin
            if (req.user && !req.user.isSuperadmin) {
                // Only log successful operations (2xx status codes)
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    try {
                        const AdminLog = require('../models/AdminLog');
                        await AdminLog.logAction(
                            req.user._id,
                            req.user.username,
                            action,
                            detailsText || `${req.method} ${req.path}`,
                            {
                                resourceId: req.params.id || res.jsonData?._id || res.jsonData?.id,
                                body: req.body,
                                statusCode: res.statusCode
                            },
                            req.ip || req.connection.remoteAddress
                        );
                    } catch (logError) {
                        console.error('Failed to log admin action:', logError);
                    }
                }
            }
            
            return originalEnd.call(this, ...args);
        };
        
        next();
    };
};

module.exports = authMiddleware;
module.exports.superAdminOnly = superAdminMiddleware;
module.exports.platformAdminOnly = platformAdminMiddleware;
module.exports.requireWritePermission = requireWritePermission;
module.exports.logAdminAction = logAdminAction;
