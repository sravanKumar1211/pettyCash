import express from 'express';
import expenseController from '../controllers/expenseController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { upload } from '../services/storageService.js';

const router = express.Router();

const uploadFields = upload.fields([
  { name: 'attachments', maxCount: 10 },
  { name: 'attachments[]', maxCount: 10 },
]);

router.post('/', protect, uploadFields, expenseController.createExpense);
router.get('/', protect, expenseController.getExpenses);
router.get('/stats', protect, expenseController.getExpenseStats);

export default router;
