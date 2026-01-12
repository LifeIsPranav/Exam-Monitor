/**
 * IP Blacklist Routes
 * Admin endpoints for managing IP blacklist
 */

const express = require('express');
const ipBlacklistController = require('../controllers/ipBlacklistController');
const authMiddleware = require('../middleware/auth');
const { requireWritePermission } = require('../middleware/auth');
const {
    validateIPEntry,
    validateUpdateIPEntry,
    validateAdminId
} = require('../middleware/validators');

const router = express.Router();

// Get all IP blacklist entries
router.get('/', authMiddleware, ipBlacklistController.getAllEntries);

// Check if an IP is blacklisted
router.get('/check', authMiddleware, ipBlacklistController.checkIP);

// Combined IP status check (whitelist + blacklist with blacklist priority)
router.get('/status', authMiddleware, ipBlacklistController.checkIPStatus);

// Add a new IP blacklist entry (requires write permission - uses same permission as whitelist)
router.post('/', authMiddleware, requireWritePermission('ip_whitelist'), validateIPEntry, ipBlacklistController.addEntry);

// Bulk add IP blacklist entries (requires write permission)
router.post('/bulk', authMiddleware, requireWritePermission('ip_whitelist'), ipBlacklistController.bulkAddEntries);

// Update an IP blacklist entry (requires write permission)
router.put('/:id', authMiddleware, requireWritePermission('ip_whitelist'), validateUpdateIPEntry, ipBlacklistController.updateEntry);

// Delete an IP blacklist entry (requires write permission)
router.delete('/:id', authMiddleware, requireWritePermission('ip_whitelist'), validateAdminId, ipBlacklistController.deleteEntry);

// Clear all IP blacklist entries (requires write permission)
router.delete('/', authMiddleware, requireWritePermission('ip_whitelist'), ipBlacklistController.clearAll);

module.exports = router;
