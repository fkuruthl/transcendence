# Quick Start Guide

## Setup (5 minutes)

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database
```bash
npm run db:init
```

### 3. Start Server
```bash
npm run dev
```

Server will run on `http://localhost:3000`

## Testing with cURL or Postman

### 1. Register User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@example.com",
    "username": "demouser",
    "password": "password123",
    "full_name": "Demo User"
  }'
```

**Response:**
```json
{
  "message": "User registered successfully",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "demo@example.com",
    "username": "demouser",
    "full_name": "Demo User"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Save the token for next requests!**

### 2. Get Current User (Protected)
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### 3. Update Profile
```bash
curl -X PATCH http://localhost:3000/api/users/profile \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "full_name": "Updated Name",
    "bio": "This is my bio"
  }'
```

### 4. Add Friend
First register another user to get their ID, then:
```bash
curl -X POST http://localhost:3000/api/users/friends/add \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "friend_id": "FRIEND_UUID_HERE"
  }'
```

### 5. Get Friends List
```bash
curl -X GET http://localhost:3000/api/users/friends?status=pending \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### 6. Upload Avatar
```bash
curl -X POST http://localhost:3000/api/users/avatar \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -F "avatar=@/path/to/image.jpg"
```

### 7. Enable 2FA
```bash
curl -X POST http://localhost:3000/api/2fa/enable \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

**Response includes recovery codes - save them!**

### 8. Health Check
```bash
curl http://localhost:3000/health
```

## File Structure Explained

- **config/database.js** - PostgreSQL connection setup
- **scripts/initDb.js** - Creates tables on first run
- **controllers/** - Business logic for each feature
- **routes/** - API endpoint definitions
- **middleware/authMiddleware.js** - JWT verification
- **utils/auth.js** - Helper functions (hash, token, etc.)
- **tests/** - Jest tests

## Key Files to Know

1. **User Registration/Login** → `controllers/authController.js`
2. **Profile & Friends** → `controllers/userController.js`
3. **2FA Logic** → `controllers/twoFAController.js`
4. **OAuth** → `controllers/oauthController.js`

## Common Issues

### "Cannot find module 'pg'"
```bash
npm install
```

### Database connection error
- Make sure PostgreSQL is running
- Verify connection settings in .env
- Restart: `npm run dev`

### Port 3000 already in use
Change in `.env`:
```
PORT=3001
```

### JWT token expired
- Tokens expire after 7 days
- User needs to login again
- Change in `.env`: `JWT_EXPIRE=14d`

## Next: Week 2 Features

After Week 1 is working, add:

1. **Email Verification** - Send verification links
2. **Password Reset** - Forgot password flow
3. **Real TOTP** - Install `speakeasy` for better 2FA
4. **Email Service** - SendGrid/Nodemailer for emails
5. **Rate Limiting** - Prevent brute force attacks
6. **Refresh Tokens** - Better token management

## Database Backup

PostgreSQL is hosted on the server. Backup is handled by database administration.

For local development backups:
```bash
pg_dump auth_db > backup.sql
```

To restore:
```bash
cp data/auth.db.backup data/auth.db
```

## Running Tests

```bash
npm test
```

Tests verify:
- Register/login works
- Protected endpoints require token
- Friend system works
- Profile updates work

Happy coding! 🚀
