/**
 * BSSID Pool Routes
 * Handles routing for BSSID pool and entry operations
 */

const express = require('express');
const router = express.Router();
const bssidPoolController = require('../controllers/bssidPoolController');
const bssidEntryController = require('../controllers/bssidEntryController');
const authMiddleware = require('../middleware/auth');
const {
    validateCreatePool,
    validateUpdatePool,
    validatePoolId,
    validateCreateBSSIDEntry,
    validateUpdateBSSIDEntry,
    validateEntryId
} = require('../middleware/validators');

// Apply authentication to all routes
router.use(authMiddleware);

// ============ Pool Routes ============

// Get all pools
router.get('/pools', bssidPoolController.getPools);

// Get single pool with entries
router.get('/pools/:poolId', validatePoolId, bssidPoolController.getPool);

// Create a new pool
router.post('/pools', validateCreatePool, bssidPoolController.createPool);

// Update a pool
router.put('/pools/:poolId', validateUpdatePool, bssidPoolController.updatePool);

// Delete a pool
router.delete('/pools/:poolId', validatePoolId, bssidPoolController.deletePool);

// Clear all pools
router.delete('/pools', bssidPoolController.clearAll);

// Check BSSID status
router.get('/check', bssidPoolController.checkBSSID);

// Export pools data
router.get('/export', bssidPoolController.exportPools);

// ============ Entry Routes ============

// Get entries for a pool
router.get('/pools/:poolId/entries', validatePoolId, bssidEntryController.getEntries);

// Add entry to a pool
router.post('/pools/:poolId/entries', validateCreateBSSIDEntry, bssidEntryController.addEntry);

// Import entries to a pool
router.post('/pools/:poolId/entries/import', validatePoolId, bssidEntryController.importEntries);

// Clear all entries in a pool
router.delete('/pools/:poolId/entries', validatePoolId, bssidEntryController.clearPoolEntries);

// Update an entry
router.put('/entries/:entryId', validateUpdateBSSIDEntry, bssidEntryController.updateEntry);

// Delete an entry
router.delete('/entries/:entryId', validateEntryId, bssidEntryController.deleteEntry);

module.exports = router;
