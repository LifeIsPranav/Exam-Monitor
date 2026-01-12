/**
 * Permission Requests Routes
 * Manage admin permission requests
 */

const express = require('express');
const permissionRequestsController = require('../controllers/permissionRequestsController');
const authMiddleware = require('../middleware/auth');
const {
    validatePermissionRequest,
    validateUpdatePermissionRequest,
    validateRevokePermission
} = require('../middleware/validators');

const router = express.Router();

// Get all permission requests (platform_admin and superadmin only)
router.get('/', authMiddleware, permissionRequestsController.getAllRequests);

// Get my permission requests (for normal admins to see their own requests)
router.get('/my-requests', authMiddleware, permissionRequestsController.getMyRequests);

// Get pending request count (for notifications)
router.get('/pending-count', authMiddleware, permissionRequestsController.getPendingCount);

// Check if admin has active permission for a specific action
router.get('/check/:permissionType', authMiddleware, permissionRequestsController.checkPermission);

// Create a new permission request
router.post('/', authMiddleware, validatePermissionRequest, permissionRequestsController.createRequest);

// Approve or deny a permission request (platform_admin and superadmin only)
router.put('/:id', authMiddleware, validateUpdatePermissionRequest, permissionRequestsController.updateRequestStatus);

// Revoke a permission from an admin (platform_admin and superadmin only)
router.post('/revoke/:adminId', authMiddleware, validateRevokePermission, permissionRequestsController.revokePermission);

module.exports = router;

