import userRepository from '../repositories/userRepository.js';
import queueService from './queueService.js';

class UserService {
  async updateProfile(userId, { name }) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    return userRepository.update(user, { name });
  }

  async changePassword(userId, { oldPassword, newPassword }) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) {
      throw new Error('Incorrect current password');
    }

    await userRepository.update(user, { password: newPassword });
  }

  async requestEmailChange(userId, { newEmail }) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const emailTaken = await userRepository.findByEmail(newEmail);
    if (emailTaken) {
      throw new Error('Email is already in use by another account');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    await userRepository.update(user, {
      tempNewEmail: newEmail,
      emailOtp: otp,
      emailOtpExpires: otpExpires,
    });

    await queueService.addEmailJob('otp-email', {
      email: newEmail,
      name: user.name,
      otp,
    });
  }

  async verifyEmailOtp(userId, { newEmail, otp }) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    if (user.tempNewEmail !== newEmail) {
      throw new Error('Verification target email mismatch');
    }

    if (user.emailOtp !== otp || new Date() > new Date(user.emailOtpExpires)) {
      throw new Error('Invalid or expired OTP code');
    }

    await userRepository.update(user, {
      email: newEmail,
      tempNewEmail: null,
      emailOtp: null,
      emailOtpExpires: null,
    });

    return user;
  }
}

export default new UserService();
