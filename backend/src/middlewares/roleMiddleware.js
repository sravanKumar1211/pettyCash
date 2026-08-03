import ApiResponse from '../utils/apiResponse.js';

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return ApiResponse.error(res, 'Access denied. Insufficient privileges.', null, 403);
    }
    next();
  };
};
