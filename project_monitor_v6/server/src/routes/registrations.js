/**
 * Student Registration Routes
 * Admin endpoints for managing student registrations
 */

const express = require('express');
const registrationsController = require('../controllers/registrationsController');
const authMiddleware = require('../middleware/auth');
const { requireWritePermission } = require('../middleware/auth');

const router = express.Router();

// Get all registered students
router.get('/', authMiddleware, registrationsController.getAllRegistrations);

// Check if a student is registered (public endpoint for submission validation)
router.get('/check', registrationsController.checkRegistration);

// Add a single registered student (requires write permission)
router.post('/', authMiddleware, requireWritePermission('registrations'), registrationsController.addRegistration);

// Bulk add registered students (requires write permission)
router.post('/bulk', authMiddleware, requireWritePermission('registrations'), registrationsController.bulkAddRegistrations);

// Update a registered student (requires write permission)
router.put('/:id', authMiddleware, requireWritePermission('registrations'), registrationsController.updateRegistration);

// Delete a registered student (requires write permission)
router.delete('/:id', authMiddleware, requireWritePermission('registrations'), registrationsController.deleteRegistration);

// Clear all registrations (requires write permission)
router.delete('/', authMiddleware, requireWritePermission('registrations'), registrationsController.clearAllRegistrations);

module.exports = router;

