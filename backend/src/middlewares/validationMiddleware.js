import ApiResponse from '../utils/apiResponse.js';

const validate = (schema) => {
  return async (req, res, next) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error.errors) {
        const formattedErrors = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        return ApiResponse.error(res, 'Request validation failed', formattedErrors, 400);
      }
      return ApiResponse.error(res, 'Invalid request parameters', error.message, 400);
    }
  };
};

export default validate;
