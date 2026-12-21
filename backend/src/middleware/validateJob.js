import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import {
  APPLICATION_STATUSES,
  ASSESSMENT_STATUSES,
  INTERVIEW_STATUSES,
  INTERVIEW_TYPES,
  JOB_TYPES,
  isValidOptionalHttpUrl,
} from '../models/JobApplication.js';

const STRING_LIMITS = {
  company: 120,
  position: 120,
  location: 120,
  source: 120,
  notes: 5000,
};

const ALLOWED_SORT_FIELDS = {
  appliedDate: { appliedDate: 1 },
  '-appliedDate': { appliedDate: -1 },
  createdAt: { createdAt: 1 },
  '-createdAt': { createdAt: -1 },
  company: { company: 1 },
  '-company': { company: -1 },
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 100;
const MAX_LOCATION_FILTER_LENGTH = 100;
const MAX_SUBDOC_ITEMS = 20;
const MAX_LINK_LENGTH = 2000;
const DEFAULT_UPCOMING_DAYS = 14;
const MAX_UPCOMING_DAYS = 90;
const FUTURE_DATE_TOLERANCE_MS = 14 * 60 * 60 * 1000;

function parseDateValue(value, field, { allowFuture = true } = {}, details) {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
    details.push({ field, message: `${field} must be a valid date` });
    return undefined;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    details.push({ field, message: `${field} must be a valid date` });
    return undefined;
  }

  if (!allowFuture && parsed.getTime() > Date.now() + FUTURE_DATE_TOLERANCE_MS) {
    details.push({ field, message: `${field} cannot be in the future` });
    return undefined;
  }

  return parsed;
}

function validateStringField(body, field, { required = false }, details, out) {
  if (!(field in body) || body[field] === undefined) {
    if (required) {
      details.push({ field, message: `${field} is required` });
    }
    return;
  }

  if (typeof body[field] !== 'string') {
    details.push({ field, message: `${field} must be a string` });
    return;
  }

  const trimmed = body[field].trim();
  const max = STRING_LIMITS[field];

  if (required && !trimmed) {
    details.push({ field, message: `${field} is required` });
    return;
  }

  if (trimmed.length > max) {
    details.push({ field, message: `${field} must not exceed ${max} characters` });
    return;
  }

  out[field] = trimmed;
}

function validateOptionalLink(rawLink, field, details) {
  if (rawLink === undefined || rawLink === null) return '';
  if (typeof rawLink !== 'string') {
    details.push({ field, message: `${field} must be a string` });
    return undefined;
  }
  const trimmed = rawLink.trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_LINK_LENGTH) {
    details.push({ field, message: `${field} must not exceed ${MAX_LINK_LENGTH} characters` });
    return undefined;
  }
  if (!isValidOptionalHttpUrl(trimmed)) {
    details.push({ field, message: `${field} must be a valid http:// or https:// URL` });
    return undefined;
  }
  return trimmed;
}

function validateOptionalSubdocText(rawText, field, maxLength, details) {
  if (rawText === undefined || rawText === null) return '';
  if (typeof rawText !== 'string') {
    details.push({ field, message: `${field} must be a string` });
    return undefined;
  }
  const trimmed = rawText.trim();
  if (trimmed.length > maxLength) {
    details.push({ field, message: `${field} must not exceed ${maxLength} characters` });
    return undefined;
  }
  return trimmed;
}

