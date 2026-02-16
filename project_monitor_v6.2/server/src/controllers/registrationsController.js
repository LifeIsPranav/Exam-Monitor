/**
 * Registrations Controller
 * Business logic for managing student registrations
 */

const StudentRegistration = require('../models/StudentRegistration');
const AdminLog = require('../models/AdminLog');
const { validateObjectId } = require('../utils/validation');
const { ensureMinimumTime, addRandomDelay } = require('../utils/timingSafe');

/**
 * Get all registered students
 */
const getAllRegistrations = async (req, res) => {
    try {
        const { search, limit = 1000 } = req.query;
        
        let query = {};
        
        if (search) {
            const searchRegex = new RegExp(search, 'i');
            query = {
                $or: [
                    { name: searchRegex },
                    { rollNumber: searchRegex },
                    { email: searchRegex }
                ]
            };
        }
        
        const students = await StudentRegistration.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));
        
        const total = await StudentRegistration.countDocuments(query);
        
        // Include user permissions in response for frontend to determine write access
        res.json({
            students,
            total,
            count: students.length,
            canWrite: req.user.isSuperadmin || req.user.role === 'platform_admin' || (req.user.permissions?.registrations === true)
        });
    } catch (error) {
        console.error('Fetch registrations error:', error);
        res.status(500).json({ error: 'Failed to fetch registrations' });
    }
};

/**
 * Add a single registered student with timing protection
 */
const addRegistration = async (req, res) => {
    try {
        const { name, rollNumber, email } = req.body;
        
        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Name is required' });
        }
        
        if (!rollNumber || !rollNumber.trim()) {
            return res.status(400).json({ error: 'Roll number is required' });
        }
        
        if (!email || !email.trim()) {
            return res.status(400).json({ error: 'Email is required' });
        }
        
        // Use timing-safe operation to prevent information disclosure
        const result = await ensureMinimumTime(async () => {
            // Check for duplicate email
            const existingEmail = await StudentRegistration.findByEmail(email);
            if (existingEmail) {
                return { error: 'A student with this email is already registered' };
            }
            
            // Check for duplicate roll number
            const existingRollNumber = await StudentRegistration.findByRollNumber(rollNumber.trim());
            if (existingRollNumber) {
                return { error: 'A student with this roll number is already registered' };
            }
            
            const student = new StudentRegistration({
                name: name.trim(),
                rollNumber: rollNumber.trim(),
                email: email.trim().toLowerCase()
            });
            
            await student.save();
            
            return { success: true, student };
        }, 100); // Minimum 100ms
        
        // Add small random delay
        await addRandomDelay(0, 30);
        
        if (result.error) {
            return res.status(400).json({ error: result.error });
        }
        
        const student = result.student;
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'registration_added',
                    `Added student registration: ${name.trim()} (${rollNumber.trim()})`,
                    { 
                        studentId: student._id,
                        name: name.trim(),
                        rollNumber: rollNumber.trim(),
                        email: email.trim().toLowerCase()
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log registration addition:', logError);
            }
        }
        
        res.status(201).json({
            success: true,
            message: 'Student registered successfully',
            student
        });
    } catch (error) {
        console.error('Add registration error:', error);
        if (error.code === 11000) {
            return res.status(400).json({ error: 'Student with this email or roll number already exists' });
        }
        res.status(500).json({ error: 'Failed to add registration' });
    }
};

/**
 * Bulk add registered students
 */
const bulkAddRegistrations = async (req, res) => {
    try {
        const { students } = req.body;
        
        if (!Array.isArray(students) || students.length === 0) {
            return res.status(400).json({ error: 'Students array is required' });
        }
        
        const results = {
            added: 0,
            skipped: 0,
            errors: []
        };
        
        const addedStudents = [];
        
        for (const student of students) {
            try {
                const { name, rollNumber, email } = student;
                
                if (!name || !rollNumber || !email) {
                    results.errors.push({ student, error: 'Missing required fields' });
                    results.skipped++;
                    continue;
                }
                
                // Check for existing
                const exists = await StudentRegistration.findOne({
                    $or: [
                        { email: email.toLowerCase() },
                        { rollNumber: rollNumber }
                    ]
                });
                
                if (exists) {
                    results.skipped++;
                    continue;
                }
                
                const newStudent = await StudentRegistration.create({
                    name: name.trim(),
                    rollNumber: rollNumber.trim(),
                    email: email.trim().toLowerCase()
                });
                
                addedStudents.push({
                    name: name.trim(),
                    rollNumber: rollNumber.trim(),
                    email: email.trim().toLowerCase()
                });
                
                results.added++;
            } catch (err) {
                results.errors.push({ student, error: err.message });
                results.skipped++;
            }
        }
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id && results.added > 0) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'registration_bulk_added',
                    `Bulk imported ${results.added} student registrations`,
                    { 
                        addedCount: results.added,
                        skippedCount: results.skipped,
                        errorCount: results.errors.length,
                        students: addedStudents.slice(0, 50) // Limit to first 50 to avoid huge logs
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log bulk registration addition:', logError);
            }
        }
        
        res.json({
            success: true,
            message: `Added ${results.added} students, skipped ${results.skipped}`,
            results
        });
    } catch (error) {
        console.error('Bulk add registration error:', error);
        res.status(500).json({ error: 'Failed to bulk add registrations' });
    }
};

