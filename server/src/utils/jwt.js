import jwt from 'jsonwebtoken';

const issuer = 'fintrack-api';
const audience = 'fintrack-client';

export function createAccessToken(userId) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: userId.toString(),
    issuer,
    audience,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer,
    audience,
  });
}
