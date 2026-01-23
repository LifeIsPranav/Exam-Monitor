/**
 * Admin Log Model
 * Tracks actions performed by normal admins for audit purposes
 * Only logs for normal admins (not superadmin or platform_admin)
 */

const mongoose = require('mongoose');

const adminLogSchema = new mongoose.Schema({
    adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        required: false
    },
    adminUsername: {
        type: String,
        required: true
    },
    action: {
        type: String,
        required: true,
        enum: [
            'login',
            'logout',
            'admin_created',
            'admin_updated',
            'admin_deleted',
            'admin_activated',
            'admin_deactivated',
            'admin_role_changed',
            'admin_password_changed',
            'permission_granted',
            'permission_revoked',
            'ip_add_request',
            'ip_remove_request',
            'ip_add_granted',
            'ip_add_denied',
            'ip_remove_granted',
            'ip_remove_denied',
            'ip_added',
            'ip_updated',
            'ip_removed',
            'ip_bulk_added',
            'ip_whitelist_cleared',
            'ip_blacklist_added',
            'ip_blacklist_updated',
            'ip_blacklist_removed',
            'ip_blacklist_bulk_added',
            'ip_blacklist_cleared',
            'registration_add_request',
            'registration_remove_request',
            'registration_access_granted',
            'registration_access_denied',
            'permission_revoked',
            'registration_added',
            'registration_removed',
            'registration_updated',
            'registration_bulk_added',
            'registration_cleared',
            'flaglist_added',
            'flaglist_removed',
            'flaglist_imported',
            'flaglist_program_added',
            'flaglist_program_removed',
            'flaglist_software_added',
            'flaglist_software_removed',
            'flaglist_programs_bulk_imported',
            'flaglist_software_bulk_imported',
            'settings_updated',
            'threshold_updated',
            'auto_report_updated',
            'build_added',
            'build_toggled',
            'build_deleted',
            'builds_enabled_all',
            'submission_updated',
            'submission_deleted',
            'submissions_cleared',
            'process_deleted',
            'software_deleted',
            'logs_cleared',
            'view_flaglist',
            'view_registrations',
            'view_ip_whitelist',
            'view_settings',
            'view_admins',
            'view_submissions',
            'snapshot_downloaded',
            'all_data_exported',
            'bssid_pool_created',
            'bssid_pool_updated',
            'bssid_pool_deleted',
            'bssid_pool_enabled',
            'bssid_pool_disabled',
            'bssid_pools_cleared',
            'bssid_entry_added',
            'bssid_entry_updated',
            'bssid_entry_deleted',
            'bssid_entry_enabled',
            'bssid_entry_disabled',
            'bssid_entries_imported',
            'bssid_entries_cleared',
            'other'
        ]
    },
    details: {
        type: String,
        default: ''
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    ipAddress: {
        type: String,
        default: 'Unknown'
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
});

// Index for efficient querying
adminLogSchema.index({ timestamp: -1 });
adminLogSchema.index({ adminId: 1, timestamp: -1 });
adminLogSchema.index({ action: 1, timestamp: -1 });

// Static method to add a log entry
adminLogSchema.statics.logAction = async function(adminId, adminUsername, action, details = '', metadata = {}, ipAddress = 'Unknown') {
    try {
        // Keep only last 1000 logs
        const count = await this.countDocuments();
        if (count >= 1000) {
            // Delete oldest logs to maintain 1000 limit
            const excess = count - 999;
            const oldestLogs = await this.find().sort({ timestamp: 1 }).limit(excess);
            await this.deleteMany({ _id: { $in: oldestLogs.map(l => l._id) } });
        }
        
        return await this.create({
            adminId,
            adminUsername,
            action,
            details,
            metadata,
            ipAddress
        });
    } catch (error) {
        console.error('Failed to log admin action:', error);
        return null;
    }
};

// Static method to get recent logs
adminLogSchema.statics.getRecentLogs = async function(limit = 100, filters = {}) {
    const query = {};
    
    if (filters.adminId) {
        query.adminId = filters.adminId;
    }
    
    if (filters.action) {
        query.action = filters.action;
    }
    
    if (filters.startDate || filters.endDate) {
        query.timestamp = {};
        if (filters.startDate) {
            query.timestamp.$gte = new Date(filters.startDate);
        }
        if (filters.endDate) {
            query.timestamp.$lte = new Date(filters.endDate);
        }
    }
    
    return await this.find(query)
        .sort({ timestamp: -1 })
        .limit(Math.min(limit, 1000))
        .populate('adminId', 'username');
};

module.exports = mongoose.model('AdminLog', adminLogSchema);
