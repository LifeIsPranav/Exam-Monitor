/**
 * IP Whitelist Controller
 * Business logic for managing IP whitelist
 */

const IPWhitelist = require('../models/IPWhitelist');
const AdminLog = require('../models/AdminLog');
const { validateObjectId } = require('../utils/validation');

/**
 * Validate IP address format
 */
const validateIPFormat = (ip) => {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    return ipRegex.test(ip);
};

/**
 * Get all IP whitelist entries
 */
const getAllEntries = async (req, res) => {
    try {
        const { platform, enabled } = req.query;
        
        let query = {};
        
        if (platform && ['windows', 'mac', 'both'].includes(platform)) {
            query.platform = { $in: ['both', platform] };
        }
        
        if (enabled !== undefined) {
            query.enabled = enabled === 'true';
        }
        
        const entries = await IPWhitelist.find(query).sort({ createdAt: -1 });
        
        // Include user permissions in response for frontend to determine write access
        res.json({
            entries,
            total: entries.length,
            canWrite: req.user.isSuperadmin || req.user.role === 'platform_admin' || (req.user.permissions?.ipWhitelist === true)
        });
    } catch (error) {
        console.error('Fetch IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to fetch IP whitelist' });
    }
};

/**
 * Add a new IP whitelist entry
 */
const addEntry = async (req, res) => {
    try {
        const { type, ip, startIP, endIP, platform, description, enabled } = req.body;
        
        // Validation
        if (!type || !['single', 'range'].includes(type)) {
            return res.status(400).json({ error: 'Invalid type. Must be "single" or "range"' });
        }
        
        if (type === 'single' && !ip) {
            return res.status(400).json({ error: 'IP address is required for single type' });
        }
        
        if (type === 'range' && (!startIP || !endIP)) {
            return res.status(400).json({ error: 'Start IP and End IP are required for range type' });
        }
        
        // Validate IP format
        if (type === 'single' && !validateIPFormat(ip)) {
            return res.status(400).json({ error: 'Invalid IP address format' });
        }
        
        if (type === 'range') {
            if (!validateIPFormat(startIP) || !validateIPFormat(endIP)) {
                return res.status(400).json({ error: 'Invalid IP address format in range' });
            }
        }
        
        // Check for duplicates
        if (type === 'single') {
            const existing = await IPWhitelist.findOne({ type: 'single', ip, platform: platform || 'both' });
            if (existing) {
                return res.status(400).json({ error: 'This IP is already whitelisted' });
            }
        }
        
        const entry = await IPWhitelist.create({
            type,
            ip: type === 'single' ? ip : undefined,
            startIP: type === 'range' ? startIP : undefined,
            endIP: type === 'range' ? endIP : undefined,
            platform: platform || 'both',
            description: description || '',
            enabled: enabled !== undefined ? enabled : true
        });
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                const ipDisplay = type === 'single' ? ip : `${startIP} - ${endIP}`;
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'ip_added',
                    `Added IP ${ipDisplay} to whitelist`,
                    { 
                        type,
                        ip: type === 'single' ? ip : undefined,
                        startIP: type === 'range' ? startIP : undefined,
                        endIP: type === 'range' ? endIP : undefined,
                        platform: platform || 'both',
                        description: description || '',
                        enabled: enabled !== undefined ? enabled : true,
                        entryId: entry._id
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log IP addition:', logError);
            }
        }
        
        res.status(201).json(entry);
    } catch (error) {
        console.error('Add IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to add IP whitelist entry' });
    }
};

/**
 * Bulk add IP whitelist entries
 */
const bulkAddEntries = async (req, res) => {
    try {
        const { entries } = req.body;
        
        if (!Array.isArray(entries) || entries.length === 0) {
            return res.status(400).json({ error: 'Entries array is required' });
        }
        
        const results = {
            added: [],
            skipped: [],
            errors: []
        };
        
        for (const entry of entries) {
            try {
                const { type, ip, startIP, endIP, platform, description } = entry;
                
                // Check for duplicates
                if (type === 'single') {
                    const existing = await IPWhitelist.findOne({ 
                        type: 'single', 
                        ip, 
                        platform: platform || 'both' 
                    });
                    
                    if (existing) {
                        results.skipped.push({ ...entry, reason: 'Already exists' });
                        continue;
                    }
                }
                
                const newEntry = await IPWhitelist.create({
                    type,
                    ip: type === 'single' ? ip : undefined,
                    startIP: type === 'range' ? startIP : undefined,
                    endIP: type === 'range' ? endIP : undefined,
                    platform: platform || 'both',
                    description: description || '',
                    enabled: true
                });
                
                results.added.push(newEntry);
            } catch (error) {
                results.errors.push({ ...entry, error: error.message });
            }
        }
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id && results.added.length > 0) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'ip_bulk_added',
                    `Bulk imported ${results.added.length} IP entries to whitelist`,
                    { 
                        addedCount: results.added.length,
                        skippedCount: results.skipped.length,
                        errorCount: results.errors.length,
                        addedIPs: results.added.map(e => e.type === 'single' ? e.ip : `${e.startIP}-${e.endIP}`)
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log bulk IP addition:', logError);
            }
        }
        
        res.json(results);
    } catch (error) {
        console.error('Bulk add IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to add IP whitelist entries' });
    }
};

/**
 * Update an IP whitelist entry
 */
