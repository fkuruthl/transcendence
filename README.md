# Auth & User Management Backend

A complete Node.js + Express + PostgreSQL backend for authentication and user management, supporting JWT, 2FA, OAuth, and friend systems.

## Features

### Week 1 Implementation
- ✅ User Registration & Login
- ✅ Password hashing with bcryptjs
- ✅ JWT token generation & verification
- ✅ /me endpoint (get current user)
- ✅ Profile editing
- ✅ Avatar upload
- ✅ Friends system (add/list/remove)
- ✅ Basic auth testing

### Week 2 Prepared
- 🔄 2FA enable/disable
- 🔄 OTP verification
- 🔄 Recovery codes
- 🔄 OAuth login (Google)
- 🔄 Auth edge cases handling

## Project Structure

```
.
├── config/
│   └── database.js              # PostgreSQL connection & config
├── controllers/
│   ├── authController.js        # Auth logic (register, login, logout)
│   ├── userController.js        # User profile, friends, avatar
│   ├── twoFAController.js       # 2FA logic
│   └── oauthController.js       # OAuth handlers
├── middleware/
│   └── authMiddleware.js        # JWT verification middleware
├── routes/
│   ├── authRoutes.js            # /api/auth routes
│   ├── userRoutes.js            # /api/users routes
│   ├── twoFARoutes.js           # /api/2fa routes
│   └── oauthRoutes.js           # /api/oauth routes
├── scripts/
│   └── initDb.js                # Database schema initialization
├── utils/
│   └── auth.js                  # Auth helper functions
├── tests/
│   └── api.test.js              # API tests
├── server.js                    # Express app entry point
├── package.json                 # Dependencies
├── .env                         # Environment variables
└── data/
    └── PostgreSQL config        # Database configuration
```

## Installation

```bash
# Install dependencies
npm install

# Initialize database
npm run db:init

# Start development server
npm run dev

# Start production server
npm start

# Run tests
npm test
```

## Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRE=7d
DB_PATH=./data/auth.db
UPLOAD_DIR=./uploads/avatars
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

## API Endpoints

### Authentication

#### Register
```
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "username": "username",
  "password": "password123",
  "full_name": "John Doe"
}

Response:
{
  "message": "User registered successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "username",
    "full_name": "John Doe"
  },
  "token": "jwt_token"
}
```

#### Login
```
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}

Response:
{
  "message": "Login successful",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "username",
    "full_name": "John Doe",
    "avatar_url": "/avatars/default-avatar.png"
  },
  "token": "jwt_token"
}
```

#### Get Current User
```
GET /api/auth/me
Authorization: Bearer <token>

Response:
{
  "id": "uuid",
  "email": "user@example.com",
  "username": "username",
  "full_name": "John Doe",
  "avatar_url": "/avatars/default-avatar.png",
  "bio": "My bio",
  "is_2fa_enabled": false,
  "created_at": "2024-01-18T10:00:00Z"
}
```

#### Logout
```
POST /api/auth/logout
Authorization: Bearer <token>

Response:
{
  "message": "Logout successful"
}
```

### User Management

#### Update Profile
```
PATCH /api/users/profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "full_name": "John Updated",
  "bio": "My new bio"
}

Response:
{
  "message": "Profile updated",
  "user": { ... }
}
```

#### Upload Avatar
```
POST /api/users/avatar
Authorization: Bearer <token>
Content-Type: multipart/form-data

Form Data:
- avatar: <image_file>

Response:
{
  "message": "Avatar uploaded",
  "avatar_url": "/avatars/user_id_timestamp.png"
}
```

### Friends System

#### Add Friend
```
POST /api/users/friends/add
Authorization: Bearer <token>
Content-Type: application/json

{
  "friend_id": "friend_uuid"
}

Response:
{
  "message": "Friend request sent",
  "friend_id": "friend_uuid"
}
```

#### Get Friends List
```
GET /api/users/friends?status=accepted
Authorization: Bearer <token>

Response:
[
  {
    "id": "friend_uuid",
    "username": "friend",
    "full_name": "Friend Name",
    "avatar_url": "/avatars/...",
    "status": "accepted",
    "created_at": "2024-01-18T10:00:00Z"
  }
]
```

#### Accept Friend Request
```
POST /api/users/friends/accept
Authorization: Bearer <token>
Content-Type: application/json

{
  "friend_id": "requester_uuid"
}

Response:
{
  "message": "Friend request accepted"
}
```

#### Remove Friend
```
DELETE /api/users/friends/:friend_id
Authorization: Bearer <token>

Response:
{
  "message": "Friend removed"
}
```

