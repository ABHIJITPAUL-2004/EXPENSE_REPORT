import { HttpError } from '../utils/httpError.js';

export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error);

  if (error instanceof HttpError) {
    return response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details && { details: error.details }),
      },
    });
  }

  if (error?.code === 11000) {
    return response.status(409).json({
      error: { code: 'EMAIL_IN_USE', message: 'An account with this email already exists.' },
    });
  }

  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({
      error: { code: 'MALFORMED_JSON', message: 'Request body must contain valid JSON.' },
    });
  }

  if (error?.type === 'entity.too.large') {
    return response.status(413).json({
      error: { code: 'REQUEST_TOO_LARGE', message: 'Request body is too large.' },
    });
  }

  if (error?.name === 'MongoServerSelectionError' || error?.name === 'MongooseError') {
    return response.status(503).json({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is temporarily unavailable.' },
    });
  }

  console.error('Unhandled request error:', error?.message || 'Unknown error');
  return response.status(500).json({
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error.' },
  });
}
