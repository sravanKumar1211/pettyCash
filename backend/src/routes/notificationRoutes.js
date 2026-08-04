import express from 'express';
import notificationController from '../controllers/notificationController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/', protect, notificationController.getNotifications);
router.put('/read-all', protect, notificationController.markAllAsRead);
router.put('/:id/read', protect, notificationController.markAsRead);
router.delete('/:id', protect, notificationController.deleteNotification);

// FCM Token Management Endpoints
router.post('/fcm-token', protect, notificationController.registerFcmToken);
router.delete('/fcm-token', protect, notificationController.deactivateFcmToken);

export default router;
