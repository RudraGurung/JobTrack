import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import User, { sanitizeUser } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
let dummyHashPromise = null;

function getDummyHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
  }
  return dummyHashPromise;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.validatedBody;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('An account with this email already exists', 409, 'DUPLICATE_KEY');
  }

  const user = await User.create({ name, email, password });
  const token = signToken(user._id);

  res.status(201).json({
    success: true,
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validatedBody;

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    // Perform a dummy comparison to keep timing similar for unknown emails
    await bcrypt.compare(password, await getDummyHash());
    throw new AppError(INVALID_CREDENTIALS_MESSAGE, 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError(INVALID_CREDENTIALS_MESSAGE, 401, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user._id);

  res.status(200).json({
    success: true,
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

export function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: sanitizeUser(req.user),
    },
  });
}
