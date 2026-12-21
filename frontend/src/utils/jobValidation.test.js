import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  JOB_FIELD_LIMITS,
  buildJobPayload,
  createEmptyAssessment,
  createEmptyInterview,
  createInitialJobFormValues,
  validateJobForm,
} from './jobValidation.js';
import { dateInputToIsoUtc, getTodayLocalDateString } from './jobs.js';

describe('jobValidation', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('requires company and position and enforces max string lengths', () => {
    const emptyErrors = validateJobForm(createInitialJobFormValues());
    expect(emptyErrors.company).toBeTruthy();
    expect(emptyErrors.position).toBeTruthy();

    const longValues = {
      ...createInitialJobFormValues(),
      company: 'a'.repeat(JOB_FIELD_LIMITS.company + 1),
      position: 'b'.repeat(JOB_FIELD_LIMITS.position + 1),
      location: 'c'.repeat(JOB_FIELD_LIMITS.location + 1),
      source: 'd'.repeat(JOB_FIELD_LIMITS.source + 1),
      notes: 'e'.repeat(JOB_FIELD_LIMITS.notes + 1),
    };
    const longErrors = validateJobForm(longValues);
    expect(longErrors.company).toBeTruthy();
    expect(longErrors.position).toBeTruthy();
    expect(longErrors.location).toBeTruthy();
    expect(longErrors.source).toBeTruthy();
    expect(longErrors.notes).toBeTruthy();
  });

  it('rejects future appliedDate and allows today even in UTC+5:30 early morning', () => {
    // 2026-12-20 01:00 IST (UTC+5:30) = 2026-12-19T19:30:00Z
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T19:30:00.000Z'));

    const todayLocal = getTodayLocalDateString();
    const validToday = validateJobForm({
      ...createInitialJobFormValues(),
      company: 'Acme',
      position: 'Dev',
      appliedDate: todayLocal,
    });
    expect(validToday.appliedDate).toBeUndefined();

    // Converted ISO for local today must be UTC midnight for that calendar date
    const iso = dateInputToIsoUtc(todayLocal);
    expect(iso).toBe(`${todayLocal}T00:00:00.000Z`);
    expect(dateInputToIsoUtc('2026-02-30')).toBeNull();

    // Tomorrow local date must be rejected
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    const futureErrors = validateJobForm({
      ...createInitialJobFormValues(),
      company: 'Acme',
      position: 'Dev',
      appliedDate: tomorrowStr,
    });
    expect(futureErrors.appliedDate).toBe('Applied date cannot be in the future');
  });

  it('rejects javascript:, data:, and ftp: link schemes and allows http:// and https://', () => {
    for (const badScheme of [
      'javascript:alert(1)',
      'data:text/html,hi',
      'ftp://files.example.com',
    ]) {
      const errors = validateJobForm({
        ...createInitialJobFormValues(),
        company: 'Acme',
        position: 'Dev',
        interviews: [
          { ...createEmptyInterview(), scheduledAt: '2026-05-01T10:00', link: badScheme },
        ],
        assessments: [
          {
            ...createEmptyAssessment(),
            title: 'OA',
            dueDate: '2026-05-02T10:00',
            link: badScheme,
          },
        ],
      });
      expect(errors['interviews[0].link']).toMatch(/http:\/\/ or https:\/\//);
      expect(errors['assessments[0].link']).toMatch(/http:\/\/ or https:\/\//);
    }

    const okErrors = validateJobForm({
      ...createInitialJobFormValues(),
      company: 'Acme',
      position: 'Dev',
      interviews: [
        {
          ...createEmptyInterview(),
          scheduledAt: '2026-05-01T10:00',
          link: 'https://meet.example.com',
        },
      ],
      assessments: [
        {
          ...createEmptyAssessment(),
          title: 'OA',
          dueDate: '2026-05-02T10:00',
          link: 'http://test.example.com',
        },
      ],
    });
    expect(Object.keys(okErrors)).toHaveLength(0);
  });

  it('enforces 20-item maximum on interviews and assessments and strips non-allowlisted fields in payload', () => {
    const tooMany = validateJobForm({
      ...createInitialJobFormValues(),
      company: 'Acme',
      position: 'Dev',
      interviews: Array.from({ length: 21 }, createEmptyInterview),
      assessments: Array.from({ length: 21 }, createEmptyAssessment),
    });
    expect(tooMany.interviews).toMatch(/at most 20/);
    expect(tooMany.assessments).toMatch(/at most 20/);

    const payload = buildJobPayload({
      _id: 'client-id',
      user: 'other-user',
      createdAt: '2020-01-01',
      company: '  Acme  ',
      position: '  Dev  ',
      status: 'interview',
      jobType: 'remote',
      location: '  Remote  ',
      source: '  Referral  ',
      appliedDate: '2026-05-01',
      followUpDate: '',
      notes: '  Notes  ',
      interviews: [
        {
          _id: 'sub-id',
          scheduledAt: '2026-05-05T14:30',
          type: 'technical',
          status: 'scheduled',
          link: ' https://meet.example.com ',
          notes: ' Round 1 ',
        },
      ],
      assessments: [],
    });

    expect(payload._id).toBeUndefined();
    expect(payload.user).toBeUndefined();
    expect(payload.createdAt).toBeUndefined();
    expect(payload.interviews[0]._id).toBeUndefined();
    expect(payload.company).toBe('Acme');
    expect(payload.followUpDate).toBeNull();
    expect(payload.appliedDate).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(payload.interviews[0].scheduledAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
