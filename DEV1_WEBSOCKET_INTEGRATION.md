# Developer 1 - WebSocket Integration Guide

## Overview
This guide helps you integrate your WebSocket/Real-Time features with the existing authentication system.

---

## 🔗 Integration Points

### 1. Authentication (Day 3-4)

#### Verify User Tokens
Import the authentication utility:

```javascript
const { verifyToken } = require('./utils/auth');
```

**WebSocket Connection Handler:**
```javascript
const WebSocket = require('ws');
const { verifyToken } = require('./utils/auth');
const db = require('./config/database');

const wss = new WebSocket.Server({ port: 8080 });

wss.on('connection', async (ws, req) => {
  // Extract token from query string: ws://localhost:8080?token=xxx
  const url = new URL(req.url, 'http://localhost');
  const token = url.searchParams.get('token');
  
  if (!token) {
    ws.close(4001, 'Authentication required');
    return;
  }
  
  // Verify JWT token
  const decoded = verifyToken(token);
  if (!decoded) {
    ws.close(4001, 'Invalid or expired token');
    return;
  }
  
  // Attach user ID to connection
  ws.userId = decoded.userId;
  
  // Fetch user details from database
  const user = await db.get(
    'SELECT id, email, username, full_name FROM users WHERE id = $1',
    [decoded.userId]
  );
  
  if (!user) {
    ws.close(4001, 'User not found');
    return;
  }
  
  ws.userData = user;
  console.log(`User ${user.username} connected`);
  
  // Continue with your WebSocket logic...
});
```

---

### 2. Database Operations (Day 4-5)

#### Available Database Methods
Import the database module:

```javascript
const db = require('./config/database');
```

**Three main methods:**

1. **`db.get(query, params)`** - Fetch single row
2. **`db.all(query, params)`** - Fetch multiple rows
3. **`db.run(query, params)`** - INSERT/UPDATE/DELETE operations

#### Example: Track Online Status

**Update user status on connect:**
```javascript
// Mark user as online
await db.run(
  'UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = $1',
  [ws.userId]
);
```

**Get all online users:**
```javascript
// Get users active in last 5 minutes
const onlineUsers = await db.all(
  `SELECT id, username, full_name 
   FROM users 
   WHERE last_seen > NOW() - INTERVAL '5 minutes'
   ORDER BY username`,
  []
);

// Broadcast to all connected clients
broadcast({
  type: 'online_users',
  users: onlineUsers
});
```

**On disconnect:**
```javascript
ws.on('close', async () => {
  if (ws.userId) {
    await db.run(
      'UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = $1',
      [ws.userId]
    );
    
    console.log(`User ${ws.userId} disconnected`);
  }
});
```

---

### 3. Collaboration Features (Day 5)

#### Store Collaboration State in Database

**Option A: In-Memory (Simple)**
```javascript
// Track connected users in memory
const connectedUsers = new Map(); // userId -> WebSocket

wss.on('connection', (ws, req) => {
  // ... authentication code ...
  
  connectedUsers.set(ws.userId, ws);
  
  // Notify others
  broadcast({
    type: 'user_online',
    userId: ws.userId,
    username: ws.userData.username
  });
  
  ws.on('close', () => {
    connectedUsers.delete(ws.userId);
    broadcast({
      type: 'user_offline',
      userId: ws.userId
    });
  });
});

function broadcast(message) {
  const data = JSON.stringify(message);
  connectedUsers.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}
```

**Option B: Database-Backed (Persistent)**
```javascript
// Store collaboration sessions
await db.run(
  `INSERT INTO collaboration_sessions (id, user_id, resource_id, resource_type, joined_at)
   VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)`,
  [sessionId, userId, documentId, 'document']
);

// Get users in same session
const collaborators = await db.all(
  `SELECT u.id, u.username, u.full_name, cs.joined_at
   FROM collaboration_sessions cs
   JOIN users u ON cs.user_id = u.id
   WHERE cs.resource_id = $1 AND cs.resource_type = $2`,
  [documentId, 'document']
);
```

---

### 4. Event Structure (Day 1)

**Recommended Message Format:**
```javascript
// Client -> Server
{
  "type": "online",
  "userId": "user-123"
}

{
  "type": "collab_update",
  "resourceId": "doc-456",
  "action": "cursor_move",
  "data": { "x": 100, "y": 200 }
}

// Server -> Client
{
  "type": "user_online",
  "userId": "user-789",
  "username": "john_doe",
  "timestamp": "2026-02-06T10:30:00Z"
}

{
  "type": "presence_update",
  "onlineCount": 42,
  "users": [...]
}
```

---

### 5. Error Handling (Day 10)

