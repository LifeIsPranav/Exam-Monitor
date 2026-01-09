/**
 * IP Whitelist Routes
 * Admin endpoints for managing IP whitelist
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { requireWritePermission, logAdminAction } = require('../middleware/auth');
const IPWhitelist = require('../models/IPWhitelist');

/**
 * GET /api/ip-whitelist
 * Get all IP whitelist entries
 */
router.get('/', authMiddleware, async (req, res) => {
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
});

/**
 * POST /api/ip-whitelist
 * Add a new IP whitelist entry
 */
router.post('/', authMiddleware, requireWritePermission('ip_whitelist'), logAdminAction('ip_added', 'Added IP to whitelist'), async (req, res) => {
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
        const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
        if (type === 'single' && !ipRegex.test(ip)) {
            return res.status(400).json({ error: 'Invalid IP address format' });
        }
        
        if (type === 'range') {
            if (!ipRegex.test(startIP) || !ipRegex.test(endIP)) {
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
        
        res.status(201).json(entry);
    } catch (error) {
        console.error('Add IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to add IP whitelist entry' });
    }
});

/**
 * POST /api/ip-whitelist/bulk
 * Add multiple IP whitelist entries at once
 */
router.post('/bulk', authMiddleware, requireWritePermission('ip_whitelist'), logAdminAction('ip_bulk_added', 'Bulk imported IPs'), async (req, res) => {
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
        
        res.json(results);
    } catch (error) {
        console.error('Bulk add IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to add IP whitelist entries' });
    }
});

/**
 * PUT /api/ip-whitelist/:id
 * Update an IP whitelist entry
 */
router.put('/:id', authMiddleware, requireWritePermission('ip_whitelist'), logAdminAction('ip_updated', 'Updated IP in whitelist'), async (req, res) => {
    try {
        const { id } = req.params;
        const { type, ip, startIP, endIP, description, enabled, platform } = req.body;
        
        const entry = await IPWhitelist.findById(id);
        
        if (!entry) {
            return res.status(404).json({ error: 'IP whitelist entry not found' });
        }
        
        // Update type if provided
        if (type !== undefined) entry.type = type;
        
        // Update IP fields based on type
        if (type === 'single' || entry.type === 'single') {
            if (ip !== undefined) entry.ip = ip;
            // Clear range fields if switching to single
            if (type === 'single') {
                entry.startIP = undefined;
                entry.endIP = undefined;
            }
        }
        
        if (type === 'range' || entry.type === 'range') {
            if (startIP !== undefined) entry.startIP = startIP;
            if (endIP !== undefined) entry.endIP = endIP;
            // Clear single IP field if switching to range
            if (type === 'range') {
                entry.ip = undefined;
            }
        }
        
        // Update other fields
        if (description !== undefined) entry.description = description;
        if (enabled !== undefined) entry.enabled = enabled;
        if (platform !== undefined) entry.platform = platform;
        
        await entry.save();
        
        res.json(entry);
    } catch (error) {
        console.error('Update IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to update IP whitelist entry' });
    }
});

/**
 * DELETE /api/ip-whitelist/:id
 * Delete an IP whitelist entry
 */
router.delete('/:id', authMiddleware, requireWritePermission('ip_whitelist'), logAdminAction('ip_removed', 'Removed IP from whitelist'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const entry = await IPWhitelist.findByIdAndDelete(id);
        
        if (!entry) {
            return res.status(404).json({ error: 'IP whitelist entry not found' });
        }
        
        res.json({ message: 'IP whitelist entry deleted successfully' });
    } catch (error) {
        console.error('Delete IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to delete IP whitelist entry' });
    }
});

/**
 * DELETE /api/ip-whitelist
 * Clear all IP whitelist entries
 */
router.delete('/', authMiddleware, requireWritePermission('ip_whitelist'), logAdminAction('ip_cleared', 'Cleared all IPs from whitelist'), async (req, res) => {
    try {
        const result = await IPWhitelist.deleteMany({});
        
        res.json({ 
            message: 'All IP whitelist entries deleted successfully',
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Clear IP whitelist error:', error);
        res.status(500).json({ error: 'Failed to clear IP whitelist' });
    }
});

/**
 * GET /api/ip-whitelist/check
 * Check if an IP is whitelisted
 */
router.get('/check', authMiddleware, async (req, res) => {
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
});

module.exports = router;