function validateInterviewsArray(rawInterviews, details) {
  if (!Array.isArray(rawInterviews)) {
    details.push({ field: 'interviews', message: 'interviews must be an array' });
    return undefined;
  }
  if (rawInterviews.length > MAX_SUBDOC_ITEMS) {
    details.push({
      field: 'interviews',
      message: `interviews must not exceed ${MAX_SUBDOC_ITEMS} items`,
    });
    return undefined;
  }

  const sanitized = [];
  rawInterviews.forEach((item, index) => {
    const prefix = `interviews[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      details.push({ field: prefix, message: 'Interview item must be an object' });
      return;
    }

    const entry = {};

    if (item.scheduledAt === undefined || item.scheduledAt === null || item.scheduledAt === '') {
      details.push({ field: `${prefix}.scheduledAt`, message: 'scheduledAt is required' });
    } else {
      const parsedDate = parseDateValue(
        item.scheduledAt,
        `${prefix}.scheduledAt`,
        { allowFuture: true },
        details
      );
      if (parsedDate) entry.scheduledAt = parsedDate;
    }

    if (item.type !== undefined) {
      if (typeof item.type !== 'string' || !INTERVIEW_TYPES.includes(item.type.trim())) {
        details.push({
          field: `${prefix}.type`,
          message: `Interview type must be one of: ${INTERVIEW_TYPES.join(', ')}`,
        });
      } else {
        entry.type = item.type.trim();
      }
    }

    if (item.status !== undefined) {
      if (typeof item.status !== 'string' || !INTERVIEW_STATUSES.includes(item.status.trim())) {
        details.push({
          field: `${prefix}.status`,
          message: `Interview status must be one of: ${INTERVIEW_STATUSES.join(', ')}`,
        });
      } else {
        entry.status = item.status.trim();
      }
    }

    const link = validateOptionalLink(item.link, `${prefix}.link`, details);
    if (link !== undefined) entry.link = link;

    const notes = validateOptionalSubdocText(item.notes, `${prefix}.notes`, 1000, details);
    if (notes !== undefined) entry.notes = notes;

    // Deliberately ignore client-supplied _id so Mongoose generates a fresh server _id
    sanitized.push(entry);
  });

  return sanitized;
}

function validateAssessmentsArray(rawAssessments, details) {
  if (!Array.isArray(rawAssessments)) {
    details.push({ field: 'assessments', message: 'assessments must be an array' });
    return undefined;
  }
  if (rawAssessments.length > MAX_SUBDOC_ITEMS) {
    details.push({
      field: 'assessments',
      message: `assessments must not exceed ${MAX_SUBDOC_ITEMS} items`,
    });
    return undefined;
  }

  const sanitized = [];
  rawAssessments.forEach((item, index) => {
    const prefix = `assessments[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      details.push({ field: prefix, message: 'Assessment item must be an object' });
      return;
    }

    const entry = {};

    if (typeof item.title !== 'string' || !item.title.trim()) {
      details.push({ field: `${prefix}.title`, message: 'title is required' });
    } else if (item.title.trim().length > 120) {
      details.push({
        field: `${prefix}.title`,
        message: 'title must not exceed 120 characters',
      });
    } else {
      entry.title = item.title.trim();
    }

    if (item.dueDate === undefined || item.dueDate === null || item.dueDate === '') {
      details.push({ field: `${prefix}.dueDate`, message: 'dueDate is required' });
    } else {
      const parsedDate = parseDateValue(
        item.dueDate,
        `${prefix}.dueDate`,
        { allowFuture: true },
        details
      );
      if (parsedDate) entry.dueDate = parsedDate;
    }

    const platform = validateOptionalSubdocText(item.platform, `${prefix}.platform`, 80, details);
    if (platform !== undefined) entry.platform = platform;

    if (item.status !== undefined) {
      if (typeof item.status !== 'string' || !ASSESSMENT_STATUSES.includes(item.status.trim())) {
        details.push({
          field: `${prefix}.status`,
          message: `Assessment status must be one of: ${ASSESSMENT_STATUSES.join(', ')}`,
        });
      } else {
        entry.status = item.status.trim();
      }
    }

    const link = validateOptionalLink(item.link, `${prefix}.link`, details);
    if (link !== undefined) entry.link = link;

    const notes = validateOptionalSubdocText(item.notes, `${prefix}.notes`, 1000, details);
    if (notes !== undefined) entry.notes = notes;

    // Deliberately ignore client-supplied _id so Mongoose generates a fresh server _id
    sanitized.push(entry);
  });

  return sanitized;
}

