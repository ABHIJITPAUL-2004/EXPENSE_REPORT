import mongoose from 'mongoose';
import { verifyAccessToken } from '../utils/jwt.js';

function sendAuthenticationError(response, code, message) {
  return response.status(401).json({ error: { code, message } });
}

export function authenticate(request, response, next) {
  const authorization = request.get('authorization');

  if (!authorization) {
    return sendAuthenticationError(response, 'AUTH_REQUIRED', 'A bearer token is required.');
  }

  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) {
    return sendAuthenticationError(response, 'INVALID_TOKEN', 'The bearer token is invalid.');
  }

  try {
    const payload = verifyAccessToken(match[1]);
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !mongoose.isValidObjectId(payload.sub)) {
      return sendAuthenticationError(response, 'INVALID_TOKEN', 'The bearer token is invalid.');
    }

    request.auth = { userId: payload.sub };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return sendAuthenticationError(response, 'TOKEN_EXPIRED', 'The bearer token has expired.');
    }

    return sendAuthenticationError(response, 'INVALID_TOKEN', 'The bearer token is invalid.');
  }
}