```javascript
ws.on('error', (error) => {
  console.error(`WebSocket error for user ${ws.userId}:`, error);
});

ws.on('message', async (data) => {
  try {
    const message = JSON.parse(data);
    
    // Validate message structure
    if (!message.type) {
      ws.send(JSON.stringify({ error: 'Invalid message format' }));
      return;
    }
    
    // Handle different message types
    switch (message.type) {
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong' }));
        break;
        
      case 'collab_update':
        await handleCollabUpdate(ws, message);
        break;
        
      default:
        ws.send(JSON.stringify({ error: 'Unknown message type' }));
    }
    
  } catch (error) {
    console.error('Message processing error:', error);
    ws.send(JSON.stringify({ error: 'Server error' }));
  }
});
```

---

### 6. Heartbeat/Ping-Pong (Day 8)

```javascript
const HEARTBEAT_INTERVAL = 30000; // 30 seconds
const HEARTBEAT_TIMEOUT = 35000;  // 35 seconds

wss.on('connection', (ws, req) => {
  // ... authentication ...
  
  ws.isAlive = true;
  
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
      }
    } catch (error) {
      console.error('Parse error:', error);
    }
  });
});

// Heartbeat checker
const heartbeatInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      console.log(`Terminating inactive connection: ${ws.userId}`);
      return ws.terminate();
    }
    
    ws.isAlive = false;
    ws.ping();
  });
}, HEARTBEAT_INTERVAL);

wss.on('close', () => {
  clearInterval(heartbeatInterval);
});
```

---

## 📦 Complete Integration Example

### WebSocket Server (`websocket-server.js`)

```javascript
const WebSocket = require('ws');
const { verifyToken } = require('./utils/auth');
const db = require('./config/database');

class WebSocketServer {
  constructor(port = 8080) {
    this.wss = new WebSocket.Server({ port });
    this.connectedUsers = new Map();
    this.init();
  }

  init() {
    console.log(`WebSocket server running on port ${this.wss.options.port}`);
    
    this.wss.on('connection', async (ws, req) => {
      await this.handleConnection(ws, req);
    });
    
    this.startHeartbeat();
  }

  async handleConnection(ws, req) {
    // Authenticate
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');
    
    if (!token) {
      ws.close(4001, 'Authentication required');
      return;
    }
    
    const decoded = verifyToken(token);
    if (!decoded) {
      ws.close(4001, 'Invalid token');
      return;
    }
    
    // Fetch user
    const user = await db.get(
      'SELECT id, username, email, full_name FROM users WHERE id = $1',
      [decoded.userId]
    );
    
    if (!user) {
      ws.close(4001, 'User not found');
      return;
    }
    
    // Setup connection
    ws.userId = user.id;
    ws.userData = user;
    ws.isAlive = true;
    
    this.connectedUsers.set(user.id, ws);
    
    // Update database
    await db.run(
      'UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );
    
    console.log(`✅ ${user.username} connected`);
    
    // Notify others
    this.broadcast({
      type: 'user_online',
      userId: user.id,
      username: user.username
    }, ws.userId);
    
    // Send current online users to new connection
    const onlineUsers = Array.from(this.connectedUsers.values()).map(client => ({
      userId: client.userId,
      username: client.userData.username
    }));
    
    ws.send(JSON.stringify({
      type: 'online_users',
      users: onlineUsers
    }));
    
    // Setup event handlers
    ws.on('message', (data) => this.handleMessage(ws, data));
    ws.on('close', () => this.handleDisconnect(ws));
    ws.on('error', (error) => this.handleError(ws, error));
    ws.on('pong', () => { ws.isAlive = true; });
  }

  handleMessage(ws, data) {
    try {
      const message = JSON.parse(data);
      
      switch (message.type) {
        case 'ping':
          ws.send(JSON.stringify({ type: 'pong' }));
          break;
          
        case 'collab_update':
          this.broadcast({
            type: 'collab_update',
            userId: ws.userId,
            username: ws.userData.username,
            data: message.data
          }, ws.userId);
          break;
          
        default:
          ws.send(JSON.stringify({ error: 'Unknown message type' }));
      }
    } catch (error) {
      console.error('Message error:', error);
      ws.send(JSON.stringify({ error: 'Invalid message' }));
    }
  }

  async handleDisconnect(ws) {
    if (ws.userId) {
      this.connectedUsers.delete(ws.userId);
      
      await db.run(
        'UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = $1',
        [ws.userId]
      );
      
      console.log(`❌ ${ws.userData.username} disconnected`);
      
      this.broadcast({
        type: 'user_offline',
        userId: ws.userId
      });
    }
  }

  handleError(ws, error) {
    console.error(`WebSocket error (${ws.userId}):`, error);
  }

  broadcast(message, excludeUserId = null) {
    const data = JSON.stringify(message);
    
    this.connectedUsers.forEach((client, userId) => {
      if (userId !== excludeUserId && client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  startHeartbeat() {
    setInterval(() => {
      this.connectedUsers.forEach((ws, userId) => {
        if (ws.isAlive === false) {
          console.log(`Terminating inactive: ${userId}`);
          ws.terminate();
          this.connectedUsers.delete(userId);
          return;
        }
        
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);
  }
}

// Start server
const wsServer = new WebSocketServer(process.env.WS_PORT || 8080);

module.exports = wsServer;
```

