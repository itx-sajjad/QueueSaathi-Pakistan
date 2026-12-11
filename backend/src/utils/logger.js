const env = require('../config/env');
const log = (level, ...a) => { if (!env.isTest) console[level === 'error' ? 'error' : 'log'](`[${new Date().toISOString()}] ${level.toUpperCase()}`, ...a); };
module.exports = { info: (...a) => log('info', ...a), warn: (...a) => log('warn', ...a), error: (...a) => log('error', ...a) };
