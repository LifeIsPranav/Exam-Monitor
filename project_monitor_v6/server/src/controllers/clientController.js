/**
 * Client Controller
 * Business logic for client application endpoints
 */

const ClientSubmission = require('../models/ClientSubmission');
const FlagList = require('../models/FlagList');
const Settings = require('../models/Settings');
const StudentRegistration = require('../models/StudentRegistration');
const BuildVersion = require('../models/BuildVersion');
const IPWhitelist = require('../models/IPWhitelist');
const IPBlacklist = require('../models/IPBlacklist');
const AdminLog = require('../models/AdminLog');

/**
 * Submit scan data from client
 */
const submitData = async (req, res) => {
    try {
        const { name, rollNumber, email, ipAddress, buildHash, processes, software, platform } = req.body;
        
        // Validation
        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Name is required' });
        }
        
        if (!rollNumber || !rollNumber.trim()) {
            return res.status(400).json({ error: 'Roll number is required' });
        }
        
        if (!email || !email.trim()) {
            return res.status(400).json({ error: 'Email is required' });
        }

        const settings = await Settings.getSettings();
        
        // Build hash verification
        if (!settings.allowAllBuilds) {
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
        
        // IP validation check - Blacklist takes priority over whitelist
        let isIPWhitelisted = false;
        let isIPBlacklisted = false;
        
        if (ipAddress) {
            // FIRST: Check blacklist (only if blacklisting is enabled)
            if (settings.ipBlacklistingEnabled) {
                isIPBlacklisted = await IPBlacklist.isIPBlacklisted(ipAddress, platform || 'both');
                
                if (isIPBlacklisted) {
                    return res.status(403).json({
                        error: 'IP address blocked',
                        message: `IP Address: ${ipAddress} is blacklisted and cannot submit data. Please contact your administrator.`,
                        ipAddress: ipAddress,
                        isBlacklisted: true
                    });
                }
            }
            
            // SECOND: Check whitelist (only if not blacklisted)
            if (settings.ipWhitelistingEnabled) {
                if (!settings.allowAllIPs) {
                    isIPWhitelisted = await IPWhitelist.isIPWhitelisted(ipAddress);
                    
                    if (!isIPWhitelisted) {
                        return res.status(403).json({
                            error: 'IP not whitelisted',
                            message: `IP Address: ${ipAddress} is not authorized. Please contact your administrator.`,
                            ipAddress: ipAddress
                        });
                    }
                } else {
                    isIPWhitelisted = await IPWhitelist.isIPWhitelisted(ipAddress);
                }
            }
        }
        
        // Registration validation
        let isRegistered = false;
        if (settings.registrationValidationEnabled) {
            isRegistered = await StudentRegistration.isRegistered(name.trim(), rollNumber.trim(), email.trim());
            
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
            isIPWhitelisted: settings.ipWhitelistingEnabled ? isIPWhitelisted : null,
            isIPBlacklisted: isIPBlacklisted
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
};

/**
 * Get current flaglist with version for sync
 */
const getFlaglist = async (req, res) => {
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
};

/**
 * Simple connectivity check
 */
const ping = (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
};

module.exports = {
    submitData,
    getFlaglist,
    ping
};
