import userService from '../services/userService.js';
import walletRepository from '../repositories/walletRepository.js';
import UserDto from '../dtos/userDto.js';
import ApiResponse from '../utils/apiResponse.js';

class UserController {
  async getProfile(req, res, next) {
    try {
      return ApiResponse.success(res, 'Profile loaded', UserDto.render(req.user));
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const user = await userService.updateProfile(req.user.id, req.body);
      return ApiResponse.success(res, 'Profile settings updated', UserDto.render(user));
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req, res, next) {
    try {
      await userService.changePassword(req.user.id, req.body);
      return ApiResponse.success(res, 'Password updated successfully.');
    } catch (error) {
      next(error);
    }
  }

  async requestEmailChange(req, res, next) {
    try {
      await userService.requestEmailChange(req.user.id, req.body);
      return ApiResponse.success(res, `A verification OTP has been sent to ${req.body.newEmail}.`);
    } catch (error) {
      next(error);
    }
  }

  async verifyEmailOtp(req, res, next) {
    try {
      const user = await userService.verifyEmailOtp(req.user.id, req.body);
      return ApiResponse.success(res, 'Email address updated successfully.', UserDto.render(user));
    } catch (error) {
      next(error);
    }
  }

  async getWallet(req, res, next) {
    try {
      const wallet = await walletRepository.findByUserId(req.user.id, req.user.role);
      return ApiResponse.success(res, 'Wallet details loaded', wallet);
    } catch (error) {
      next(error);
    }
  }

  async getWalletLedger(req, res, next) {
    try {
      const ledger = await walletRepository.getLedger(req.user.id, req.user.role);
      return ApiResponse.success(res, 'Wallet ledger loaded', ledger);
    } catch (error) {
      next(error);
    }
  }
}

export default new UserController();
