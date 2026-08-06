import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import env from '../config/env.js';
import userRepository from '../repositories/userRepository.js';
import refreshTokenRepository from '../repositories/refreshTokenRepository.js';
import queueService from './queueService.js';
import mailService from './mailService.js';
import { UserFcmToken } from '../models/index.js';

class AuthService {
  async register(userData) {
    if (userData.role === 'Principal') {
      throw new Error('Registration with Principal role is not permitted.');
    }

    const existingUser = await userRepository.findByEmail(userData.email);
    if (existingUser) {
      throw new Error('Email is already registered');
    }

    const verificationToken = uuidv4();
    const user = await userRepository.create({
      ...userData,
      verificationToken,
      isVerified: false,
    });

    await mailService.sendVerificationEmail(user.email, user.name, verificationToken);

    return user;
  }

  async verifyEmail(token) {
    const user = await userRepository.findByVerificationToken(token);
    if (!user) {
      throw new Error('Invalid or expired verification token');
    }

    await userRepository.update(user, {
      isVerified: true,
      verificationToken: null,
    });

    return user;
  }

  async login(email, password) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new Error('Invalid email or password');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new Error('Invalid email or password');
    }

    if (!user.isVerified) {
      throw new Error('Email not verified. Please check your inbox.');
    }

    const accessToken = this.generateAccessToken(user.id);
    const refreshToken = this.generateRefreshToken(user.id);

    const decoded = jwt.decode(refreshToken);
    const expiresAt = new Date(decoded.exp * 1000);
    await refreshTokenRepository.createToken(user.id, refreshToken, expiresAt);

    return { user, accessToken, refreshToken };
  }

  async logout(token, fcmToken = null) {
    if (token) {
      await refreshTokenRepository.revokeToken(token);
    }
    if (fcmToken) {
      await UserFcmToken.destroy({ where: { fcmToken } });
    }
  }

  async refresh(token) {
    const storedToken = await refreshTokenRepository.findToken(token);
    if (!storedToken) {
      throw new Error('Refresh token is invalid or has been revoked');
    }

    if (new Date() > new Date(storedToken.expiresAt)) {
      await refreshTokenRepository.revokeToken(token);
      throw new Error('Refresh token expired');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    } catch (err) {
      await refreshTokenRepository.revokeToken(token);
      throw new Error('Invalid refresh token signature');
    }

    const user = await userRepository.findById(decoded.id);
    if (!user) {
      throw new Error('User session not found');
    }

    const newAccessToken = this.generateAccessToken(user.id);
    const newRefreshToken = this.generateRefreshToken(user.id);

    await refreshTokenRepository.revokeToken(token);

    const newDecoded = jwt.decode(newRefreshToken);
    const expiresAt = new Date(newDecoded.exp * 1000);
    await refreshTokenRepository.createToken(user.id, newRefreshToken, expiresAt);

    return { user, accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  async forgotPassword(email) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      const error = new Error('Email address not found');
      error.statusCode = 400;
      throw error;
    }
    if (!user.isVerified) {
      const error = new Error('Email not verified. Please check your inbox.');
      error.statusCode = 400;
      throw error;
    }

    const resetToken = uuidv4();
    const resetExpires = new Date(Date.now() + 3600000);

    await userRepository.update(user, {
      resetPasswordToken: resetToken,
      resetPasswordExpires: resetExpires,
    });

    await mailService.sendResetPasswordEmail(user.email, user.name, resetToken);
  }

  async resetPassword(token, newPassword) {
    if (!token || typeof token !== 'string' || token.trim() === '') {
      const error = new Error('Reset token is invalid or has expired');
      error.statusCode = 400;
      throw error;
    }
    const user = await userRepository.findByResetToken(token);
    if (!user || new Date() > new Date(user.resetPasswordExpires)) {
      const error = new Error('Reset token is invalid or has expired');
      error.statusCode = 400;
      throw error;
    }

    await userRepository.update(user, {
      password: newPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    });
  }

  generateAccessToken(userId) {
    return jwt.sign({ id: userId }, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_EXPIRY });
  }

  generateRefreshToken(userId) {
    return jwt.sign({ id: userId }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRY });
  }
}

export default new AuthService();
