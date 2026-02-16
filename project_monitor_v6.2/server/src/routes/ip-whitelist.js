/**
 * IP Whitelist Routes
 * Admin endpoints for managing IP whitelist
 */

const express = require('express');
const ipWhitelistController = require('../controllers/ipWhitelistController');
const authMiddleware = require('../middleware/auth');
const { requireWritePermission } = require('../middleware/auth');
const {
    validateIPEntry,
    validateUpdateIPEntry,
    validateAdminId
} = require('../middleware/validators');

const router = express.Router();

// Get all IP whitelist entries
router.get('/', authMiddleware, ipWhitelistController.getAllEntries);

// Check if an IP is whitelisted
router.get('/check', authMiddleware, ipWhitelistController.checkIP);

// Add a new IP whitelist entry (requires write permission)
router.post('/', authMiddleware, requireWritePermission('ip_whitelist'), validateIPEntry, ipWhitelistController.addEntry);

// Bulk add IP whitelist entries (requires write permission)
router.post('/bulk', authMiddleware, requireWritePermission('ip_whitelist'), ipWhitelistController.bulkAddEntries);

// Update an IP whitelist entry (requires write permission)
router.put('/:id', authMiddleware, requireWritePermission('ip_whitelist'), validateUpdateIPEntry, ipWhitelistController.updateEntry);

// Delete an IP whitelist entry (requires write permission)
router.delete('/:id', authMiddleware, requireWritePermission('ip_whitelist'), validateAdminId, ipWhitelistController.deleteEntry);

// Clear all IP whitelist entries (requires write permission)
router.delete('/', authMiddleware, requireWritePermission('ip_whitelist'), ipWhitelistController.clearAll);

module.exports = router;

