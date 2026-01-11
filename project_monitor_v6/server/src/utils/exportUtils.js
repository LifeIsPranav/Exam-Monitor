/**
 * Export Utilities
 * Functions to export various data from the database
 */

const { spawn } = require('child_process');
const mongoose = require('mongoose');

// Models
const ClientSubmission = require('../models/ClientSubmission');
const StudentRegistration = require('../models/StudentRegistration');
const Admin = require('../models/Admin');
const IPWhitelist = require('../models/IPWhitelist');
const IPBlacklist = require('../models/IPBlacklist');
const BuildVersion = require('../models/BuildVersion');
const FlagList = require('../models/FlagList');
const PermissionRequest = require('../models/PermissionRequest');
const AdminLog = require('../models/AdminLog');
const Settings = require('../models/Settings');
const BSSIDPool = require('../models/BSSIDPool');
const BSSIDEntry = require('../models/BSSIDEntry');

/**
 * 1. Export all registered students data
 */
exports.exportStudentsData = async () => {
    const students = await StudentRegistration.find().lean();
    return students.map(student => ({
        name: student.name,
        rollNumber: student.rollNumber,
        email: student.email,
        createdAt: student.createdAt,
        updatedAt: student.updatedAt
    }));
};

/**
 * 2. Export all IP whitelist data
 */
exports.exportIPData = async () => {
    const entries = await IPWhitelist.find().lean();
    return entries.map(entry => ({
        ip: entry.ip,
        type: entry.type,
        startIP: entry.startIP,
        endIP: entry.endIP,
        description: entry.description,
        platform: entry.platform,
        enabled: entry.enabled,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt
    }));
};

/**
 * 2b. Export all IP blacklist data
 */
exports.exportIPBlacklistData = async () => {
    const entries = await IPBlacklist.find().lean();
    return entries.map(entry => ({
        ip: entry.ip,
        type: entry.type,
        startIP: entry.startIP,
        endIP: entry.endIP,
        description: entry.description,
        platform: entry.platform,
        enabled: entry.enabled,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt
    }));
};

/**
 * 2c. Export all BSSID pool data
 */
exports.exportBSSIDPoolsData = async () => {
    const pools = await BSSIDPool.find().lean();
    const poolsWithEntries = await Promise.all(pools.map(async (pool) => {
        const entries = await BSSIDEntry.find({ poolId: pool._id }).lean();
        return {
            poolId: pool._id,
            name: pool.name,
            description: pool.description,
            enabled: pool.enabled,
            entryCount: entries.length,
            enabledEntries: entries.filter(e => e.enabled).length,
            createdAt: pool.createdAt,
            updatedAt: pool.updatedAt
        };
    }));
    return poolsWithEntries;
};

/**
 * 2d. Export all BSSID entries data
 */
exports.exportBSSIDEntriesData = async () => {
    const entries = await BSSIDEntry.find().populate('poolId', 'name').lean();
    return entries.map(entry => ({
        bssid: entry.bssid,
        name: entry.name,
        description: entry.description,
        poolName: entry.poolId?.name || 'Unknown Pool',
        enabled: entry.enabled,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt
    }));
};

/**
 * 3. Export all settings in one place
 */
exports.exportSettings = async () => {
    const settings = await Settings.findOne({ key: 'global' }).lean() || {};
    const builds = await BuildVersion.find().lean();
    
    return {
        autoReport: {
            enabled: settings.autoReportEnabled || false,
            interval: settings.autoReportInterval || 5,
            frequency: settings.autoReportFrequency || 1
        },
        registration: {
            validationEnabled: settings.registrationValidationEnabled || false,
            allowUnregisteredCandidates: settings.allowUnregisteredCandidates || false,
            enabledAt: settings.registrationValidationEnabledAt
        },
        ipWhitelisting: {
            enabled: settings.ipWhitelistingEnabled || false,
            allowAllIPs: settings.allowAllIPs || false,
            allowAllIPsWindows: settings.allowAllIPsWindows || false,
            allowAllIPsMac: settings.allowAllIPsMac || false,
            useSeparateIPSettings: settings.useSeparateIPSettings || false,
            enabledAt: settings.ipWhitelistingEnabledAt
        },
        bssidWhitelisting: {
            enabled: settings.bssidWhitelistingEnabled || false,
            allowAllBSSIDs: settings.allowAllBSSIDs || false,
            enabledAt: settings.bssidWhitelistingEnabledAt
        },
        threshold: {
            enabled: settings.thresholdEnabled || false,
            windows: settings.thresholdWindows || 0,
            mac: settings.thresholdMac || 0
        },
        builds: {
            allowAllBuilds: settings.allowAllBuilds || false,
            registeredBuilds: builds.map(b => ({
                hash: b.hash,
                name: b.name,
                platform: b.platform,
                enabled: b.enabled,
                createdAt: b.createdAt
            }))
        },
        lastUpdated: settings.lastUpdated
    };
};

/**
 * 4. Export all admins data with roles
 */