function validateSharedOptionalFields(body, details, validated, { isPatch = false } = {}) {
  if ('status' in body && body.status !== undefined) {
    if (typeof body.status !== 'string' || !APPLICATION_STATUSES.includes(body.status.trim())) {
      details.push({
        field: 'status',
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}`,
      });
    } else {
      validated.status = body.status.trim();
    }
  }

  if ('jobType' in body && body.jobType !== undefined) {
    if (typeof body.jobType !== 'string' || !JOB_TYPES.includes(body.jobType.trim())) {
      details.push({
        field: 'jobType',
        message: `Job type must be one of: ${JOB_TYPES.join(', ')}`,
      });
    } else {
      validated.jobType = body.jobType.trim();
    }
  }

  if ('appliedDate' in body) {
    if (
      isPatch ||
      (body.appliedDate !== undefined && body.appliedDate !== null && body.appliedDate !== '')
    ) {
      const parsedDate = parseDateValue(
        body.appliedDate,
        'appliedDate',
        { allowFuture: false },
        details
      );
      if (parsedDate) validated.appliedDate = parsedDate;
    }
  }

  if ('followUpDate' in body) {
    if (body.followUpDate === null || body.followUpDate === '') {
      validated.followUpDate = null;
    } else if (body.followUpDate !== undefined) {
      const parsedDate = parseDateValue(
        body.followUpDate,
        'followUpDate',
        { allowFuture: true },
        details
      );
      if (parsedDate) validated.followUpDate = parsedDate;
    }
  }

  if ('interviews' in body && body.interviews !== undefined) {
    const interviews = validateInterviewsArray(body.interviews, details);
    if (interviews !== undefined) validated.interviews = interviews;
  }

  if ('assessments' in body && body.assessments !== undefined) {
    const assessments = validateAssessmentsArray(body.assessments, details);
    if (assessments !== undefined) validated.assessments = assessments;
  }
}

export function validateObjectIdParam(req, _res, next) {
  const { id } = req.params;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return next(new AppError('Invalid job application ID', 400, 'INVALID_ID'));
  }
  return next();
}

export function validateCreateJob(req, _res, next) {
  const details = [];
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const validated = {};

  validateStringField(body, 'company', { required: true }, details, validated);
  validateStringField(body, 'position', { required: true }, details, validated);
  validateStringField(body, 'location', { required: false }, details, validated);
  validateStringField(body, 'source', { required: false }, details, validated);
  validateStringField(body, 'notes', { required: false }, details, validated);

  validateSharedOptionalFields(body, details, validated, { isPatch: false });

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  req.validatedBody = validated;
  return next();
}

export function validateUpdateJob(req, _res, next) {
  const details = [];
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const validated = {};

  if ('company' in body) {
    validateStringField(body, 'company', { required: true }, details, validated);
  }
  if ('position' in body) {
    validateStringField(body, 'position', { required: true }, details, validated);
  }
  if ('location' in body) {
    validateStringField(body, 'location', { required: false }, details, validated);
  }
  if ('source' in body) {
    validateStringField(body, 'source', { required: false }, details, validated);
  }
  if ('notes' in body) {
    validateStringField(body, 'notes', { required: false }, details, validated);
  }

  validateSharedOptionalFields(body, details, validated, { isPatch: true });

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  if (Object.keys(validated).length === 0) {
    return next(
      new AppError('At least one valid field must be provided for update', 400, 'VALIDATION_ERROR')
    );
  }

  req.validatedBody = validated;
  return next();
}

export function validateListJobsQuery(req, _res, next) {
  const details = [];
  const query = req.query || {};
  const validated = {};

  if (query.status !== undefined && query.status !== '') {
    if (typeof query.status !== 'string' || !APPLICATION_STATUSES.includes(query.status.trim())) {
      details.push({
        field: 'status',
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}`,
      });
    } else {
      validated.status = query.status.trim();
    }
  }

  if (query.jobType !== undefined && query.jobType !== '') {
    if (typeof query.jobType !== 'string' || !JOB_TYPES.includes(query.jobType.trim())) {
      details.push({
        field: 'jobType',
        message: `Job type must be one of: ${JOB_TYPES.join(', ')}`,
      });
    } else {
      validated.jobType = query.jobType.trim();
    }
  }

  if (query.location !== undefined && query.location !== '') {
    if (typeof query.location !== 'string') {
      details.push({ field: 'location', message: 'Location must be a string' });
    } else {
      const trimmed = query.location.trim();
      if (trimmed.length > MAX_LOCATION_FILTER_LENGTH) {
        details.push({
          field: 'location',
          message: `Location must not exceed ${MAX_LOCATION_FILTER_LENGTH} characters`,
        });
      } else if (trimmed) {
        validated.location = trimmed;
      }
    }
  }

  if (query.search !== undefined && query.search !== '') {
    if (typeof query.search !== 'string') {
      details.push({ field: 'search', message: 'Search must be a string' });
    } else {
      const trimmed = query.search.trim();
      if (trimmed.length > MAX_SEARCH_LENGTH) {
        details.push({
          field: 'search',
          message: `Search must not exceed ${MAX_SEARCH_LENGTH} characters`,
        });
      } else if (trimmed) {
        validated.search = trimmed;
      }
    }
  }

  const sortParam =
    typeof query.sort === 'string' && query.sort.trim() ? query.sort.trim() : '-appliedDate';
  if (!ALLOWED_SORT_FIELDS[sortParam]) {
    details.push({
      field: 'sort',
      message: `Sort must be one of: ${Object.keys(ALLOWED_SORT_FIELDS).join(', ')}`,
    });
  } else {
    validated.sort = ALLOWED_SORT_FIELDS[sortParam];
  }

  let page = DEFAULT_PAGE;
  if (query.page !== undefined && query.page !== '') {
    const parsedPage = Number(query.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      details.push({ field: 'page', message: 'Page must be a positive integer' });
    } else {
      page = parsedPage;
    }
  }

  let limit = DEFAULT_LIMIT;
  if (query.limit !== undefined && query.limit !== '') {
    const parsedLimit = Number(query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > MAX_LIMIT) {
      details.push({
        field: 'limit',
        message: `Limit must be an integer between 1 and ${MAX_LIMIT}`,
      });
    } else {
      limit = parsedLimit;
    }
  }

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  validated.page = page;
  validated.limit = limit;
  req.validatedQuery = validated;
  return next();
}

export function validateUpcomingQuery(req, _res, next) {
  const query = req.query || {};
  let days = DEFAULT_UPCOMING_DAYS;

  if (query.days !== undefined && query.days !== '') {
    if (typeof query.days !== 'string') {
      return next(
        new AppError('Validation failed', 400, 'VALIDATION_ERROR', [
          { field: 'days', message: `days must be an integer between 1 and ${MAX_UPCOMING_DAYS}` },
        ])
      );
    }
    const parsedDays = Number(query.days);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > MAX_UPCOMING_DAYS) {
      return next(
        new AppError('Validation failed', 400, 'VALIDATION_ERROR', [
          { field: 'days', message: `days must be an integer between 1 and ${MAX_UPCOMING_DAYS}` },
        ])
      );
    }
    days = parsedDays;
  }

  req.validatedUpcoming = { days };
  return next();
}
