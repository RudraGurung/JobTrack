import { AppError } from '../utils/AppError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD_BYTES = 72;

export function validateRegister(req, _res, next) {
  const details = [];
  const body = req.body && typeof req.body === 'object' ? req.body : {};

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) {
    details.push({ field: 'name', message: 'Name is required' });
  } else if (name.length < 2) {
    details.push({ field: 'name', message: 'Name must be at least 2 characters' });
  } else if (name.length > 100) {
    details.push({ field: 'name', message: 'Name must not exceed 100 characters' });
  }

  if (!email) {
    details.push({ field: 'email', message: 'Email is required' });
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    details.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (!password) {
    details.push({ field: 'password', message: 'Password is required' });
  } else if (password.length < 8) {
    details.push({ field: 'password', message: 'Password must be at least 8 characters' });
  } else if (
    password.length > MAX_PASSWORD_BYTES ||
    Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
  ) {
    details.push({ field: 'password', message: 'Password must not exceed 72 bytes' });
  }

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  req.validatedBody = { name, email, password };
  return next();
}

export function validateLogin(req, _res, next) {
  const details = [];
  const body = req.body && typeof req.body === 'object' ? req.body : {};

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email) {
    details.push({ field: 'email', message: 'Email is required' });
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    details.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (!password) {
    details.push({ field: 'password', message: 'Password is required' });
  } else if (
    password.length > MAX_PASSWORD_BYTES ||
    Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
  ) {
    details.push({ field: 'password', message: 'Password must not exceed 72 bytes' });
  }

  if (details.length > 0) {
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  req.validatedBody = { email, password };
  return next();
}
