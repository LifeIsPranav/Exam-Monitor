/**
 * Auth Controller
 * Business logic for authentication
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const AdminLog = require('../models/AdminLog');
const { timingSafeLogin } = require('../utils/timingSafe');
const {
    logLoginSuccess,
    logLoginFailed,
    logLoginBlocked,
    logLogout,
    logAccountLocked
} = require('../utils/securityLogger');

// Superadmin credentials (hardcoded - not stored in database)
const SUPERADMIN_USERNAME = process.env.SUPERADMIN_USERNAME;
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD;

// Store hashed superadmin password
let superAdminHashedPassword = null;

// Initialize superadmin hashed password and create default admin if not exists
const initializeAuth = async () => {
    superAdminHashedPassword = await bcrypt.hash(SUPERADMIN_PASSWORD, 10);
    
    // Create default admin if no admins exist
    try {
        const mongoose = require('mongoose');
        
        const checkAndCreateDefaultAdmin = async () => {
            const adminCount = await Admin.countDocuments();
            if (adminCount === 0) {
                const defaultAdmin = new Admin({
                    username: process.env.ADMIN_USERNAME,
                    password: process.env.ADMIN_PASSWORD,
                    createdBy: 'system'
                });
                await defaultAdmin.save();
                console.log(`Default admin created: ${process.env.ADMIN_USERNAME}`);
            }
        };
        
        // Retry mechanism for when DB isn't ready yet
        if (mongoose.connection.readyState === 1) {
            await checkAndCreateDefaultAdmin();
        } else {
            mongoose.connection.once('connected', checkAndCreateDefaultAdmin);
        }
    } catch (error) {
        console.error('Error creating default admin:', error);
    }
};

// Initialize on module load
initializeAuth();

/**
 * Cookie configuration helper
 */
const getCookieOptions = (req) => {
    const isProduction = process.env.NODE_ENV === 'production';
    const isSecure = isProduction || req.secure || req.headers['x-forwarded-proto'] === 'https';
    
    return {
        httpOnly: true,           // Prevents JavaScript access (XSS protection)
        secure: isSecure,         // Only send over HTTPS in production
        sameSite: isProduction ? 'strict' : 'lax', // CSRF protection
        path: '/',                // Cookie available for all paths
        maxAge: 12 * 60 * 60 * 1000, // 12 hours in milliseconds (matches JWT expiration)
        signed: true,             // Sign cookie with secret
    };
};

/**
 * Admin/SuperAdmin login with timing attack protection
 */
