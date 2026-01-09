/**
 * Exam Monitor Server
 * Express + MongoDB backend for exam monitoring system
 */

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const clientRoutes = require('./routes/client');
const adminRoutes = require('./routes/admin');
const adminsRoutes = require('./routes/admins');
const flaglistRoutes = require('./routes/flaglist');
const settingsRoutes = require('./routes/settings');
const buildsRoutes = require('./routes/builds');
const registrationsRoutes = require('./routes/registrations');
const ipWhitelistRoutes = require('./routes/ip-whitelist');
const adminLogsRoutes = require('./routes/admin-logs');
const permissionRequestsRoutes = require('./routes/permission-requests');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/client', clientRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admins', adminsRoutes);
app.use('/api/flaglist', flaglistRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/admin', buildsRoutes);
app.use('/api/registrations', registrationsRoutes);
app.use('/api/ip-whitelist', ipWhitelistRoutes);
app.use('/api/admin-logs', adminLogsRoutes);
app.use('/api/permission-requests', permissionRequestsRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('Connected to MongoDB');
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server running on port ${PORT} (all interfaces)`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });
