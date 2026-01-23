/**
 * Student Registration Model
 * Stores registered students for validation during submissions
 */

const mongoose = require('mongoose');

const studentRegistrationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    rollNumber: {
        type: String,
        required: true,
        trim: true,
        unique: true,
        immutable: true  // Roll number cannot be changed after creation
    },
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        unique: true,
        immutable: true  // Email cannot be changed after creation
    },
    createdAt: {
        type: Date,
        default: Date.now,
        immutable: true  // System-managed field
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    strict: true,  // Reject fields not in schema
    strictQuery: true  // Apply strict mode to queries too
});

// Note: unique: true already creates indexes for email and rollNumber
// No need for additional indexes

// Update the updatedAt field on save
studentRegistrationSchema.pre('save', function(next) {
    this.updatedAt = new Date();
    next();
});

// Static method to check if a student is registered (all 3 fields must match: name, rollNumber, email)
studentRegistrationSchema.statics.isRegistered = async function(name, rollNumber, email) {
    if (!name || !rollNumber || !email) return false;
    
    const student = await this.findOne({
        name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
        rollNumber: { $regex: new RegExp(`^${rollNumber.trim()}$`, 'i') },
        email: email.trim().toLowerCase()
    });
    return !!student;
};

// Static method to find student by email
studentRegistrationSchema.statics.findByEmail = async function(email) {
    return await this.findOne({ email: email?.toLowerCase() });
};

// Static method to find student by roll number
studentRegistrationSchema.statics.findByRollNumber = async function(rollNumber) {
    return await this.findOne({ rollNumber: rollNumber });
};

module.exports = mongoose.model('StudentRegistration', studentRegistrationSchema);
