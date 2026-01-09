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

buildVersionSchema.statics.isApprovedHash = async function(hash) {
    const build = await this.findOne({ buildHash: hash, isActive: true });
    return !!build;
};

module.exports = mongoose.model('BuildVersion', buildVersionSchema);
