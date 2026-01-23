/**
 * BSSID Entry Controller
 * Handles CRUD operations for BSSID entries within pools
 */

const BSSIDPool = require('../models/BSSIDPool');
const BSSIDEntry = require('../models/BSSIDEntry');
const AdminLog = require('../models/AdminLog');
const { validateObjectId } = require('../utils/validation');

/**
 * Get all entries for a pool
 */
exports.getEntries = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        const entries = await BSSIDEntry.getEntriesByPool(poolId);
        
        // Determine write access
        const canWrite = req.user.isSuperadmin || req.user.role === 'platform_admin';
        
        res.json({ 
            entries,
            pool,
            canWrite
        });
    } catch (error) {
        console.error('Get entries error:', error);
        res.status(500).json({ error: 'Failed to get entries' });
    }
};

/**
 * Add a new entry to a pool
 */
exports.addEntry = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        const { bssid, name, description, enabled } = req.body;
        
        // Validate pool exists
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        // Validate BSSID
        if (!bssid || !bssid.trim()) {
            return res.status(400).json({ error: 'BSSID is required' });
        }
        
        if (!BSSIDEntry.isValidBSSID(bssid)) {
            return res.status(400).json({ error: 'Invalid BSSID format. Use XX:XX:XX:XX:XX:XX' });
        }
        
        const normalizedBSSID = BSSIDEntry.normalizeBSSID(bssid);
        
        // Check for duplicate in this pool
        const existingEntry = await BSSIDEntry.findOne({ 
            pool: poolId, 
            bssid: normalizedBSSID 
        });
        
        if (existingEntry) {
            return res.status(400).json({ error: 'This BSSID already exists in this pool' });
        }
        
        const entry = new BSSIDEntry({
            pool: poolId,
            bssid: normalizedBSSID,
            name: name?.trim() || '',
            description: description?.trim() || '',
            enabled: enabled !== false
        });
        
        await entry.save();
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_entry_added',
                description: `Added BSSID ${normalizedBSSID} to pool: ${pool.name}`,
                metadata: { poolId, poolName: pool.name, bssid: normalizedBSSID, entryName: name },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.status(201).json({ 
            success: true, 
            entry,
            message: 'Entry added successfully'
        });
    } catch (error) {
        console.error('Add entry error:', error);
        if (error.code === 11000) {
            return res.status(400).json({ error: 'This BSSID already exists in this pool' });
        }
        res.status(500).json({ error: 'Failed to add entry' });
    }
};

/**
 * Update an entry
 */
exports.updateEntry = async (req, res) => {
    try {
        const { entryId } = req.params;
        validateObjectId(entryId, 'Entry ID');
        const { bssid, name, description, enabled } = req.body;
        
        const entry = await BSSIDEntry.findById(entryId).populate('pool');
        if (!entry) {
            return res.status(404).json({ error: 'Entry not found' });
        }
        
        // If BSSID is being changed, validate and check for duplicates
        if (bssid && bssid.trim()) {
            if (!BSSIDEntry.isValidBSSID(bssid)) {
                return res.status(400).json({ error: 'Invalid BSSID format. Use XX:XX:XX:XX:XX:XX' });
            }
            
            const normalizedBSSID = BSSIDEntry.normalizeBSSID(bssid);
            
            if (normalizedBSSID !== entry.bssid) {
                const existingEntry = await BSSIDEntry.findOne({ 
                    pool: entry.pool._id, 
                    bssid: normalizedBSSID,
                    _id: { $ne: entryId }
                });
                
                if (existingEntry) {
                    return res.status(400).json({ error: 'This BSSID already exists in this pool' });
                }
                
                entry.bssid = normalizedBSSID;
            }
        }
        
        const oldEnabled = entry.enabled;
        
        if (name !== undefined) entry.name = name.trim();
        if (description !== undefined) entry.description = description.trim();
        if (enabled !== undefined) entry.enabled = enabled;
        
        await entry.save();
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            let action = 'bssid_entry_updated';
            let desc = `Updated BSSID entry ${entry.bssid} in pool: ${entry.pool.name}`;
            
            if (enabled !== undefined && enabled !== oldEnabled) {
                action = enabled ? 'bssid_entry_enabled' : 'bssid_entry_disabled';
                desc = `${enabled ? 'Enabled' : 'Disabled'} BSSID entry ${entry.bssid} in pool: ${entry.pool.name}`;
            }
            
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action,
                description: desc,
                metadata: { entryId, bssid: entry.bssid, poolName: entry.pool.name },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true, 
            entry,
            message: 'Entry updated successfully'
        });
    } catch (error) {
        console.error('Update entry error:', error);
        res.status(500).json({ error: 'Failed to update entry' });
    }
};

