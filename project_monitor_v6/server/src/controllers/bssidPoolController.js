/**
 * BSSID Pool Controller
 * Handles CRUD operations for BSSID pools
 */

const BSSIDPool = require('../models/BSSIDPool');
const BSSIDEntry = require('../models/BSSIDEntry');
const AdminLog = require('../models/AdminLog');
const { validateObjectId } = require('../utils/validation');

/**
 * Get all pools with entry counts
 */
exports.getPools = async (req, res) => {
    try {
        const pools = await BSSIDPool.find().sort({ createdAt: -1 });
        
        // Get entry counts for each pool
        const poolsWithCounts = await Promise.all(pools.map(async (pool) => {
            const totalEntries = await BSSIDEntry.countByPool(pool._id);
            const enabledEntries = await BSSIDEntry.countEnabledByPool(pool._id);
            return {
                ...pool.toObject(),
                entryCount: totalEntries,
                totalEntries,
                enabledEntries
            };
        }));
        
        // Determine write access - platform_admin, superadmin, or admins with bssidPool permission
        const canWrite = req.user.isSuperadmin || req.user.role === 'platform_admin' || (req.user.permissions && req.user.permissions.bssidPool);
        
        res.json({ 
            pools: poolsWithCounts,
            canWrite
        });
    } catch (error) {
        console.error('Get pools error:', error);
        res.status(500).json({ error: 'Failed to get pools' });
    }
};

/**
 * Get single pool with its entries
 */
exports.getPool = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        const entries = await BSSIDEntry.getEntriesByPool(poolId);
        
        res.json({ pool, entries });
    } catch (error) {
        console.error('Get pool error:', error);
        res.status(500).json({ error: 'Failed to get pool' });
    }
};

/**
 * Create a new pool
 */
exports.createPool = async (req, res) => {
    try {
        const { name, description, enabled } = req.body;
        
        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Pool name is required' });
        }
        
        // Check for duplicate name
        const existingPool = await BSSIDPool.findOne({ 
            name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
        });
        
        if (existingPool) {
            return res.status(400).json({ error: 'A pool with this name already exists' });
        }
        
        const pool = new BSSIDPool({
            name: name.trim(),
            description: description?.trim() || '',
            enabled: enabled !== false
        });
        
        await pool.save();
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_pool_created',
                description: `Created BSSID pool: ${pool.name}`,
                metadata: { poolId: pool._id, poolName: pool.name },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.status(201).json({ 
            success: true, 
            pool,
            message: 'Pool created successfully'
        });
    } catch (error) {
        console.error('Create pool error:', error);
        res.status(500).json({ error: 'Failed to create pool' });
    }
};

/**
 * Update a pool
 */
exports.updatePool = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        const { name, description, enabled } = req.body;
        
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        // Check for duplicate name if name is being changed
        if (name && name.trim() !== pool.name) {
            const existingPool = await BSSIDPool.findOne({ 
                name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
                _id: { $ne: poolId }
            });
            
            if (existingPool) {
                return res.status(400).json({ error: 'A pool with this name already exists' });
            }
        }
        
        const oldEnabled = pool.enabled;
        
        if (name !== undefined) pool.name = name.trim();
        if (description !== undefined) pool.description = description.trim();
        if (enabled !== undefined) pool.enabled = enabled;
        
        await pool.save();
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            let action = 'bssid_pool_updated';
            let desc = `Updated BSSID pool: ${pool.name}`;
            
            if (enabled !== undefined && enabled !== oldEnabled) {
                action = enabled ? 'bssid_pool_enabled' : 'bssid_pool_disabled';
                desc = `${enabled ? 'Enabled' : 'Disabled'} BSSID pool: ${pool.name}`;
            }
            
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action,
                description: desc,
                metadata: { poolId: pool._id, poolName: pool.name },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true, 
            pool,
            message: 'Pool updated successfully'
        });
    } catch (error) {
        console.error('Update pool error:', error);
        res.status(500).json({ error: 'Failed to update pool' });
    }
};

/**
 * Delete a pool and all its entries
 */
exports.deletePool = async (req, res) => {
    try {
        const { poolId } = req.params;
        validateObjectId(poolId, 'Pool ID');
        
        const pool = await BSSIDPool.findById(poolId);
        if (!pool) {
            return res.status(404).json({ error: 'Pool not found' });
        }
        
        const poolName = pool.name;
        const entryCount = await BSSIDEntry.countByPool(poolId);
        
        // Delete all entries in the pool
        await BSSIDEntry.deleteMany({ pool: poolId });
        
        // Delete the pool
        await BSSIDPool.findByIdAndDelete(poolId);
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_pool_deleted',
                description: `Deleted BSSID pool: ${poolName} (${entryCount} entries)`,
                metadata: { poolName, entryCount },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true,
            message: `Pool deleted with ${entryCount} entries`
        });
    } catch (error) {
        console.error('Delete pool error:', error);
        res.status(500).json({ error: 'Failed to delete pool' });
    }
};

/**
 * Clear all pools and entries
 */
exports.clearAll = async (req, res) => {
    try {
        const poolCount = await BSSIDPool.countDocuments();
        const entryCount = await BSSIDEntry.countDocuments();
        
        await BSSIDEntry.deleteMany({});
        await BSSIDPool.deleteMany({});
        
        // Log the action
        if (req.user.role !== 'superadmin') {
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'bssid_pools_cleared',
                description: `Cleared all BSSID pools: ${poolCount} pools, ${entryCount} entries`,
                metadata: { poolCount, entryCount },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
        res.json({ 
            success: true,
            message: `Cleared ${poolCount} pools and ${entryCount} entries`
        });
    } catch (error) {
        console.error('Clear all pools error:', error);
        res.status(500).json({ error: 'Failed to clear pools' });
    }
};

/**
 * Check BSSID status
 */
exports.checkBSSID = async (req, res) => {
    try {
        const { bssid } = req.query;
        
        if (!bssid) {
            return res.status(400).json({ error: 'BSSID is required' });
        }
        
        if (!BSSIDEntry.isValidBSSID(bssid)) {
            return res.status(400).json({ error: 'Invalid BSSID format. Use XX:XX:XX:XX:XX:XX' });
        }
        
        const normalizedBSSID = BSSIDEntry.normalizeBSSID(bssid);
        const details = await BSSIDPool.getBSSIDDetails(normalizedBSSID);
        
        res.json({
            bssid: normalizedBSSID,
            isWhitelisted: details !== null,
            details: details ? {
                poolId: details.poolId,
                poolName: details.poolName,
                poolDescription: details.poolDescription,
                entryName: details.entryName,
                entryDescription: details.entryDescription,
                isPoolEnabled: details.isPoolEnabled,
                isEntryEnabled: details.isEntryEnabled
            } : null
        });
    } catch (error) {
        console.error('Check BSSID error:', error);
        res.status(500).json({ error: 'Failed to check BSSID' });
    }
};

/**
 * Export pools data
 */
exports.exportPools = async (req, res) => {
    try {
        const pools = await BSSIDPool.find().sort({ createdAt: -1 });
        const entries = await BSSIDEntry.find().populate('pool').sort({ createdAt: -1 });
        
        res.json({ pools, entries });
    } catch (error) {
        console.error('Export pools error:', error);
        res.status(500).json({ error: 'Failed to export pools' });
    }
};