### 2FA (Two-Factor Authentication)

#### Enable 2FA
```
POST /api/2fa/enable
Authorization: Bearer <token>

Response:
{
  "message": "2FA enabled",
  "secret": "secret_key",
  "recovery_codes": ["code1", "code2", ...]
}
```

#### Verify 2FA Code
```
POST /api/2fa/verify
Authorization: Bearer <token>
Content-Type: application/json

{
  "code": "123456"
}

Response:
{
  "message": "2FA verified successfully"
}
```

#### Get Recovery Codes
```
GET /api/2fa/recovery-codes
Authorization: Bearer <token>

Response:
[
  {
    "code": "code1",
    "is_used": false
  },
  ...
]
```

#### Use Recovery Code
```
POST /api/2fa/use-recovery-code
Authorization: Bearer <token>
Content-Type: application/json

{
  "code": "recovery_code"
}

Response:
{
  "message": "Recovery code used successfully"
}
```

#### Disable 2FA
```
POST /api/2fa/disable
Authorization: Bearer <token>
Content-Type: application/json

{
  "password": "user_password"
}

Response:
{
  "message": "2FA disabled"
}
```

### OAuth

#### Google OAuth Callback
```
POST /api/oauth/google/callback
Content-Type: application/json

{
  "profile": {
    "id": "google_id",
    "displayName": "User Name",
    "emails": [{"value": "user@gmail.com"}],
    "photos": [{"value": "profile_pic_url"}]
  },
  "accessToken": "google_access_token"
}

Response:
{
  "message": "Login successful",
  "user": { ... },
  "token": "jwt_token"
}
```

#### Get Linked OAuth Accounts
```
GET /api/oauth/linked-accounts
Authorization: Bearer <token>

Response:
[
  {
    "provider": "google",
    "provider_user_id": "google_id",
    "created_at": "2024-01-18T10:00:00Z"
  }
]
```

#### Unlink OAuth Account
```
POST /api/oauth/unlink
Authorization: Bearer <token>
Content-Type: application/json

{
  "provider": "google"
}

Response:
{
  "message": "google account unlinked"
}
```

## Database Schema

### users
- `id` (TEXT, PRIMARY KEY)
- `email` (TEXT, UNIQUE)
- `username` (TEXT, UNIQUE)
- `password_hash` (TEXT)
- `full_name` (TEXT)
- `avatar_url` (TEXT)
- `bio` (TEXT)
- `is_verified` (BOOLEAN)
- `is_2fa_enabled` (BOOLEAN)
- `two_fa_secret` (TEXT)
- `created_at` (DATETIME)
- `updated_at` (DATETIME)

### sessions
- `id` (TEXT, PRIMARY KEY)
- `user_id` (TEXT, FOREIGN KEY)
- `token` (TEXT, UNIQUE)
- `expires_at` (DATETIME)
- `created_at` (DATETIME)

### friends
- `id` (TEXT, PRIMARY KEY)
- `user_id` (TEXT, FOREIGN KEY)
- `friend_id` (TEXT, FOREIGN KEY)
- `status` (TEXT) - 'pending', 'accepted'
- `created_at` (DATETIME)
- `updated_at` (DATETIME)

### oauth_accounts
- `id` (TEXT, PRIMARY KEY)
- `user_id` (TEXT, FOREIGN KEY)
- `provider` (TEXT)
- `provider_user_id` (TEXT, UNIQUE)
- `access_token` (TEXT)
- `refresh_token` (TEXT)
- `created_at` (DATETIME)

### recovery_codes
- `id` (TEXT, PRIMARY KEY)
- `user_id` (TEXT, FOREIGN KEY)
- `code` (TEXT)
- `is_used` (BOOLEAN)
- `created_at` (DATETIME)

## Testing

Run the test suite:

```bash
npm test
```

Tests cover:
- User registration
- Login (success and failure)
- Protected endpoints
- User profile updates
- Friend system operations

## Next Steps for Week 2

1. Integrate real TOTP library (speakeasy) for 2FA
2. Implement email verification
3. Add password reset functionality
4. Integrate with OAuth providers properly
5. Add rate limiting for auth endpoints
6. Implement refresh tokens
7. Add audit logging
8. Prepare for gateway integration

## Security Considerations

- Passwords are hashed with bcryptjs (10 rounds)
- JWT tokens expire after 7 days (configurable)
- Protected routes require valid JWT token
- File uploads limited to 5MB
- Only image files allowed for avatars
- CORS enabled (configure for production)
- Use HTTPS in production
- Update JWT_SECRET in production

## License

ISC
