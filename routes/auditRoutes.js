const express = require('express');
const router = express.Router();
const { getUserLogs } = require('../utils/audit');
const authMiddleware = require('../middleware/authMiddleware');

// Get user's audit logs (protected)
router.get('/logs', authMiddleware, getUserLogs);

module.exports = router;
