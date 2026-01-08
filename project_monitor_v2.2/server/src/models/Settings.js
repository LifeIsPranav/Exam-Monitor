/**
 * Settings Model
 * Stores global settings for the application (timer config, etc.)
 */

const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
    key: {
        type: String,
        required: true,
        unique: true
    },
    // Auto-report settings
    autoReportEnabled: {
        type: Boolean,
        default: true
    },
    autoReportInterval: {
        type: Number,
        default: 30,  // minutes
        min: 1,
        max: 1440  // max 24 hours
    },
    autoReportFrequency: {
        type: Number,
        default: 3,  // number of times to auto-send
        min: 1,
        max: 100
    },
    // Build integrity settings
    allowAllBuilds: {
        type: Boolean,
        default: false  // If true, skip build hash verification completely
    },
    // Submission threshold settings
    thresholdEnabled: {
        type: Boolean,
        default: false
    },
    thresholdWindows: {
        type: Number,
        default: 1,
        min: 0
    },
    thresholdMac: {
        type: Number,
        default: 1,
        min: 0
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    }
});

// Static method to get or create default settings
settingsSchema.statics.getSettings = async function() {
    let settings = await this.findOne({ key: 'global' });
    
    if (!settings) {
        settings = await this.create({
            key: 'global',
            autoReportEnabled: true,
            autoReportInterval: 30,
            autoReportFrequency: 3,
            allowAllBuilds: false,
            thresholdEnabled: false,
            thresholdWindows: 1,
            thresholdMac: 1
        });
    }
    
    return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);