exports.exportAdminsData = async () => {
    const admins = await Admin.find().select('-password').lean();
    return admins.map(admin => ({
        username: admin.username,
        role: admin.role,
        isSuperadmin: admin.isSuperadmin || false,
        permissions: admin.permissions || {},
        createdAt: admin.createdAt,
        updatedAt: admin.updatedAt
    }));
};

/**
 * 5. Export all permission requests data
 */
exports.exportPermissionsData = async () => {
    const requests = await PermissionRequest.find()
        .populate('requestedBy', 'username role')
        .populate('reviewedBy', 'username role')
        .lean();
    
    return requests.map(req => ({
        requestedBy: req.requestedBy?.username || 'Unknown',
        requestedByRole: req.requestedBy?.role || 'Unknown',
        permissionType: req.permissionType,
        reason: req.reason,
        status: req.status,
        reviewedBy: req.reviewedBy?.username || null,
        reviewedAt: req.reviewedAt,
        reviewNotes: req.reviewNotes,
        expiresAt: req.expiresAt,
        createdAt: req.createdAt
    }));
};

/**
 * 6. Export flaglist for both software and programs
 */
exports.exportFlaglist = async () => {
    const flaglist = await FlagList.findOne().lean() || { programs: [], software: [] };
    return {
        programs: flaglist.programs || [],
        software: flaglist.software || [],
        totalPrograms: (flaglist.programs || []).length,
        totalSoftware: (flaglist.software || []).length
    };
};

/**
 * 7. Export overview page data (name, roll, email, total submissions)
 */
exports.exportOverviewData = async () => {
    const clients = await ClientSubmission.find().lean();
    const registrations = await StudentRegistration.find().lean();
    
    // Create a map for quick registration lookup
    const regMap = new Map();
    registrations.forEach(reg => {
        regMap.set(reg.email?.toLowerCase(), reg);
        regMap.set(reg.rollNumber?.toLowerCase(), reg);
    });
    
    // Group submissions by client identifier
    const clientMap = new Map();
    
    clients.forEach(client => {
        const key = client.email?.toLowerCase() || client.rollNumber?.toLowerCase() || client._id.toString();
        
        if (!clientMap.has(key)) {
            const reg = regMap.get(client.email?.toLowerCase()) || regMap.get(client.rollNumber?.toLowerCase());
            clientMap.set(key, {
                name: reg?.name || client.name || 'Unknown',
                rollNumber: client.rollNumber || reg?.rollNumber || '',
                email: client.email || reg?.email || '',
                totalSubmissions: 0
            });
        }
        clientMap.get(key).totalSubmissions++;
    });
    
    return Array.from(clientMap.values()).sort((a, b) => b.totalSubmissions - a.totalSubmissions);
};

/**
 * 8. Export dashboard page data (detailed client info)
 */
exports.exportDashboardData = async () => {
    const clients = await ClientSubmission.find().sort({ timestamp: -1 }).lean();
    const registrations = await StudentRegistration.find().lean();
    const ipWhitelist = await IPWhitelist.find({ enabled: true }).lean();
    const bssidPools = await BSSIDPool.find({ enabled: true }).lean();
    const bssidEntries = await BSSIDEntry.find({ enabled: true }).lean();
    const flaglist = await FlagList.findOne().lean() || { programs: [], software: [] };
    
    // Create maps for lookups
    const regMap = new Map();
    registrations.forEach(reg => {
        if (reg.email) regMap.set(reg.email.toLowerCase(), reg);
        if (reg.rollNumber) regMap.set(reg.rollNumber.toLowerCase(), reg);
    });
    
    // Create BSSID lookup set
    const bssidSet = new Set();
    bssidEntries.forEach(entry => {
        if (entry.enabled) {
            bssidSet.add(entry.bssid.toLowerCase());
        }
    });
    
    // Helper to check IP whitelist
    const isIPWhitelisted = (ip, platform) => {
        if (!ip) return false;
        return ipWhitelist.some(entry => {
            if (entry.platform && entry.platform !== 'all' && entry.platform !== platform) {
                return false;
            }
            if (entry.type === 'single') {
                return entry.ip === ip;
            } else if (entry.type === 'range') {
                const ipNum = ipToNumber(ip);
                const startNum = ipToNumber(entry.startIP);
                const endNum = ipToNumber(entry.endIP);
                return ipNum >= startNum && ipNum <= endNum;
            }
            return false;
        });
    };
    
    // Helper to convert IP to number for range comparison
    const ipToNumber = (ip) => {
        if (!ip) return 0;
        const parts = ip.split('.');
        return parts.reduce((acc, part) => (acc << 8) + parseInt(part, 10), 0) >>> 0;
    };
    
    // Helper to count flagged items
    const countFlagged = (items, flaggedList) => {
        if (!items || !Array.isArray(items)) return { flagged: 0, total: 0 };
        const flaggedSet = new Set((flaggedList || []).map(f => f.toLowerCase()));
        let flagged = 0;
        items.forEach(item => {
            const name = (item.name || item).toLowerCase();
            if (flaggedSet.has(name)) flagged++;
        });
        return { flagged, total: items.length };
    };
    
    // Helper to check BSSID whitelist
    const isBSSIDWhitelisted = (bssid) => {
        if (!bssid) return false;
        return bssidSet.has(bssid.toLowerCase());
    };
    
    return clients.map(client => {
        const reg = regMap.get(client.email?.toLowerCase()) || regMap.get(client.rollNumber?.toLowerCase());
        const processStats = countFlagged(client.processes, flaglist.programs);
        const softwareStats = countFlagged(client.software, flaglist.software);
        
        return {
            name: reg?.name || client.name || 'Unknown',
            rollNumber: client.rollNumber || '',
            email: client.email || '',
            registered: !!reg,
            ipAddress: client.ipAddress || '',
            ipRegistered: isIPWhitelisted(client.ipAddress, client.platform),
            bssid: client.bssid || '',
            bssidRegistered: isBSSIDWhitelisted(client.bssid),
            platform: client.platform || 'Unknown',
            timestamp: client.timestamp,
            processes: `${processStats.flagged}/${processStats.total}`,
            software: `${softwareStats.flagged}/${softwareStats.total}`
        };
    });
};

