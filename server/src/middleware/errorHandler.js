import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Catch-all handler for unmatched Express routes.
 */
export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
};

/**
 * Standardized JSON error responder. Hides internal details in production.
 */
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  }

  if (err instanceof ApiError) {
    const payload = {
      code: err.code,
      message: err.message,
    };
    if (err.details) {
      payload.details = err.details;
    }
    return res.status(err.statusCode).json({ error: payload });
  }

  const statusCode = err.statusCode || 500;
  const isProd = env.nodeEnv === 'production';

  if (!isProd) {
    console.error('[UnhandledError]', err);
  }

  return res.status(statusCode).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProd ? 'An unexpected error occurred' : err.message || 'Internal server error',
    },
  });
};
