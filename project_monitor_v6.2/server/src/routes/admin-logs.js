/**
 * Admin Logs Routes
 * Endpoints for viewing admin activity logs (accessible to all admins)
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const {
    getAdminLogs,
    getActionTypes,
    getLogStats,
    clearAllLogs
} = require('../controllers/adminLogsController');

/**
 * GET /api/admin-logs
 * Get admin activity logs (all admins can view)
 */
router.get('/', authMiddleware, getAdminLogs);

/**
 * GET /api/admin-logs/actions
 * Get list of unique action types for filtering
 */
router.get('/actions', authMiddleware, getActionTypes);

/**
 * GET /api/admin-logs/stats
 * Get summary statistics of admin activities
 */
router.get('/stats', authMiddleware, getLogStats);

/**
 * DELETE /api/admin-logs
 * Clear all activity logs (platform_admin and superadmin only)
 */
router.delete('/', authMiddleware, clearAllLogs);

module.exports = router;
