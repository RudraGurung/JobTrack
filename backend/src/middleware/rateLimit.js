import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

export function createAuthLimiter({
  windowMs = 15 * 60 * 1000,
  limit = env.isTest ? 1000 : 20,
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler(_req, res) {
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please try again later.',
        },
      });
    },
  });
}

export const authLimiter = createAuthLimiter();
