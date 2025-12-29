/**
 * Auth Routes
 * Admin login endpoint
 */

const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const router = express.Router();
const Admin = require('../models/Admin');

// Superadmin credentials (hardcoded - not stored in database)
const SUPERADMIN_USERNAME = process.env.SUPERADMIN_USERNAME || 'superadmin';
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || '@0000';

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
        
        // Check if superadmin (hardcoded)
        if (username === SUPERADMIN_USERNAME) {
            isValid = await bcrypt.compare(password, superAdminHashedPassword);
            role = 'superadmin';
        }
        // Check if admin from database
        else {
            const admin = await Admin.findOne({ username: username.toLowerCase(), isActive: true });
            if (admin) {
                isValid = await admin.comparePassword(password);
                if (isValid) {
                    role = 'admin';
                    adminId = admin._id;
                    // Update last login
                    admin.lastLogin = new Date();
                    await admin.save();
                }
            }
        }
        
        if (!isValid || !role) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Generate JWT token
        const token = jwt.sign(
            { username, role, adminId },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({
            message: 'Login successful',
            token,
            user: { username, role }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/auth/verify
 * Verify token validity
 */
router.get('/verify', (req, res) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ valid: false });
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        res.json({ valid: true, user: decoded });
    } catch (error) {
        res.status(401).json({ valid: false });
    }
});

module.exports = router;
