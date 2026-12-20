import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env regardless of current working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const VALID_NODE_ENVS = new Set(['development', 'production', 'test']);
const JWT_EXPIRES_IN_PATTERN = /^\d+[smhdw]?$/i;
const MIN_JWT_SECRET_LENGTH = 32;

export function validateEnv(source = process.env) {
  const errors = [];

  const nodeEnv = source.NODE_ENV || 'development';
  if (!VALID_NODE_ENVS.has(nodeEnv)) {
    errors.push(`NODE_ENV must be one of: ${Array.from(VALID_NODE_ENVS).join(', ')}`);
  }

  const rawPort = source.PORT ?? '5000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('PORT must be an integer between 1 and 65535');
  }

  const clientUrl = (source.CLIENT_URL || '').trim();
  if (!clientUrl) {
    errors.push('CLIENT_URL is required');
  }

  const allowedOrigins = clientUrl
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of allowedOrigins) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.push(`CLIENT_URL origin must use http or https: ${origin}`);
      }
    } catch {
      errors.push(`CLIENT_URL contains an invalid URL: ${origin}`);
    }
  }

  const mongoUri = (source.MONGODB_URI || '').trim();
  if (nodeEnv !== 'test') {
    if (!mongoUri) {
      errors.push('MONGODB_URI is required');
    } else if (!mongoUri.startsWith('mongodb://') && !mongoUri.startsWith('mongodb+srv://')) {
      errors.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
    }
  }

  const jwtSecret = source.JWT_SECRET || '';
  if (!jwtSecret || jwtSecret.trim().length < MIN_JWT_SECRET_LENGTH) {
    errors.push(`JWT_SECRET is required and must be at least ${MIN_JWT_SECRET_LENGTH} characters`);
  }

  const jwtExpiresIn = (source.JWT_EXPIRES_IN || '7d').trim();
  if (!JWT_EXPIRES_IN_PATTERN.test(jwtExpiresIn)) {
    errors.push('JWT_EXPIRES_IN must be a valid duration (e.g. 15m, 24h, 7d)');
  }

  if (errors.length > 0) {
    const message = `Environment validation failed:\n- ${errors.join('\n- ')}`;
    throw new Error(message);
  }

  return Object.freeze({
    nodeEnv,
    port,
    clientUrl,
    allowedOrigins,
    mongoUri,
    jwtSecret,
    jwtExpiresIn,
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
  });
}

export const env = validateEnv();