const login = async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        
        // Use timing-safe login to prevent username enumeration
        const result = await timingSafeLogin(
            // User lookup function
            async () => {
                // Check if superadmin
                if (username === SUPERADMIN_USERNAME) {
                    return {
                        username: SUPERADMIN_USERNAME,
                        password: superAdminHashedPassword,
                        role: 'superadmin',
                        isSuperadmin: true,
                        _id: 'superadmin',
                        permissions: {}
                    };
                }
                
                // Look up admin from database
                const admin = await Admin.findOne({ 
                    username: username.toLowerCase(), 
                    isActive: true 
                }).select('+failedLoginAttempts +lockedUntil');
                
                return admin;
            },
            // Password check function
            async (user) => {
                // Check if account is locked (before password check)
                if (!user.isSuperadmin && user.isLocked && user.isLocked()) {
                    const lockTimeRemaining = Math.ceil((user.lockedUntil - Date.now()) / 60000);
                    throw {
                        status: 423,
                        message: `Account locked due to multiple failed login attempts. Try again in ${lockTimeRemaining} minute(s).`,
                        locked: true,
                        lockTimeRemaining
                    };
                }
                
                // Perform password comparison
                let isValid = false;
                if (user.isSuperadmin) {
                    isValid = await bcrypt.compare(password, user.password);
                } else {
                    isValid = await user.comparePassword(password);
                }
                
                // Handle failed login for regular admins
                if (!isValid && !user.isSuperadmin) {
                    await user.incrementLoginAttempts();
                    
                    // Check if this attempt locked the account
                    const remainingAttempts = 5 - user.failedLoginAttempts;
                    if (user.isLocked()) {
                        // Log account lockout
                        logAccountLocked(user.username, req);
                        
                        throw {
                            status: 423,
                            message: 'Account locked due to multiple failed login attempts. Try again in 15 minutes.',
                            locked: true,
                            lockTimeRemaining: 15
                        };
                    } else if (remainingAttempts > 0 && remainingAttempts <= 3) {
                        throw {
                            status: 401,
                            message: `Invalid credentials. ${remainingAttempts} attempt(s) remaining before account lockout.`,
                            remainingAttempts
                        };
                    }
                }
                
                // Reset failed attempts on successful login
                if (isValid && !user.isSuperadmin) {
                    await user.resetLoginAttempts();
                    user.lastLogin = new Date();
                    await user.save();
                }
                
                return isValid;
            },
            250  // Minimum 250ms for all login attempts
        );
        
        // Handle custom errors (lockout, attempts warning)
        if (!result.success && result.error && typeof result.error === 'object') {
            // Log blocked login
            if (result.error.locked) {
                logLoginBlocked(username, 'Account locked', req);
            } else {
                logLoginFailed(username, result.error.message, req);
            }
            
            return res.status(result.error.status || 401).json({
                error: result.error.message,
                locked: result.error.locked,
                lockTimeRemaining: result.error.lockTimeRemaining,
                remainingAttempts: result.error.remainingAttempts
            });
        }
        
        if (!result.success) {
            // Log failed login
            logLoginFailed(username, result.error || 'Invalid credentials', req);
            return res.status(401).json({ error: result.error || 'Invalid credentials' });
        }
        
        const user = result.user;
        const role = user.role;
        const isSuperadmin = user.isSuperadmin || false;
        const adminId = user._id;
        const permissions = user.permissions || {};
        
        // Log login action for non-superadmin users
        if (!isSuperadmin && adminId) {
            try {
                await AdminLog.logAction(
                    adminId,
                    username,
                    'login',
                    `Logged in successfully`,
                    { role },
                    req.ip || req.connection.remoteAddress
                );
                
                // Also log to security log
                logLoginSuccess(username, req);
            } catch (logError) {
                console.error('Failed to log login:', logError);
            }
        }
        
        // Generate JWT token with 12-hour expiration
        const token = jwt.sign(
            { username, role, _id: adminId, permissions, isSuperadmin },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRATION || '12h' }
        );
        
        // Set secure HTTP-only cookie
        res.cookie('authToken', token, getCookieOptions(req));
        
        res.json({
            message: 'Login successful',
            token, // Still send token in response for backward compatibility
            user: { username, role, permissions, isSuperadmin }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

/**
 * Verify token validity (checks both header and cookie)
 */
const verifyToken = (req, res) => {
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
        return res.status(401).json({ valid: false });
    }
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        res.json({ valid: true, user: decoded });
    } catch (error) {
        // Clear invalid cookie if it exists
        res.clearCookie('authToken', { path: '/' });
        res.status(401).json({ valid: false });
    }
};

/**
 * Logout admin (logs the action for non-superadmin users)
 */
const logout = async (req, res) => {
    try {
        // Log logout action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'logout',
                    `Logged out successfully`,
                    {},
                    req.ip || req.connection.remoteAddress
                );
                
                // Also log to security log
                logLogout(req.user.username, req);
            } catch (logError) {
                console.error('Failed to log logout:', logError);
            }
        }
        
        // Clear the auth cookie (must match the options used when setting)
        res.clearCookie('authToken', { 
            path: '/',
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            signed: true  // Important: must match the cookie setting
        });
        
        res.json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

module.exports = {
    login,
    verifyToken,
    logout
};