---

## 🔌 Frontend Client Example

```javascript
class WebSocketClient {
  constructor(url, token) {
    this.url = `${url}?token=${token}`;
    this.ws = null;
    this.reconnectInterval = 5000;
    this.connect();
  }

  connect() {
    this.ws = new WebSocket(this.url);
    
    this.ws.onopen = () => {
      console.log('Connected to WebSocket');
      this.startPing();
    };
    
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };
    
    this.ws.onclose = () => {
      console.log('Disconnected, reconnecting...');
      setTimeout(() => this.connect(), this.reconnectInterval);
    };
    
    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  handleMessage(message) {
    switch (message.type) {
      case 'online_users':
        console.log('Online users:', message.users);
        // Update UI
        break;
        
      case 'user_online':
        console.log(`${message.username} is now online`);
        break;
        
      case 'user_offline':
        console.log(`User ${message.userId} went offline`);
        break;
        
      case 'collab_update':
        console.log('Collaboration update:', message.data);
        break;
    }
  }

  send(type, data) {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, data }));
    }
  }

  startPing() {
    setInterval(() => {
      this.send('ping');
    }, 25000);
  }
}

// Usage
const token = localStorage.getItem('authToken');
const wsClient = new WebSocketClient('ws://localhost:8080', token);
```

---

## 🤝 Integration with Dev 4 (REST API)

### Shared State Access

**Option 1: Export online users function**
```javascript
// In websocket-server.js
function getOnlineUsers() {
  return Array.from(wsServer.connectedUsers.values()).map(ws => ({
    userId: ws.userId,
    username: ws.userData.username,
    connectedAt: ws.connectedAt
  }));
}

module.exports = { wsServer, getOnlineUsers };
```

**Option 2: Redis for shared state** (Recommended for production)
```javascript
const redis = require('redis');
const redisClient = redis.createClient();

// On user connect
await redisClient.set(`user:${userId}:online`, '1', 'EX', 300); // 5 min TTL

// On user disconnect
await redisClient.del(`user:${userId}:online`);

// Dev 4 can query this from REST API
```

---

## 📋 Environment Variables

Add to your `.env` file:
```env
# WebSocket Configuration
WS_PORT=8080
WS_HEARTBEAT_INTERVAL=30000
WS_RECONNECT_TIMEOUT=5000

# Reuse existing
JWT_SECRET=your-secret-key
PGHOST=localhost
PGPORT=5432
PGDATABASE=auth_db
```

---

## ✅ Integration Checklist

- [ ] Day 1-2: Set up standalone WS server with ws/socket.io
- [ ] Day 3: Import `verifyToken` from `utils/auth.js`
- [ ] Day 3: Implement token-based authentication
- [ ] Day 4: Import `db` from `config/database.js`
- [ ] Day 4: Implement online/offline tracking with `db.run()`
- [ ] Day 5: Build collaboration feature (shared cursor/view)
- [ ] Day 6: Create frontend WS client with token
- [ ] Day 7: Add reconnection logic
- [ ] Day 8: Implement heartbeat/ping-pong
- [ ] Day 9: Document shared state for Dev 4 integration
- [ ] Day 10: Add comprehensive error handling

---

## 🆘 Need Help?

**Database Issues:**
- Check [config/database.js](config/database.js) - use `db.get()`, `db.all()`, `db.run()`
- PostgreSQL uses `$1`, `$2` for parameters (not `?`)

**Auth Issues:**
- Check [utils/auth.js](utils/auth.js) - use `verifyToken(token)`
- Token format: `Bearer <jwt_token>`

**Testing:**
- Use a WebSocket client like Postman or wscat
- Example: `wscat -c "ws://localhost:8080?token=YOUR_JWT_TOKEN"`

---

## 📚 Additional Resources

- WebSocket API: https://developer.mozilla.org/en-US/docs/Web/API/WebSocket
- ws library: https://github.com/websockets/ws
- Socket.io: https://socket.io/docs/v4/

Good luck! 🚀
