require('dotenv').config();
const { pool } = require('../config/database');

const statements = [
  `CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT,
    avatar_url TEXT DEFAULT '/avatars/default-avatar.png',
    bio TEXT,
    is_verified BOOLEAN DEFAULT false,
    is_2fa_enabled BOOLEAN DEFAULT false,
    two_fa_secret TEXT,
    password_reset_token TEXT,
    password_reset_expires TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS friends (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, friend_id)
  )`,

  `CREATE TABLE IF NOT EXISTS oauth_accounts (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    access_token TEXT,
    refresh_token TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_user_id)
  )`,

  `CREATE TABLE IF NOT EXISTS oauth_verification_codes (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    provider TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS recovery_codes (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    is_used BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    status TEXT DEFAULT 'success',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS collaboration_activities (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    activity_type VARCHAR(50) NOT NULL,
    page VARCHAR(100),
    data JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS page_viewers (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    page VARCHAR(100) NOT NULL,
    cursor_position JSONB,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, page)
  )`,

  `CREATE TABLE IF NOT EXISTS user_presence (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'online',
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    current_page VARCHAR(100),
    socket_id VARCHAR(100),
    UNIQUE(user_id)
  )`,

  `CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    device_info JSONB,
    ip_address INET,
    connected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    disconnected_at TIMESTAMP,
    is_active BOOLEAN DEFAULT true
  )`,

  'CREATE INDEX IF NOT EXISTS idx_friends_user_id ON friends(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_friends_friend_id ON friends(friend_id)',
  'CREATE INDEX IF NOT EXISTS idx_oauth_provider_user ON oauth_accounts(provider, provider_user_id)',
  'CREATE INDEX IF NOT EXISTS idx_oauth_codes_user_id ON oauth_verification_codes(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_oauth_codes_expires ON oauth_verification_codes(expires_at)',
  'CREATE INDEX IF NOT EXISTS idx_audit_user_id ON audit_logs(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_collab_user_id ON collaboration_activities(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_collab_type ON collaboration_activities(activity_type)',
  'CREATE INDEX IF NOT EXISTS idx_collab_page ON collaboration_activities(page)',
  'CREATE INDEX IF NOT EXISTS idx_collab_created ON collaboration_activities(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_page_viewers_page ON page_viewers(page)',
  'CREATE INDEX IF NOT EXISTS idx_user_presence_user_id ON user_presence(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_user_presence_status ON user_presence(status)',
  'CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(is_active)'
];

async function init() {
  console.log('Initializing PostgreSQL database...');
  for (const stmt of statements) {
    try {
      await pool.query(stmt);
      console.log(`✓ ${stmt.split(' ')[2]} ready`);
    } catch (err) {
      console.error('Error running statement:', stmt, err);
      process.exit(1);
    }
  }

  console.log('\n✅ Database initialized successfully!\n');
  await pool.end();
}

init();
