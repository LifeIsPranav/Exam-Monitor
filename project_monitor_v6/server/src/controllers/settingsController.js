/**
 * Settings Controller
 * Handles application settings management
 */

const Settings = require('../models/Settings');
const AdminLog = require('../models/AdminLog');

/**
 * Get current settings
 */
exports.getSettings = async (req, res) => {
    try {
        const settings = await Settings.getSettings();
        
        // Determine if user has write access
        const canWrite = req.user.isSuperadmin || req.user.role === 'platform_admin';
        
        res.json({
            autoReportEnabled: settings.autoReportEnabled,
            autoReportInterval: settings.autoReportInterval,
            autoReportFrequency: settings.autoReportFrequency,
            allowAllBuilds: settings.allowAllBuilds,
            thresholdEnabled: settings.thresholdEnabled,
            thresholdWindows: settings.thresholdWindows,
            thresholdMac: settings.thresholdMac,
            registrationValidationEnabled: settings.registrationValidationEnabled,
            allowUnregisteredCandidates: settings.allowUnregisteredCandidates,
            registrationValidationEnabledAt: settings.registrationValidationEnabledAt,
            ipWhitelistingEnabled: settings.ipWhitelistingEnabled,
            allowAllIPs: settings.allowAllIPs,
            allowAllIPsWindows: settings.allowAllIPsWindows,
            allowAllIPsMac: settings.allowAllIPsMac,
            useSeparateIPSettings: settings.useSeparateIPSettings,
            ipWhitelistingEnabledAt: settings.ipWhitelistingEnabledAt,
            lastUpdated: settings.lastUpdated,
            canWrite
        });
    } catch (error) {
        console.error('Fetch settings error:', error);
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
};

/**
 * Update settings
 */
exports.updateSettings = async (req, res) => {
    try {
        const { 
            autoReportEnabled, 
            autoReportInterval, 
            autoReportFrequency, 
            allowAllBuilds, 
            thresholdEnabled, 
            thresholdWindows, 
            thresholdMac,
            registrationValidationEnabled,
            allowUnregisteredCandidates,
            ipWhitelistingEnabled,
            allowAllIPs,
            allowAllIPsWindows,
            allowAllIPsMac,
            useSeparateIPSettings
        } = req.body;
        
        let settings = await Settings.findOne({ key: 'global' });
        
        if (!settings) {
            settings = new Settings({ key: 'global' });
        }

        // Track changes for detailed logging
        const changes = {};
        const oldValues = {};
        const newValues = {};
        
        // Update fields if provided and track changes
        if (typeof autoReportEnabled === 'boolean' && settings.autoReportEnabled !== autoReportEnabled) {
            oldValues.autoReportEnabled = settings.autoReportEnabled;
            newValues.autoReportEnabled = autoReportEnabled;
            changes.autoReportEnabled = true;
            settings.autoReportEnabled = autoReportEnabled;
        }
        
        if (typeof autoReportInterval === 'number') {
            if (autoReportInterval < 1 || autoReportInterval > 1440) {
                return res.status(400).json({ error: 'Interval must be between 1 and 1440 minutes' });
            }
            if (settings.autoReportInterval !== autoReportInterval) {
                oldValues.autoReportInterval = settings.autoReportInterval;
                newValues.autoReportInterval = autoReportInterval;
                changes.autoReportInterval = true;
                settings.autoReportInterval = autoReportInterval;
            }
        }
        
        if (typeof autoReportFrequency === 'number') {
            if (autoReportFrequency < 1 || autoReportFrequency > 100) {
                return res.status(400).json({ error: 'Frequency must be between 1 and 100' });
            }
            if (settings.autoReportFrequency !== autoReportFrequency) {
                oldValues.autoReportFrequency = settings.autoReportFrequency;
                newValues.autoReportFrequency = autoReportFrequency;
                changes.autoReportFrequency = true;
                settings.autoReportFrequency = autoReportFrequency;
            }
        }
        
        if (typeof allowAllBuilds === 'boolean' && settings.allowAllBuilds !== allowAllBuilds) {
            oldValues.allowAllBuilds = settings.allowAllBuilds;
            newValues.allowAllBuilds = allowAllBuilds;
            changes.allowAllBuilds = true;
            settings.allowAllBuilds = allowAllBuilds;
        }
        
        if (typeof thresholdEnabled === 'boolean' && settings.thresholdEnabled !== thresholdEnabled) {
            oldValues.thresholdEnabled = settings.thresholdEnabled;
            newValues.thresholdEnabled = thresholdEnabled;
            changes.thresholdEnabled = true;
            settings.thresholdEnabled = thresholdEnabled;
        }
        
        if (typeof thresholdWindows === 'number') {
            if (thresholdWindows < 0) {
                return res.status(400).json({ error: 'Windows threshold must be at least 0' });
            }
            if (settings.thresholdWindows !== thresholdWindows) {
                oldValues.thresholdWindows = settings.thresholdWindows;
                newValues.thresholdWindows = thresholdWindows;
                changes.thresholdWindows = true;
                settings.thresholdWindows = thresholdWindows;
            }
        }
        
        if (typeof thresholdMac === 'number') {
            if (thresholdMac < 0) {
                return res.status(400).json({ error: 'Mac threshold must be at least 0' });
            }
            if (settings.thresholdMac !== thresholdMac) {
                oldValues.thresholdMac = settings.thresholdMac;
                newValues.thresholdMac = thresholdMac;
                changes.thresholdMac = true;
                settings.thresholdMac = thresholdMac;
            }
        }
        
        // Handle registration validation settings
        if (typeof registrationValidationEnabled === 'boolean' && settings.registrationValidationEnabled !== registrationValidationEnabled) {
            oldValues.registrationValidationEnabled = settings.registrationValidationEnabled;
            newValues.registrationValidationEnabled = registrationValidationEnabled;
            changes.registrationValidationEnabled = true;
            
            // If enabling validation, record the timestamp
            if (registrationValidationEnabled && !settings.registrationValidationEnabled) {
                settings.registrationValidationEnabledAt = new Date();
            }
            // If disabling, clear the timestamp
            if (!registrationValidationEnabled && settings.registrationValidationEnabled) {
                settings.registrationValidationEnabledAt = null;
            }
            settings.registrationValidationEnabled = registrationValidationEnabled;
        }
        
        if (typeof allowUnregisteredCandidates === 'boolean' && settings.allowUnregisteredCandidates !== allowUnregisteredCandidates) {
            oldValues.allowUnregisteredCandidates = settings.allowUnregisteredCandidates;
            newValues.allowUnregisteredCandidates = allowUnregisteredCandidates;
            changes.allowUnregisteredCandidates = true;
            settings.allowUnregisteredCandidates = allowUnregisteredCandidates;
        }
        
        // Handle IP whitelisting settings
        if (typeof ipWhitelistingEnabled === 'boolean' && settings.ipWhitelistingEnabled !== ipWhitelistingEnabled) {
            oldValues.ipWhitelistingEnabled = settings.ipWhitelistingEnabled;
            newValues.ipWhitelistingEnabled = ipWhitelistingEnabled;
            changes.ipWhitelistingEnabled = true;
            
            // If enabling IP whitelisting, record the timestamp
            if (ipWhitelistingEnabled && !settings.ipWhitelistingEnabled) {
                settings.ipWhitelistingEnabledAt = new Date();
            }
            // If disabling, clear the timestamp
            if (!ipWhitelistingEnabled && settings.ipWhitelistingEnabled) {
                settings.ipWhitelistingEnabledAt = null;
            }
            settings.ipWhitelistingEnabled = ipWhitelistingEnabled;
        }
        
        if (typeof allowAllIPs === 'boolean' && settings.allowAllIPs !== allowAllIPs) {
            oldValues.allowAllIPs = settings.allowAllIPs;
            newValues.allowAllIPs = allowAllIPs;
            changes.allowAllIPs = true;
            settings.allowAllIPs = allowAllIPs;
        }
        
        if (typeof allowAllIPsWindows === 'boolean' && settings.allowAllIPsWindows !== allowAllIPsWindows) {
            oldValues.allowAllIPsWindows = settings.allowAllIPsWindows;
            newValues.allowAllIPsWindows = allowAllIPsWindows;
            changes.allowAllIPsWindows = true;
            settings.allowAllIPsWindows = allowAllIPsWindows;
        }
        
        if (typeof allowAllIPsMac === 'boolean' && settings.allowAllIPsMac !== allowAllIPsMac) {
            oldValues.allowAllIPsMac = settings.allowAllIPsMac;
            newValues.allowAllIPsMac = allowAllIPsMac;
            changes.allowAllIPsMac = true;
            settings.allowAllIPsMac = allowAllIPsMac;
        }
        
        if (typeof useSeparateIPSettings === 'boolean' && settings.useSeparateIPSettings !== useSeparateIPSettings) {
            oldValues.useSeparateIPSettings = settings.useSeparateIPSettings;
            newValues.useSeparateIPSettings = useSeparateIPSettings;
            changes.useSeparateIPSettings = true;
            settings.useSeparateIPSettings = useSeparateIPSettings;
        }
        
        settings.lastUpdated = new Date();
        await settings.save();

        // Log the settings update with detailed changes (exclude superadmin)
        if (req.user.role !== 'superadmin') {
            const changedFields = Object.keys(changes);
            const changesSummary = changedFields.map(field => 
                `${field}: ${oldValues[field]} → ${newValues[field]}`
            ).join(', ');

            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                adminRole: req.user.role,
                action: 'settings_updated',
                description: `Updated application settings${changesSummary ? ': ' + changesSummary : ''}`,
                metadata: {
                    changedFields,
                    oldValues,
                    newValues,
                    timestamp: settings.lastUpdated
                },
                ipAddress: req.ip || req.connection.remoteAddress
            });
        }
        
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
                registrationValidationEnabled: settings.registrationValidationEnabled,
                allowUnregisteredCandidates: settings.allowUnregisteredCandidates,
                registrationValidationEnabledAt: settings.registrationValidationEnabledAt,
                ipWhitelistingEnabled: settings.ipWhitelistingEnabled,
                allowAllIPs: settings.allowAllIPs,
                allowAllIPsWindows: settings.allowAllIPsWindows,
                allowAllIPsMac: settings.allowAllIPsMac,
                useSeparateIPSettings: settings.useSeparateIPSettings,
                ipWhitelistingEnabledAt: settings.ipWhitelistingEnabledAt,
                lastUpdated: settings.lastUpdated
            }
        });
    } catch (error) {
        console.error('Update settings error:', error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
};
