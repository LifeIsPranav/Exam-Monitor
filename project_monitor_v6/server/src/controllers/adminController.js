/**
 * Admin Controller
 * Business logic for admin dashboard operations
 */

const ClientSubmission = require('../models/ClientSubmission');
const AdminLog = require('../models/AdminLog');
const { validateObjectId } = require('../utils/validation');

/**
 * Get all client submissions with pagination and filtering
 */
const getSubmissions = async (req, res) => {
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
};

/**
 * Get single submission details by ID
 */
const getSubmissionById = async (req, res) => {
    try {
        validateObjectId(req.params.id, 'Submission ID');
        
        const submission = await ClientSubmission.findById(req.params.id);
        
        if (!submission) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        res.json(submission);
    } catch (error) {
        console.error('Fetch submission error:', error);
        res.status(500).json({ error: 'Failed to fetch submission' });
    }
};

/**
 * Update a specific submission
 */
const updateSubmission = async (req, res) => {
    try {
        validateObjectId(req.params.id, 'Submission ID');
        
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
        
        // Superadmin actions are not logged
        
        res.json(submission);
    } catch (error) {
        console.error('Update submission error:', error);
        res.status(500).json({ error: 'Failed to update submission' });
    }
};

/**
 * Delete a specific submission
 */
const deleteSubmission = async (req, res) => {
    try {
        validateObjectId(req.params.id, 'Submission ID');
        
        const result = await ClientSubmission.findByIdAndDelete(req.params.id);
        
        if (!result) {
            return res.status(404).json({ error: 'Submission not found' });
        }
        
        // Superadmin actions are not logged
        
        res.json({ message: 'Submission deleted successfully' });
    } catch (error) {
        console.error('Delete submission error:', error);
        res.status(500).json({ error: 'Failed to delete submission' });
    }
};

/**
 * Clear all submissions
 */
const clearAllSubmissions = async (req, res) => {
    try {
        const result = await ClientSubmission.deleteMany({});
        
        // Superadmin actions are not logged
        
        res.json({
            message: 'All submissions cleared',
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Clear submissions error:', error);
        res.status(500).json({ error: 'Failed to clear submissions' });
    }
};

/**
 * Export all processes data as JSON
 */
const exportProcesses = async (req, res) => {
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
};

/**
 * Export all software data as JSON
 */
const exportSoftware = async (req, res) => {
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
};

/**
 * Get dashboard statistics
 */
const getStats = async (req, res) => {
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
};

/**
 * Delete a specific process from a submission (superadmin only)
 */
const deleteProcess = async (req, res) => {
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
        
        const deletedProcess = submission.processes[index];
        
        // Remove the process at index
        submission.processes.splice(index, 1);
        
        // Recalculate counts
        submission.totalProcessCount = submission.processes.length;
        submission.flaggedProcessCount = submission.processes.filter(p => p.flagged).length;
        
        await submission.save();
        
        // Superadmin actions are not logged
        
        res.json({
            message: 'Process deleted successfully',
            submission
        });
    } catch (error) {
        console.error('Delete process error:', error);
        res.status(500).json({ error: 'Failed to delete process' });
    }
};

/**
 * Delete a specific software from a submission (superadmin only)
 */
const deleteSoftware = async (req, res) => {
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
        
        const deletedSoftware = submission.software[index];
        
        // Remove the software at index
        submission.software.splice(index, 1);
        
        // Recalculate counts
        submission.totalSoftwareCount = submission.software.length;
        submission.flaggedSoftwareCount = submission.software.filter(s => s.flagged).length;
        
        await submission.save();
        
        // Superadmin actions are not logged
        
        res.json({
            message: 'Software deleted successfully',
            submission
        });
    } catch (error) {
        console.error('Delete software error:', error);
        res.status(500).json({ error: 'Failed to delete software' });
    }
};

module.exports = {
    getSubmissions,
    getSubmissionById,
    updateSubmission,
    deleteSubmission,
    clearAllSubmissions,
    exportProcesses,
    exportSoftware,
    getStats,
    deleteProcess,
    deleteSoftware
};