const updateEntry = async (req, res) => {
    try {
        const { id } = req.params;
        validateObjectId(id, 'Entry ID');
        const { type, ip, startIP, endIP, description, enabled, platform } = req.body;
        
        const entry = await IPWhitelist.findById(id);
        
        if (!entry) {
            return res.status(404).json({ error: 'IP whitelist entry not found' });
        }
        
        // Track changes for logging
        const changes = {};
        const oldValues = {
            type: entry.type,
            ip: entry.ip,
            startIP: entry.startIP,
            endIP: entry.endIP,
            platform: entry.platform,
            description: entry.description,
            enabled: entry.enabled
        };
        
        // Update type if provided
        if (type !== undefined && type !== entry.type) {
            changes.type = { old: entry.type, new: type };
            entry.type = type;
        }
        
        // Update IP fields based on type
        if (type === 'single' || entry.type === 'single') {
            if (ip !== undefined && ip !== entry.ip) {
                changes.ip = { old: entry.ip, new: ip };
                entry.ip = ip;
            }
            // Clear range fields if switching to single
            if (type === 'single') {
                entry.startIP = undefined;
                entry.endIP = undefined;
            }
        }
        
        if (type === 'range' || entry.type === 'range') {
            if (startIP !== undefined && startIP !== entry.startIP) {
                changes.startIP = { old: entry.startIP, new: startIP };
                entry.startIP = startIP;
            }
            if (endIP !== undefined && endIP !== entry.endIP) {
                changes.endIP = { old: entry.endIP, new: endIP };
                entry.endIP = endIP;
            }
            // Clear single IP field if switching to range
            if (type === 'range') {
                entry.ip = undefined;
            }
        }
        
        // Update other fields
        if (description !== undefined && description !== entry.description) {
            changes.description = { old: entry.description, new: description };
            entry.description = description;
        }
        if (enabled !== undefined && enabled !== entry.enabled) {
            changes.enabled = { old: entry.enabled, new: enabled };
            entry.enabled = enabled;
        }
        if (platform !== undefined && platform !== entry.platform) {
            changes.platform = { old: entry.platform, new: platform };
            entry.platform = platform;
        }
        
        await entry.save();
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id && Object.keys(changes).length > 0) {
            try {
                const ipDisplay = entry.type === 'single' ? entry.ip : `${entry.startIP} - ${entry.endIP}`;
                const changesSummary = Object.keys(changes).map(key => {
                    if (key === 'enabled') {
                        return changes[key].new ? 'enabled' : 'disabled';
                    }
                    return `${key} changed`;
                }).join(', ');
                
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'ip_updated',
                    `Updated IP ${ipDisplay}: ${changesSummary}`,
                    { 
                        entryId: entry._id,
                        changes,
                        newValues: {
                            type: entry.type,
                            ip: entry.ip,
                            startIP: entry.startIP,
                            endIP: entry.endIP,
                            platform: entry.platform,
                            description: entry.description,
                            enabled: entry.enabled
                        }
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log IP update:', logError);
            }
        }
        
        res.json(entry);
    } catch (error) {
        console.error('Update IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to update IP whitelist entry' });
    }
};

/**
 * Delete an IP whitelist entry
 */
const deleteEntry = async (req, res) => {
    try {
        const { id } = req.params;
        validateObjectId(id, 'Entry ID');
        
        const entry = await IPWhitelist.findById(id);
        
        if (!entry) {
            return res.status(404).json({ error: 'IP whitelist entry not found' });
        }
        
        const entryData = {
            type: entry.type,
            ip: entry.ip,
            startIP: entry.startIP,
            endIP: entry.endIP,
            platform: entry.platform,
            description: entry.description
        };
        
        await IPWhitelist.findByIdAndDelete(id);
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                const ipDisplay = entryData.type === 'single' ? entryData.ip : `${entryData.startIP} - ${entryData.endIP}`;
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'ip_removed',
                    `Removed IP ${ipDisplay} from whitelist`,
                    { 
                        ...entryData,
                        entryId: id
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log IP removal:', logError);
            }
        }
        
        res.json({ message: 'IP whitelist entry deleted successfully' });
    } catch (error) {
        console.error('Delete IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to delete IP whitelist entry' });
    }
};

/**
 * Clear all IP whitelist entries
 */
const clearAll = async (req, res) => {
    try {
        const countBefore = await IPWhitelist.countDocuments();
        const result = await IPWhitelist.deleteMany({});
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'ip_whitelist_cleared',
                    `Cleared all IP whitelist entries (${countBefore} entries removed)`,
                    { 
                        deletedCount: result.deletedCount
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log IP whitelist clear:', logError);
            }
        }
        
        res.json({ 
            message: 'All IP whitelist entries deleted successfully',
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Clear IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to clear IP whitelist' });
    }
};

/**
 * Check if an IP is whitelisted
 */
const checkIP = async (req, res) => {
    try {
        const { ip, platform } = req.query;
        
        if (!ip || !platform) {
            return res.status(400).json({ error: 'IP and platform are required' });
        }
        
        const isWhitelisted = await IPWhitelist.isIPWhitelisted(ip, platform);
        
        res.json({ 
            ip, 
            platform, 
            isWhitelisted 
        });
    } catch (error) {
        console.error('Check IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to check IP whitelist' });
    }
};

module.exports = {
    getAllEntries,
    addEntry,
    bulkAddEntries,
    updateEntry,
    deleteEntry,
    clearAll,
    checkIP
};
