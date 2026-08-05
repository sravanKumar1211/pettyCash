import express from 'express';
import reportController from '../controllers/reportController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get(
  '/:reportType',
  protect,
  authorize('Staff', 'Principal', 'Finance Head'),
  reportController.getReport
);
router.get(
  '/:reportType/export',
  protect,
  authorize('Staff', 'Principal', 'Finance Head'),
  reportController.exportReport
);

export default router;
