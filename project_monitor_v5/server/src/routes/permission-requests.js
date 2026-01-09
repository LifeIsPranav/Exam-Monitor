const express = require('express');
const router = express.Router();
const PermissionRequest = require('../models/PermissionRequest');
const Admin = require('../models/Admin');
const AdminLog = require('../models/AdminLog');
const authMiddleware = require('../middleware/auth');

// Get all permission requests (platform_admin and superadmin only)
router.get('/', authMiddleware, async (req, res) => {
  try {
    // Only platform_admin and superadmin can view all requests
    if (!req.user.isSuperadmin && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Access denied. Only platform administrators can manage permissions.' });
    }

    const { status, permissionType } = req.query;
    const filter = {};
    
    if (status) filter.status = status;
    if (permissionType) filter.permissionType = permissionType;

    const requests = await PermissionRequest.find(filter)
      .populate('requestedBy', 'username email role')
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (error) {
    console.error('Error fetching permission requests:', error);
    res.status(500).json({ error: 'Failed to fetch permission requests' });
  }
});

// Get my permission requests (for normal admins to see their own requests)
router.get('/my-requests', authMiddleware, async (req, res) => {
  try {
    const requests = await PermissionRequest.find({ requestedBy: req.user._id })
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (error) {
    console.error('Error fetching my permission requests:', error);
    res.status(500).json({ error: 'Failed to fetch your permission requests' });
  }
});

// Create a new permission request
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { permissionType, requestType, reason } = req.body;

    // Validate permission type
    if (!['ip_whitelist', 'registrations'].includes(permissionType)) {
      return res.status(400).json({ error: 'Invalid permission type. Must be ip_whitelist or registrations' });
    }

    // Validate request type (map to actionType)
    const actionType = requestType || 'full_access';
    if (!['full_access', 'add', 'remove', 'edit', 'clear'].includes(actionType)) {
      return res.status(400).json({ error: 'Invalid request type' });
    }

    // Get admin details
    const admin = await Admin.findById(req.user._id);
    if (!admin) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    // Check if admin already has this permission
    const permKey = permissionType === 'ip_whitelist' ? 'ipWhitelist' : 'registrations';
    
    if (admin.permissions && admin.permissions[permKey]) {
      return res.status(400).json({ error: 'You already have this permission' });
    }

    // Check for existing pending request
    const existingRequest = await PermissionRequest.findOne({
      requestedBy: req.user._id,
      permissionType,
      status: 'pending'
    });

    if (existingRequest) {
      return res.status(400).json({ error: 'You already have a pending request for this permission' });
    }

    const newRequest = new PermissionRequest({
      requestedBy: req.user._id,
      requestedByUsername: admin.username,
      permissionType,
      actionType,
      reason: reason || ''
    });

    await newRequest.save();

    // Log the action (only for non-superadmin)
    if (!req.user.isSuperadmin) {
      try {
        await AdminLog.logAction(
          req.user._id,
          admin.username,
          permissionType === 'ip_whitelist' ? 'ip_add_request' : 'registration_add_request',
          `Requested ${permissionType.replace('_', ' ')} access (${actionType})`,
          { permissionType, actionType, reason },
          'Unknown'
        );
      } catch (logError) {
        console.error('Failed to log permission request:', logError);
      }
    }

    res.status(201).json({
      message: 'Permission request submitted successfully',
      request: newRequest
    });
  } catch (error) {
    console.error('Error creating permission request:', error);
    res.status(500).json({ error: 'Failed to create permission request' });
  }
});

// Approve or deny a permission request (platform_admin and superadmin only)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    // Only platform_admin and superadmin can approve/deny
    if (!req.user.isSuperadmin && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { status, reviewNotes } = req.body;

    if (!['approved', 'denied'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or denied' });
    }

    const request = await PermissionRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Permission request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'This request has already been processed' });
    }

    request.status = status;
    request.reviewedBy = req.user.username;
    request.reviewedAt = new Date();
    request.reviewNotes = reviewNotes || '';

    // If approved with full_access, update admin permissions
    if (status === 'approved' && request.actionType === 'full_access') {
      const admin = await Admin.findById(request.requestedBy);
      if (admin) {
        const permKey = request.permissionType === 'ip_whitelist' ? 'ipWhitelist' : 'registrations';
        if (!admin.permissions) {
          admin.permissions = {};
        }
        admin.permissions[permKey] = true;
        await admin.save();
      }
    }

    await request.save();

    res.json({
      message: `Permission request ${status}`,
      request
    });
  } catch (error) {
    console.error('Error updating permission request:', error);
    res.status(500).json({ error: 'Failed to update permission request' });
  }
});

