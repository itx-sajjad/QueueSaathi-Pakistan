class AppError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code || 'ERROR';
    this.details = details;
    this.isAppError = true;
  }
}
const E = {
  badRequest: (m, c, d) => new AppError(400, m, c || 'BAD_REQUEST', d),
  unauthorized: (m = 'Authentication required') => new AppError(401, m, 'UNAUTHORIZED'),
  forbidden: (m = 'You do not have permission to do that') => new AppError(403, m, 'FORBIDDEN'),
  notFound: (m = 'Not found') => new AppError(404, m, 'NOT_FOUND'),
  conflict: (m, c) => new AppError(409, m, c || 'CONFLICT'),
  unprocessable: (m, c) => new AppError(422, m, c || 'UNPROCESSABLE'),
};
module.exports = { AppError, E };
