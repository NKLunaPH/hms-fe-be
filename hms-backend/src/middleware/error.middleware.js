const env = require('../config/env');

class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, _req, res, _next) {
  let status = err.status || err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected server error occurred.';
  let details = err.details;

  // Normalize common PostgreSQL constraint errors
  if (err.code === '23505') {
    status = 409;
    code = 'DUPLICATE_RECORD';
    message = err.detail || 'A record with the same unique identifier already exists.';
  } else if (err.code === '23503') {
    status = 400;
    code = 'FOREIGN_KEY_VIOLATION';
    message = 'Referenced record does not exist or cannot be removed while in use.';
  } else if (err.code === '22P02') {
    status = 400;
    code = 'INVALID_IDENTIFIER';
    message = 'Invalid ID or input syntax.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body.';
  }

  if (status >= 500 && env.nodeEnv !== 'test') {
    console.error('[PMS Error]', err);
  }

  const payload = {
    code,
    message,
  };
  if (details !== undefined) {
    payload.details = details;
  }

  res.status(status).json(payload);
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
