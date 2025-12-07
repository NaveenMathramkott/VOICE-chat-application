import express from 'express';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.js';
import {
  paginationValidation,
  validate,
  mongoIdValidation,
} from '../utils/validators.js';

const router = express.Router();

// All notification routes require authentication
router.use(authenticate);

// Get user notifications
router.get('/', paginationValidation, validate, getNotifications);

// Get unread notification count
router.get('/unread-count', getUnreadCount);

// Mark all as read
router.put('/mark-all-read', markAllAsRead);

// Mark single notification as read
router.put(
  '/:notificationId/read',
  mongoIdValidation('notificationId'),
  validate,
  markAsRead
);

// Delete single notification
router.delete(
  '/:notificationId',
  mongoIdValidation('notificationId'),
  validate,
  deleteNotification
);

// Clear all notifications
router.delete('/', clearAllNotifications);

export default router;
