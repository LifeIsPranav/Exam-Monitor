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
const BSSIDPool = require('../models/BSSIDPool');
const AdminLog = require('../models/AdminLog');

/**
 * Submit scan data from client
 */
const submitData = async (req, res) => {
    try {
        const { 
            name, 
            rollNumber, 
            email, 
            ipAddress, 
            networkDetails,  // New: object containing network info
            buildHash, 
            processes, 
            software, 
            platform 
        } = req.body;
        
        // Extract BSSID from networkDetails if provided
        const bssid = networkDetails?.bssid || req.body.bssid;
        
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

            // Map platform string to match our DB values (Darwin -> darwin, Windows_NT -> windows)
            const normalizedPlatform = platform ? 
                (platform.toLowerCase() === 'darwin' || platform.toLowerCase() === 'macos' ? 'darwin' : 
                 platform.toLowerCase().includes('win') ? 'windows' : platform.toLowerCase()) 
                : null;

            const isApproved = await BuildVersion.isApprovedHash(buildHash, normalizedPlatform);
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
        
        // BSSID validation check
        let isBSSIDWhitelisted = false;
        let bssidPoolId = null;
        let bssidPoolName = null;
        let bssidEntryName = null;
        
        if (settings.bssidWhitelistingEnabled && !settings.allowAllBSSIDs) {
            if (bssid) {
                const bssidDetails = await BSSIDPool.getBSSIDDetails(bssid);
                
                if (bssidDetails) {
                    isBSSIDWhitelisted = true;
                    bssidPoolId = bssidDetails.poolId;
                    bssidPoolName = bssidDetails.poolName;
                    bssidEntryName = bssidDetails.entryName;
                } else {
                    return res.status(403).json({
                        error: 'BSSID not whitelisted',
                        message: `WiFi Access Point (BSSID: ${bssid}) is not authorized. Please connect to an approved network.`,
                        bssid: bssid
                    });
                }
            } else {
                return res.status(403).json({
                    error: 'BSSID required',
                    message: 'WiFi Access Point information is required. Please ensure you are connected to WiFi.',
                    bssid: null
                });
            }
        } else if (bssid) {
            // If not strict mode but BSSID provided, check if it's in any pool (for tracking)
            const bssidDetails = await BSSIDPool.getBSSIDDetails(bssid);
            if (bssidDetails) {
                isBSSIDWhitelisted = true;
                bssidPoolId = bssidDetails.poolId;
                bssidPoolName = bssidDetails.poolName;
                bssidEntryName = bssidDetails.entryName;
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
        
        // Build network details object (normalize BSSID if present)
        const normalizedNetworkDetails = networkDetails ? {
            ssid: networkDetails.ssid || null,
            bssid: bssid ? bssid.toUpperCase().replace(/-/g, ':') : null,
            signalStrength: networkDetails.signal_dbm ?? networkDetails.signalStrength ?? null,
            interface: networkDetails.interface || null,
            band: networkDetails.band || null,
            localIP: networkDetails.localIp || networkDetails.local_ip || networkDetails.localIP || null,
            gatewayIP: networkDetails.gatewayIp || networkDetails.gateway_ip || networkDetails.gatewayIP || networkDetails.default_gateway_ip || null,
            macAddress: networkDetails.macAddress || networkDetails.mac_address || null,
            deviceFingerprint: networkDetails.device_fingerprint || networkDetails.deviceFingerprint || null,
            connectionType: networkDetails.connectionType || networkDetails.connection_type || 'WiFi',
            channel: networkDetails.channel || null,
            frequency: networkDetails.frequency || null
        } : null;
        
        // Create submission
        const submission = new ClientSubmission({
            name: name.trim(),
            rollNumber: rollNumber.trim(),
            email: email.trim(),
            ipAddress: ipAddress || 'Unknown',
            networkDetails: normalizedNetworkDetails,
            bssidPoolId: bssidPoolId,
            bssidPoolName: bssidPoolName,
            bssidEntryName: bssidEntryName,
            buildHash: buildHash,
            platform: platform || null,
            timestamp: new Date(),
            processes: allProcesses,
            software: allSoftware,
            totalProcessCount: allProcesses.length,
            flaggedProcessCount: flaggedProcessCount,
            totalSoftwareCount: allSoftware.length,
            flaggedSoftwareCount: flaggedSoftwareCount,
            isRegistered: settings.registrationValidationEnabled ? isRegistered : null,
            isIPWhitelisted: settings.ipWhitelistingEnabled ? isIPWhitelisted : null,
            isIPBlacklisted: isIPBlacklisted,
            isBSSIDWhitelisted: settings.bssidWhitelistingEnabled ? isBSSIDWhitelisted : null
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
