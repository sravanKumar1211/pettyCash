import express from 'express';
import userController from '../controllers/userController.js';
import { protect } from '../middlewares/authMiddleware.js';
import validate from '../middlewares/validationMiddleware.js';
import {
  changePasswordSchema,
  changeEmailSchema,
  verifyEmailOtpSchema,
} from '../validators/authValidator.js';
import { z } from 'zod';

const router = express.Router();

const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

router.get('/profile', protect, userController.getProfile);
router.put('/profile', protect, validate(updateProfileSchema), userController.updateProfile);
router.put(
  '/change-password',
  protect,
  validate(changePasswordSchema),
  userController.changePassword
);
router.post(
  '/change-email',
  protect,
  validate(changeEmailSchema),
  userController.requestEmailChange
);
router.post(
  '/verify-email-change',
  protect,
  validate(verifyEmailOtpSchema),
  userController.verifyEmailOtp
);

router.get('/wallet', protect, userController.getWallet);
router.get('/wallet/ledger', protect, userController.getWalletLedger);

export default router;
