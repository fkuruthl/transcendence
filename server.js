require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const db = require('./config/database');

// Routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const twoFARoutes = require('./routes/twoFARoutes');
const oauthRoutes = require('./routes/oauthRoutes');
const passwordRoutes = require('./routes/passwordRoutes');
const auditRoutes = require('./routes/auditRoutes');

// Middleware
const { generalLimiter } = require('./middleware/rateLimiter');
const securityMiddleware = require('./middleware/security');
const { testEmailConfig } = require('./utils/emailService');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(securityMiddleware);

// Global middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(generalLimiter); // Apply rate limiting globally

// Serve uploaded avatars
app.use('/avatars', express.static(path.join(__dirname, process.env.UPLOAD_DIR || './uploads/avatars')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/2fa', twoFARoutes);
app.use('/api/oauth', oauthRoutes);
app.use('/api/password', passwordRoutes);
app.use('/api/audit', auditRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Auth & User Management Server running on http://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err);
    } else {
      console.log('Database connection closed');
    }
    process.exit(0);
  });
});

module.exports = app;
