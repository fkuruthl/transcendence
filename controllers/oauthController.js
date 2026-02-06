const db = require('../config/database');
const { generateId, generateToken } = require('../utils/auth');
const { sendOAuthCodeEmail } = require('../utils/emailService');

// Generate random 6-digit code
const generateOAuthCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Handle Google OAuth callback - Send code via email
const googleCallback = (req, res) => {
  const { profile } = req.user;
  const { id, displayName, emails, photos } = profile;

  // Check if OAuth account exists
  const selectQuery = `
    SELECT u.id, u.email, u.username FROM oauth_accounts oa
    JOIN users u ON oa.user_id = u.id
    WHERE oa.provider = 'google' AND oa.provider_user_id = $1
  `;

  db.get(selectQuery, [id], (err, existingUser) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (existingUser) {
      // Generate code for existing user
      const code = generateOAuthCode();
      const tempId = generateId();
      
      // Store code temporarily (expires in 10 minutes)
      const storeCodeQuery = `
        INSERT INTO oauth_verification_codes (id, user_id, code, provider, expires_at)
        VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')
      `;
      
      db.run(storeCodeQuery, [tempId, existingUser.id, code, 'google'], (err) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Failed to generate verification code' });
        }
        
        // Send code via email
        sendOAuthCodeEmail(existingUser.email, code, existingUser.username);
        
        return res.json({
          message: 'Verification code sent to email',
          email: existingUser.email,
          requiresVerification: true,
        });
      });
    } else {
      // Create new user
      const userId = generateId();
      const email = emails && emails[0] ? emails[0].value : `user_${generateId().slice(0, 8)}@oauth.local`;
      const username = displayName || `user_${generateId().slice(0, 8)}`;
      const avatar_url = photos && photos[0] ? photos[0].value : null;

      // Insert user
      const insertUserQuery = `
        INSERT INTO users (id, email, username, password_hash, full_name, avatar_url, is_verified)
        VALUES ($1, $2, $3, $4, $5, $6, true)
      `;

      db.run(
        insertUserQuery,
        [userId, email, username, 'oauth_no_password', displayName || username, avatar_url || '/avatars/default-avatar.png'],
        (err) => {
          if (err) {
            if (err.message.includes('UNIQUE')) {
              return res.status(409).json({ error: 'Email or username already registered' });
            }
            return res.status(500).json({ error: 'Database error' });
          }

          // Insert OAuth account
          const insertOAuthQuery = `
            INSERT INTO oauth_accounts (id, user_id, provider, provider_user_id, access_token)
            VALUES ($1, $2, $3, $4, $5)
          `;

          db.run(
            insertOAuthQuery,
            [generateId(), userId, 'google', id, req.user.accessToken || null],
            (err) => {
              if (err) {
                console.error(err);
                return res.status(500).json({ error: 'OAuth account registration failed' });
              }

              // Generate and send verification code
              const code = generateOAuthCode();
              const tempId = generateId();
              
              const storeCodeQuery = `
                INSERT INTO oauth_verification_codes (id, user_id, code, provider, expires_at)
                VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')
              `;
              
              db.run(storeCodeQuery, [tempId, userId, code, 'google'], (err) => {
                if (err) {
                  console.error(err);
                  return res.status(500).json({ error: 'Failed to generate verification code' });
                }
                
                // Send code via email
                sendOAuthCodeEmail(email, code, username);
                
                res.json({
                  message: 'User created. Verification code sent to email',
                  email,
                  username,
                  requiresVerification: true,
                });
              });
            }
          );
        }
      );
    }
  });
};

// Verify OAuth code sent to email
const verifyOAuthCode = (req, res) => {
  const { email, code } = req.body;

  if (!email || !code) {
    return res.status(400).json({ error: 'Email and code are required' });
  }

  // Find user by email and verify code
  const query = `
    SELECT ovc.*, u.id, u.email, u.username 
    FROM oauth_verification_codes ovc
    JOIN users u ON ovc.user_id = u.id
    WHERE u.email = $1 AND ovc.code = $2 AND ovc.expires_at > NOW()
  `;

  db.get(query, [email, code], (err, result) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!result) {
      return res.status(401).json({ error: 'Invalid or expired verification code' });
    }

    // Delete used code
    db.run('DELETE FROM oauth_verification_codes WHERE id = $1', [result.id]);

    // Generate session token
    const token = generateToken(result.id);

    res.json({
      message: 'Verification successful',
      user: {
        id: result.id,
        email: result.email,
        username: result.username,
      },
      token,
    });
  });
};

// Unlink OAuth account
const unlinkOAuth = (req, res) => {
  const userId = req.user.userId;
  const { provider } = req.body;

  if (!provider) {
    return res.status(400).json({ error: 'Provider is required' });
  }

  const query = 'DELETE FROM oauth_accounts WHERE user_id = $1 AND provider = $2';

  db.run(query, [userId, provider], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'OAuth account not found' });
    }

    res.json({ message: `${provider} account unlinked` });
  });
};

// Get linked OAuth accounts
const getLinkedAccounts = (req, res) => {
  const userId = req.user.userId;

  const query = 'SELECT provider, provider_user_id, created_at FROM oauth_accounts WHERE user_id = $1';

  db.all(query, [userId], (err, accounts) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json(accounts);
  });
};

module.exports = {
  googleCallback,
  verifyOAuthCode,
  unlinkOAuth,
  getLinkedAccounts,
};
