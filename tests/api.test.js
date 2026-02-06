const request = require('supertest');
const app = require('../server');
const db = require('../config/database');

describe('Auth Endpoints', () => {
  const timestamp = Date.now();
  const testEmail = `test${timestamp}@example.com`;
  const testUsername = `testuser${timestamp}`;

  afterAll((done) => {
    db.close(done);
  });

  test('POST /api/auth/register - Register a new user', async () => {
    const response = await request(app).post('/api/auth/register').send({
      email: testEmail,
      username: testUsername,
      password: 'password123',
      full_name: 'Test User',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe(testEmail);
    expect(response.body.token).toBeDefined();
  });

  test('POST /api/auth/login - Login with correct credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'password123',
    });

    expect(response.status).toBe(200);
    expect(response.body.token).toBeDefined();
  });

  test('POST /api/auth/login - Login with wrong password', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'wrongpassword',
    });

    expect(response.status).toBe(401);
  });

  test('GET /api/auth/me - Get current user (protected)', async () => {
    // First, register and login
    const loginResponse = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'password123',
    });

    const token = loginResponse.body.token;

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.email).toBe(testEmail);
  });

  test('GET /api/auth/me - Without token should fail', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
  });
});

describe('User Endpoints', () => {
  let token;
  let userId;
  const timestamp = Date.now();
  const userEmail = `usertest${timestamp}@example.com`;
  const username = `usertestuser${timestamp}`;

  beforeAll(async () => {
    // Register and login for protected route tests
    const registerResponse = await request(app).post('/api/auth/register').send({
      email: userEmail,
      username: username,
      password: 'password123',
    });

    if (!registerResponse.body.user) {
      console.error('Registration failed:', registerResponse.body);
      throw new Error(`Registration failed with status ${registerResponse.status}`);
    }

    userId = registerResponse.body.user.id;

    const loginResponse = await request(app).post('/api/auth/login').send({
      email: userEmail,
      password: 'password123',
    });

    token = loginResponse.body.token;
  });

  test('PATCH /api/users/profile - Update user profile', async () => {
    const response = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        full_name: 'Updated Name',
        bio: 'This is my bio',
      });

    expect(response.status).toBe(200);
    expect(response.body.user.bio).toBe('This is my bio');
  });

  test('POST /api/users/friends/add - Add friend', async () => {
    // Create another user to add as friend
    const timestamp = Date.now();
    const friendResponse = await request(app).post('/api/auth/register').send({
      email: `friend${timestamp}@example.com`,
      username: `frienduser${timestamp}`,
      password: 'password123',
    });

    const friendId = friendResponse.body.user.id;

    const response = await request(app)
      .post('/api/users/friends/add')
      .set('Authorization', `Bearer ${token}`)
      .send({
        friend_id: friendId,
      });

    expect(response.status).toBe(201);
  });

  test('GET /api/users/friends - Get friends list', async () => {
    const response = await request(app)
      .get('/api/users/friends')
      .set('Authorization', `Bearer ${token}`)
      .query({ status: 'pending' });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });
});

describe('Health Check', () => {
  test('GET /health - Health check endpoint', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('OK');
  });
});
