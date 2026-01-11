/**
 * Permission Request Model
 * Handles permission requests from normal admins for IP Whitelist or Registrations access
 */

const mongoose = require('mongoose');

const permissionRequestSchema = new mongoose.Schema({
    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        required: true
    },
    requestedByUsername: {
        type: String,
        required: true
    },
    permissionType: {
        type: String,
        required: true,
        enum: ['ip_whitelist', 'registrations', 'bssid_pool']
    },
    actionType: {
        type: String,
        required: true,
        enum: ['add', 'remove', 'edit', 'clear', 'full_access']
    },
    // For specific actions (e.g., add specific IP, remove specific student)
    targetData: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    reason: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'denied', 'revoked'],
        default: 'pending'
    },
    reviewedBy: {
        type: String,
        default: null
    },
    reviewedAt: {
        type: Date,
        default: null
    },
    reviewNotes: {
        type: String,
        default: ''
    },
    // For temporary access grants
    expiresAt: {
        type: Date,
        default: null
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Indexes
permissionRequestSchema.index({ status: 1, createdAt: -1 });
permissionRequestSchema.index({ requestedBy: 1, createdAt: -1 });
permissionRequestSchema.index({ permissionType: 1, status: 1 });

// Check if admin has active permission for a type
permissionRequestSchema.statics.hasActivePermission = async function(adminId, permissionType) {
    const now = new Date();
    
    const activePermission = await this.findOne({
        requestedBy: adminId,
        permissionType: permissionType,
        actionType: 'full_access',
        status: 'approved',
        $or: [
            { expiresAt: null },
            { expiresAt: { $gt: now } }
        ]
    });
    
    return !!activePermission;
};

// Get pending requests
permissionRequestSchema.statics.getPendingRequests = async function() {
    return await this.find({ status: 'pending' })
        .sort({ createdAt: -1 })
        .populate('requestedBy', 'username');
};

module.exports = mongoose.model('PermissionRequest', permissionRequestSchema);
