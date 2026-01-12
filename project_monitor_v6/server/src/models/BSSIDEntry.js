/**
 * BSSID Entry Model
 * Stores individual BSSID entries within a pool
 */

const mongoose = require('mongoose');

const bssidEntrySchema = new mongoose.Schema({
    pool: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BSSIDPool',
        required: true,
        immutable: true  // Cannot move entry to different pool
    },
    bssid: {
        type: String,
        required: true,
        trim: true,
        uppercase: true, // Store BSSID in uppercase for consistency
        immutable: true  // Cannot change BSSID after creation
    },
    name: {
        type: String,
        default: '',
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
        default: Date.now,
        immutable: true  // System-managed field
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    strict: true,  // Reject fields not in schema
    strictQuery: true  // Apply strict mode to queries too
});

// Compound index for unique BSSID per pool
bssidEntrySchema.index({ pool: 1, bssid: 1 }, { unique: true });
bssidEntrySchema.index({ bssid: 1 });
bssidEntrySchema.index({ enabled: 1 });

// Update timestamp on save
bssidEntrySchema.pre('save', function(next) {
    this.updatedAt = new Date();
    // Normalize BSSID format
    if (this.bssid) {
        this.bssid = this.bssid.toUpperCase().trim();
    }
    next();
});

/**
 * Static method to validate BSSID format
 * @param {string} bssid - The BSSID to validate
 * @returns {boolean} Whether the BSSID format is valid
 */
bssidEntrySchema.statics.isValidBSSID = function(bssid) {
    if (!bssid) return false;
    // BSSID format: XX:XX:XX:XX:XX:XX (MAC address format)
    const bssidRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    return bssidRegex.test(bssid.trim());
};

/**
 * Static method to normalize BSSID format
 * @param {string} bssid - The BSSID to normalize
 * @returns {string} Normalized BSSID (uppercase with colons)
 */
bssidEntrySchema.statics.normalizeBSSID = function(bssid) {
    if (!bssid) return '';
    // Replace hyphens with colons and uppercase
    return bssid.trim().toUpperCase().replace(/-/g, ':');
};

/**
 * Static method to check if a BSSID exists in any pool
 * @param {string} bssid - The BSSID to check
 * @returns {Promise<Object|null>} Entry with populated pool or null
 */
bssidEntrySchema.statics.findByBSSID = async function(bssid) {
    if (!bssid) return null;
    const normalizedBSSID = this.normalizeBSSID(bssid);
    return await this.findOne({ bssid: normalizedBSSID }).populate('pool');
};

/**
 * Static method to get all entries for a pool
 * @param {string} poolId - The pool ID
 * @returns {Promise<Array>} Array of entries
 */
bssidEntrySchema.statics.getEntriesByPool = async function(poolId) {
    return await this.find({ pool: poolId }).sort({ createdAt: -1 });
};

/**
 * Static method to count entries in a pool
 * @param {string} poolId - The pool ID
 * @returns {Promise<number>} Count of entries
 */
bssidEntrySchema.statics.countByPool = async function(poolId) {
    return await this.countDocuments({ pool: poolId });
};

/**
 * Static method to count enabled entries in a pool
 * @param {string} poolId - The pool ID
 * @returns {Promise<number>} Count of enabled entries
 */
bssidEntrySchema.statics.countEnabledByPool = async function(poolId) {
    return await this.countDocuments({ pool: poolId, enabled: true });
};

module.exports = mongoose.model('BSSIDEntry', bssidEntrySchema);
