/**
 * IP Whitelist Model
 * Stores whitelisted IPs and IP ranges for access control
 */

const mongoose = require('mongoose');

const ipWhitelistSchema = new mongoose.Schema({
    // Type: 'single' or 'range'
    type: {
        type: String,
        enum: ['single', 'range'],
        required: true,
        immutable: true  // Cannot change type after creation
    },
    
    // For single IP
    ip: {
        type: String,
        required: function() { return this.type === 'single'; },
        immutable: true  // Cannot change IP after creation
    },
    
    // For IP range
    startIP: {
        type: String,
        required: function() { return this.type === 'range'; },
        immutable: true  // Cannot change start IP after creation
    },
    
    endIP: {
        type: String,
        required: function() { return this.type === 'range'; },
        immutable: true  // Cannot change end IP after creation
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
        default: Date.now,
        immutable: true  // System-managed field
    }
}, {
    strict: true,  // Reject fields not in schema
    strictQuery: true  // Apply strict mode to queries too
});

// Index for faster lookups
ipWhitelistSchema.index({ ip: 1 });
ipWhitelistSchema.index({ startIP: 1, endIP: 1 });

/**
 * Check if an IP is whitelisted
 * @param {string} ipAddress - IP address to check
 * @returns {Promise<boolean>}
 */
ipWhitelistSchema.statics.isIPWhitelisted = async function(ipAddress) {
    if (!ipAddress) {
        return false;
    }

    // Convert IP to number for range comparison
    const ipToNumber = (ip) => {
        const parts = ip.split('.');
        if (parts.length !== 4) return null;
        return parts.reduce((acc, part) => (acc << 8) + parseInt(part, 10), 0) >>> 0;
    };

    const ipNum = ipToNumber(ipAddress);
    if (ipNum === null) {
        return false;
    }

    // Check for exact IP match
    const exactMatch = await this.findOne({
        type: 'single',
        ip: ipAddress,
        enabled: true
    });

    if (exactMatch) {
        return true;
    }

    // Check for range match
    const ranges = await this.find({
        type: 'range',
        enabled: true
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

const IPWhitelist = mongoose.model('IPWhitelist', ipWhitelistSchema);

module.exports = IPWhitelist;
