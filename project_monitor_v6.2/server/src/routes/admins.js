/**
 * Admin Management Routes
 * CRUD operations for admin users
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { platformAdminOnly } = require('../middleware/auth');
const {
    validateCreateAdmin,
    validateUpdateAdmin,
    validateAdminId
} = require('../middleware/validators');
const {
    getAllAdmins,
    getAdminById,
    createAdmin,
    updateAdmin,
    deleteAdmin,
    unlockAccount
} = require('../controllers/adminsController');

// All routes require authentication
router.use(authMiddleware);

/**
 * GET /api/admins
 * Get all admins (both admin and superadmin can view)
 */
router.get('/', getAllAdmins);

/**
 * GET /api/admins/:id
 * Get single admin details
 */
router.get('/:id', validateAdminId, getAdminById);

/**
 * POST /api/admins
 * Create new admin (platform_admin and superadmin only)
 */
router.post('/', platformAdminOnly, validateCreateAdmin, createAdmin);

/**
 * PUT /api/admins/:id
 * Update admin (platform_admin and superadmin only)
 */
router.put('/:id', platformAdminOnly, validateUpdateAdmin, updateAdmin);

/**
 * DELETE /api/admins/:id
 * Delete admin (platform_admin and superadmin only)
 */
router.delete('/:id', platformAdminOnly, validateAdminId, deleteAdmin);

/**
 * POST /api/admins/:id/unlock
 * Unlock a locked admin account (platform_admin and superadmin only)
 */
router.post('/:id/unlock', platformAdminOnly, validateAdminId, unlockAccount);

module.exports = router;
