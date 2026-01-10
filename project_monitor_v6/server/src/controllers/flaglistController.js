/**
 * FlagList Controller
 * Business logic for managing flagged programs/software lists
 */

const FlagList = require('../models/FlagList');
const AdminLog = require('../models/AdminLog');

/**
 * Initialize flaglist if not exists
 */
const initializeFlagList = async (type) => {
    let list = await FlagList.findOne({ type });
    
    if (!list) {
        const defaultItems = type === 'programs' 
            ? ['anydesk.exe', 'teamviewer.exe', 'rustdesk.exe', 'ultraviewer.exe', 'zoom.exe', 'discord.exe']
            : ['anydesk', 'teamviewer', 'rustdesk', 'ultraviewer', 'zoom', 'discord'];
        
        list = await FlagList.create({
            type,
            items: defaultItems,
            version: 1
        });
    }
    
    return list;
};

/**
 * Get current flaglists (public endpoint for client sync)
 */
const getFlaglists = async (req, res) => {
    try {
        const programsList = await initializeFlagList('programs');
        const softwareList = await initializeFlagList('software');
        
        res.json({
            programs: {
                items: programsList.items,
                version: programsList.version,
                lastUpdated: programsList.lastUpdated
            },
            software: {
                items: softwareList.items,
                version: softwareList.version,
                lastUpdated: softwareList.lastUpdated
            }
        });
    } catch (error) {
        console.error('Fetch flaglist error:', error);
        res.status(500).json({ error: 'Failed to fetch flaglist' });
    }
};

/**
 * Get flaglist with canWrite permission for admin panel
 */
const getAdminFlaglists = async (req, res) => {
    try {
        const programsList = await initializeFlagList('programs');
        const softwareList = await initializeFlagList('software');
        
        // Determine if user has write access
        const canWrite = req.user.isSuperadmin || req.user.role === 'platform_admin';
        
        res.json({
            programs: {
                items: programsList.items,
                version: programsList.version,
                lastUpdated: programsList.lastUpdated
            },
            software: {
                items: softwareList.items,
                version: softwareList.version,
                lastUpdated: softwareList.lastUpdated
            },
            canWrite
        });
    } catch (error) {
        console.error('Fetch flaglist error:', error);
        res.status(500).json({ error: 'Failed to fetch flaglist' });
    }
};

/**
 * Get current version numbers for sync check
 */
const getVersions = async (req, res) => {
    try {
        const programsList = await FlagList.findOne({ type: 'programs' });
        const softwareList = await FlagList.findOne({ type: 'software' });
        
        res.json({
            programsVersion: programsList?.version || 0,
            softwareVersion: softwareList?.version || 0,
            combinedVersion: Math.max(programsList?.version || 0, softwareList?.version || 0)
        });
    } catch (error) {
        console.error('Fetch version error:', error);
        res.status(500).json({ error: 'Failed to fetch version' });
    }
};

/**
 * Add item to programs flaglist
 */
const addProgram = async (req, res) => {
    try {
        const { item } = req.body;
        
        if (!item || !item.trim()) {
            return res.status(400).json({ error: 'Item is required' });
        }
        
        const normalizedItem = item.trim().toLowerCase();
        let list = await FlagList.findOne({ type: 'programs' });
        
        if (!list) {
            list = new FlagList({ type: 'programs', items: [], version: 1 });
        }
        
        if (list.items.includes(normalizedItem)) {
            return res.status(400).json({ error: 'Item already exists' });
        }
        
        list.items.push(normalizedItem);
        list.version += 1;
        list.lastUpdated = new Date();
        await list.save();
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'flaglist_program_added',
                    `Added program "${normalizedItem}" to flaglist`,
                    { 
                        item: normalizedItem,
                        listType: 'programs',
                        newVersion: list.version,
                        totalItems: list.items.length
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log program addition:', logError);
            }
        }
        
        res.json({
            message: 'Item added successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Add program error:', error);
        res.status(500).json({ error: 'Failed to add item' });
    }
};

/**
 * Remove item from programs flaglist
 */
const removeProgram = async (req, res) => {
    try {
        const item = decodeURIComponent(req.params.item).toLowerCase();
        const list = await FlagList.findOne({ type: 'programs' });
        
        if (!list) {
            return res.status(404).json({ error: 'List not found' });
        }
        
        const index = list.items.indexOf(item);
        if (index === -1) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        list.items.splice(index, 1);
        list.version += 1;
        list.lastUpdated = new Date();
        await list.save();
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'flaglist_program_removed',
                    `Removed program "${item}" from flaglist`,
                    { 
                        item: item,
                        listType: 'programs',
                        newVersion: list.version,
                        totalItems: list.items.length
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log program removal:', logError);
            }
        }
        
        res.json({
            message: 'Item removed successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Remove program error:', error);
        res.status(500).json({ error: 'Failed to remove item' });
    }
};

/**
 * Add item to software flaglist
 */
const addSoftware = async (req, res) => {
    try {
        const { item } = req.body;
        
        if (!item || !item.trim()) {
            return res.status(400).json({ error: 'Item is required' });
        }
        
        const normalizedItem = item.trim().toLowerCase();
        let list = await FlagList.findOne({ type: 'software' });
        
        if (!list) {
            list = new FlagList({ type: 'software', items: [], version: 1 });
        }
        
        if (list.items.includes(normalizedItem)) {
            return res.status(400).json({ error: 'Item already exists' });
        }
        
        list.items.push(normalizedItem);
        list.version += 1;
        list.lastUpdated = new Date();
        await list.save();
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'flaglist_software_added',
                    `Added software "${normalizedItem}" to flaglist`,
                    { 
                        item: normalizedItem,
                        listType: 'software',
                        newVersion: list.version,
                        totalItems: list.items.length
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log software addition:', logError);
            }
        }
        
        res.json({
            message: 'Item added successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Add software error:', error);
        res.status(500).json({ error: 'Failed to add item' });
    }
};

