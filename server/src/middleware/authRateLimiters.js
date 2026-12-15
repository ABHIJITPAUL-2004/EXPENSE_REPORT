import { rateLimit } from 'express-rate-limit';

function createAuthRateLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        error: {
          code: 'AUTH_RATE_LIMITED',
          message: 'Too many authentication attempts. Try again later.',
        },
      });
    },
  });
}

export const registerRateLimiter = createAuthRateLimiter();
export const loginRateLimiter = createAuthRateLimiter();
