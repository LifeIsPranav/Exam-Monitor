/**
 * Admin Routes
 * Protected endpoints for admin dashboard (requires auth)
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { superAdminOnly } = require('../middleware/auth');
const ClientSubmission = require('../models/ClientSubmission');

// All routes require authentication
router.use(authMiddleware);

/**
 * GET /api/admin/submissions
 * Get all client submissions
 */
router.get('/submissions', async (req, res) => {
    try {
        const { page = 1, limit = 50, email, sortBy = 'timestamp', sortOrder = 'desc' } = req.query;
        
        const query = {};
        if (email) {
            query.email = { $regex: email, $options: 'i' };
        }
        
        const submissions = await ClientSubmission.find(query)
            .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
            .limit(parseInt(limit))
            .skip((parseInt(page) - 1) * parseInt(limit));
        
        const total = await ClientSubmission.countDocuments(query);
        
        res.json({
            submissions,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit))
        });
    } catch (error) {
        console.error('Fetch submissions error:', error);
        res.status(500).json({ error: 'Failed to fetch submissions' });
    }
});

/**
 * GET /api/admin/submissions/:id
 * Get single submission details
 */
router.get('/submissions/:id', async (req, res) => {
    try {
        const submission = await ClientSubmission.findById(req.params.id);
        
        if (!submission) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        res.json(submission);
    } catch (error) {
        console.error('Fetch submission error:', error);
        res.status(500).json({ error: 'Failed to fetch submission' });
    }
});

/**
 * PUT /api/admin/submissions/:id
 * Update a specific submission
 */
router.put('/submissions/:id', async (req, res) => {
    try {
        const { email, processes, software } = req.body;
        
        const updateData = {};
        
        if (email !== undefined) {
            updateData.email = email.trim().toLowerCase();
        }
        
        if (processes !== undefined) {
            updateData.processes = processes;
            updateData.totalProcessCount = processes.length;
            updateData.flaggedProcessCount = processes.filter(p => p.flagged).length;
        }
        
        if (software !== undefined) {
            updateData.software = software;
            updateData.totalSoftwareCount = software.length;
            updateData.flaggedSoftwareCount = software.filter(s => s.flagged).length;
        }
        
        const submission = await ClientSubmission.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true }
        );
        
        if (!submission) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        res.json(submission);
    } catch (error) {
        console.error('Update submission error:', error);
        res.status(500).json({ error: 'Failed to update submission' });
    }
});

/**
 * DELETE /api/admin/submissions/:id
 * Delete a specific submission
 */
router.delete('/submissions/:id', async (req, res) => {
    try {
        const result = await ClientSubmission.findByIdAndDelete(req.params.id);
        
        if (!result) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        res.json({ message: 'Submission deleted successfully' });
    } catch (error) {
        console.error('Delete submission error:', error);
        res.status(500).json({ error: 'Failed to delete submission' });
    }
});

/**
 * DELETE /api/admin/submissions
 * Clear all submissions
 */
