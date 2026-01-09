/**
 * FlagList Routes
 * Admin endpoints for managing flagged programs/software lists
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { platformAdminOnly, logAdminAction } = require('../middleware/auth');
const FlagList = require('../models/FlagList');

/**
 * GET /api/flaglist
 * Get current flaglists (public - for client sync)
 */
router.get('/', async (req, res) => {
    try {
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
});

/**
 * GET /api/flaglist/admin
 * Get flaglist with canWrite permission for admin panel
 */
router.get('/admin', authMiddleware, async (req, res) => {
    try {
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
});

/**
 * GET /api/flaglist/version
 * Get current version numbers for sync check
 */
router.get('/version', async (req, res) => {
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
});

// Protected routes below (admin only)

/**
 * POST /api/flaglist/programs
 * Add item to programs flaglist (platform_admin and superadmin only)
 */
router.post('/programs', authMiddleware, platformAdminOnly, logAdminAction('flaglist_added', 'Added program to flaglist'), async (req, res) => {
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
        
        res.json({
            message: 'Item added successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Add program error:', error);
        res.status(500).json({ error: 'Failed to add item' });
    }
});

/**
 * DELETE /api/flaglist/programs/:item
 * Remove item from programs flaglist (platform_admin and superadmin only)
 */
router.delete('/programs/:item', authMiddleware, platformAdminOnly, logAdminAction('flaglist_removed', 'Removed program from flaglist'), async (req, res) => {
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
        
        res.json({
            message: 'Item removed successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Remove program error:', error);
        res.status(500).json({ error: 'Failed to remove item' });
    }
});

/**
 * POST /api/flaglist/software
 * Add item to software flaglist (platform_admin and superadmin only)
 */
router.post('/software', authMiddleware, platformAdminOnly, logAdminAction('flaglist_added', 'Added software to flaglist'), async (req, res) => {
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
        
        res.json({
            message: 'Item added successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Add software error:', error);
        res.status(500).json({ error: 'Failed to add item' });
    }
});

/**
 * DELETE /api/flaglist/software/:item
 * Remove item from software flaglist (platform_admin and superadmin only)
 */
router.delete('/software/:item', authMiddleware, platformAdminOnly, logAdminAction('flaglist_removed', 'Removed software from flaglist'), async (req, res) => {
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
        
        res.json({
            message: 'Item removed successfully',
            items: list.items,
            version: list.version
        });
    } catch (error) {
        console.error('Remove software error:', error);
        res.status(500).json({ error: 'Failed to remove item' });
    }
});

/**
 * POST /api/flaglist/programs/bulk
 * Add multiple items to programs flaglist
 */
router.post('/programs/bulk', authMiddleware, logAdminAction('flaglist_imported', 'Bulk imported programs to flaglist'), async (req, res) => {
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
        
        for (const item of items) {
            if (!item || typeof item !== 'string' || !item.trim()) continue;
            
            const normalizedItem = item.trim().toLowerCase();
            
            if (list.items.includes(normalizedItem)) {
                duplicates++;
            } else {
                list.items.push(normalizedItem);
                added++;
            }
        }
        
        if (added > 0) {
            list.version += 1;
            list.lastUpdated = new Date();
            await list.save();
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
});

/**
 * POST /api/flaglist/software/bulk
 * Add multiple items to software flaglist
 */
router.post('/software/bulk', authMiddleware, logAdminAction('flaglist_imported', 'Bulk imported software to flaglist'), async (req, res) => {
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
        
        for (const item of items) {
            if (!item || typeof item !== 'string' || !item.trim()) continue;
            
            const normalizedItem = item.trim().toLowerCase();
            
            if (list.items.includes(normalizedItem)) {
                duplicates++;
            } else {
                list.items.push(normalizedItem);
                added++;
            }
        }
        
        if (added > 0) {
            list.version += 1;
            list.lastUpdated = new Date();
            await list.save();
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
});

module.exports = router;
