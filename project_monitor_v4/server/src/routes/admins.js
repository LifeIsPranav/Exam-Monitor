/**
 * Admin Management Routes
 * CRUD operations for admin users
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Admin = require('../models/Admin');

// All routes require authentication
router.use(authMiddleware);

/**
 * GET /api/admins
 * Get all admins (both admin and superadmin can view)
 */
router.get('/', async (req, res) => {
    try {
        const admins = await Admin.find().sort({ createdAt: -1 });
        res.json({
            admins,
            total: admins.length
        });
    } catch (error) {
        console.error('Fetch admins error:', error);
        res.status(500).json({ error: 'Failed to fetch admins' });
    }
});

/**
 * GET /api/admins/:id
 * Get single admin details
 */
router.get('/:id', async (req, res) => {
    try {
        const admin = await Admin.findById(req.params.id);
        
        if (!admin) {
            return res.status(404).json({ error: 'Admin not found' });
        }
        
        res.json(admin);
    } catch (error) {
        console.error('Fetch admin error:', error);
        res.status(500).json({ error: 'Failed to fetch admin' });
    }
});

/**
 * POST /api/admins
 * Create new admin (both admin and superadmin can create)
 */
router.post('/', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        
        if (password.length < 4) {
            return res.status(400).json({ error: 'Password must be at least 4 characters' });
        }
        
        // Check if username already exists
        const existingAdmin = await Admin.findOne({ username: username.toLowerCase() });
        if (existingAdmin) {
            return res.status(400).json({ error: 'Username already exists' });
        }
        
        // Check if username is reserved for superadmin
        const SUPERADMIN_USERNAME = process.env.SUPERADMIN_USERNAME || 'superadmin';
        if (username.toLowerCase() === SUPERADMIN_USERNAME.toLowerCase()) {
            return res.status(400).json({ error: 'This username is reserved' });
        }
        
        const admin = new Admin({
            username: username.toLowerCase(),
            password,
            createdBy: req.user.username
        });
        
        await admin.save();
        
        res.status(201).json({
            message: 'Admin created successfully',
            admin
        });
    } catch (error) {
        console.error('Create admin error:', error);
        res.status(500).json({ error: 'Failed to create admin' });
    }
});

/**
 * PUT /api/admins/:id
 * Update admin (change password or deactivate)
 */
router.put('/:id', async (req, res) => {
    try {
        const { password, isActive } = req.body;
        
        const admin = await Admin.findById(req.params.id);
        
        if (!admin) {
            return res.status(404).json({ error: 'Admin not found' });
        }
        
        if (password) {
            if (password.length < 4) {
                return res.status(400).json({ error: 'Password must be at least 4 characters' });
            }
            admin.password = password;
        }
        
        if (typeof isActive === 'boolean') {
            admin.isActive = isActive;
        }
        
        await admin.save();
        
        res.json({
            message: 'Admin updated successfully',
            admin
        });
    } catch (error) {
        console.error('Update admin error:', error);
        res.status(500).json({ error: 'Failed to update admin' });
    }
});

/**
 * DELETE /api/admins/:id
 * Delete admin
 */
router.delete('/:id', async (req, res) => {
    try {
        const admin = await Admin.findById(req.params.id);
        
        if (!admin) {
            return res.status(404).json({ error: 'Admin not found' });
        }
        
        // Prevent deleting yourself
        if (req.user.adminId && req.user.adminId.toString() === req.params.id) {
            return res.status(400).json({ error: 'Cannot delete your own account' });
        }
        
        await Admin.findByIdAndDelete(req.params.id);
        
        res.json({ message: 'Admin deleted successfully' });
    } catch (error) {
        console.error('Delete admin error:', error);
        res.status(500).json({ error: 'Failed to delete admin' });
    }
});

module.exports = router;
