const express = require('express');
const router = express.Router();
const passwordController = require('../controllers/passwordController');
const authMiddleware = require('../middleware/authMiddleware');
const { validate, schemas } = require('../middleware/validation');
const { passwordResetLimiter } = require('../middleware/rateLimiter');

// Public routes
router.post('/forgot-password', passwordResetLimiter, validate(schemas.passwordReset), passwordController.forgotPassword);
router.post('/reset-password', validate(schemas.resetPassword), passwordController.resetPassword);

// Protected routes
router.post('/change-password', authMiddleware, validate(schemas.changePassword), passwordController.changePassword);

module.exports = router;
