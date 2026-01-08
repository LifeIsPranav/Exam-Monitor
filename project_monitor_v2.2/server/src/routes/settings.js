/**
 * Settings Routes
 * Admin endpoints for managing application settings
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Settings = require('../models/Settings');

/**
 * GET /api/settings
 * Get current settings (admin only)
 */
router.get('/', authMiddleware, async (req, res) => {
    try {
        const settings = await Settings.getSettings();
        
        res.json({
            autoReportEnabled: settings.autoReportEnabled,
            autoReportInterval: settings.autoReportInterval,
            autoReportFrequency: settings.autoReportFrequency,
            allowAllBuilds: settings.allowAllBuilds,
            thresholdEnabled: settings.thresholdEnabled,
            thresholdWindows: settings.thresholdWindows,
            thresholdMac: settings.thresholdMac,
            lastUpdated: settings.lastUpdated
        });
    } catch (error) {
        console.error('Fetch settings error:', error);
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

/**
 * PUT /api/settings
 * Update settings (admin only)
 */
router.put('/', authMiddleware, async (req, res) => {
    try {
        const { autoReportEnabled, autoReportInterval, autoReportFrequency, allowAllBuilds, thresholdEnabled, thresholdWindows, thresholdMac } = req.body;
        
        let settings = await Settings.findOne({ key: 'global' });
        
        if (!settings) {
            settings = new Settings({ key: 'global' });
        }
        
        // Update fields if provided
        if (typeof autoReportEnabled === 'boolean') {
            settings.autoReportEnabled = autoReportEnabled;
        }
        
        if (typeof autoReportInterval === 'number') {
            if (autoReportInterval < 1 || autoReportInterval > 1440) {
                return res.status(400).json({ error: 'Interval must be between 1 and 1440 minutes' });
            }
            settings.autoReportInterval = autoReportInterval;
        }
        
        if (typeof autoReportFrequency === 'number') {
            if (autoReportFrequency < 1 || autoReportFrequency > 100) {
                return res.status(400).json({ error: 'Frequency must be between 1 and 100' });
            }
            settings.autoReportFrequency = autoReportFrequency;
        }
        
        if (typeof allowAllBuilds === 'boolean') {
            settings.allowAllBuilds = allowAllBuilds;
        }
        
        if (typeof thresholdEnabled === 'boolean') {
            settings.thresholdEnabled = thresholdEnabled;
        }
        
        if (typeof thresholdWindows === 'number') {
            if (thresholdWindows < 0) {
                return res.status(400).json({ error: 'Windows threshold must be at least 0' });
            }
            settings.thresholdWindows = thresholdWindows;
        }
        
        if (typeof thresholdMac === 'number') {
            if (thresholdMac < 0) {
                return res.status(400).json({ error: 'Mac threshold must be at least 0' });
            }
            settings.thresholdMac = thresholdMac;
        }
        
        settings.lastUpdated = new Date();
        await settings.save();
        
        res.json({
            success: true,
            message: 'Settings updated successfully',
            settings: {
                autoReportEnabled: settings.autoReportEnabled,
                autoReportInterval: settings.autoReportInterval,
                autoReportFrequency: settings.autoReportFrequency,
                allowAllBuilds: settings.allowAllBuilds,
                thresholdEnabled: settings.thresholdEnabled,
                thresholdWindows: settings.thresholdWindows,
                thresholdMac: settings.thresholdMac,
                lastUpdated: settings.lastUpdated
            }
        });
    } catch (error) {
        console.error('Update settings error:', error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
});

module.exports = router;
