import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/index.js';
import ApiResponse from '../utils/apiResponse.js';

export const protect = async (req, res, next) => {
  try {
    let token = null;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return ApiResponse.error(res, 'Authorization token is missing', null, 401);
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    const user = await User.findByPk(decoded.id);

    if (!user) {
      return ApiResponse.error(res, 'User session no longer valid', null, 401);
    }

    if (!user.isVerified) {
      return ApiResponse.error(
        res,
        'Please verify your email address to access this resource.',
        null,
        403
      );
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return ApiResponse.error(res, 'Token expired', null, 401);
    }
    return ApiResponse.error(res, 'Token is invalid', null, 401);
  }
};
