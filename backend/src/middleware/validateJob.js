import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { APPLICATION_STATUSES, JOB_TYPES } from '../models/JobApplication.js';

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

function parseAndValidateDate(value, details) {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
    details.push({ field: 'appliedDate', message: 'Applied date must be a valid date' });
    return undefined;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    details.push({ field: 'appliedDate', message: 'Applied date must be a valid date' });
    return undefined;
  }

  if (parsed.getTime() > Date.now()) {
    details.push({ field: 'appliedDate', message: 'Applied date cannot be in the future' });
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

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !APPLICATION_STATUSES.includes(body.status.trim())) {
      details.push({
        field: 'status',
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}`,
      });
    } else {
      validated.status = body.status.trim();
    }
  }

  if (body.jobType !== undefined) {
    if (typeof body.jobType !== 'string' || !JOB_TYPES.includes(body.jobType.trim())) {
      details.push({
        field: 'jobType',
        message: `Job type must be one of: ${JOB_TYPES.join(', ')}`,
      });
    } else {
      validated.jobType = body.jobType.trim();
    }
  }

  if (body.appliedDate !== undefined && body.appliedDate !== null && body.appliedDate !== '') {
    const parsedDate = parseAndValidateDate(body.appliedDate, details);
    if (parsedDate) {
      validated.appliedDate = parsedDate;
    }
  }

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

  if ('status' in body) {
    if (typeof body.status !== 'string' || !APPLICATION_STATUSES.includes(body.status.trim())) {
      details.push({
        field: 'status',
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}`,
      });
    } else {
      validated.status = body.status.trim();
    }
  }

  if ('jobType' in body) {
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
    const parsedDate = parseAndValidateDate(body.appliedDate, details);
    if (parsedDate) {
      validated.appliedDate = parsedDate;
    }
  }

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
