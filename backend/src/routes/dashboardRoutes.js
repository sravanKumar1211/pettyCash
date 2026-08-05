import express from 'express';
import dashboardController from '../controllers/dashboardController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get(
  '/stats',
  protect,
  authorize('Staff', 'Principal', 'Finance Head'),
  dashboardController.getStats
);

export default router;
