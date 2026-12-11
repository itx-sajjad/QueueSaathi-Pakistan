const { E } = require('../utils/AppError');
/** validate(schema, 'body'|'query'|'params') - replaces req[part] with parsed (coerced, stripped) data. */
module.exports = (schema, part = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[part]);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(E.badRequest('Validation failed', 'VALIDATION_ERROR', details));
  }
  Object.defineProperty(req, part, { value: r.data, writable: true, configurable: true });
  next();
};
