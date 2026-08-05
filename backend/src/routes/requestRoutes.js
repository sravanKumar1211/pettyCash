import express from 'express';
import requestController from '../controllers/requestController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import validate from '../middlewares/validationMiddleware.js';
import {
  createRequestSchema,
  principalReviewSchema,
  financeReviewSchema,
  principalEditSchema,
  financeEditSchema,
  respondClarificationSchema,
  issueChequeSchema,
  settleExpenseSchema,
} from '../validators/requestValidator.js';

const router = express.Router();

// Staff create request
router.post(
  '/',
  protect,
  authorize('Staff'),
  validate(createRequestSchema),
  requestController.createRequest
);

// List requests & details
router.get(
  '/',
  protect,
  authorize('Staff', 'Principal', 'Finance Head'),
  requestController.getRequests
);
router.get(
  '/:id',
  protect,
  authorize('Staff', 'Principal', 'Finance Head'),
  requestController.getRequestById
);

// Reviews & Edits & Clarification
router.post(
  '/:id/principal-edit',
  protect,
  authorize('Principal'),
  validate(principalEditSchema),
  requestController.principalEdit
);
router.post(
  '/:id/principal-review',
  protect,
  authorize('Principal'),
  validate(principalReviewSchema),
  requestController.principalReview
);
router.post(
  '/:id/finance-edit',
  protect,
  authorize('Finance Head'),
  validate(financeEditSchema),
  requestController.financeEdit
);
router.post(
  '/:id/finance-review',
  protect,
  authorize('Finance Head'),
  validate(financeReviewSchema),
  requestController.financeReview
);
router.post(
  '/:id/respond-clarification',
  protect,
  authorize('Staff'),
  validate(respondClarificationSchema),
  requestController.respondClarification
);

// Cheque, Wallet & Expense Workflow
router.post(
  '/:id/issue-cheque',
  protect,
  authorize('Principal'),
  validate(issueChequeSchema),
  requestController.issueCheque
);
router.post(
  '/:id/credit-wallet',
  protect,
  authorize('Principal', 'Finance Head', 'Staff'),
  requestController.creditWallet
);
router.post(
  '/:id/settle-expense',
  protect,
  authorize('Staff'),
  validate(settleExpenseSchema),
  requestController.settleExpense
);

export default router;
