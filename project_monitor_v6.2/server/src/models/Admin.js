/**
 * Admin Model
 * MongoDB schema for admin users (not superadmin)
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const adminSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
        immutable: true  // Cannot be changed after creation
    },
    password: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ['admin', 'platform_admin'],
        default: 'admin',
        immutable: true  // Role cannot be changed via API (requires special function)
    },
    // Contact information
    contact: {
        type: String,
        default: ''
    },
    // Organizational authority (e.g., Principal, Coordinator, etc.)
    authority: {
        type: String,
        default: ''
    },
    // Permissions granted by platform admin/superadmin
    permissions: {
        ipWhitelist: {
            type: Boolean,
            default: false
        },
        registrations: {
            type: Boolean,
            default: false
        },
        bssidPool: {
            type: Boolean,
            default: false
        }
    },
    createdBy: {
        type: String,
        required: true,
        immutable: true  // Cannot be changed
    },
    createdAt: {
        type: Date,
        default: Date.now,
        immutable: true  // System-managed field
    },
    lastLogin: {
        type: Date,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    },
    // Account lockout fields (system-managed, not user-modifiable)
    failedLoginAttempts: {
        type: Number,
        default: 0,
        select: false  // Don't include in queries by default
    },
    lockedUntil: {
        type: Date,
        default: null,
        select: false  // Don't include in queries by default
    }
}, {
    strict: true,  // Reject fields not in schema
    strictQuery: true  // Apply strict mode to queries too
});

// Hash password before saving
adminSchema.pre('save', async function(next) {
    if (!this.isModified('password')) {
        return next();
    }
    this.password = await bcrypt.hash(this.password, 10);
    next();
});

// Compare password method
adminSchema.methods.comparePassword = async function(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// Check if account is locked
adminSchema.methods.isLocked = function() {
    // If no lock date, account is not locked
    if (!this.lockedUntil) return false;
    
    // Check if lock has expired
    if (this.lockedUntil <= Date.now()) {
        return false; // Lock has expired
    }
    
    return true; // Account is still locked
};

// Increment failed login attempts and lock if threshold reached
adminSchema.methods.incrementLoginAttempts = async function() {
    // If lock has expired, reset attempts and unlock
    if (this.lockedUntil && this.lockedUntil <= Date.now()) {
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
    }
    
    // Increment attempts
    this.failedLoginAttempts += 1;
    
    // Lock account after 5 failed attempts for 15 minutes
    const MAX_ATTEMPTS = 5;
    const LOCK_TIME = 15 * 60 * 1000; // 15 minutes in milliseconds
    
    if (this.failedLoginAttempts >= MAX_ATTEMPTS) {
        this.lockedUntil = new Date(Date.now() + LOCK_TIME);
    }
    
    await this.save();
};

// Reset failed login attempts on successful login
adminSchema.methods.resetLoginAttempts = async function() {
    if (this.failedLoginAttempts > 0 || this.lockedUntil) {
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
        await this.save();
    }
};

// Don't return password in JSON
adminSchema.methods.toJSON = function() {
    const admin = this.toObject();
    delete admin.password;
    return admin;
};

module.exports = mongoose.model('Admin', adminSchema);
