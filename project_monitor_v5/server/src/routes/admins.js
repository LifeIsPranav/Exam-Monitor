/**
 * Admin Management Routes
 * CRUD operations for admin users
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { platformAdminOnly } = require('../middleware/auth');
const Admin = require('../models/Admin');

// All routes require authentication
router.use(authMiddleware);

/**
 * GET /api/admins
 * Get all admins (both admin and superadmin can view)
 * Note: Superadmin is hidden from the list for security
 */
router.get('/', async (req, res) => {
    try {
        // Fetch all admins but exclude any that might be marked as superadmin
        // (though there shouldn't be any in the Admin collection)
        const admins = await Admin.find().sort({ createdAt: -1 });
        
        // Determine if user has write access
        const canWrite = req.user.isSuperadmin || req.user.role === 'platform_admin';
        
        res.json({
            admins,
            total: admins.length,
            canWrite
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
 * Create new admin (platform_admin and superadmin only)
 */
router.post('/', platformAdminOnly, async (req, res) => {
    try {
        const { username, password, contact, authority } = req.body;
        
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
            contact: contact || '',
            authority: authority || '',
            createdBy: req.user.username
        });
        
        await admin.save();
        
        // Log admin creation (if not superadmin creating)
        if (!req.user.isSuperadmin) {
            try {
                const AdminLog = require('../models/AdminLog');
                const detailsText = `Admin '${admin.username}' was created successfully`;
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'admin_created',
                    detailsText,
                    { targetAdminId: admin._id },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log admin creation:', logError);
            }
        }
        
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
 * Update admin (change password, role, permissions, or deactivate) - platform_admin and superadmin only
 * Note: Cannot change role to/from superadmin (superadmin role is managed separately)
 */
router.put('/:id', platformAdminOnly, async (req, res) => {
    try {
        const { password, isActive, role, permissions, contact, authority } = req.body;
        
        const admin = await Admin.findById(req.params.id);
        
        if (!admin) {
            return res.status(404).json({ error: 'Admin not found' });
        }
        
        // Track changes for logging
        const changes = [];
        
        if (password) {
            if (password.length < 4) {
                return res.status(400).json({ error: 'Password must be at least 4 characters' });
            }
            admin.password = password;
            changes.push('password');
        }
        
        if (typeof isActive === 'boolean' && admin.isActive !== isActive) {
            admin.isActive = isActive;
            changes.push(isActive ? 'activated' : 'deactivated');
        }
        
        // Update role if provided (only allow admin or platform_admin, never superadmin)
        if (role && admin.role !== role) {
            if (!['admin', 'platform_admin'].includes(role)) {
                return res.status(400).json({ error: 'Invalid role. Only "admin" or "platform_admin" are allowed.' });
            }
            const oldRole = admin.role;
            admin.role = role;
            changes.push(`role changed from ${oldRole} to ${role}`);
        }
        
        // Update contact if provided
        if (contact !== undefined) {
            admin.contact = contact;
        }
        
        // Update authority if provided
        if (authority !== undefined) {
            admin.authority = authority;
        }
        
        // Update permissions if provided
        if (permissions) {
            if (!admin.permissions) {
                admin.permissions = {};
            }
            if (typeof permissions.ipWhitelist === 'boolean') {
                admin.permissions.ipWhitelist = permissions.ipWhitelist;
            }
            if (typeof permissions.registrations === 'boolean') {
                admin.permissions.registrations = permissions.registrations;
            }
        }
        
        await admin.save();
        
        // Log admin update (if not superadmin updating)
        if (!req.user.isSuperadmin && changes.length > 0) {
            try {
                const AdminLog = require('../models/AdminLog');
                
                // Determine action and create appropriate details
                let action = 'admin_updated';
                let detailsText = '';
                
                if (changes.includes('deactivated')) {
                    action = 'admin_deactivated';
                    detailsText = `Admin '${admin.username}' was deactivated`;
                } else if (changes.includes('activated')) {
                    action = 'admin_activated';
                    detailsText = `Admin '${admin.username}' was activated`;
                } else if (changes.some(c => c.includes('role changed from admin to platform_admin'))) {
                    action = 'admin_role_changed';
                    detailsText = `Admin '${admin.username}' was elevated to platform_admin`;
                } else if (changes.some(c => c.includes('role changed from platform_admin to admin'))) {
                    action = 'admin_role_changed';
                    detailsText = `Admin '${admin.username}' was demoted to admin`;
                } else if (changes.includes('password')) {
                    action = 'admin_password_changed';
                    detailsText = `Password for admin '${admin.username}' was changed`;
                } else {
                    detailsText = `Admin '${admin.username}' was updated: ${changes.join(', ')}`;
                }
                
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    action,
                    detailsText,
                    { targetAdminId: admin._id },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log admin update:', logError);
            }
        }
        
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
 * Delete admin (platform_admin and superadmin only)
 */
router.delete('/:id', platformAdminOnly, async (req, res) => {
    try {
        const admin = await Admin.findById(req.params.id);
        
        if (!admin) {
            return res.status(404).json({ error: 'Admin not found' });
        }
        
        // Prevent deleting yourself
        if (req.user.adminId && req.user.adminId.toString() === req.params.id) {
            return res.status(400).json({ error: 'Cannot delete your own account' });
        }
        
        const deletedUsername = admin.username;
        
        await Admin.findByIdAndDelete(req.params.id);
        
        // Log admin deletion (if not superadmin deleting)
        if (!req.user.isSuperadmin) {
            try {
                const AdminLog = require('../models/AdminLog');
                const detailsText = `Admin '${deletedUsername}' was deleted`;
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'admin_deleted',
                    detailsText,
                    { deletedAdminId: req.params.id },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log admin deletion:', logError);
            }
        }
        
        res.json({ message: 'Admin deleted successfully' });
    } catch (error) {
        console.error('Delete admin error:', error);
        res.status(500).json({ error: 'Failed to delete admin' });
    }
});

module.exports = router;
