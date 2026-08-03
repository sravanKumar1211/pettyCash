import express from 'express';
import expenseController from '../controllers/expenseController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { upload } from '../services/storageService.js';

const router = express.Router();

const uploadFields = upload.fields([
  { name: 'receipt', maxCount: 1 },
  { name: 'invoice', maxCount: 1 },
  { name: 'supportingDocs', maxCount: 5 },
]);

router.post('/', protect, uploadFields, expenseController.createExpense);
router.get('/', protect, expenseController.getExpenses);
router.get('/stats', protect, expenseController.getExpenseStats);

export default router;
