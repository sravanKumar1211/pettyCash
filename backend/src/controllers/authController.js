import authService from '../services/authService.js';
import UserDto from '../dtos/userDto.js';
import ApiResponse from '../utils/apiResponse.js';

const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

class AuthController {
  async register(req, res, next) {
    try {
      const user = await authService.register(req.body);
      return ApiResponse.success(
        res,
        'Registration successful. Check your email for verification link.',
        UserDto.render(user),
        201
      );
    } catch (error) {
      next(error);
    }
  }

  async verifyEmail(req, res, next) {
    try {
      const { token } = req.query;
      if (!token) {
        return ApiResponse.error(res, 'Verification token is required', null, 400);
      }
      await authService.verifyEmail(token);
      return ApiResponse.success(res, 'Email verified successfully. You may now log in.');
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const { user, accessToken, refreshToken } = await authService.login(email, password);

      setRefreshTokenCookie(res, refreshToken);

      return ApiResponse.success(res, 'Welcome back!', {
        user: UserDto.render(user),
        accessToken,
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      const refreshToken = req.cookies.refreshToken;
      const fcmToken = req.body?.fcmToken || req.query?.fcmToken;

      await authService.logout(refreshToken, fcmToken);

      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
      });
      return ApiResponse.success(res, 'Logged out successfully.');
    } catch (error) {
      next(error);
    }
  }

  async refresh(req, res, next) {
    try {
      const refreshToken = req.cookies.refreshToken;
      if (!refreshToken) {
        return ApiResponse.error(res, 'Session token expired or missing', null, 401);
      }

      const {
        user,
        accessToken,
        refreshToken: newRefreshToken,
      } = await authService.refresh(refreshToken);
      setRefreshTokenCookie(res, newRefreshToken);

      return ApiResponse.success(res, 'Session refreshed', {
        user: UserDto.render(user),
        accessToken,
      });
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      await authService.forgotPassword(email);
      return ApiResponse.success(res, 'If an account exists, a reset link will be sent shortly.');
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { token, password } = req.body;
      await authService.resetPassword(token, password);
      return ApiResponse.success(
        res,
        'Password updated. You may now log in with your new credentials.'
      );
    } catch (error) {
      next(error);
    }
  }
}

export default new AuthController();
