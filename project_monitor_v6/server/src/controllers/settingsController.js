/**
 * Settings Controller
 * Handles application settings management
 */

const Settings = require('../models/Settings');
const AdminLog = require('../models/AdminLog');
const exportUtils = require('../utils/exportUtils');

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
            ipBlacklistingEnabled: settings.ipBlacklistingEnabled,
            allowAllIPs: settings.allowAllIPs,
            allowAllIPsWindows: settings.allowAllIPsWindows,
            allowAllIPsMac: settings.allowAllIPsMac,
            useSeparateIPSettings: settings.useSeparateIPSettings,
            ipWhitelistingEnabledAt: settings.ipWhitelistingEnabledAt,
            bssidWhitelistingEnabled: settings.bssidWhitelistingEnabled,
            allowAllBSSIDs: settings.allowAllBSSIDs,
            bssidWhitelistingEnabledAt: settings.bssidWhitelistingEnabledAt,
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
            ipBlacklistingEnabled,
            allowAllIPs,
            allowAllIPsWindows,
            allowAllIPsMac,
            useSeparateIPSettings,
            bssidWhitelistingEnabled,
            allowAllBSSIDs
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
        
        // Handle IP blacklisting settings
        if (typeof ipBlacklistingEnabled === 'boolean' && settings.ipBlacklistingEnabled !== ipBlacklistingEnabled) {
            oldValues.ipBlacklistingEnabled = settings.ipBlacklistingEnabled;
            newValues.ipBlacklistingEnabled = ipBlacklistingEnabled;
            changes.ipBlacklistingEnabled = true;
            settings.ipBlacklistingEnabled = ipBlacklistingEnabled;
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
        
        // Handle BSSID whitelisting settings
        if (typeof bssidWhitelistingEnabled === 'boolean' && settings.bssidWhitelistingEnabled !== bssidWhitelistingEnabled) {
            oldValues.bssidWhitelistingEnabled = settings.bssidWhitelistingEnabled;
            newValues.bssidWhitelistingEnabled = bssidWhitelistingEnabled;
            changes.bssidWhitelistingEnabled = true;
            
            // If enabling BSSID whitelisting, record the timestamp
            if (bssidWhitelistingEnabled && !settings.bssidWhitelistingEnabled) {
                settings.bssidWhitelistingEnabledAt = new Date();
            }
            // If disabling, clear the timestamp
            if (!bssidWhitelistingEnabled && settings.bssidWhitelistingEnabled) {
                settings.bssidWhitelistingEnabledAt = null;
            }
            settings.bssidWhitelistingEnabled = bssidWhitelistingEnabled;
        }
        
        if (typeof allowAllBSSIDs === 'boolean' && settings.allowAllBSSIDs !== allowAllBSSIDs) {
            oldValues.allowAllBSSIDs = settings.allowAllBSSIDs;
            newValues.allowAllBSSIDs = allowAllBSSIDs;
            changes.allowAllBSSIDs = true;
            settings.allowAllBSSIDs = allowAllBSSIDs;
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
                ipBlacklistingEnabled: settings.ipBlacklistingEnabled,
                allowAllIPs: settings.allowAllIPs,
                allowAllIPsWindows: settings.allowAllIPsWindows,
                allowAllIPsMac: settings.allowAllIPsMac,
                useSeparateIPSettings: settings.useSeparateIPSettings,
                ipWhitelistingEnabledAt: settings.ipWhitelistingEnabledAt,
                bssidWhitelistingEnabled: settings.bssidWhitelistingEnabled,
                allowAllBSSIDs: settings.allowAllBSSIDs,
                bssidWhitelistingEnabledAt: settings.bssidWhitelistingEnabledAt,
                lastUpdated: settings.lastUpdated
            }
        });
    } catch (error) {
        console.error('Update settings error:', error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
};

/**
 * Download database snapshot (mongodump)
 * Uses mongodump to create a complete database backup
 */
exports.downloadSnapshot = async (req, res) => {
    try {
        const mongoose = require('mongoose');
        const dbName = mongoose.connection.db.databaseName;
        
        // Generate timestamp for filename
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
        const filename = `db-snapshot-${timestamp}.gz`;
        
        // Set response headers for file download
        res.setHeader('Content-Type', 'application/gzip');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        try {
            const buffer = await exportUtils.generateMongodump();
            
            // Log the snapshot download
            await AdminLog.create({
                adminId: req.user._id,
                adminUsername: req.user.username,
                action: 'snapshot_downloaded',
                targetType: 'database',
                metadata: {
                    database: dbName,
                    format: 'mongodump archive (gzip)',
                    filename: filename,
                    size: buffer.length
                },
                ipAddress: req.ip || req.connection.remoteAddress
            });
            
            res.send(buffer);
        } catch (dumpError) {
            console.error('mongodump error:', dumpError);
            res.status(500).json({ 
                error: 'Failed to generate database snapshot',
                details: dumpError.message,
                hint: 'Ensure mongodump is installed and accessible in PATH'
            });
        }
    } catch (error) {
        console.error('Download snapshot error:', error);
        res.status(500).json({ error: 'Failed to generate database snapshot' });
    }
};

/**
 * Download all data as ZIP archive
 * Contains all exports in multiple files
 */
exports.downloadAllData = async (req, res) => {
    try {
        const archiver = require('archiver');
        const mongoose = require('mongoose');
        
        // Generate timestamp for filename
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
        const filename = `exam-monitor-export-${timestamp}.zip`;
        
        // Set response headers
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        // Create archive
        const archive = archiver('zip', {
            zlib: { level: 9 } // Maximum compression
        });
        
        // Pipe archive to response
        archive.pipe(res);
        
        // Handle archive errors
        archive.on('error', (err) => {
            console.error('Archive error:', err);
            throw err;
        });
        
        console.log('Starting data export...');
        
        // 1. Students data (CSV)
        const students = await exportUtils.exportStudentsData();
        archive.append(exportUtils.toCSV(students), { name: '01-students-registered.csv' });
        console.log('Added students data');
        
        // 2. IP whitelist data (CSV)
        const ipData = await exportUtils.exportIPData();
        archive.append(exportUtils.toCSV(ipData), { name: '02-ip-whitelist.csv' });
        console.log('Added IP whitelist data');
        
        // 2b. IP blacklist data (CSV)
        const ipBlacklistData = await exportUtils.exportIPBlacklistData();
        archive.append(exportUtils.toCSV(ipBlacklistData), { name: '02b-ip-blacklist.csv' });
        console.log('Added IP blacklist data');
        
        // 3. All settings (JSON)
        const settings = await exportUtils.exportSettings();
        archive.append(JSON.stringify(settings, null, 2), { name: '03-settings.json' });
        console.log('Added settings');
        
        // 4. Admins data (CSV)
        const admins = await exportUtils.exportAdminsData();
        archive.append(exportUtils.toCSV(admins), { name: '04-admins.csv' });
        console.log('Added admins data');
        
        // 5. Permission requests (CSV)
        const permissions = await exportUtils.exportPermissionsData();
        archive.append(exportUtils.toCSV(permissions), { name: '05-permission-requests.csv' });
        console.log('Added permissions data');
        
        // 6. Flaglist (JSON)
        const flaglist = await exportUtils.exportFlaglist();
        archive.append(JSON.stringify(flaglist, null, 2), { name: '06-flaglist.json' });
        console.log('Added flaglist');
        
        // 7. Overview page data (CSV)
        const overview = await exportUtils.exportOverviewData();
        archive.append(exportUtils.toCSV(overview), { name: '07-overview.csv' });
        console.log('Added overview data');
        
        // 8. Dashboard page data (CSV)
        const dashboard = await exportUtils.exportDashboardData();
        archive.append(exportUtils.toCSV(dashboard), { name: '08-dashboard.csv' });
        console.log('Added dashboard data');
        
        // 9. All software submissions (CSV)
        const software = await exportUtils.exportAllSoftware();
        archive.append(exportUtils.toCSV(software), { name: '09-all-software.csv' });
        console.log('Added software data');
        
        // 10. All process submissions (CSV)
        const processes = await exportUtils.exportAllProcesses();
        archive.append(exportUtils.toCSV(processes), { name: '10-all-processes.csv' });
        console.log('Added processes data');
        
        // 11. Activity logs (CSV)
        const logs = await exportUtils.exportActivityLogs();
        archive.append(exportUtils.toCSV(logs), { name: '11-activity-logs.csv' });
        console.log('Added activity logs');
        
        // 12. Mongodump file
        try {
            const mongodumpBuffer = await exportUtils.generateMongodump();
            archive.append(mongodumpBuffer, { name: '12-database-backup.gz' });
            console.log('Added mongodump');
        } catch (dumpError) {
            console.error('mongodump failed, skipping:', dumpError.message);
            // Add error file instead
            archive.append(`mongodump failed: ${dumpError.message}\nEnsure mongodump is installed and in PATH.`, { 
                name: '12-database-backup-ERROR.txt' 
            });
        }
        
        // Add metadata file
        const metadata = {
            exportedAt: new Date().toISOString(),
            exportedBy: req.user.username,
            database: mongoose.connection.db.databaseName,
            files: [
                '01-students-registered.csv - All registered students',
                '02-ip-whitelist.csv - IP whitelist entries',
                '03-settings.json - All application settings',
                '04-admins.csv - All admin accounts',
                '05-permission-requests.csv - Permission requests history',
                '06-flaglist.json - Flagged programs and software',
                '07-overview.csv - Overview page data',
                '08-dashboard.csv - Dashboard page data',
                '09-all-software.csv - All software submissions',
                '10-all-processes.csv - All process submissions',
                '11-activity-logs.csv - Admin activity logs',
                '12-database-backup.gz - Full MongoDB dump'
            ],
            counts: {
                students: students.length,
                ipEntries: ipData.length,
                admins: admins.length,
                permissionRequests: permissions.length,
                overviewEntries: overview.length,
                dashboardEntries: dashboard.length,
                softwareEntries: software.length,
                processEntries: processes.length,
                activityLogs: logs.length
            }
        };
        archive.append(JSON.stringify(metadata, null, 2), { name: '00-export-metadata.json' });
        
        // Finalize archive
        await archive.finalize();
        
        // Log the export
        await AdminLog.create({
            adminId: req.user._id,
            adminUsername: req.user.username,
            action: 'all_data_exported',
            targetType: 'database',
            metadata: {
                filename: filename,
                counts: metadata.counts
            },
            ipAddress: req.ip || req.connection.remoteAddress
        });
        
        console.log('Export completed successfully');
        
    } catch (error) {
        console.error('Download all data error:', error);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to generate export archive' });
        }
    }
};