router.delete('/submissions', async (req, res) => {
    try {
        const result = await ClientSubmission.deleteMany({});
        res.json({
            message: 'All submissions cleared',
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Clear submissions error:', error);
        res.status(500).json({ error: 'Failed to clear submissions' });
    }
});

/**
 * GET /api/admin/export/processes
 * Export all processes data as JSON (for CSV conversion on frontend)
 */
router.get('/export/processes', async (req, res) => {
    try {
        const submissions = await ClientSubmission.find({})
            .select('email timestamp processes')
            .sort({ timestamp: -1 });
        
        // Flatten data for export
        const exportData = [];
        
        for (const sub of submissions) {
            for (const proc of sub.processes) {
                exportData.push({
                    email: sub.email,
                    timestamp: sub.timestamp,
                    pid: proc.pid,
                    name: proc.name,
                    status: proc.status,
                    exe: proc.exe,
                    flagged: proc.flagged
                });
            }
        }
        
        res.json(exportData);
    } catch (error) {
        console.error('Export processes error:', error);
        res.status(500).json({ error: 'Failed to export processes' });
    }
});

/**
 * GET /api/admin/export/software
 * Export all software data as JSON (for CSV conversion on frontend)
 */
router.get('/export/software', async (req, res) => {
    try {
        const submissions = await ClientSubmission.find({})
            .select('email timestamp software')
            .sort({ timestamp: -1 });
        
        // Flatten data for export
        const exportData = [];
        
        for (const sub of submissions) {
            for (const soft of sub.software) {
                exportData.push({
                    email: sub.email,
                    timestamp: sub.timestamp,
                    name: soft.name,
                    version: soft.version,
                    publisher: soft.publisher,
                    install_date: soft.install_date,
                    flagged: soft.flagged
                });
            }
        }
        
        res.json(exportData);
    } catch (error) {
        console.error('Export software error:', error);
        res.status(500).json({ error: 'Failed to export software' });
    }
});

/**
 * GET /api/admin/stats
 * Get dashboard statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const totalSubmissions = await ClientSubmission.countDocuments();
        const uniqueEmails = await ClientSubmission.distinct('email');
        
        // Get submissions with flagged items
        const withFlaggedProcesses = await ClientSubmission.countDocuments({
            flaggedProcessCount: { $gt: 0 }
        });
        const withFlaggedSoftware = await ClientSubmission.countDocuments({
            flaggedSoftwareCount: { $gt: 0 }
        });
        
        // Recent submissions (last 24 hours)
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const recentSubmissions = await ClientSubmission.countDocuments({
            timestamp: { $gte: yesterday }
        });
        
        res.json({
            totalSubmissions,
            uniqueClients: uniqueEmails.length,
            withFlaggedProcesses,
            withFlaggedSoftware,
            recentSubmissions
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// ==========================================
// SUPERADMIN ONLY ROUTES
// ==========================================

/**
 * DELETE /api/admin/submissions/:id/process/:processIndex
 * Delete a specific process from a submission (superadmin only)
 */
router.delete('/submissions/:id/process/:processIndex', superAdminOnly, async (req, res) => {
    try {
        const { id, processIndex } = req.params;
        const index = parseInt(processIndex);
        
        const submission = await ClientSubmission.findById(id);
        if (!submission) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        if (index < 0 || index >= submission.processes.length) {
            return res.status(400).json({ error: 'Invalid process index' });
        }
        
        // Remove the process at index
        submission.processes.splice(index, 1);
        
        // Recalculate counts
        submission.totalProcessCount = submission.processes.length;
        submission.flaggedProcessCount = submission.processes.filter(p => p.flagged).length;
        
        await submission.save();
        
        res.json({
            message: 'Process deleted successfully',
            submission
        });
    } catch (error) {
        console.error('Delete process error:', error);
        res.status(500).json({ error: 'Failed to delete process' });
    }
});

/**
 * DELETE /api/admin/submissions/:id/software/:softwareIndex
 * Delete a specific software from a submission (superadmin only)
 */
router.delete('/submissions/:id/software/:softwareIndex', superAdminOnly, async (req, res) => {
    try {
        const { id, softwareIndex } = req.params;
        const index = parseInt(softwareIndex);
        
        const submission = await ClientSubmission.findById(id);
        if (!submission) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        if (index < 0 || index >= submission.software.length) {
            return res.status(400).json({ error: 'Invalid software index' });
        }
        
        // Remove the software at index
        submission.software.splice(index, 1);
        
        // Recalculate counts
        submission.totalSoftwareCount = submission.software.length;
        submission.flaggedSoftwareCount = submission.software.filter(s => s.flagged).length;
        
        await submission.save();
        
        res.json({
            message: 'Software deleted successfully',
            submission
        });
    } catch (error) {
        console.error('Delete software error:', error);
        res.status(500).json({ error: 'Failed to delete software' });
    }
});

module.exports = router;
