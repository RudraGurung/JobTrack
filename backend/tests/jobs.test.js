import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import JobApplication from '../src/models/JobApplication.js';

let mongoServer;
let userOne;
let userTwo;
let tokenOne;
let tokenTwo;

async function registerUser(name, email) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'StrongPassword123!',
  });
  return { user: res.body.data.user, token: res.body.data.token };
}

describe('Job Applications API (/api/jobs)', () => {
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

    const first = await registerUser('User One', 'user1@example.com');
    const second = await registerUser('User Two', 'user2@example.com');
    userOne = first.user;
    tokenOne = first.token;
    userTwo = second.user;
    tokenTwo = second.token;
  });

  describe('Authentication enforcement', () => {
    it('returns 401 without a token for all /api/jobs endpoints', async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();

      const checks = [
        request(app).get('/api/jobs'),
        request(app).get('/api/jobs/stats'),
        request(app).post('/api/jobs').send({ company: 'Acme', position: 'Dev' }),
        request(app).get(`/api/jobs/${fakeId}`),
        request(app).patch(`/api/jobs/${fakeId}`).send({ status: 'interview' }),
        request(app).delete(`/api/jobs/${fakeId}`),
      ];

      const responses = await Promise.all(checks);
      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });
  });

  describe('POST /api/jobs (create)', () => {
    it('creates an application for the authenticated user and ignores extra fields', async () => {
      const customId = new mongoose.Types.ObjectId().toString();
      const pastDate = '2025-05-01T00:00:00.000Z';

      const res = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: '  Acme Corp  ',
          position: '  Backend Engineer  ',
          status: 'applied',
          location: '  New York  ',
          jobType: 'full-time',
          source: '  LinkedIn  ',
          appliedDate: pastDate,
          notes: '  Referred by friend  ',
          user: userTwo.id,
          _id: customId,
          createdAt: '2020-01-01T00:00:00.000Z',
          updatedAt: '2020-01-01T00:00:00.000Z',
          extraField: 'should-be-ignored',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.company).toBe('Acme Corp');
      expect(res.body.data.position).toBe('Backend Engineer');
      expect(res.body.data.location).toBe('New York');
      expect(res.body.data.source).toBe('LinkedIn');
      expect(res.body.data.notes).toBe('Referred by friend');
      expect(String(res.body.data.user)).toBe(userOne.id);
      expect(res.body.data._id).not.toBe(customId);
      expect(res.body.data.extraField).toBeUndefined();
      expect(new Date(res.body.data.createdAt).getUTCFullYear()).toBeGreaterThan(2020);
    });

    it('rejects invalid enums, invalid dates, and future appliedDate', async () => {
      const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const badEnum = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: 'Acme',
          position: 'Engineer',
          status: 'hired-magic',
          jobType: 'space-job',
        });
      expect(badEnum.status).toBe(400);
      expect(badEnum.body.error.code).toBe('VALIDATION_ERROR');

      const badDate = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: 'Acme',
          position: 'Engineer',
          appliedDate: 'not-a-date',
        });
      expect(badDate.status).toBe(400);
      expect(badDate.body.error.code).toBe('VALIDATION_ERROR');

      const futureRes = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: 'Acme',
          position: 'Engineer',
          appliedDate: future,
        });
      expect(futureRes.status).toBe(400);
      expect(futureRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET, PATCH, DELETE /api/jobs/:id and ownership isolation', () => {
    it('supports get, partial update, and delete for the owning user', async () => {
      const created = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ company: 'Beta Inc', position: 'Frontend Dev', status: 'saved' });

      const jobId = created.body.data._id;

      const fetched = await request(app)
        .get(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(fetched.status).toBe(200);
      expect(fetched.body.data.company).toBe('Beta Inc');

      const updated = await request(app)
        .patch(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ status: 'interview', notes: 'Technical round scheduled', user: userTwo.id });
      expect(updated.status).toBe(200);
      expect(updated.body.data.status).toBe('interview');
      expect(updated.body.data.notes).toBe('Technical round scheduled');
      expect(updated.body.data.company).toBe('Beta Inc');
      expect(String(updated.body.data.user)).toBe(userOne.id);

      const deleted = await request(app)
        .delete(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(deleted.status).toBe(200);
      expect(deleted.body.data.id).toBe(jobId);

      const afterDelete = await request(app)
        .get(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(afterDelete.status).toBe(404);
      expect(afterDelete.body.error.code).toBe('NOT_FOUND');
    });

    it('returns the exact same 404 for another user record as for a nonexistent record', async () => {
      const created = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ company: 'Secret Corp', position: 'Staff Engineer' });

      const jobId = created.body.data._id;
      const missingId = new mongoose.Types.ObjectId().toString();

      const otherGet = await request(app)
        .get(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenTwo}`);
      const missingGet = await request(app)
        .get(`/api/jobs/${missingId}`)
        .set('Authorization', `Bearer ${tokenTwo}`);
      expect(otherGet.status).toBe(404);
      expect(otherGet.body).toEqual(missingGet.body);

      const otherPatch = await request(app)
        .patch(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenTwo}`)
        .send({ status: 'rejected' });
      const missingPatch = await request(app)
        .patch(`/api/jobs/${missingId}`)
        .set('Authorization', `Bearer ${tokenTwo}`)
        .send({ status: 'rejected' });
      expect(otherPatch.status).toBe(404);
      expect(otherPatch.body).toEqual(missingPatch.body);

      const otherDelete = await request(app)
        .delete(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenTwo}`);
      const missingDelete = await request(app)
        .delete(`/api/jobs/${missingId}`)
        .set('Authorization', `Bearer ${tokenTwo}`);
      expect(otherDelete.status).toBe(404);
      expect(otherDelete.body).toEqual(missingDelete.body);
    });

    it('rejects invalid ObjectIds with 400 and empty updates with 400', async () => {
      const badGet = await request(app)
        .get('/api/jobs/not-a-valid-id')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(badGet.status).toBe(400);
      expect(badGet.body.error.code).toBe('INVALID_ID');

      const created = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ company: 'Acme', position: 'Dev' });

      const emptyPatch = await request(app)
        .patch(`/api/jobs/${created.body.data._id}`)
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ user: userTwo.id, extra: 'ignored' });
      expect(emptyPatch.status).toBe(400);
      expect(emptyPatch.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces create-equivalent validation on PATCH (future date, enums, length limits)', async () => {
      const created = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ company: 'Acme', position: 'Dev' });
      const jobId = created.body.data._id;

      const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const futurePatch = await request(app)
        .patch(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ appliedDate: future });
      expect(futurePatch.status).toBe(400);
      expect(futurePatch.body.error.code).toBe('VALIDATION_ERROR');

      const badEnumPatch = await request(app)
        .patch(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ status: 'bogus', jobType: 'bogus' });
      expect(badEnumPatch.status).toBe(400);
      expect(badEnumPatch.body.error.code).toBe('VALIDATION_ERROR');

      const tooLongPatch = await request(app)
        .patch(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ company: 'x'.repeat(121), notes: 'y'.repeat(5001) });
      expect(tooLongPatch.status).toBe(400);
      expect(tooLongPatch.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/jobs (filter, search, sort, pagination)', () => {
    beforeEach(async () => {
      const seedOne = [
        {
          user: userOne.id,
          company: 'Alpha Systems',
          position: 'C++ Engineer (Core)',
          status: 'applied',
          jobType: 'full-time',
          appliedDate: new Date('2025-01-10'),
        },
        {
          user: userOne.id,
          company: 'Gamma Labs',
          position: 'Frontend Intern',
          status: 'interview',
          jobType: 'internship',
          appliedDate: new Date('2025-03-15'),
        },
        {
          user: userOne.id,
          company: 'Beta Cloud',
          position: 'Node.js Developer',
          status: 'applied',
          jobType: 'remote',
          appliedDate: new Date('2025-02-20'),
        },
      ];

      await JobApplication.insertMany([
        ...seedOne,
        {
          user: userTwo.id,
          company: 'Other User Co',
          position: 'C++ Engineer (Core)',
          status: 'offer',
          jobType: 'full-time',
          appliedDate: new Date('2025-04-01'),
        },
      ]);
    });

    it('filters by status and jobType scoped to current user', async () => {
      const byStatus = await request(app)
        .get('/api/jobs?status=applied')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(byStatus.status).toBe(200);
      expect(byStatus.body.total).toBe(2);
      expect(byStatus.body.data.every((item) => item.status === 'applied')).toBe(true);

      const byType = await request(app)
        .get('/api/jobs?jobType=internship')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(byType.status).toBe(200);
      expect(byType.body.total).toBe(1);
      expect(byType.body.data[0].company).toBe('Gamma Labs');
    });

    it('searches case-insensitively and safely escapes regex special characters', async () => {
      const res = await request(app)
        .get('/api/jobs?search=' + encodeURIComponent('c++ engineer (core)'))
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(1);
      expect(res.body.data[0].company).toBe('Alpha Systems');
    });

    it('sorts with allowlist and paginates with limits', async () => {
      const sorted = await request(app)
        .get('/api/jobs?sort=company')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(sorted.status).toBe(200);
      expect(sorted.body.data.map((d) => d.company)).toEqual([
        'Alpha Systems',
        'Beta Cloud',
        'Gamma Labs',
      ]);

      const page2 = await request(app)
        .get('/api/jobs?sort=company&page=2&limit=2')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(page2.status).toBe(200);
      expect(page2.body.page).toBe(2);
      expect(page2.body.limit).toBe(2);
      expect(page2.body.total).toBe(3);
      expect(page2.body.totalPages).toBe(2);
      expect(page2.body.data).toHaveLength(1);
      expect(page2.body.data[0].company).toBe('Gamma Labs');

      const badSort = await request(app)
        .get('/api/jobs?sort=password')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(badSort.status).toBe(400);

      const badLimit = await request(app)
        .get('/api/jobs?limit=51')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(badLimit.status).toBe(400);

      const badPage = await request(app)
        .get('/api/jobs?page=0')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(badPage.status).toBe(400);

      for (const query of ['page=abc', 'page=0', 'limit=-5', 'limit=1000']) {
        const res = await request(app)
          .get(`/api/jobs?${query}`)
          .set('Authorization', `Bearer ${tokenOne}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects MongoDB operator injection in query params with 400', async () => {
      const statusInjection = await request(app)
        .get('/api/jobs?status[$ne]=applied')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(statusInjection.status).toBe(400);
      expect(statusInjection.body.error.code).toBe('VALIDATION_ERROR');

      const searchInjection = await request(app)
        .get('/api/jobs?search[$regex]=.*')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(searchInjection.status).toBe(400);
      expect(searchInjection.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts every allowlisted sort option', async () => {
      for (const sort of [
        'appliedDate',
        '-appliedDate',
        'createdAt',
        '-createdAt',
        'company',
        '-company',
      ]) {
        const res = await request(app)
          .get(`/api/jobs?sort=${sort}`)
          .set('Authorization', `Bearer ${tokenOne}`);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveLength(3);
      }
    });
  });

  describe('GET /api/jobs/stats', () => {
    it('aggregates counts by status for the current user only', async () => {
      await JobApplication.insertMany([
        { user: userOne.id, company: 'A', position: 'Dev', status: 'applied' },
        { user: userOne.id, company: 'B', position: 'Dev', status: 'applied' },
        { user: userOne.id, company: 'C', position: 'Dev', status: 'interview' },
        { user: userTwo.id, company: 'D', position: 'Dev', status: 'offer' },
      ]);

      const res = await request(app)
        .get('/api/jobs/stats')
        .set('Authorization', `Bearer ${tokenOne}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.total).toBe(3);
      expect(res.body.data.byStatus).toEqual({
        saved: 0,
        applied: 2,
        assessment: 0,
        interview: 1,
        offer: 0,
        rejected: 0,
        withdrawn: 0,
      });
    });
  });
});
