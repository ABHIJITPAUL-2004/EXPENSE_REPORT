import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import User from '../models/User.js';
import { HttpError } from '../utils/httpError.js';
import { createAccessToken } from '../utils/jwt.js';
import { toPublicUser } from '../utils/publicUser.js';

const bcryptRounds = 12;
const dummyPasswordHash = await bcrypt.hash(randomBytes(32).toString('hex'), bcryptRounds);

export async function register(request, response) {
  const { name, email, password } = request.validatedBody;

  await User.init();

  try {
    const passwordHash = await bcrypt.hash(password, bcryptRounds);
    const user = await User.create({ name, email, passwordHash });

    return response.status(201).json({
      user: toPublicUser(user),
      token: createAccessToken(user._id),
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
    }
    throw error;
  }
}

export async function login(request, response) {
  const { email, password } = request.validatedBody;
  const user = await User.findOne({ email }).select('+passwordHash');

  const passwordMatches = await bcrypt.compare(password, user?.passwordHash || dummyPasswordHash);
  if (!user || !passwordMatches) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  return response.status(200).json({
    user: toPublicUser(user),
    token: createAccessToken(user._id),
  });
}

export async function currentUser(request, response) {
  const user = await User.findById(request.auth.userId).select('_id name email createdAt');

  if (!user) {
    throw new HttpError(401, 'AUTH_USER_NOT_FOUND', 'The account for this token no longer exists.');
  }

  return response.status(200).json({ user: toPublicUser(user) });
}
