import express from 'express';
import adminController from '../controllers/adminController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

// Users / Staff CRUD
router.get('/users', protect, authorize('Principal', 'Finance Head'), adminController.getUsers);
router.post('/users', protect, authorize('Principal', 'Finance Head'), adminController.createUser);
router.put('/users/:id/role', protect, authorize('Principal', 'Finance Head'), adminController.updateUserRole);
router.put('/users/:id/toggle-verify', protect, authorize('Principal', 'Finance Head'), adminController.toggleUserVerification);

// Category CRUD
router.get('/categories', protect, adminController.getCategories);
router.post('/categories', protect, authorize('Principal', 'Finance Head'), adminController.createCategory);
router.put('/categories/:id', protect, authorize('Principal', 'Finance Head'), adminController.updateCategory);
router.delete('/categories/:id', protect, authorize('Principal', 'Finance Head'), adminController.deleteCategory);

// Holiday Calendar CRUD
router.get('/holidays', protect, adminController.getHolidays);
router.post('/holidays', protect, authorize('Principal', 'Finance Head'), adminController.createHoliday);
router.delete('/holidays/:id', protect, authorize('Principal', 'Finance Head'), adminController.deleteHoliday);

// Settings
router.get('/settings', protect, authorize('Principal', 'Finance Head'), adminController.getSettings);
router.put('/settings', protect, authorize('Principal', 'Finance Head'), adminController.updateSettings);

// Bulk Actions
router.post('/bulk-action', protect, authorize('Principal', 'Finance Head'), adminController.executeBulkAction);

// Audit Logs
router.get('/audit-logs', protect, authorize('Principal', 'Finance Head'), adminController.getAuditLogs);

export default router;
