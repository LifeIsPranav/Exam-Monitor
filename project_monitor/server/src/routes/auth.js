/**
 * Auth Routes
 * Admin login endpoint
 */

const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const router = express.Router();

// Store hashed passwords (generated at startup)
let adminHashedPassword = null;
let superAdminHashedPassword = null;

// Admin credentials
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'lifeispranav';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '@0000';
const SUPERADMIN_USERNAME = process.env.SUPERADMIN_USERNAME || 'superadmin';
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || '@0000';

// Initialize hashed passwords
(async () => {
    adminHashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);
    superAdminHashedPassword = await bcrypt.hash(SUPERADMIN_PASSWORD, 10);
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
        
        // Check if superadmin
        if (username === SUPERADMIN_USERNAME) {
            isValid = await bcrypt.compare(password, superAdminHashedPassword);
            role = 'superadmin';
        }
        // Check if admin
        else if (username === ADMIN_USERNAME) {
            isValid = await bcrypt.compare(password, adminHashedPassword);
            role = 'admin';
        }
        
        if (!isValid || !role) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Generate JWT token
        const token = jwt.sign(
            { username, role },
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
