import express from 'express';
import requestController from '../controllers/requestController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import validate from '../middlewares/validationMiddleware.js';
import {
  createRequestSchema,
  principalReviewSchema,
  financeReviewSchema,
  respondClarificationSchema,
  issueChequeSchema,
  settleExpenseSchema,
  replenishPoolSchema,
} from '../validators/requestValidator.js';

const router = express.Router();

// Staff create request
router.post('/', protect, authorize('Staff'), validate(createRequestSchema), requestController.createRequest);

// List requests & details
router.get('/', protect, authorize('Staff', 'Principal', 'Finance Head'), requestController.getRequests);
router.get('/:id', protect, authorize('Staff', 'Principal', 'Finance Head'), requestController.getRequestById);

// Reviews & Clarification
router.post('/:id/principal-review', protect, authorize('Principal'), validate(principalReviewSchema), requestController.principalReview);
router.post('/:id/finance-review', protect, authorize('Finance Head'), validate(financeReviewSchema), requestController.financeReview);
router.post('/:id/respond-clarification', protect, authorize('Staff'), validate(respondClarificationSchema), requestController.respondClarification);

// Cheque, Wallet & Expense Workflow
router.post('/:id/issue-cheque', protect, authorize('Finance Head'), validate(issueChequeSchema), requestController.issueCheque);
router.post('/:id/credit-wallet', protect, authorize('Finance Head', 'Staff'), requestController.creditWallet);
router.post('/:id/settle-expense', protect, authorize('Staff'), validate(settleExpenseSchema), requestController.settleExpense);

// Pool Replenishment
router.post('/replenish', protect, authorize('Finance Head'), validate(replenishPoolSchema), requestController.replenishPool);

export default router;
