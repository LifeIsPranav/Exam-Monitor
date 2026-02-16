/**
 * Build Version Model
 * Stores approved client build hashes for integrity verification
 */

const mongoose = require('mongoose');

const buildVersionSchema = new mongoose.Schema({
    buildHash: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    version: {
        type: String,
        required: true,
        trim: true
    },
    platform: {
        type: String,
        enum: ['windows', 'darwin', 'both'],
        default: 'both',
        required: true
    },
    description: {
        type: String,
        default: ''
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: String,
        default: 'system'
    }
});

// Index for fast lookup
buildVersionSchema.index({ buildHash: 1, isActive: 1 });

buildVersionSchema.statics.isApprovedHash = async function(hash, platform = null) {
    // If platform provided, check for specific platform or 'both'
    const query = { buildHash: hash, isActive: true };
    
    if (platform) {
        // Match builds for this specific platform OR builds marked for 'both'
        query.$or = [
            { platform: platform },
            { platform: 'both' }
        ];
        delete query.platform;
        const build = await this.findOne({ buildHash: hash, isActive: true, $or: [{ platform: platform }, { platform: 'both' }] });
        return !!build;
    }
    
    const build = await this.findOne(query);
    return !!build;
};

module.exports = mongoose.model('BuildVersion', buildVersionSchema);
