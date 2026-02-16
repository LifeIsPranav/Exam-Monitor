/**
 * IP Blacklist Model
 * Stores blacklisted IPs and IP ranges for access control
 * Blacklist takes priority over whitelist
 */

const mongoose = require('mongoose');

const ipBlacklistSchema = new mongoose.Schema({
    // Type: 'single' or 'range'
    type: {
        type: String,
        enum: ['single', 'range'],
        required: true
    },
    
    // For single IP
    ip: {
        type: String,
        required: function() { return this.type === 'single'; }
    },
    
    // For IP range
    startIP: {
        type: String,
        required: function() { return this.type === 'range'; }
    },
    
    endIP: {
        type: String,
        required: function() { return this.type === 'range'; }
    },
    
    // Platform: 'both', 'windows', 'mac'
    platform: {
        type: String,
        enum: ['both', 'windows', 'mac'],
        default: 'both'
    },
    
    // Description/label for this entry
    description: {
        type: String,
        default: ''
    },
    
    // Whether this entry is enabled
    enabled: {
        type: Boolean,
        default: true
    },
    
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for faster lookups
ipBlacklistSchema.index({ ip: 1 });
ipBlacklistSchema.index({ startIP: 1, endIP: 1 });

/**
 * Convert IP to number for range comparison
 * @param {string} ip - IP address string
 * @returns {number|null}
 */
const ipToNumber = (ip) => {
    const parts = ip.split('.');
    if (parts.length !== 4) return null;
    return parts.reduce((acc, part) => (acc << 8) + parseInt(part, 10), 0) >>> 0;
};

/**
 * Check if an IP is blacklisted
 * @param {string} ipAddress - IP address to check
 * @param {string} platform - Platform to check ('windows', 'mac', or 'both')
 * @returns {Promise<boolean>}
 */
ipBlacklistSchema.statics.isIPBlacklisted = async function(ipAddress, platform = 'both') {
    if (!ipAddress) {
        return false;
    }

    const ipNum = ipToNumber(ipAddress);
    if (ipNum === null) {
        return false;
    }

    // Build platform query
    const platformQuery = platform === 'both' 
        ? { platform: 'both' }
        : { platform: { $in: ['both', platform] } };

    // Check for exact IP match
    const exactMatch = await this.findOne({
        type: 'single',
        ip: ipAddress,
        enabled: true,
        ...platformQuery
    });

    if (exactMatch) {
        return true;
    }

    // Check for range match
    const ranges = await this.find({
        type: 'range',
        enabled: true,
        ...platformQuery
    });

    for (const range of ranges) {
        const startNum = ipToNumber(range.startIP);
        const endNum = ipToNumber(range.endIP);
        
        if (startNum !== null && endNum !== null) {
            if (ipNum >= startNum && ipNum <= endNum) {
                return true;
            }
        }
    }

    return false;
};

/**
 * Get blacklist entry that matches the IP (for showing which rule matched)
 * @param {string} ipAddress - IP address to check
 * @param {string} platform - Platform to check
 * @returns {Promise<Object|null>}
 */
ipBlacklistSchema.statics.getMatchingEntry = async function(ipAddress, platform = 'both') {
    if (!ipAddress) {
        return null;
    }

    const ipNum = ipToNumber(ipAddress);
    if (ipNum === null) {
        return null;
    }

    // Build platform query
    const platformQuery = platform === 'both' 
        ? { platform: 'both' }
        : { platform: { $in: ['both', platform] } };

    // Check for exact IP match
    const exactMatch = await this.findOne({
        type: 'single',
        ip: ipAddress,
        enabled: true,
        ...platformQuery
    });

    if (exactMatch) {
        return exactMatch;
    }

    // Check for range match
    const ranges = await this.find({
        type: 'range',
        enabled: true,
        ...platformQuery
    });

    for (const range of ranges) {
        const startNum = ipToNumber(range.startIP);
        const endNum = ipToNumber(range.endIP);
        
        if (startNum !== null && endNum !== null) {
            if (ipNum >= startNum && ipNum <= endNum) {
                return range;
            }
        }
    }

    return null;
};

const IPBlacklist = mongoose.model('IPBlacklist', ipBlacklistSchema);

module.exports = IPBlacklist;
