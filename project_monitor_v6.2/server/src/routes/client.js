/**
 * Client Routes
 * Endpoints for client application (no auth required)
 */

const express = require('express');
const clientController = require('../controllers/clientController');

const router = express.Router();

// Submit scan data from client
router.post('/submit', clientController.submitData);

// Get current flaglist with version for sync
router.get('/flaglist', clientController.getFlaglist);

// Simple connectivity check
router.get('/ping', clientController.ping);

module.exports = router;

