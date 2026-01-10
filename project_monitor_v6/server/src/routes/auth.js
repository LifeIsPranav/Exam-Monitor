/**
 * Auth Routes
 * Admin login endpoint with secure cookie handling
 */

const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const router = express.Router();
const Admin = require('../models/Admin');
const authMiddleware = require('../middleware/auth');

// Cookie configuration helper
const getCookieOptions = (req) => {
    const isProduction = process.env.NODE_ENV === 'production';
    const isSecure = isProduction || req.secure || req.headers['x-forwarded-proto'] === 'https';
    
    return {
        httpOnly: true,           // Prevents JavaScript access (XSS protection)
        secure: isSecure,         // Only send over HTTPS in production
        sameSite: isProduction ? 'strict' : 'lax', // CSRF protection
        path: '/',                // Cookie available for all paths
        maxAge: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
        signed: true,             // Sign cookie with secret
    };
};

// Superadmin credentials (hardcoded - not stored in database)
const SUPERADMIN_USERNAME = process.env.SUPERADMIN_USERNAME;
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD;

// Store hashed superadmin password
let superAdminHashedPassword = null;

// Initialize superadmin hashed password and create default admin if not exists
(async () => {
    superAdminHashedPassword = await bcrypt.hash(SUPERADMIN_PASSWORD, 10);
    
    // Create default admin if no admins exist
    try {
        // Wait for mongoose connection
        const checkAndCreateDefaultAdmin = async () => {
            const adminCount = await Admin.countDocuments();
            if (adminCount === 0) {
                const defaultAdmin = new Admin({
                    username: 'lifeispranav',
                    password: '@0000',
                    createdBy: 'system'
                });
                await defaultAdmin.save();
                console.log('Default admin created: lifeispranav');
            }
        };
        
        // Retry mechanism for when DB isn't ready yet
        const mongoose = require('mongoose');
        if (mongoose.connection.readyState === 1) {
            await checkAndCreateDefaultAdmin();
        } else {
            mongoose.connection.once('connected', checkAndCreateDefaultAdmin);
        }
    } catch (error) {
        console.error('Error creating default admin:', error);
    }
})();

/**
 * POST /api/auth/login
 * Admin/SuperAdmin login
 */
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        let role = null;
        let isValid = false;
        let adminId = null;
        let permissions = {};
        let isSuperadmin = false;
        
        // Check if superadmin (hardcoded)
        if (username === SUPERADMIN_USERNAME) {
            isValid = await bcrypt.compare(password, superAdminHashedPassword);
            role = 'superadmin';
            isSuperadmin = true;
        }
        // Check if admin from database
        else {
            const admin = await Admin.findOne({ username: username.toLowerCase(), isActive: true });
            if (admin) {
                isValid = await admin.comparePassword(password);
                if (isValid) {
                    role = admin.role || 'admin';  // Use role from database
                    adminId = admin._id;
                    permissions = admin.permissions || {};
                    // Update last login
                    admin.lastLogin = new Date();
                    await admin.save();
                }
            }
        }
        
        if (!isValid || !role) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Log login action for non-superadmin users
        if (!isSuperadmin && adminId) {
            try {
                const AdminLog = require('../models/AdminLog');
                await AdminLog.logAction(
                    adminId,
                    username,
                    'login',
                    `Logged in successfully`,
                    { role },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log login:', logError);
            }
        }
        
        // Generate JWT token
        const token = jwt.sign(
            { username, role, _id: adminId, permissions, isSuperadmin },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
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
});

/**
 * GET /api/auth/verify
 * Verify token validity (checks both header and cookie)
 */
router.get('/verify', (req, res) => {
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
});

/**
 * POST /api/auth/logout
 * Logout admin (logs the action for non-superadmin users)
 */
router.post('/logout', authMiddleware, async (req, res) => {
    try {
        // Log logout action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                const AdminLog = require('../models/AdminLog');
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'logout',
                    `Logged out`,
                    { role: req.user.role },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log logout:', logError);
            }
        }
        
        // Clear the auth cookie
        res.clearCookie('authToken', { 
            path: '/',
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax'
        });
        
        res.json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
