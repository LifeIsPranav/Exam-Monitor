/**
 * Admin Logs Controller
 * Business logic for admin activity logs
 */

const AdminLog = require('../models/AdminLog');

/**
 * Get admin activity logs with optional filters
 * All authenticated admins can view logs
 */
const getAdminLogs = async (req, res) => {
    try {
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
};

/**
 * Get list of unique action types for filtering
 * All authenticated admins can view action types
 */
const getActionTypes = async (req, res) => {
    try {
        const actions = [
            'login',
            'logout',
            // Permission request actions
            'ip_add_request',
            'ip_remove_request',
            'ip_add_granted',
            'ip_add_denied',
            'ip_remove_granted',
            'ip_remove_denied',
            'registration_add_request',
            'registration_remove_request',
            'registration_access_granted',
            'registration_access_denied',
            // IP whitelist actions
            'ip_added',
            'ip_removed',
            'ip_updated',
            'ip_bulk_added',
            'ip_whitelist_cleared',
            // Registration actions
            'registration_added',
            'registration_removed',
            'registration_updated',
            'registration_bulk_added',
            'registration_cleared',
            // Flaglist actions
            'flaglist_added',
            'flaglist_removed',
            'flaglist_imported',
            // Admin management actions
            'admin_created',
            'admin_updated',
            'admin_deleted',
            'permission_granted',
            'permission_revoked',
            // Submission actions
            'submission_deleted',
            'submission_updated',
            'submissions_cleared',
            'process_deleted',
            'software_deleted',
            // Settings actions
            'settings_updated',
            // Build actions
            'build_added',
            'build_toggled',
            'build_deleted',
            'builds_enabled_all',
            // View actions
            'view_flaglist',
            'view_registrations',
            'view_ip_whitelist',
            'view_settings',
            'view_admins',
            'view_submissions',
            // Other
            'other'
        ];
        
        res.json({ actions });
    } catch (error) {
        console.error('Get action types error:', error);
        res.status(500).json({ error: 'Failed to get action types' });
    }
};

/**
 * Get summary statistics of admin activities
 * All authenticated admins can view stats
 */
const getLogStats = async (req, res) => {
    try {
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
};

/**
 * Clear all activity logs
 * Only platform_admin and superadmin can clear logs
 */
const clearAllLogs = async (req, res) => {
    try {
        // Check permissions
        if (!req.user.isSuperadmin && req.user.role !== 'platform_admin') {
            return res.status(403).json({ 
                error: 'Access denied. Only platform administrators can clear activity logs.' 
            });
        }

        const result = await AdminLog.deleteMany({});
        
        // Log platform_admin actions (superadmin is not logged)
        if (!req.user.isSuperadmin && req.user.role === 'platform_admin') {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'logs_cleared',
                    `Cleared all activity logs (${result.deletedCount} entries)`,
                    { deletedCount: result.deletedCount },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log clear action:', logError);
            }
        }
        
        res.json({
            message: 'All activity logs cleared successfully',
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Clear admin logs error:', error);
        res.status(500).json({ error: 'Failed to clear activity logs' });
    }
};

module.exports = {
    getAdminLogs,
    getActionTypes,
    getLogStats,
    clearAllLogs
};
