import mongoose from 'mongoose';
import User from '../models/User.js';
import { verifyAccessToken } from '../utils/jwt.js';

function sendAuthenticationError(response, code, message) {
  return response.status(401).json({ error: { code, message } });
}

export async function authenticate(request, response, next) {
  const authorization = request.get('authorization');

  if (!authorization) {
    return sendAuthenticationError(response, 'AUTH_REQUIRED', 'A bearer token is required.');
  }

  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) {
    return sendAuthenticationError(response, 'INVALID_TOKEN', 'The bearer token is invalid.');
  }

  let payload;
  try {
    payload = verifyAccessToken(match[1]);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return sendAuthenticationError(response, 'TOKEN_EXPIRED', 'The bearer token has expired.');
    }

    return sendAuthenticationError(response, 'INVALID_TOKEN', 'The bearer token is invalid.');
  }

  if (typeof payload === 'string' || typeof payload.sub !== 'string' || !mongoose.isValidObjectId(payload.sub)) {
    return sendAuthenticationError(response, 'INVALID_TOKEN', 'The bearer token is invalid.');
  }

  const user = await User.findById(payload.sub).select('_id name email createdAt').lean();
  if (!user) {
    return sendAuthenticationError(response, 'AUTH_USER_NOT_FOUND', 'The account for this token no longer exists.');
  }

  request.auth = { userId: payload.sub, user };
  return next();
}
