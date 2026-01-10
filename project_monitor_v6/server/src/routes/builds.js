/**
 * Build Version Routes
 * Manage approved client builds (superadmin only)
 */

const express = require('express');
const buildsController = require('../controllers/buildsController');
const authMiddleware = require('../middleware/auth');
const { superAdminOnly } = require('../middleware/auth');

const router = express.Router();

// All routes require superadmin authentication
router.use(authMiddleware);
router.use(superAdminOnly);

// Get all build versions and global allow-all setting
router.get('/builds', buildsController.getAllBuilds);

// Add a new approved build hash
router.post('/builds', buildsController.createBuild);

// Toggle global allow-all builds setting (must come before :id routes)
router.patch('/builds/enable-all', buildsController.toggleAllowAllBuilds);

// Toggle build active status
router.patch('/builds/:id/toggle', buildsController.toggleBuildStatus);

// Delete a build version
router.delete('/builds/:id', buildsController.deleteBuild);

module.exports = router;

