/**
 * Builds Controller
 * Business logic for managing approved client builds
 */

const BuildVersion = require('../models/BuildVersion');
const Settings = require('../models/Settings');
const { validateObjectId } = require('../utils/validation');

/**
 * Get all build versions and global allow-all setting
 */
const getAllBuilds = async (req, res) => {
    try {
        const builds = await BuildVersion.find().sort({ createdAt: -1 });
        const settings = await Settings.getSettings();
        
        res.json({ 
            builds,
            allowAllBuilds: settings.allowAllBuilds 
        });
    } catch (error) {
        console.error('Get builds error:', error);
        res.status(500).json({ error: 'Failed to fetch builds' });
    }
};

/**
 * Add a new approved build hash
 */
const createBuild = async (req, res) => {
    try {
        const { buildHash, version, description, platform } = req.body;
        
        if (!buildHash || !buildHash.trim()) {
            return res.status(400).json({ error: 'Build hash is required' });
        }
        
        if (!version || !version.trim()) {
            return res.status(400).json({ error: 'Version is required' });
        }
        
        // Validate platform
        const validPlatforms = ['windows', 'darwin', 'both'];
        const selectedPlatform = platform && validPlatforms.includes(platform) ? platform : 'both';
        
        // Check if hash already exists
        const existing = await BuildVersion.findOne({ buildHash: buildHash.trim() });
        if (existing) {
            return res.status(400).json({ error: 'This build hash already exists' });
        }
        
        const build = new BuildVersion({
            buildHash: buildHash.trim(),
            version: version.trim(),
            platform: selectedPlatform,
            description: description || '',
            isActive: true,
            createdBy: req.user.username || 'admin'
        });
        
        await build.save();
        
        res.json({
            success: true,
            message: 'Build version added successfully',
            build
        });
    } catch (error) {
        console.error('Add build error:', error);
        res.status(500).json({ error: 'Failed to add build version' });
    }
};

/**
 * Toggle build active status
 */
const toggleBuildStatus = async (req, res) => {
    try {
        validateObjectId(req.params.id, 'Build ID');
        
        const build = await BuildVersion.findById(req.params.id);
        
        if (!build) {
            return res.status(404).json({ error: 'Build not found' });
        }
        
        build.isActive = !build.isActive;
        await build.save();
        
        res.json({
            success: true,
            message: `Build ${build.isActive ? 'activated' : 'deactivated'}`,
            build
        });
    } catch (error) {
        console.error('Toggle build error:', error);
        res.status(500).json({ error: 'Failed to toggle build status' });
    }
};

/**
 * Toggle global allow-all builds setting
 */
const toggleAllowAllBuilds = async (req, res) => {
    try {
        const settings = await Settings.getSettings();
        settings.allowAllBuilds = !settings.allowAllBuilds;
        settings.lastUpdated = new Date();
        await settings.save();
        
        res.json({
            success: true,
            message: settings.allowAllBuilds 
                ? 'Build verification disabled - accepting all builds' 
                : 'Build verification enabled - checking hashes',
            allowAllBuilds: settings.allowAllBuilds
        });
    } catch (error) {
        console.error('Toggle allow all builds error:', error);
        res.status(500).json({ error: 'Failed to toggle allow all builds' });
    }
};

/**
 * Delete a build version
 */
const deleteBuild = async (req, res) => {
    try {
        validateObjectId(req.params.id, 'Build ID');
        
        const build = await BuildVersion.findByIdAndDelete(req.params.id);
        
        if (!build) {
            return res.status(404).json({ error: 'Build not found' });
        }
        
        res.json({
            success: true,
            message: 'Build version deleted successfully'
        });
    } catch (error) {
        console.error('Delete build error:', error);
        res.status(500).json({ error: 'Failed to delete build version' });
    }
};

module.exports = {
    getAllBuilds,
    createBuild,
    toggleBuildStatus,
    toggleAllowAllBuilds,
    deleteBuild
};
