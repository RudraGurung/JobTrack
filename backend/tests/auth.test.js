import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import User from '../src/models/User.js';
import JobApplication from '../src/models/JobApplication.js';
import { createAuthLimiter } from '../src/middleware/rateLimit.js';

let mongoServer;

const VALID_USER = {
  name: 'Alex Morgan',
  email: 'Alex.Morgan@Example.com',
  password: 'StrongPassword123!',
};

describe('Authentication & Database Models', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
    await User.init();
    await JobApplication.init();
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await JobApplication.deleteMany({});
  });

  describe('POST /api/auth/register', () => {
    it('registers a user, hashes the password, omits hash, and issues a valid JWT', async () => {
      const res = await request(app).post('/api/auth/register').send(VALID_USER);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user).toMatchObject({
        name: 'Alex Morgan',
        email: 'alex.morgan@example.com',
      });
      expect(res.body.data.user.password).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain(VALID_USER.password);

      const stored = await User.findOne({ email: 'alex.morgan@example.com' }).select('+password');
      expect(stored).toBeTruthy();
      expect(stored.password).not.toBe(VALID_USER.password);
      expect(await bcrypt.compare(VALID_USER.password, stored.password)).toBe(true);

      const decoded = jwt.verify(res.body.data.token, env.jwtSecret, { algorithms: ['HS256'] });
      expect(decoded.sub).toBe(String(stored._id));
    });

    it('ignores extra fields such as role and _id and trims/lowercases email on register', async () => {
      const customId = '507f1f77bcf86cd799439011';
      const res = await request(app).post('/api/auth/register').send({
        name: '  Taylor Lee  ',
        email: '  Taylor.Lee@Example.COM  ',
        password: VALID_USER.password,
        role: 'admin',
        _id: customId,
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.email).toBe('taylor.lee@example.com');
      expect(res.body.data.user.name).toBe('Taylor Lee');
      expect(res.body.data.user.id).not.toBe(customId);
      expect(res.body.data.user.role).toBeUndefined();
      expect(Object.keys(res.body.data.user).sort()).toEqual([
        'createdAt',
        'email',
        'id',
        'name',
        'updatedAt',
      ]);
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[ab]\$/);

      const rawDoc = await User.collection.findOne({ email: 'taylor.lee@example.com' });
      expect(rawDoc).toBeTruthy();
      expect(String(rawDoc._id)).not.toBe(customId);
      expect(rawDoc.role).toBeUndefined();
    });

    it('enforces 8-character minimum and 72-byte bcrypt maximum password length', async () => {
      const exactly72 = 'a'.repeat(72);
      const tooLong73 = 'a'.repeat(73);
      const multiByteOver72 = 'é'.repeat(37); // 74 UTF-8 bytes

      const okRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Seventy Two', email: 'max@example.com', password: exactly72 });
      expect(okRes.status).toBe(201);

      const fail73 = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Too Long', email: 'long@example.com', password: tooLong73 });
      expect(fail73.status).toBe(400);
      expect(fail73.body.error.code).toBe('VALIDATION_ERROR');

      const failBytes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Too Many Bytes', email: 'bytes@example.com', password: multiByteOver72 });
      expect(failBytes.status).toBe(400);
      expect(failBytes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects duplicate email registration case-insensitively with 409', async () => {
      const first = await request(app).post('/api/auth/register').send(VALID_USER);
      expect(first.status).toBe(201);

      const duplicate = await request(app)
        .post('/api/auth/register')
        .send({ ...VALID_USER, email: 'alex.morgan@example.com' });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.success).toBe(false);
      expect(duplicate.body.error.code).toBe('DUPLICATE_KEY');
    });

    it('rejects invalid registration input with structured 400 details', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      const fields = res.body.error.details.map((d) => d.field);
      expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(VALID_USER);
    });

    it('logs in with valid credentials and returns JWT without password hash', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: '  ALEX.MORGAN@example.com  ',
        password: VALID_USER.password,
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.email).toBe('alex.morgan@example.com');
      expect(res.body.data.user.password).toBeUndefined();
      expect(Object.keys(res.body.data.user).sort()).toEqual([
        'createdAt',
        'email',
        'id',
        'name',
        'updatedAt',
      ]);
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[ab]\$/);
    });

    it('rejects passwords exceeding 72 bytes on login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alex.morgan@example.com', password: 'a'.repeat(73) });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns identical generic error for wrong email and wrong password', async () => {
      const wrongEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: VALID_USER.password,
      });

      const wrongPassword = await request(app).post('/api/auth/login').send({
        email: 'alex.morgan@example.com',
        password: 'WrongPassword999!',
      });

      expect(wrongEmail.status).toBe(401);
      expect(wrongPassword.status).toBe(401);
      expect(wrongEmail.body).toEqual(wrongPassword.body);
      expect(wrongEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('validates login payload shape and returns 400 on missing fields', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: 'bad' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/auth/me (protected route)', () => {
    it('returns the authenticated user without password hash when given a valid token', async () => {
      const reg = await request(app).post('/api/auth/register').send(VALID_USER);
      const token = reg.body.data.token;

      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('alex.morgan@example.com');
      expect(res.body.data.user.password).toBeUndefined();
      expect(Object.keys(res.body.data.user).sort()).toEqual([
        'createdAt',
        'email',
        'id',
        'name',
        'updatedAt',
      ]);
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[ab]\$/);
    });

    it('rejects requests without a token or with malformed Authorization header', async () => {
      const noToken = await request(app).get('/api/auth/me');
      expect(noToken.status).toBe(401);
      expect(noToken.body.error.code).toBe('UNAUTHORIZED');

      const malformed = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Token something');
      expect(malformed.status).toBe(401);
      expect(malformed.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects invalid, expired, and deleted-user tokens with 401', async () => {
      const invalid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.valid.jwt');
      expect(invalid.status).toBe(401);
      expect(invalid.body.error.code).toBe('INVALID_TOKEN');

      const reg = await request(app).post('/api/auth/register').send(VALID_USER);
      const userId = reg.body.data.user.id;

      const expiredToken = jwt.sign({ sub: userId }, env.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: '-1s',
      });
      const expired = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expired.status).toBe(401);
      expect(expired.body.error.code).toBe('TOKEN_EXPIRED');

      await User.findByIdAndDelete(userId);
      const deletedUser = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.data.token}`);
      expect(deletedUser.status).toBe(401);
      expect(deletedUser.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Rate limiting on auth routes', () => {
    it('returns 429 JSON error when limit is exceeded', async () => {
      const limitedApp = express();
      limitedApp.post('/limited', createAuthLimiter({ windowMs: 60000, limit: 2 }), (_req, res) =>
        res.status(200).json({ success: true })
      );

      expect((await request(limitedApp).post('/limited')).status).toBe(200);
      expect((await request(limitedApp).post('/limited')).status).toBe(200);
      const blocked = await request(limitedApp).post('/limited');
      expect(blocked.status).toBe(429);
      expect(blocked.body.success).toBe(false);
      expect(blocked.body.error.code).toBe('RATE_LIMITED');
    });
  });

  describe('JobApplication schema', () => {
    it('validates enum values, links to User, and defines user/status indexes without legacy background option', async () => {
      const user = await User.create(VALID_USER);
      const appDoc = await JobApplication.create({
        user: user._id,
        company: 'Acme Corp',
        position: 'Full Stack Developer',
        status: 'applied',
        location: 'Remote',
        jobType: 'full-time',
        source: 'LinkedIn',
        notes: 'Initial application sent.',
      });

      expect(String(appDoc.user)).toBe(String(user._id));
      expect(appDoc.status).toBe('applied');
      expect(appDoc.createdAt).toBeTruthy();

      await expect(
        JobApplication.create({
          user: user._id,
          company: 'Acme Corp',
          position: 'Engineer',
          status: 'invalid-status',
        })
      ).rejects.toThrow();

      const indexes = JobApplication.schema.indexes();
      expect(indexes.some(([fields]) => fields.user === 1 && fields.status === 1)).toBe(true);
      expect(indexes.every(([, options]) => options?.background === undefined)).toBe(true);
    });
  });
});
