import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { validateEnv } from '../src/config/env.js';

let mongoServer;

describe('JobTrack API Foundation', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('GET /api/health returns 200 with connected database status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('jobtrack-api');
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.state).toBe('connected');
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
    expect(res.body.data.timestamp).toBeTruthy();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('allows configured CORS origin and rejects unknown origins', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');

    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious.example.com');

    expect(blocked.status).toBe(403);
    expect(blocked.body.success).toBe(false);
    expect(blocked.body.error.code).toBe('CORS_FORBIDDEN');
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('validates environment variables properly', () => {
    const validJwtSecret = 'a'.repeat(32);

    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        PORT: 'not-a-number',
        CLIENT_URL: 'http://localhost:5173',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/jobtrack',
        JWT_SECRET: validJwtSecret,
      })
    ).toThrow(/PORT must be an integer/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        PORT: '5000',
        CLIENT_URL: 'http://localhost:5173',
        MONGODB_URI: '',
        JWT_SECRET: validJwtSecret,
      })
    ).toThrow(/MONGODB_URI is required/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        PORT: '5000',
        CLIENT_URL: 'http://localhost:5173',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/jobtrack',
        JWT_SECRET: 'too-short',
      })
    ).toThrow(/JWT_SECRET is required and must be at least 32 characters/);

    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        PORT: '5000',
        CLIENT_URL: 'http://localhost:5173',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/jobtrack',
        JWT_SECRET: '',
      })
    ).toThrow(/JWT_SECRET is required and must be at least 32 characters/);

    const valid = validateEnv({
      NODE_ENV: 'development',
      PORT: '5000',
      CLIENT_URL: 'http://localhost:5173',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/jobtrack',
      JWT_SECRET: validJwtSecret,
    });
    expect(valid.port).toBe(5000);
    expect(valid.allowedOrigins).toEqual(['http://localhost:5173']);
    expect(valid.jwtExpiresIn).toBe('7d');
  });
});
