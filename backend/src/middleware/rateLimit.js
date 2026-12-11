const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const make = (max, windowMs, message) => rateLimit({
  windowMs, max, standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message } },
});
module.exports = {
  authLimiter: make(env.rate.authMax, 15 * 60 * 1000, 'Too many attempts. Please wait a few minutes and try again.'),
  bookingLimiter: make(env.rate.bookingMax, 5 * 60 * 1000, 'Too many booking requests. Please slow down.'),
  apiLimiter: make(env.rate.apiMax, 15 * 60 * 1000, 'Too many requests. Please slow down.'),
};