/**
 * Delete an entry
 */
exports.deleteEntry = async (req, res) => {
    try {
        const { entryId } = req.params;
        validateObjectId(entryId, 'Entry ID');
        
        const entry = await BSSIDEntry.findById(entryId).populate('pool');
        if (!entry) {
            return res.status(404).json({ error: 'Entry not found' });
        }
        
        const bssid = entry.bssid;
        const poolName = entry.pool?.name || 'Unknown';
        
        await BSSIDEntry.findByIdAndDelete(entryId);
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_entry_deleted',
                description: `Deleted BSSID ${bssid} from pool: ${poolName}`,
                metadata: { bssid, poolName },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true,
            message: 'Entry deleted successfully'
        });
    } catch (error) {
        console.error('Delete entry error:', error);
        res.status(500).json({ error: 'Failed to delete entry' });
    }
};

/**
 * Import entries to a pool from CSV data
 */
exports.importEntries = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        const { entries } = req.body;
        
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        if (!entries || !Array.isArray(entries) || entries.length === 0) {
            return res.status(400).json({ error: 'No entries provided' });
        }
        
        let added = 0;
        let skipped = 0;
        let errors = [];
        
        for (const entryData of entries) {
            try {
                const { bssid, name, description } = entryData;
                
                if (!bssid || !BSSIDEntry.isValidBSSID(bssid)) {
                    skipped++;
                    errors.push(`Invalid BSSID: ${bssid}`);
                    continue;
                }
                
                const normalizedBSSID = BSSIDEntry.normalizeBSSID(bssid);
                
                // Check for existing
                const existing = await BSSIDEntry.findOne({ 
                    pool: poolId, 
                    bssid: normalizedBSSID 
                });
                
                if (existing) {
                    skipped++;
                    continue;
                }
                
                const entry = new BSSIDEntry({
                    pool: poolId,
                    bssid: normalizedBSSID,
                    name: name?.trim() || '',
                    description: description?.trim() || '',
                    enabled: true
                });
                
                await entry.save();
                added++;
            } catch (err) {
                skipped++;
                errors.push(err.message);
            }
        }
        
        // Log the action
        if (req.user.role !== 'superadmin' && added > 0) {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_entries_imported',
                description: `Imported ${added} BSSID entries to pool: ${pool.name}`,
                metadata: { poolId, poolName: pool.name, added, skipped },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true,
            added,
            skipped,
            errors: errors.length > 0 ? errors.slice(0, 10) : undefined,
            message: `Imported ${added} entries, skipped ${skipped}`
        });
    } catch (error) {
        console.error('Import entries error:', error);
        res.status(500).json({ error: 'Failed to import entries' });
    }
};

/**
 * Clear all entries in a pool
 */
exports.clearPoolEntries = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        const count = await BSSIDEntry.countByPool(poolId);
        await BSSIDEntry.deleteMany({ pool: poolId });
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_pool_entries_cleared',
                description: `Cleared ${count} entries from pool: ${pool.name}`,
                metadata: { poolId, poolName: pool.name, count },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true,
            message: `Cleared ${count} entries from pool`
        });
    } catch (error) {
        console.error('Clear pool entries error:', error);
        res.status(500).json({ error: 'Failed to clear entries' });
    }
};
