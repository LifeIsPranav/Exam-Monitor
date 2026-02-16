/**
 * Admin Routes
 * Protected endpoints for admin dashboard (requires auth)
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { superAdminOnly } = require('../middleware/auth');
const {
    getSubmissions,
    getSubmissionById,
    updateSubmission,
    deleteSubmission,
    clearAllSubmissions,
    exportProcesses,
    exportSoftware,
    getStats,
    deleteProcess,
    deleteSoftware
} = require('../controllers/adminController');

// All routes require authentication
router.use(authMiddleware);

/**
 * GET /api/admin/submissions
 * Get all client submissions
 */
router.get('/submissions', getSubmissions);

/**
 * GET /api/admin/submissions/:id
 * Get single submission details
 */
router.get('/submissions/:id', getSubmissionById);

/**
 * PUT /api/admin/submissions/:id
 * Update a specific submission
 */
router.put('/submissions/:id', updateSubmission);

/**
 * DELETE /api/admin/submissions/:id
 * Delete a specific submission
 */
router.delete('/submissions/:id', deleteSubmission);

/**
 * DELETE /api/admin/submissions
 * Clear all submissions
 */
router.delete('/submissions', clearAllSubmissions);

/**
 * GET /api/admin/export/processes
 * Export all processes data as JSON (for CSV conversion on frontend)
 */
router.get('/export/processes', exportProcesses);

/**
 * GET /api/admin/export/software
 * Export all software data as JSON (for CSV conversion on frontend)
 */
router.get('/export/software', exportSoftware);

/**
 * GET /api/admin/stats
 * Get dashboard statistics
 */
router.get('/stats', getStats);

// ==========================================
// SUPERADMIN ONLY ROUTES
// ==========================================

/**
 * DELETE /api/admin/submissions/:id/process/:processIndex
 * Delete a specific process from a submission (superadmin only)
 */
router.delete('/submissions/:id/process/:processIndex', superAdminOnly, deleteProcess);

/**
 * DELETE /api/admin/submissions/:id/software/:softwareIndex
 * Delete a specific software from a submission (superadmin only)
 */
router.delete('/submissions/:id/software/:softwareIndex', superAdminOnly, deleteSoftware);

module.exports = router;

/**
 * DELETE /api/admin/submissions/:id/software/:softwareIndex
 * Delete a specific software from a submission (superadmin only)
 */
router.delete('/submissions/:id/software/:softwareIndex', superAdminOnly, deleteSoftware);

module.exports = router;
