const db = require('../config/database');
const { generateId, generateToken, hashPassword, comparePassword } = require('../utils/auth');
const { sendPasswordResetEmail } = require('../utils/emailService');
const crypto = require('crypto');

// Generate password reset token
const forgotPassword = (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const query = 'SELECT id FROM users WHERE email = $1';

  db.get(query, [email.toLowerCase()], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Always return success for security (don't reveal if email exists)
    if (!user) {
      return res.json({
        message: 'If email exists, password reset link has been sent',
      });
    }

    // Generate reset token (valid for 1 hour)
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const updateQuery = `
      UPDATE users 
      SET password_reset_token = $1, password_reset_expires = $2
      WHERE id = $3
    `;

    db.run(updateQuery, [resetTokenHash, expiresAt.toISOString(), user.id], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Send password reset email
      sendPasswordResetEmail(email, resetToken, user.full_name || email);

      res.json({
        message: 'Password reset link sent to email',
      });
    });
  });
};

// Reset password with token
const resetPassword = (req, res) => {
  const { token, password } = req.body;

  if (!token || !password) {
    return res.status(400).json({ error: 'Token and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');

  // Find user with valid reset token
  const query = `
    SELECT id FROM users 
    WHERE password_reset_token = $1 AND password_reset_expires > NOW()
  `;

  db.get(query, [resetTokenHash], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    try {
      const hashedPassword = await hashPassword(password);

      const updateQuery = `
        UPDATE users 
        SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `;

      db.run(updateQuery, [hashedPassword, user.id], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({ message: 'Password reset successfully' });
      });
    } catch (err) {
      res.status(500).json({ error: 'Error resetting password' });
    }
  });
};

// Change password (for logged-in users)
const changePassword = (req, res) => {
  const userId = req.user.userId;
  const { current_password, new_password } = req.body;

  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Current and new password are required' });
  }

  if (new_password.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }

  const query = 'SELECT password_hash FROM users WHERE id = $1';

  db.get(query, [userId], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    try {
      const isMatch = await comparePassword(current_password, user.password_hash);

      if (!isMatch) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }

      const hashedPassword = await hashPassword(new_password);

      const updateQuery = 'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2';

      db.run(updateQuery, [hashedPassword, userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({ message: 'Password changed successfully' });
      });
    } catch (err) {
      res.status(500).json({ error: 'Error changing password' });
    }
  });
};

module.exports = {
  forgotPassword,
  resetPassword,
  changePassword,
};
