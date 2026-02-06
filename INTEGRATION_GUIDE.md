# Auth Service - Integration Guide for Gateway (Developer 4)

## Overview
This auth service provides user authentication and management for the ft_transcendence project. It's ready to integrate with your microservices architecture and gateway.

## Service Information
- **Port**: 3000 (configurable via .env)
- **Database**: PostgreSQL
- **Authentication**: JWT (7-day expiration by default)
- **Rate Limiting**: Enabled on auth endpoints

---

## 🔌 Endpoints for Gateway Integration

### 1. Health Check
**Purpose**: Check if the auth service is running

```
GET /health
```

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2026-01-25T12:00:00.000Z"
}
```

---

### 2. Token Verification (For Other Services)
**Purpose**: Other services (Diary, WebSockets) can verify if a JWT token is valid

```
POST /api/auth/verify
Content-Type: application/json

{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Success Response (200):**
```json
{
  "valid": true,
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "username": "johndoe",
    "full_name": "John Doe",
    "avatar_url": "/avatars/default.png"
  }
}
```

**Error Response (401):**
```json
{
  "valid": false,
  "error": "Invalid or expired token"
}
```

**Use Case:**
- Diary service receives a request with JWT token
- Diary calls `POST /api/auth/verify` with the token
- Auth service validates and returns user info
- Diary can now serve user's diary entries

---

### 3. Get User by ID (For Other Services)
**Purpose**: Fetch user information by user ID

```
GET /api/auth/user/:id
```

**Example:**
```
GET /api/auth/user/550e8400-e29b-41d4-a716-446655440000
```

**Success Response (200):**
```json
{
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "username": "johndoe",
    "full_name": "John Doe",
    "avatar_url": "/avatars/default.png",
    "bio": "Hello world!",
    "created_at": "2026-01-18T10:00:00.000Z"
  }
}
```

**Error Response (404):**
```json
{
  "error": "User not found"
}
```

---

## 📋 User-Facing Endpoints (Frontend Routes)

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login (returns JWT token)
- `GET /api/auth/me` - Get current user (protected)
- `POST /api/auth/logout` - Logout (protected)
- `POST /api/auth/verify-2fa-login` - Verify 2FA code during login

### Password Management
- `POST /api/password/forgot-password` - Request password reset
- `POST /api/password/reset-password` - Reset password with token
- `POST /api/password/change-password` - Change password (protected)

### User Profile
- `PATCH /api/users/profile` - Update profile (protected)
- `POST /api/users/avatar` - Upload avatar (protected)

### Friends
- `POST /api/users/friends/add` - Add friend (protected)
- `GET /api/users/friends` - List friends (protected)
- `POST /api/users/friends/accept` - Accept friend request (protected)
- `DELETE /api/users/friends/:friend_id` - Remove friend (protected)

### Two-Factor Authentication
- `POST /api/2fa/enable` - Enable 2FA (protected)
- `POST /api/2fa/disable` - Disable 2FA (protected)
- `POST /api/2fa/verify` - Verify OTP code (protected)
- `GET /api/2fa/recovery-codes` - Get recovery codes (protected)

### OAuth
- `POST /api/oauth/google/callback` - Google OAuth callback
- `GET /api/oauth/linked-accounts` - Get linked accounts (protected)

### Audit Logs
- `GET /api/audit/logs` - Get user's audit logs (protected)

---

## 🔐 Security Features

### Rate Limiting
- **Register endpoint**: 5 requests per 15 minutes per IP
- **Login endpoint**: 10 requests per 15 minutes per IP
- **General endpoints**: 100 requests per 15 minutes per IP

### Password Security
- Minimum 6 characters
- Bcrypt hashing with 10 rounds
- Salted hashes

### JWT Tokens
- 7-day expiration (configurable)
- Signed with JWT_SECRET
- Contains user ID only

### Headers
- Helmet security headers enabled
- CORS enabled
- XSS protection
- NoSQL injection protection

---

## 🌐 CORS Configuration
Currently allows all origins. For production, update in `middleware/security.js`:

```javascript
app.use(cors({
  origin: ['http://localhost:3000', 'https://yourdomain.com'],
  credentials: true
}));
```

---

## 🔧 Environment Variables (from .env)

Required variables:
```env
PORT=3000
JWT_SECRET=your_secret_key
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=password
PGDATABASE=auth_db
```

See `.env.example` for full list.

---

## 📦 Docker Integration

The service is ready for Docker. For your `docker-compose.yml`:

```yaml
services:
  auth-service:
    build: ./auth-service
    ports:
      - "3001:3000"
    environment:
      - PORT=3000
      - JWT_SECRET=${JWT_SECRET}
      - PGHOST=postgres
      - PGPORT=5432
      - PGUSER=${PGUSER}
      - PGPASSWORD=${PGPASSWORD}
      - PGDATABASE=auth_db
    depends_on:
      - postgres
    networks:
      - app-network

  postgres:
    image: postgres:15
    environment:
      - POSTGRES_USER=${PGUSER}
      - POSTGRES_PASSWORD=${PGPASSWORD}
      - POSTGRES_DB=auth_db
    volumes:
      - postgres-data:/var/lib/postgresql/data
    networks:
      - app-network
```

---

## 🔌 Gateway Routing Suggestions

For your API Gateway, route requests like this:

```
/api/auth/*        → auth-service:3000
/api/users/*       → auth-service:3000
/api/2fa/*         → auth-service:3000
/api/oauth/*       → auth-service:3000
/api/password/*    → auth-service:3000
/api/diary/*       → diary-service:3002
/ws                → websocket-service:3003
```

---

## 🧪 Testing the Integration

### 1. Test Health Check
```bash
curl http://localhost:3000/health
```

### 2. Register a User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "username": "testuser",
    "password": "password123",
    "full_name": "Test User"
  }'
