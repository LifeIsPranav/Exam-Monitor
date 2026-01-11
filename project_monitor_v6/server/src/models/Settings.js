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
    // Student registration validation settings
    registrationValidationEnabled: {
        type: Boolean,
        default: false
    },
    allowUnregisteredCandidates: {
        type: Boolean,
        default: true  // When validation is on, this controls whether unregistered can still submit
    },
    // Timestamp when registration validation was enabled (to mark old submissions)
    registrationValidationEnabledAt: {
        type: Date,
        default: null
    },
    // IP Whitelisting settings
    ipWhitelistingEnabled: {
        type: Boolean,
        default: false
    },
    // IP Blacklisting settings
    ipBlacklistingEnabled: {
        type: Boolean,
        default: false
    },
    // Allow all IPs (when whitelisting is on, this creates blacklist mode)
    allowAllIPs: {
        type: Boolean,
        default: true
    },
    // Separate allow all for Windows and Mac
    allowAllIPsWindows: {
        type: Boolean,
        default: true
    },
    allowAllIPsMac: {
        type: Boolean,
        default: true
    },
    // Whether to use separate settings for platforms
    useSeparateIPSettings: {
        type: Boolean,
        default: false  // If false, use allowAllIPs for both platforms
    },
    // Timestamp when IP whitelisting was enabled (to mark old submissions)
    ipWhitelistingEnabledAt: {
        type: Date,
        default: null
    },
    // BSSID Whitelisting settings (WiFi access point validation)
    bssidWhitelistingEnabled: {
        type: Boolean,
        default: false
    },
    // Allow all BSSIDs (when disabled, only BSSIDs in enabled pools are allowed)
    allowAllBSSIDs: {
        type: Boolean,
        default: true
    },
    // Timestamp when BSSID whitelisting was enabled
    bssidWhitelistingEnabledAt: {
        type: Date,
        default: null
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
            thresholdMac: 1,
            registrationValidationEnabled: false,
            allowUnregisteredCandidates: true,
            registrationValidationEnabledAt: null
        });
    }
    
    return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);
