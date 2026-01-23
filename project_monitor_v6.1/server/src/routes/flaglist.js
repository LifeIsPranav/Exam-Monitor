/**
 * FlagList Routes
 * Admin endpoints for managing flagged programs/software lists
 */

const express = require('express');
const flaglistController = require('../controllers/flaglistController');
const authMiddleware = require('../middleware/auth');
const { platformAdminOnly } = require('../middleware/auth');

const router = express.Router();

// Public routes (no auth required)
router.get('/', flaglistController.getFlaglists);
router.get('/version', flaglistController.getVersions);

// Admin routes (auth required)
router.get('/admin', authMiddleware, flaglistController.getAdminFlaglists);

// Programs management (platform_admin and superadmin only)
router.post('/programs', authMiddleware, platformAdminOnly, flaglistController.addProgram);
router.delete('/programs/:item', authMiddleware, platformAdminOnly, flaglistController.removeProgram);
router.post('/programs/bulk', authMiddleware, platformAdminOnly, flaglistController.bulkAddPrograms);

// Software management (platform_admin and superadmin only)
router.post('/software', authMiddleware, platformAdminOnly, flaglistController.addSoftware);
router.delete('/software/:item', authMiddleware, platformAdminOnly, flaglistController.removeSoftware);
router.post('/software/bulk', authMiddleware, platformAdminOnly, flaglistController.bulkAddSoftware);

module.exports = router;

