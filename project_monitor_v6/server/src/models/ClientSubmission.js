/**
 * Client Submission Model
 * Stores scan data submitted by exam clients
 */

const mongoose = require('mongoose');

const processSchema = new mongoose.Schema({
    pid: Number,
    name: String,
    status: String,
    exe: String,
    flagged: {
        type: Boolean,
        default: false
    }
});

const softwareSchema = new mongoose.Schema({
    name: String,
    version: String,
    publisher: String,
    install_date: String,
    flagged: {
        type: Boolean,
        default: false
    }
});

// Network details schema for WiFi/network information
const networkDetailsSchema = new mongoose.Schema({
    ssid: {
        type: String,
        default: null,
        trim: true
    },
    bssid: {
        type: String,
        default: null,
        trim: true,
        uppercase: true
    },
    signalStrength: {
        type: Number,
        default: null  // Signal strength in dBm (e.g., -65)
    },
    interface: {
        type: String,
        default: null,
        trim: true  // e.g., "Wi-Fi", "wlan0", "en0"
    },
    band: {
        type: String,
        default: null,
        trim: true  // e.g., "2.4 GHz", "5 GHz", "6 GHz"
    },
    localIP: {
        type: String,
        default: null,
        trim: true
    },
    gatewayIP: {
        type: String,
        default: null,
        trim: true
    },
    macAddress: {
        type: String,
        default: null,
        trim: true
    },
    deviceFingerprint: {
        type: String,
        default: null,
        trim: true
    },
    connectionType: {
        type: String,
        default: null,
        trim: true  // e.g., "WiFi", "Ethernet", "Cellular"
    },
    channel: {
        type: Number,
        default: null  // WiFi channel number
    },
    frequency: {
        type: Number,
        default: null  // Frequency in MHz
    }
});

const clientSubmissionSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    rollNumber: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },
    ipAddress: {
        type: String,
        trim: true,
        default: 'Unknown'
    },
    // Network details object
    networkDetails: {
        type: networkDetailsSchema,
        default: null
    },
    // Pool information (determined by server from BSSID)
    bssidPoolId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'BSSIDPool',
        default: null
    },
    bssidPoolName: {
        type: String,
        trim: true,
        default: null
    },
    bssidEntryName: {
        type: String,
        trim: true,
        default: null
    },
    buildHash: {
        type: String,
        trim: true,
        default: 'UNKNOWN'
    },
    platform: {
        type: String,
        trim: true,
        default: null  // 'windows', 'mac', etc.
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    processes: [processSchema],
    software: [softwareSchema],
    // Counts for quick stats
    totalProcessCount: {
        type: Number,
        default: 0
    },
    flaggedProcessCount: {
        type: Number,
        default: 0
    },
    totalSoftwareCount: {
        type: Number,
        default: 0
    },
    flaggedSoftwareCount: {
        type: Number,
        default: 0
    },
    // Registration status at time of submission (null = validation was off, true/false = validation was on)
    isRegistered: {
        type: Boolean,
        default: null
    },
    // IP whitelist status at time of submission (null = whitelisting was off, true/false = whitelisting was on)
    isIPWhitelisted: {
        type: Boolean,
        default: null
    },
    // IP blacklist status at time of submission
    isIPBlacklisted: {
        type: Boolean,
        default: false
    },
    // BSSID whitelist status at time of submission (null = BSSID whitelisting was off, true/false = whitelisting was on)
    isBSSIDWhitelisted: {
        type: Boolean,
        default: null
    }
});

// Index for efficient querying
clientSubmissionSchema.index({ email: 1, timestamp: -1 });
clientSubmissionSchema.index({ 'networkDetails.bssid': 1 });
clientSubmissionSchema.index({ bssidPoolId: 1 });

module.exports = mongoose.model('ClientSubmission', clientSubmissionSchema);
