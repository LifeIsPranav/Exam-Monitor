/**
 * Student Registration Routes
 * Admin endpoints for managing student registrations
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { requireWritePermission, logAdminAction } = require('../middleware/auth');
const StudentRegistration = require('../models/StudentRegistration');

/**
 * GET /api/registrations
 * Get all registered students (admin only)
 */
router.get('/', authMiddleware, async (req, res) => {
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
});

/**
 * POST /api/registrations
 * Add a single registered student (admin only)
 */
router.post('/', authMiddleware, requireWritePermission('registrations'), logAdminAction('registration_added', 'Added student registration'), async (req, res) => {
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
        
        // Check for duplicate email
        const existingEmail = await StudentRegistration.findByEmail(email);
        if (existingEmail) {
            return res.status(400).json({ error: 'A student with this email is already registered' });
        }
        
        // Check for duplicate roll number
        const existingRollNumber = await StudentRegistration.findByRollNumber(rollNumber.trim());
        if (existingRollNumber) {
            return res.status(400).json({ error: 'A student with this roll number is already registered' });
        }
        
        const student = new StudentRegistration({
            name: name.trim(),
            rollNumber: rollNumber.trim(),
            email: email.trim().toLowerCase()
        });
        
        await student.save();
        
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
});

/**
 * POST /api/registrations/bulk
 * Bulk add registered students (admin only)
 */
router.post('/bulk', authMiddleware, requireWritePermission('registrations'), logAdminAction('registration_bulk_added', 'Bulk imported registrations'), async (req, res) => {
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
                
                await StudentRegistration.create({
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
        
        res.json({
            success: true,
            message: `Added ${results.added} students, skipped ${results.skipped}`,
            results
        });
    } catch (error) {
        console.error('Bulk add registration error:', error);
        res.status(500).json({ error: 'Failed to bulk add registrations' });
    }
});

/**
 * PUT /api/registrations/:id
 * Update a registered student (admin only)
 */
router.put('/:id', authMiddleware, requireWritePermission('registrations'), logAdminAction('registration_updated', 'Updated student registration'), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, rollNumber, email } = req.body;
        
        const student = await StudentRegistration.findById(id);
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        // Check for duplicate email (excluding current student)
        if (email && email.toLowerCase() !== student.email) {
            const existingEmail = await StudentRegistration.findOne({
                email: email.toLowerCase(),
                _id: { $ne: id }
            });
            if (existingEmail) {
                return res.status(400).json({ error: 'A student with this email is already registered' });
            }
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
        }
        
        if (name) student.name = name.trim();
        if (rollNumber) student.rollNumber = rollNumber.trim();
        if (email) student.email = email.trim().toLowerCase();
        
        await student.save();
        
        res.json({
            success: true,
            message: 'Student updated successfully',
            student
        });
    } catch (error) {
        console.error('Update registration error:', error);
        res.status(500).json({ error: 'Failed to update registration' });
    }
});

/**
 * DELETE /api/registrations/:id
 * Delete a registered student (admin only)
 */
router.delete('/:id', authMiddleware, requireWritePermission('registrations'), logAdminAction('registration_removed', 'Deleted student registration'), async (req, res) => {
    try {
        const { id } = req.params;
        
        const student = await StudentRegistration.findByIdAndDelete(id);
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }
        
        res.json({
            success: true,
            message: 'Student removed from registration list'
        });
    } catch (error) {
        console.error('Delete registration error:', error);
        res.status(500).json({ error: 'Failed to delete registration' });
    }
});

/**
 * DELETE /api/registrations
 * Clear all registrations (admin only)
 */
router.delete('/', authMiddleware, requireWritePermission('registrations'), logAdminAction('registration_cleared', 'Cleared all registrations'), async (req, res) => {
    try {
        const result = await StudentRegistration.deleteMany({});
        
        res.json({
            success: true,
            message: `Cleared ${result.deletedCount} registrations`
        });
    } catch (error) {
        console.error('Clear registrations error:', error);
        res.status(500).json({ error: 'Failed to clear registrations' });
    }
});

/**
 * GET /api/registrations/check
 * Check if a student is registered (for submission validation)
 * All 3 fields (name, rollNumber, email) must match
 */
router.get('/check', async (req, res) => {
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
});

module.exports = router;
