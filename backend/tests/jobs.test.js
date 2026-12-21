import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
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

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Authentication enforcement', () => {
    it('returns 401 without a token for all /api/jobs endpoints', async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();

      const checks = [
        request(app).get('/api/jobs'),
        request(app).get('/api/jobs/stats'),
        request(app).get('/api/jobs/upcoming'),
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

    it('allows appliedDate up to 14 hours in the future (timezone tolerance) and rejects +15h', async () => {
      const plus13h = new Date(Date.now() + 13 * 60 * 60 * 1000).toISOString();
      const plus15h = new Date(Date.now() + 15 * 60 * 60 * 1000).toISOString();

      const okRes = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: 'Timezone Co',
          position: 'Engineer',
          appliedDate: plus13h,
        });
      expect(okRes.status).toBe(201);

      const badRes = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: 'Timezone Co',
          position: 'Engineer',
          appliedDate: plus15h,
        });
      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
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
    it('aggregates counts by status, upcoming metrics, and 5 most recent for the current user only', async () => {
      const now = Date.now();
      const in2Days = new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString();
      const in20Days = new Date(now + 20 * 24 * 60 * 60 * 1000).toISOString();
      const yesterday = new Date(now - 24 * 60 * 60 * 1000).toISOString();

      await JobApplication.insertMany([
        {
          user: userOne.id,
          company: 'Oldest Co',
          position: 'Dev 1',
          status: 'applied',
          appliedDate: new Date('2025-01-01'),
        },
        {
          user: userOne.id,
          company: 'Second Co',
          position: 'Dev 2',
          status: 'applied',
          appliedDate: new Date('2025-02-01'),
          followUpDate: in2Days,
        },
        {
          user: userOne.id,
          company: 'Third Co',
          position: 'Dev 3',
          status: 'interview',
          appliedDate: new Date('2025-03-01'),
          interviews: [
            { scheduledAt: in2Days, type: 'technical', status: 'scheduled' },
            { scheduledAt: in20Days, type: 'final', status: 'scheduled' },
            { scheduledAt: in2Days, type: 'hr', status: 'cancelled' },
          ],
        },
        {
          user: userOne.id,
          company: 'Fourth Co',
          position: 'Dev 4',
          status: 'assessment',
          appliedDate: new Date('2025-04-01'),
          assessments: [
            { title: 'Coding Test', dueDate: in2Days, status: 'pending' },
            { title: 'Old Test', dueDate: yesterday, status: 'submitted' },
          ],
        },
        {
          user: userOne.id,
          company: 'Fifth Co',
          position: 'Dev 5',
          status: 'saved',
          appliedDate: new Date('2025-05-01'),
          followUpDate: yesterday,
        },
        {
          user: userOne.id,
          company: 'Newest Co',
          position: 'Dev 6',
          status: 'offer',
          appliedDate: new Date('2025-06-01'),
          followUpDate: in20Days,
        },
        {
          user: userTwo.id,
          company: 'Other User Co',
          position: 'Dev',
          status: 'offer',
          followUpDate: in2Days,
          interviews: [{ scheduledAt: in2Days, type: 'phone', status: 'scheduled' }],
          assessments: [{ title: 'Other Test', dueDate: in2Days, status: 'pending' }],
        },
      ]);

      const res = await request(app)
        .get('/api/jobs/stats')
        .set('Authorization', `Bearer ${tokenOne}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.total).toBe(6);
      expect(res.body.data.byStatus).toEqual({
        saved: 1,
        applied: 2,
        assessment: 1,
        interview: 1,
        offer: 1,
        rejected: 0,
        withdrawn: 0,
      });
      expect(res.body.data.upcomingInterviews).toBe(1);
      expect(res.body.data.pendingAssessments).toBe(1);
      expect(res.body.data.followUpsDue).toBe(2);
      expect(res.body.data.recent).toHaveLength(5);
      expect(res.body.data.recent[0].company).toBe('Newest Co');
      expect(res.body.data.recent.every((r) => r.company !== 'Other User Co')).toBe(true);
      expect(Object.keys(res.body.data.recent[0]).sort()).toEqual([
        'appliedDate',
        'company',
        'id',
        'position',
        'status',
      ]);
    });

    it('sorts recent by createdAt descending so an older appliedDate created last appears first', async () => {
      await JobApplication.create({
        user: userOne.id,
        company: 'Created First',
        position: 'Dev',
        status: 'applied',
        appliedDate: new Date('2025-06-01'),
      });
      await new Promise((resolve) => setTimeout(resolve, 15));
      await JobApplication.create({
        user: userOne.id,
        company: 'Created Last Old Applied',
        position: 'Dev',
        status: 'applied',
        appliedDate: new Date('2024-01-01'),
      });

      const res = await request(app)
        .get('/api/jobs/stats')
        .set('Authorization', `Bearer ${tokenOne}`);

      expect(res.status).toBe(200);
      expect(res.body.data.recent[0].company).toBe('Created Last Old Applied');
      expect(res.body.data.recent[1].company).toBe('Created First');
    });

    it('excludes follow-ups and pending assessments on rejected or withdrawn jobs from stats', async () => {
      const in2Days = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      await JobApplication.insertMany([
        {
          user: userOne.id,
          company: 'Active Co',
          position: 'Dev',
          status: 'assessment',
          followUpDate: in2Days,
          assessments: [{ title: 'Active OA', dueDate: in2Days, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'Rejected Co',
          position: 'Dev',
          status: 'rejected',
          followUpDate: in2Days,
          assessments: [{ title: 'Rejected OA', dueDate: in2Days, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'Withdrawn Co',
          position: 'Dev',
          status: 'withdrawn',
          followUpDate: in2Days,
          assessments: [{ title: 'Withdrawn OA', dueDate: in2Days, status: 'pending' }],
        },
      ]);

      const res = await request(app)
        .get('/api/jobs/stats')
        .set('Authorization', `Bearer ${tokenOne}`);

      expect(res.status).toBe(200);
      expect(res.body.data.pendingAssessments).toBe(1);
      expect(res.body.data.followUpsDue).toBe(1);
    });
  });

  describe('Interviews, Assessments, Follow-up, Location Filter, and /api/jobs/upcoming', () => {
    it('creates and replaces interviews, assessments, and followUpDate while ignoring client _id', async () => {
      const clientSubId = new mongoose.Types.ObjectId().toString();
      const pastInterview = '2024-06-01T10:00:00.000Z';
      const futureAssessment = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      const pastFollowUp = '2024-07-01T00:00:00.000Z';

      const created = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          company: 'CloudScale',
          position: 'Backend Engineer',
          followUpDate: pastFollowUp,
          interviews: [
            {
              _id: clientSubId,
              scheduledAt: pastInterview,
              type: 'technical',
              status: 'completed',
              link: 'https://meet.example.com/room-1',
              notes: 'Went well',
            },
          ],
          assessments: [
            {
              _id: clientSubId,
              title: 'System Design',
              dueDate: futureAssessment,
              platform: 'HackerRank',
              link: 'http://assessments.example.com/1',
              notes: '90 minutes',
            },
          ],
        });

      expect(created.status).toBe(201);
      expect(created.body.data.interviews).toHaveLength(1);
      expect(created.body.data.interviews[0]._id).not.toBe(clientSubId);
      expect(created.body.data.interviews[0].type).toBe('technical');
      expect(created.body.data.assessments).toHaveLength(1);
      expect(created.body.data.assessments[0]._id).not.toBe(clientSubId);
      expect(created.body.data.assessments[0].status).toBe('pending');
      expect(created.body.data.followUpDate).toBe(pastFollowUp);

      const jobId = created.body.data._id;
      const patched = await request(app)
        .patch(`/api/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({
          interviews: [
            {
              scheduledAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
              type: 'final',
            },
          ],
          assessments: [],
          followUpDate: null,
        });

      expect(patched.status).toBe(200);
      expect(patched.body.data.interviews).toHaveLength(1);
      expect(patched.body.data.interviews[0].type).toBe('final');
      expect(patched.body.data.interviews[0].status).toBe('scheduled');
      expect(patched.body.data.assessments).toEqual([]);
      expect(patched.body.data.followUpDate).toBeNull();
    });

    it('rejects invalid interviews, assessments, unsafe link schemes, and >20 items on POST and PATCH', async () => {
      const created = await request(app)
        .post('/api/jobs')
        .set('Authorization', `Bearer ${tokenOne}`)
        .send({ company: 'Acme', position: 'Dev' });
      const jobId = created.body.data._id;

      const badPayloads = [
        { interviews: [{ scheduledAt: 'not-a-date', type: 'phone' }] },
        { interviews: [{ scheduledAt: '2025-01-01T00:00:00Z', type: 'magic' }] },
        { interviews: [{ scheduledAt: '2025-01-01T00:00:00Z', status: 'unknown' }] },
        {
          interviews: [{ scheduledAt: '2025-01-01T00:00:00Z', link: 'javascript:alert(1)' }],
        },
        {
          assessments: [
            { title: 'Test', dueDate: '2025-01-01T00:00:00Z', link: 'data:text/html,hi' },
          ],
        },
        { assessments: [{ title: '', dueDate: '2025-01-01T00:00:00Z' }] },
        { assessments: [{ title: 'Test', dueDate: 'bad-date', status: 'bad' }] },
        {
          interviews: Array.from({ length: 21 }, () => ({
            scheduledAt: '2025-01-01T00:00:00Z',
            type: 'phone',
          })),
        },
        {
          assessments: Array.from({ length: 21 }, (_, idx) => ({
            title: `Task ${idx}`,
            dueDate: '2025-01-01T00:00:00Z',
          })),
        },
      ];

      for (const payload of badPayloads) {
        const postRes = await request(app)
          .post('/api/jobs')
          .set('Authorization', `Bearer ${tokenOne}`)
          .send({ company: 'Acme', position: 'Dev', ...payload });
        expect(postRes.status).toBe(400);
        expect(postRes.body.error.code).toBe('VALIDATION_ERROR');

        const patchRes = await request(app)
          .patch(`/api/jobs/${jobId}`)
          .set('Authorization', `Bearer ${tokenOne}`)
          .send(payload);
        expect(patchRes.status).toBe(400);
        expect(patchRes.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('filters by location case-insensitively, combines filters, and blocks location operator injection', async () => {
      await JobApplication.insertMany([
        {
          user: userOne.id,
          company: 'Acme',
          position: 'Backend Engineer',
          status: 'applied',
          jobType: 'full-time',
          location: 'San Francisco, CA (Hybrid)',
        },
        {
          user: userOne.id,
          company: 'Beta',
          position: 'Backend Engineer',
          status: 'interview',
          jobType: 'full-time',
          location: 'New York, NY',
        },
        {
          user: userTwo.id,
          company: 'Gamma',
          position: 'Backend Engineer',
          status: 'applied',
          jobType: 'full-time',
          location: 'San Francisco, CA (Hybrid)',
        },
      ]);

      const combined = await request(app)
        .get(
          '/api/jobs?status=applied&jobType=full-time&search=backend&location=' +
            encodeURIComponent('(hybrid)')
        )
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(combined.status).toBe(200);
      expect(combined.body.total).toBe(1);
      expect(combined.body.data[0].company).toBe('Acme');

      const injection = await request(app)
        .get('/api/jobs?location[$ne]=x')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(injection.status).toBe(400);
      expect(injection.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns upcoming and overdue items sorted soonest-first for current user and validates days', async () => {
      const now = Date.now();
      const in1Day = new Date(now + 1 * 24 * 60 * 60 * 1000).toISOString();
      const in5Days = new Date(now + 5 * 24 * 60 * 60 * 1000).toISOString();
      const in25Days = new Date(now + 25 * 24 * 60 * 60 * 1000).toISOString();
      const past2Days = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();

      await JobApplication.insertMany([
        {
          user: userOne.id,
          company: 'First Co',
          position: 'SWE',
          status: 'interview',
          followUpDate: in5Days,
          interviews: [
            { scheduledAt: in5Days, type: 'onsite', status: 'scheduled' },
            { scheduledAt: in1Day, type: 'phone', status: 'cancelled' },
            { scheduledAt: past2Days, type: 'hr', status: 'scheduled' },
            { scheduledAt: past2Days, type: 'phone', status: 'completed' },
          ],
          assessments: [
            { title: 'Later OA', dueDate: in5Days, status: 'pending' },
            { title: 'Overdue OA', dueDate: past2Days, status: 'pending' },
            { title: 'Done OA', dueDate: past2Days, status: 'passed' },
          ],
        },
        {
          user: userOne.id,
          company: 'Second Co',
          position: 'SRE',
          status: 'interview',
          followUpDate: past2Days,
          interviews: [
            { scheduledAt: in1Day, type: 'technical', status: 'scheduled' },
            { scheduledAt: in25Days, type: 'final', status: 'scheduled' },
          ],
          assessments: [{ title: 'Soon OA', dueDate: in1Day, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'Rejected Co',
          position: 'QA',
          status: 'rejected',
          followUpDate: in1Day,
          assessments: [{ title: 'Rejected OA', dueDate: past2Days, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'Withdrawn Co',
          position: 'QA',
          status: 'withdrawn',
          followUpDate: past2Days,
          assessments: [{ title: 'Withdrawn OA', dueDate: in1Day, status: 'pending' }],
        },
        {
          user: userTwo.id,
          company: 'Other User Co',
          position: 'PM',
          followUpDate: past2Days,
          interviews: [
            { scheduledAt: in1Day, type: 'hr', status: 'scheduled' },
            { scheduledAt: past2Days, type: 'phone', status: 'scheduled' },
          ],
          assessments: [
            { title: 'Other OA', dueDate: in1Day, status: 'pending' },
            { title: 'Other Overdue OA', dueDate: past2Days, status: 'pending' },
          ],
        },
      ]);

      const defaultRes = await request(app)
        .get('/api/jobs/upcoming')
        .set('Authorization', `Bearer ${tokenOne}`);

      expect(defaultRes.status).toBe(200);
      expect(defaultRes.body.data.days).toBe(14);
      expect(defaultRes.body.data.interviews.map((i) => i.company)).toEqual([
        'Second Co',
        'First Co',
      ]);
      expect(defaultRes.body.data.assessments.map((a) => a.title)).toEqual(['Soon OA', 'Later OA']);
      expect(defaultRes.body.data.followUps.map((f) => f.company)).toEqual(['First Co']);
      expect(defaultRes.body.data.overdue.interviews.map((i) => i.company)).toEqual(['First Co']);
      expect(defaultRes.body.data.overdue.assessments.map((a) => a.title)).toEqual(['Overdue OA']);
      expect(defaultRes.body.data.overdue.followUps.map((f) => f.company)).toEqual(['Second Co']);

      // Verify userTwo sees only their own data
      const userTwoRes = await request(app)
        .get('/api/jobs/upcoming')
        .set('Authorization', `Bearer ${tokenTwo}`);
      expect(userTwoRes.status).toBe(200);
      expect(userTwoRes.body.data.interviews.map((i) => i.company)).toEqual(['Other User Co']);
      expect(userTwoRes.body.data.overdue.interviews.map((i) => i.company)).toEqual([
        'Other User Co',
      ]);
      expect(userTwoRes.body.data.assessments.map((a) => a.title)).toEqual(['Other OA']);
      expect(userTwoRes.body.data.overdue.assessments.map((a) => a.title)).toEqual([
        'Other Overdue OA',
      ]);
      expect(userTwoRes.body.data.overdue.followUps.map((f) => f.company)).toEqual([
        'Other User Co',
      ]);

      const window30 = await request(app)
        .get('/api/jobs/upcoming?days=30')
        .set('Authorization', `Bearer ${tokenOne}`);
      expect(window30.status).toBe(200);
      expect(window30.body.data.interviews).toHaveLength(3);

      for (const badDays of ['days=0', 'days=91', 'days=abc']) {
        const bad = await request(app)
          .get(`/api/jobs/upcoming?${badDays}`)
          .set('Authorization', `Bearer ${tokenOne}`);
        expect(bad.status).toBe(400);
        expect(bad.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('handles exact start and end boundary timestamps inclusively for /api/jobs/upcoming', async () => {
      const fixedNow = new Date('2026-06-01T12:00:00.000Z');
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(fixedNow);

      const exactStart = new Date(fixedNow.getTime());
      const oneMsBeforeStart = new Date(fixedNow.getTime() - 1);
      const exactEnd = new Date(fixedNow.getTime() + 14 * 24 * 60 * 60 * 1000);
      const oneMsAfterEnd = new Date(exactEnd.getTime() + 1);

      await JobApplication.insertMany([
        {
          user: userOne.id,
          company: 'Exact Start Co',
          position: 'Dev',
          followUpDate: exactStart,
          interviews: [{ scheduledAt: exactStart, type: 'phone', status: 'scheduled' }],
          assessments: [{ title: 'Start OA', dueDate: exactStart, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'One Ms Before Co',
          position: 'Dev',
          followUpDate: oneMsBeforeStart,
          interviews: [{ scheduledAt: oneMsBeforeStart, type: 'hr', status: 'scheduled' }],
          assessments: [{ title: 'Overdue 1ms OA', dueDate: oneMsBeforeStart, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'Exact End Co',
          position: 'Dev',
          followUpDate: exactEnd,
          interviews: [{ scheduledAt: exactEnd, type: 'technical', status: 'scheduled' }],
          assessments: [{ title: 'End OA', dueDate: exactEnd, status: 'pending' }],
        },
        {
          user: userOne.id,
          company: 'One Ms After Co',
          position: 'Dev',
          followUpDate: oneMsAfterEnd,
          interviews: [{ scheduledAt: oneMsAfterEnd, type: 'final', status: 'scheduled' }],
          assessments: [{ title: 'Outside OA', dueDate: oneMsAfterEnd, status: 'pending' }],
        },
      ]);

      const res = await request(app)
        .get('/api/jobs/upcoming?days=14')
        .set('Authorization', `Bearer ${tokenOne}`);

      expect(res.status).toBe(200);
      expect(res.body.data.interviews.map((i) => i.company)).toEqual([
        'Exact Start Co',
        'Exact End Co',
      ]);
      expect(res.body.data.assessments.map((a) => a.title)).toEqual(['Start OA', 'End OA']);
      expect(res.body.data.followUps.map((f) => f.company)).toEqual([
        'Exact Start Co',
        'Exact End Co',
      ]);
      expect(res.body.data.overdue.interviews.map((i) => i.company)).toEqual(['One Ms Before Co']);
      expect(res.body.data.overdue.assessments.map((a) => a.title)).toEqual(['Overdue 1ms OA']);
      expect(res.body.data.overdue.followUps.map((f) => f.company)).toEqual(['One Ms Before Co']);
    });
  });
});
