const logger = require('../utils/logger');
const env = require('../config/env');

const notFound = (req, res) => res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.originalUrl}` } });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  if (err.isAppError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
  }
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'A record with these details already exists' } });
  }
  logger.error(err.stack || err);
  // Never leak internals (SQL, stack traces, paths) to clients.
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } });
};
module.exports = { notFound, errorHandler, env };
