/**
 * Admin Logs Routes
 * Endpoints for viewing admin activity logs (accessible to all admins)
 */

const express = require('express');
const router = express.Router();
const AdminLog = require('../models/AdminLog');
const authMiddleware = require('../middleware/auth');

/**
 * GET /api/admin-logs
 * Get admin activity logs (all admins can view)
 */
router.get('/', authMiddleware, async (req, res) => {
    try {
        // All authenticated admins can view logs
        const { limit = 100, adminId, action, startDate, endDate } = req.query;
        
        const filters = {};
        if (adminId) filters.adminId = adminId;
        if (action) filters.action = action;
        if (startDate) filters.startDate = startDate;
        if (endDate) filters.endDate = endDate;
        
        const logs = await AdminLog.getRecentLogs(parseInt(limit), filters);
        
        res.json({
            logs,
            total: logs.length
        });
    } catch (error) {
        console.error('Get admin logs error:', error);
        res.status(500).json({ error: 'Failed to get admin logs' });
    }
});

/**
 * GET /api/admin-logs/actions
 * Get list of unique action types for filtering
 */
router.get('/actions', authMiddleware, async (req, res) => {
    try {
        // All authenticated admins can view action types
        
        const actions = [
            'login',
            'logout',
            'ip_add_request',
            'ip_remove_request',
            'ip_add_granted',
            'ip_add_denied',
            'ip_remove_granted',
            'ip_remove_denied',
            'ip_added',
            'ip_removed',
            'registration_add_request',
            'registration_remove_request',
            'registration_access_granted',
            'registration_access_denied',
            'registration_added',
            'registration_removed',
            'registration_bulk_added',
            'registration_cleared',
            'view_flaglist',
            'view_registrations',
            'view_ip_whitelist',
            'view_settings',
            'view_admins',
            'other'
        ];
        
        res.json({ actions });
    } catch (error) {
        console.error('Get action types error:', error);
        res.status(500).json({ error: 'Failed to get action types' });
    }
});

/**
 * GET /api/admin-logs/stats
 * Get summary statistics of admin activities
 */
router.get('/stats', authMiddleware, async (req, res) => {
    try {
        // All authenticated admins can view stats
        
        const totalLogs = await AdminLog.countDocuments();
        
        // Get logs from last 24 hours
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recentLogs = await AdminLog.countDocuments({ timestamp: { $gte: oneDayAgo } });
        
        // Get action counts
        const actionCounts = await AdminLog.aggregate([
            { $group: { _id: '$action', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);
        
        // Get admin activity counts
        const adminCounts = await AdminLog.aggregate([
            { $group: { _id: '$adminUsername', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);
        
        res.json({
            totalLogs,
            recentLogs,
            actionCounts,
            adminCounts
        });
    } catch (error) {
        console.error('Get log stats error:', error);
        res.status(500).json({ error: 'Failed to get log statistics' });
    }
});

/**
 * DELETE /api/admin-logs
 * Clear all activity logs (platform_admin and superadmin only)
 */
router.delete('/', authMiddleware, async (req, res) => {
    try {
        // Only platform_admin and superadmin can clear logs
        if (!req.user.isSuperadmin && req.user.role !== 'platform_admin') {
            return res.status(403).json({ error: 'Access denied. Only platform administrators can clear activity logs.' });
        }

        const result = await AdminLog.deleteMany({});
        
        res.json({
            message: 'All activity logs cleared successfully',
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Clear admin logs error:', error);
        res.status(500).json({ error: 'Failed to clear activity logs' });
    }
});

module.exports = router;
