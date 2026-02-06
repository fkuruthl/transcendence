const db = require('../config/database');
const { generateId } = require('../utils/auth');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

// Enable 2FA
const enable2FA = async (req, res) => {
  const userId = req.user.userId;

  // Get user info for QR code
  const userQuery = 'SELECT email, username FROM users WHERE id = $1';
  
  db.get(userQuery, [userId], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `Auth App (${user.email})`,
      issuer: 'Auth Backend',
      length: 32,
    });

    const query = 'UPDATE users SET two_fa_secret = $1, is_2fa_enabled = true WHERE id = $2';

    db.run(query, [secret.base32, userId], async (err) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Generate recovery codes
      const recoveryCodes = Array(10).fill(null).map(() => 
        Math.random().toString(36).substring(2, 10).toUpperCase()
      );

      // Save recovery codes
      const insertQuery = 'INSERT INTO recovery_codes (id, user_id, code) VALUES ($1, $2, $3)';
      let inserted = 0;

      recoveryCodes.forEach((code) => {
        db.run(insertQuery, [generateId(), userId, code], (err) => {
          if (err) console.error(err);
          inserted++;

          if (inserted === recoveryCodes.length) {
            // Generate QR code
            QRCode.toDataURL(secret.otpauth_url, (err, qrCodeUrl) => {
              if (err) {
                return res.status(500).json({ error: 'Error generating QR code' });
              }

              res.json({
                message: '2FA enabled',
                secret: secret.base32,
                qr_code: qrCodeUrl,
                recovery_codes: recoveryCodes,
                instructions: 'Scan the QR code with Google Authenticator or enter the secret manually',
              });
            });
          }
        });
      });
    });
  });
};

// Disable 2FA
const disable2FA = (req, res) => {
  const userId = req.user.userId;
  const { password } = req.body;

  if (!password) {
    return res.status(400).json({ error: 'Password is required to disable 2FA' });
  }

  // Verify password first
  const getUserQuery = 'SELECT password_hash FROM users WHERE id = $1';
  db.get(getUserQuery, [userId], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    try {
      const { comparePassword } = require('../utils/auth');
      const isPasswordValid = await comparePassword(password, user.password_hash);
      
      if (!isPasswordValid) {
        return res.status(401).json({ error: 'Invalid password' });
      }

      const query = 'UPDATE users SET is_2fa_enabled = false, two_fa_secret = NULL WHERE id = $1';

      db.run(query, [userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        // Delete recovery codes
        const deleteQuery = 'DELETE FROM recovery_codes WHERE user_id = $1';
        db.run(deleteQuery, [userId], (err) => {
          if (err) console.error(err);
          res.json({ message: '2FA disabled' });
        });
      });
    } catch (err) {
      res.status(500).json({ error: 'Error disabling 2FA' });
    }
  });
};

// Verify 2FA code
const verify2FA = (req, res) => {
  const userId = req.user.userId;
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: 'Code is required' });
  }

  const query = 'SELECT two_fa_secret FROM users WHERE id = $1';

  db.get(query, [userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user || !user.two_fa_secret) {
      return res.status(404).json({ error: '2FA not enabled' });
    }

    // Verify TOTP token
    const verified = speakeasy.totp.verify({
      secret: user.two_fa_secret,
      encoding: 'base32',
      token: code,
      window: 2, // Allow 2 time steps before/after (1 minute tolerance)
    });

    if (!verified) {
      return res.status(400).json({ error: 'Invalid or expired code' });
    }

    res.json({ message: '2FA verified successfully' });
  });
};

// Get recovery codes
const getRecoveryCodes = (req, res) => {
  const userId = req.user.userId;

  const query = 'SELECT code, is_used FROM recovery_codes WHERE user_id = $1 ORDER BY created_at DESC';

  db.all(query, [userId], (err, codes) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json(codes);
  });
};

// Use recovery code
const useRecoveryCode = (req, res) => {
  const userId = req.user.userId;
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: 'Code is required' });
  }

  const query = 'UPDATE recovery_codes SET is_used = true WHERE user_id = $1 AND code = $2 AND is_used = false';

  db.run(query, [userId, code], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (this.changes === 0) {
      return res.status(400).json({ error: 'Invalid or already used code' });
    }

    res.json({ message: 'Recovery code used successfully' });
  });
};

module.exports = {
  enable2FA,
  disable2FA,
  verify2FA,
  getRecoveryCodes,
  useRecoveryCode,
};