/**
 * Update a registered student
 */
const updateRegistration = async (req, res) => {
    try {
        const { id } = req.params;
        validateObjectId(id, 'Student ID');
        const { name, rollNumber, email } = req.body;
        
        const student = await StudentRegistration.findById(id);
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        // Track changes for logging
        const changes = {};
        const oldValues = {
            name: student.name,
            rollNumber: student.rollNumber,
            email: student.email
        };
        
        // Check for duplicate email (excluding current student)
        if (email && email.toLowerCase() !== student.email) {
            const existingEmail = await StudentRegistration.findOne({
                email: email.toLowerCase(),
                _id: { $ne: id }
            });
            if (existingEmail) {
                return res.status(400).json({ error: 'A student with this email is already registered' });
            }
            changes.email = { old: student.email, new: email.trim().toLowerCase() };
        }
        
        // Check for duplicate roll number (excluding current student)
        if (rollNumber && rollNumber !== student.rollNumber) {
            const existingRollNumber = await StudentRegistration.findOne({
                rollNumber: rollNumber,
                _id: { $ne: id }
            });
            if (existingRollNumber) {
                return res.status(400).json({ error: 'A student with this roll number is already registered' });
            }
            changes.rollNumber = { old: student.rollNumber, new: rollNumber.trim() };
        }
        
        if (name && name.trim() !== student.name) {
            changes.name = { old: student.name, new: name.trim() };
        }
        
        if (name) student.name = name.trim();
        if (rollNumber) student.rollNumber = rollNumber.trim();
        if (email) student.email = email.trim().toLowerCase();
        
        await student.save();
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id && Object.keys(changes).length > 0) {
            try {
                const changesSummary = Object.keys(changes).map(key => {
                    return `${key}: "${changes[key].old}" → "${changes[key].new}"`;
                }).join(', ');
                
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'registration_updated',
                    `Updated student registration: ${student.name} (${student.rollNumber})`,
                    { 
                        studentId: student._id,
                        changes,
                        changesSummary,
                        newValues: {
                            name: student.name,
                            rollNumber: student.rollNumber,
                            email: student.email
                        }
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log registration update:', logError);
            }
        }
        
        res.json({
            success: true,
            message: 'Student updated successfully',
            student
        });
    } catch (error) {
        console.error('Update registration error:', error);
        res.status(500).json({ error: 'Failed to update registration' });
    }
};

/**
 * Delete a registered student
 */
const deleteRegistration = async (req, res) => {
    try {
        const { id } = req.params;
        validateObjectId(id, 'Student ID');
        
        const student = await StudentRegistration.findById(id);
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        const studentData = {
            name: student.name,
            rollNumber: student.rollNumber,
            email: student.email
        };
        
        await StudentRegistration.findByIdAndDelete(id);
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'registration_removed',
                    `Deleted student registration: ${studentData.name} (${studentData.rollNumber})`,
                    { 
                        studentId: id,
                        ...studentData
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log registration deletion:', logError);
            }
        }
        
        res.json({
            success: true,
            message: 'Student removed from registration list'
        });
    } catch (error) {
        console.error('Delete registration error:', error);
        res.status(500).json({ error: 'Failed to delete registration' });
    }
};

/**
 * Clear all registrations
 */
const clearAllRegistrations = async (req, res) => {
    try {
        const countBefore = await StudentRegistration.countDocuments();
        const result = await StudentRegistration.deleteMany({});
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'registration_cleared',
                    `Cleared all student registrations (${countBefore} registrations removed)`,
                    { 
                        deletedCount: result.deletedCount
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log registration clear:', logError);
            }
        }
        
        res.json({
            success: true,
            message: `Cleared ${result.deletedCount} registrations`
        });
    } catch (error) {
        console.error('Clear registrations error:', error);
        res.status(500).json({ error: 'Failed to clear registrations' });
    }
};

/**
 * Check if a student is registered
 * All 3 fields (name, rollNumber, email) must match
 */
const checkRegistration = async (req, res) => {
    try {
        const { name, rollNumber, email } = req.query;
        
        if (!name || !rollNumber || !email) {
            return res.status(400).json({ error: 'Name, roll number, and email are all required' });
        }
        
        const isRegistered = await StudentRegistration.isRegistered(name, rollNumber, email);
        
        res.json({ isRegistered });
    } catch (error) {
        console.error('Check registration error:', error);
        res.status(500).json({ error: 'Failed to check registration' });
    }
};

module.exports = {
    getAllRegistrations,
    addRegistration,
    bulkAddRegistrations,
    updateRegistration,
    deleteRegistration,
    clearAllRegistrations,
    checkRegistration
};
