/**
 * Settings Routes
 * Admin endpoints for managing application settings
 */

const express = require('express');
const settingsController = require('../controllers/settingsController');
const authMiddleware = require('../middleware/auth');
const { platformAdminOnly } = require('../middleware/auth');

const router = express.Router();

// Get current settings
router.get('/', authMiddleware, settingsController.getSettings);

// Download database snapshot (platform_admin and superadmin only)
router.get('/snapshot', authMiddleware, platformAdminOnly, settingsController.downloadSnapshot);

// Download all data as ZIP (platform_admin and superadmin only)
router.get('/export-all', authMiddleware, platformAdminOnly, settingsController.downloadAllData);

// Update settings (platform_admin and superadmin only)
router.put('/', authMiddleware, platformAdminOnly, settingsController.updateSettings);

module.exports = router;

