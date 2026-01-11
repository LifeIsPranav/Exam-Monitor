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
        lowercase: true
    },
    password: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ['admin', 'platform_admin'],
        default: 'admin'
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
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastLogin: {
        type: Date,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    }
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

// Don't return password in JSON
adminSchema.methods.toJSON = function() {
    const admin = this.toObject();
    delete admin.password;
    return admin;
};

module.exports = mongoose.model('Admin', adminSchema);
