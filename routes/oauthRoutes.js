const express = require('express');
const router = express.Router();
const oauthController = require('../controllers/oauthController');
const authMiddleware = require('../middleware/authMiddleware');

// OAuth callback (after authentication with provider)
router.post('/google/callback', oauthController.googleCallback);

// Verify OAuth code sent to email
router.post('/verify-code', oauthController.verifyOAuthCode);

// Protected routes
router.post('/unlink', authMiddleware, oauthController.unlinkOAuth);
router.get('/linked-accounts', authMiddleware, oauthController.getLinkedAccounts);

module.exports = router;