// Revoke a permission from an admin (platform_admin and superadmin only)
router.post('/revoke/:adminId', authMiddleware, async (req, res) => {
  try {
    // Only platform_admin and superadmin can revoke
    if (!req.user.isSuperadmin && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { permissionType, requestId } = req.body;

    if (!['ip_whitelist', 'registrations'].includes(permissionType)) {
      return res.status(400).json({ error: 'Invalid permission type' });
    }

    const admin = await Admin.findById(req.params.adminId);
    if (!admin) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    const permKey = permissionType === 'ip_whitelist' ? 'ipWhitelist' : 'registrations';
    if (admin.permissions) {
      admin.permissions[permKey] = false;
      await admin.save();
    }

    // Update the permission request status to 'revoked'
    if (requestId) {
      await PermissionRequest.findByIdAndUpdate(requestId, {
        status: 'revoked',
        reviewedBy: req.user.username,
        reviewedAt: new Date()
      });
    } else {
      // Find the approved request and mark it as revoked
      await PermissionRequest.findOneAndUpdate(
        {
          requestedBy: req.params.adminId,
          permissionType,
          status: 'approved'
        },
        {
          status: 'revoked',
          reviewedBy: req.user.username,
          reviewedAt: new Date()
        }
      );
    }

    // Log the revocation action (only for non-superadmin)
    if (!req.user.isSuperadmin) {
      try {
        const revokerAdmin = await Admin.findById(req.user._id);
        const revokerUsername = revokerAdmin ? revokerAdmin.username : req.user.username;
        await AdminLog.logAction(
          req.user._id,
          revokerUsername,
          permissionType === 'ip_whitelist' ? 'ip_remove_granted' : 'registration_access_denied',
          `Revoked ${permissionType.replace('_', ' ')} permission from admin '${admin.username}'`,
          { targetAdmin: admin.username, permissionType },
          'Unknown'
        );
      } catch (logError) {
        console.error('Failed to log permission revocation:', logError);
      }
    }

    res.json({ message: 'Permission revoked successfully' });
  } catch (error) {
    console.error('Error revoking permission:', error);
    res.status(500).json({ error: 'Failed to revoke permission' });
  }
});

// Check if admin has active permission for a specific action
router.get('/check/:permissionType', authMiddleware, async (req, res) => {
  try {
    const { permissionType } = req.params;

    if (!['ip_whitelist', 'registrations'].includes(permissionType)) {
      return res.status(400).json({ error: 'Invalid permission type' });
    }

    const hasPermission = await PermissionRequest.hasActivePermission(req.user._id, permissionType);
    const permKey = permissionType === 'ip_whitelist' ? 'ipWhitelist' : 'registrations';
    
    // Check if admin has permanent permission
    const admin = await Admin.findById(req.user._id);
    const hasPermanentPermission = admin.permissions && admin.permissions[permKey];

    res.json({
      hasPermission: hasPermanentPermission || hasPermission,
      isPermanent: hasPermanentPermission
    });
  } catch (error) {
    console.error('Error checking permission:', error);
    res.status(500).json({ error: 'Failed to check permission' });
  }
});

// Get pending request count (for notifications)
router.get('/pending-count', authMiddleware, async (req, res) => {
  try {
    // Only platform_admin and superadmin
    if (!req.user.isSuperadmin && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const count = await PermissionRequest.countDocuments({ status: 'pending' });
    res.json({ count });
  } catch (error) {
    console.error('Error getting pending count:', error);
    res.status(500).json({ error: 'Failed to get pending count' });
  }
});

module.exports = router;