/**
 * 9. Export all software submissions with flagged info
 */
exports.exportAllSoftware = async () => {
    const clients = await ClientSubmission.find().lean();
    const flaglist = await FlagList.findOne().lean() || { software: [] };
    const flaggedSet = new Set((flaglist.software || []).map(s => s.toLowerCase()));
    
    const softwareList = [];
    
    clients.forEach(client => {
        if (client.software && Array.isArray(client.software)) {
            client.software.forEach(sw => {
                const name = typeof sw === 'string' ? sw : sw.name;
                softwareList.push({
                    clientRollNumber: client.rollNumber || '',
                    clientEmail: client.email || '',
                    clientName: client.name || '',
                    platform: client.platform || 'Unknown',
                    softwareName: name,
                    isFlagged: flaggedSet.has(name?.toLowerCase()),
                    submissionTimestamp: client.timestamp
                });
            });
        }
    });
    
    return softwareList;
};

/**
 * 10. Export all process submissions with flagged info
 */
exports.exportAllProcesses = async () => {
    const clients = await ClientSubmission.find().lean();
    const flaglist = await FlagList.findOne().lean() || { programs: [] };
    const flaggedSet = new Set((flaglist.programs || []).map(p => p.toLowerCase()));
    
    const processList = [];
    
    clients.forEach(client => {
        if (client.processes && Array.isArray(client.processes)) {
            client.processes.forEach(proc => {
                const name = typeof proc === 'string' ? proc : proc.name;
                processList.push({
                    clientRollNumber: client.rollNumber || '',
                    clientEmail: client.email || '',
                    clientName: client.name || '',
                    platform: client.platform || 'Unknown',
                    processName: name,
                    isFlagged: flaggedSet.has(name?.toLowerCase()),
                    submissionTimestamp: client.timestamp
                });
            });
        }
    });
    
    return processList;
};

/**
 * 11. Export all activity logs
 */
exports.exportActivityLogs = async () => {
    const logs = await AdminLog.find().sort({ timestamp: -1 }).lean();
    return logs.map(log => ({
        adminUsername: log.adminUsername,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        details: log.details,
        ipAddress: log.ipAddress,
        timestamp: log.timestamp
    }));
};

/**
 * 12. Generate mongodump and return as buffer
 */
exports.generateMongodump = () => {
    return new Promise((resolve, reject) => {
        const mongoURI = process.env.MONGODB_URI || mongoose.connection.client.s.url;
        
        const args = [
            '--uri', mongoURI,
            '--archive',
            '--gzip'
        ];
        
        const mongodump = spawn('mongodump', args, {
            stdio: ['ignore', 'pipe', 'pipe']
        });
        
        const chunks = [];
        
        mongodump.stdout.on('data', (chunk) => {
            chunks.push(chunk);
        });
        
        let stderrData = '';
        mongodump.stderr.on('data', (data) => {
            stderrData += data.toString();
        });
        
        mongodump.on('close', (code) => {
            if (code === 0) {
                resolve(Buffer.concat(chunks));
            } else {
                reject(new Error(`mongodump failed: ${stderrData}`));
            }
        });
        
        mongodump.on('error', (error) => {
            reject(new Error(`mongodump spawn error: ${error.message}`));
        });
    });
};

/**
 * Convert data to CSV format
 */
exports.toCSV = (data, columns) => {
    if (!data || data.length === 0) return '';
    
    const headers = columns || Object.keys(data[0]);
    const rows = data.map(row => {
        return headers.map(col => {
            let val = row[col];
            if (val === null || val === undefined) val = '';
            if (typeof val === 'object') val = JSON.stringify(val);
            // Escape quotes and wrap in quotes if contains comma, newline or quote
            val = String(val);
            if (val.includes(',') || val.includes('\n') || val.includes('"')) {
                val = `"${val.replace(/"/g, '""')}"`;
            }
            return val;
        }).join(',');
    });
    
    return [headers.join(','), ...rows].join('\n');
};
