/**
 * BSSID Pool Model
 * Stores pools (e.g., Lab 1, Lab 2) that contain multiple BSSIDs
 */

const mongoose = require('mongoose');

const bssidPoolSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        default: '',
        trim: true
    },
    enabled: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Index for faster lookups
bssidPoolSchema.index({ name: 1 });
bssidPoolSchema.index({ enabled: 1 });

// Update timestamp on save
bssidPoolSchema.pre('save', function(next) {
    this.updatedAt = new Date();
    next();
});

/**
 * Static method to check if a BSSID is in any enabled pool
 * @param {string} bssid - The BSSID to check (format: XX:XX:XX:XX:XX:XX)
 * @returns {Promise<{isWhitelisted: boolean, pool: Object|null, entry: Object|null}>}
 */
bssidPoolSchema.statics.isBSSIDWhitelisted = async function(bssid) {
    if (!bssid) return { isWhitelisted: false, pool: null, entry: null };
    
    // Normalize BSSID to uppercase
    const normalizedBSSID = bssid.toUpperCase().trim();
    
    // Get all enabled pools
    const enabledPools = await this.find({ enabled: true });
    
    if (enabledPools.length === 0) {
        return { isWhitelisted: false, pool: null, entry: null };
    }
    
    // Get the BSSIDEntry model
    const BSSIDEntry = mongoose.model('BSSIDEntry');
    
    // Check each enabled pool for the BSSID
    for (const pool of enabledPools) {
        const entry = await BSSIDEntry.findOne({
            pool: pool._id,
            bssid: normalizedBSSID,
            enabled: true
        });
        
        if (entry) {
            return { isWhitelisted: true, pool, entry };
        }
    }
    
    return { isWhitelisted: false, pool: null, entry: null };
};

/**
 * Static method to get pool details for a BSSID
 * @param {string} bssid - The BSSID to check
 * @returns {Promise<Object|null>} Pool and entry details or null
 */
bssidPoolSchema.statics.getBSSIDDetails = async function(bssid) {
    if (!bssid) return null;
    
    const normalizedBSSID = bssid.toUpperCase().trim().replace(/-/g, ':');
    const BSSIDEntry = mongoose.model('BSSIDEntry');
    
    // Find the entry in an enabled pool with enabled entry
    const entry = await BSSIDEntry.findOne({ 
        bssid: normalizedBSSID,
        enabled: true
    }).populate('pool');
    
    if (!entry || !entry.pool || !entry.pool.enabled) return null;
    
    return {
        poolId: entry.pool._id,
        poolName: entry.pool.name,
        poolDescription: entry.pool.description,
        entryId: entry._id,
        entryName: entry.name || null,
        entryDescription: entry.description || null,
        bssid: entry.bssid,
        isPoolEnabled: entry.pool.enabled,
        isEntryEnabled: entry.enabled
    };
};

module.exports = mongoose.model('BSSIDPool', bssidPoolSchema);
