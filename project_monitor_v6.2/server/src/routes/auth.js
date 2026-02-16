/**
 * Auth Routes
 * Handles authentication and authorization
 */

const express = require('express');
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');
const { validateLogin } = require('../middleware/validators');

const router = express.Router();

// Admin/SuperAdmin login endpoint
router.post('/login', validateLogin, authController.login);

// Verify token endpoint (checks both header and cookie)
router.get('/verify', authController.verifyToken);

// Logout endpoint (requires auth middleware, logs the action for non-superadmin users)
router.post('/logout', authMiddleware, authController.logout);

module.exports = router;