/**
 * Remove item from software flaglist
 */
const removeSoftware = async (req, res) => {
    try {
        const item = decodeURIComponent(req.params.item).toLowerCase();
        const list = await FlagList.findOne({ type: 'software' });
        
        if (!list) {
            return res.status(404).json({ error: 'List not found' });
        }
        
        const index = list.items.indexOf(item);
        if (index === -1) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        list.items.splice(index, 1);
        list.version += 1;
        list.lastUpdated = new Date();
        await list.save();
        
        // Log action for non-superadmin users
        if (!req.user.isSuperadmin && req.user._id) {
            try {
                await AdminLog.logAction(
                    req.user._id,
                    req.user.username,
                    'flaglist_software_removed',
                    `Removed software "${item}" from flaglist`,
                    { 
                        item: item,
                        listType: 'software',
                        newVersion: list.version,
                        totalItems: list.items.length
                    },
                    req.ip || req.connection.remoteAddress
                );
            } catch (logError) {
                console.error('Failed to log software removal:', logError);
            }
        }
        
        res.json({
            message: 'Item removed successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Remove software error:', error);
        res.status(500).json({ error: 'Failed to remove item' });
    }
};

/**
 * Bulk add programs to flaglist
 */
const bulkAddPrograms = async (req, res) => {
    try {
        const { items } = req.body;
        
        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'Items array is required' });
        }
        
        let list = await FlagList.findOne({ type: 'programs' });
        
        if (!list) {
            list = new FlagList({ type: 'programs', items: [], version: 1 });
        }
        
        let added = 0;
        let duplicates = 0;
        const addedItems = [];
        
        for (const item of items) {
            if (!item || typeof item !== 'string' || !item.trim()) continue;
            
            const normalizedItem = item.trim().toLowerCase();
            
            if (list.items.includes(normalizedItem)) {
                duplicates++;
            } else {
                list.items.push(normalizedItem);
                addedItems.push(normalizedItem);
                added++;
            }
        }
        
        if (added > 0) {
            list.version += 1;
            list.lastUpdated = new Date();
            await list.save();
            
            // Log action for non-superadmin users
            if (!req.user.isSuperadmin && req.user._id) {
                try {
                    await AdminLog.logAction(
                        req.user._id,
                        req.user.username,
                        'flaglist_programs_bulk_imported',
                        `Bulk imported ${added} programs to flaglist`,
                        { 
                            itemsAdded: addedItems,
                            count: added,
                            duplicates: duplicates,
                            listType: 'programs',
                            newVersion: list.version,
                            totalItems: list.items.length
                        },
                        req.ip || req.connection.remoteAddress
                    );
                } catch (logError) {
                    console.error('Failed to log bulk program import:', logError);
                }
            }
        }
        
        res.json({
            message: `${added} programs added successfully${duplicates > 0 ? `. ${duplicates} were already present.` : ''}`,
            added,
            duplicates,
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Bulk add programs error:', error);
        res.status(500).json({ error: 'Failed to add items' });
    }
};

/**
 * Bulk add software to flaglist
 */
const bulkAddSoftware = async (req, res) => {
    try {
        const { items } = req.body;
        
        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'Items array is required' });
        }
        
        let list = await FlagList.findOne({ type: 'software' });
        
        if (!list) {
            list = new FlagList({ type: 'software', items: [], version: 1 });
        }
        
        let added = 0;
        let duplicates = 0;
        const addedItems = [];
        
        for (const item of items) {
            if (!item || typeof item !== 'string' || !item.trim()) continue;
            
            const normalizedItem = item.trim().toLowerCase();
            
            if (list.items.includes(normalizedItem)) {
                duplicates++;
            } else {
                list.items.push(normalizedItem);
                addedItems.push(normalizedItem);
                added++;
            }
        }
        
        if (added > 0) {
            list.version += 1;
            list.lastUpdated = new Date();
            await list.save();
            
            // Log action for non-superadmin users
            if (!req.user.isSuperadmin && req.user._id) {
                try {
                    await AdminLog.logAction(
                        req.user._id,
                        req.user.username,
                        'flaglist_software_bulk_imported',
                        `Bulk imported ${added} software to flaglist`,
                        { 
                            itemsAdded: addedItems,
                            count: added,
                            duplicates: duplicates,
                            listType: 'software',
                            newVersion: list.version,
                            totalItems: list.items.length
                        },
                        req.ip || req.connection.remoteAddress
                    );
                } catch (logError) {
                    console.error('Failed to log bulk software import:', logError);
                }
            }
        }
        
        res.json({
            message: `${added} software added successfully${duplicates > 0 ? `. ${duplicates} were already present.` : ''}`,
            added,
            duplicates,
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Bulk add software error:', error);
        res.status(500).json({ error: 'Failed to add items' });
    }
};

module.exports = {
    getFlaglists,
    getAdminFlaglists,
    getVersions,
    addProgram,
    removeProgram,
    addSoftware,
    removeSoftware,
    bulkAddPrograms,
    bulkAddSoftware
};
