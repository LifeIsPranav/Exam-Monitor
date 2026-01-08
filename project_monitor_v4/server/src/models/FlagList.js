/**
 * FlagList Model
 * Stores the flagged programs and software list (synced to clients)
 */

const mongoose = require('mongoose');

const flagListSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['programs', 'software'],
        required: true
    },
    items: [{
        type: String,
        trim: true,
        lowercase: true
    }],
    version: {
        type: Number,
        default: 1
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    }
});

// Ensure only one document per type
flagListSchema.index({ type: 1 }, { unique: true });

module.exports = mongoose.model('FlagList', flagListSchema);
