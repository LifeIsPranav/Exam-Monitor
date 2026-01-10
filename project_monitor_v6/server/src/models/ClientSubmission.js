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
    buildHash: {
        type: String,
        trim: true,
        default: 'UNKNOWN'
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
    }
});

// Index for efficient querying
clientSubmissionSchema.index({ email: 1, timestamp: -1 });

module.exports = mongoose.model('ClientSubmission', clientSubmissionSchema);
