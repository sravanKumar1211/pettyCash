import logger from '../utils/logger.js';
import ApiResponse from '../utils/apiResponse.js';

const errorHandler = (err, req, res, next) => {
  logger.error('🔥 Global Exception Captured:', err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = null;

  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 400;
    message = 'Database validation failed';
    errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
  }

  if (
    err.name === 'MulterError' ||
    err.message.includes('MulterError') ||
    err.message.includes('file format') ||
    err.message.includes('File too large')
  ) {
    statusCode = 400;
    message = err.message;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Invalid JSON request payload';
  }

  return ApiResponse.error(res, message, errors, statusCode);
};

export default errorHandler;