```

### 3. Verify Token (Internal)
```bash
curl -X POST http://localhost:3000/api/auth/verify \
  -H "Content-Type: application/json" \
  -d '{
    "token": "YOUR_JWT_TOKEN_HERE"
  }'
```

### 4. Get User by ID (Internal)
```bash
curl http://localhost:3000/api/auth/user/550e8400-e29b-41d4-a716-446655440000
```

---

## 📊 Database Schema

### Users Table
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(255),
  avatar_url TEXT,
  bio TEXT,
  is_2fa_enabled BOOLEAN DEFAULT FALSE,
  two_fa_secret TEXT,
  password_reset_token TEXT,
  password_reset_expires TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

See `scripts/initDb.js` for complete schema.

---

## 🚨 Error Response Format

All errors follow this format:

```json
{
  "error": "Error message here"
}
```

Common HTTP status codes:
- `400` - Bad request (missing fields, validation errors)
- `401` - Unauthorized (invalid credentials, expired token)
- `404` - Not found (user doesn't exist)
- `409` - Conflict (email/username already exists)
- `429` - Too many requests (rate limit exceeded)
- `500` - Server error (database or internal errors)

---

## 📞 Contact

**Developer 2** - Auth & User Management
- Responsible for all authentication and user management features
- Available for integration questions

---

## ✅ Integration Checklist

For Developer 4 (Gateway/Microservices):

- [ ] Add auth-service to docker-compose.yml
- [ ] Configure PostgreSQL connection
- [ ] Set up JWT_SECRET in HashiCorp Vault
- [ ] Route `/api/auth/*` and `/api/users/*` to auth service
- [ ] Configure CORS for cross-service communication
- [ ] Test health check endpoint
- [ ] Test token verification for Diary service
- [ ] Test token verification for WebSocket service
- [ ] Configure WAF/ModSecurity rules for auth endpoints
- [ ] Set up monitoring for auth service

---

## 🔄 Service-to-Service Flow Example

**Scenario: User opens their diary**

1. **User → Frontend**: User clicks "My Diary"
2. **Frontend → Gateway**: `GET /api/diary/entries` with JWT in header
3. **Gateway → Auth Service**: `POST /api/auth/verify` with token
4. **Auth Service → Gateway**: Returns `{ valid: true, user: {...} }`
5. **Gateway → Diary Service**: Forward request with user info
6. **Diary Service → Gateway → Frontend**: Return diary entries

This keeps auth centralized and secure!

---

Last Updated: January 25, 2026
