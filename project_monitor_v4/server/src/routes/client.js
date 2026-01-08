/**
 * Client Routes
 * Endpoints for client application (no auth required)
 */

const express = require('express');
const router = express.Router();
const ClientSubmission = require('../models/ClientSubmission');
const FlagList = require('../models/FlagList');
const Settings = require('../models/Settings');
const StudentRegistration = require('../models/StudentRegistration');
const BuildVersion = require('../models/BuildVersion');
const IPWhitelist = require('../models/IPWhitelist');

/**
 * POST /api/client/submit
 * Submit scan data from client
 */
router.post('/submit', async (req, res) => {
    try {
        const { name, rollNumber, email, ipAddress, buildHash, processes, software, platform } = req.body;
        
        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Name is required' });
        }
        
        if (!rollNumber || !rollNumber.trim()) {
            return res.status(400).json({ error: 'Roll number is required' });
        }
        
        if (!email || !email.trim()) {
            return res.status(400).json({ error: 'Email is required' });
        }

        // Verify build hash integrity (unless allowAllBuilds is enabled)
        const settings = await Settings.getSettings();
        
        if (!settings.allowAllBuilds) {
            // Build checking is enabled - validate hash
            if (!buildHash || buildHash === 'DEVELOPMENT') {
                return res.status(403).json({ 
                    error: 'Invalid client build',
                    message: 'This client build is not authorized. Please use the official client application.'
                });
            }

            const isApproved = await BuildVersion.isApprovedHash(buildHash);
            if (!isApproved) {
                return res.status(403).json({ 
                    error: 'Unauthorized client build',
                    message: 'This client version has been modified or is not approved. Please download the official client.'
                });
            }
        }
        // If allowAllBuilds is true, skip build verification entirely
        
        // Check IP whitelisting if enabled
        let isIPWhitelisted = false;
        if (settings.ipWhitelistingEnabled && ipAddress && platform) {
            // Determine if we should allow all IPs for this platform
            let shouldAllowAll = settings.allowAllIPs;
            
            if (settings.useSeparateIPSettings) {
                // Use platform-specific setting
                shouldAllowAll = platform.toLowerCase() === 'windows' 
                    ? settings.allowAllIPsWindows 
                    : settings.allowAllIPsMac;
            }
            
            if (!shouldAllowAll) {
                // Whitelist-only mode: check if IP is in whitelist
                isIPWhitelisted = await IPWhitelist.isIPWhitelisted(ipAddress, platform.toLowerCase());
                
                if (!isIPWhitelisted) {
                    return res.status(403).json({
                        error: 'IP not whitelisted',
                        message: 'Your IP address is not authorized to submit. Please contact your administrator.'
                    });
                }
            } else {
                // Allow-all mode: check if IP is in whitelist (for status tracking)
                isIPWhitelisted = await IPWhitelist.isIPWhitelisted(ipAddress, platform.toLowerCase());
            }
        }
        
        // Check registration validation if enabled
        // All 3 fields (name, rollNumber, email) must match for a candidate to be registered
        let isRegistered = false;
        if (settings.registrationValidationEnabled) {
            isRegistered = await StudentRegistration.isRegistered(name.trim(), rollNumber.trim(), email.trim());
            
            // If unregistered candidates are not allowed, reject the submission
            if (!isRegistered && !settings.allowUnregisteredCandidates) {
                return res.status(403).json({
                    error: 'Unregistered candidate',
                    message: 'You are not registered for this exam. Please contact your administrator.'
                });
            }
        }
        
        // Calculate flagged counts
        const allProcesses = processes || [];
        const allSoftware = software || [];
        const flaggedProcessCount = allProcesses.filter(p => p.flagged).length;
        const flaggedSoftwareCount = allSoftware.filter(s => s.flagged).length;
        
        // Create submission
        const submission = new ClientSubmission({
            name: name.trim(),
            rollNumber: rollNumber.trim(),
            email: email.trim(),
            ipAddress: ipAddress || 'Unknown',
            buildHash: buildHash,
            timestamp: new Date(),
            processes: allProcesses,
            software: allSoftware,
            totalProcessCount: allProcesses.length,
            flaggedProcessCount: flaggedProcessCount,
            totalSoftwareCount: allSoftware.length,
            flaggedSoftwareCount: flaggedSoftwareCount,
            isRegistered: settings.registrationValidationEnabled ? isRegistered : null,
            isIPWhitelisted: settings.ipWhitelistingEnabled ? isIPWhitelisted : null
        });
        
        await submission.save();
        
        res.json({
            success: true,
            message: 'Data submitted successfully',
            submissionId: submission._id,
            timestamp: submission.timestamp
        });
    } catch (error) {
        console.error('Submit error:', error);
        res.status(500).json({ error: 'Failed to submit data' });
    }
});

/**
 * GET /api/client/flaglist
 * Get current flaglist with version for sync
 */
router.get('/flaglist', async (req, res) => {
    try {
        const clientVersion = parseInt(req.query.version) || 0;
        
        // Get both lists
        let programsList = await FlagList.findOne({ type: 'programs' });
        let softwareList = await FlagList.findOne({ type: 'software' });
        
        // Initialize if not exists
        if (!programsList) {
            programsList = await FlagList.create({
                type: 'programs',
                items: ['anydesk.exe', 'teamviewer.exe', 'rustdesk.exe', 'ultraviewer.exe', 'zoom.exe', 'discord.exe'],
                version: 1
            });
        }
        
        if (!softwareList) {
            softwareList = await FlagList.create({
                type: 'software',
                items: ['anydesk', 'teamviewer', 'rustdesk', 'ultraviewer', 'zoom', 'discord'],
                version: 1
            });
        }
        
        const serverVersion = Math.max(programsList.version, softwareList.version);
        
        // Check if client needs update
        const needsUpdate = clientVersion < serverVersion;
        
        // Get auto-report settings
        const settings = await Settings.getSettings();
        
        res.json({
            needsUpdate,
            version: serverVersion,
            programs: programsList.items,
            software: softwareList.items,
            lastUpdated: Math.max(
                programsList.lastUpdated.getTime(),
                softwareList.lastUpdated.getTime()
            ),
            // Timer settings for auto-report
            autoReport: {
                enabled: settings.autoReportEnabled,
                intervalMinutes: settings.autoReportInterval,
                frequency: settings.autoReportFrequency
            }
        });
    } catch (error) {
        console.error('Flaglist fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch flaglist' });
    }
});

/**
 * GET /api/client/ping
 * Simple connectivity check
 */
router.get('/ping', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
