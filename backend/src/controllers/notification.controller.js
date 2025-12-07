import Notification from '../models/Notification.js';
import { successResponse, errorResponse, getPaginationParams } from '../utils/helpers.js';
import { ERROR_MESSAGES } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * Get user notifications
 * GET /api/notifications
 */
export const getNotifications = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const { page, limit, skip } = getPaginationParams(req);
  const { type, unreadOnly } = req.query;

  // Build query
  const query = { userId };

  if (type) {
    query.type = type;
  }

  if (unreadOnly === 'true') {
    query.isRead = false;
  }

  const notifications = await Notification.find(query)
    .populate('relatedUser', 'username profilePicture')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Notification.countDocuments(query);

  // Get unread count
  const unreadCount = await Notification.getUnreadCount(userId);

  res.json({
    success: true,
    data: notifications,
    unreadCount,
    pagination: {
      currentPage: page,
      itemsPerPage: limit,
      totalItems: total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/**
 * Get unread notification count
 * GET /api/notifications/unread-count
 */
export const getUnreadCount = asyncHandler(async (req, res) => {
  const userId = req.userId;

  const count = await Notification.getUnreadCount(userId);

  res.json(
    successResponse({ count })
  );
});

/**
 * Mark notification as read
 * PUT /api/notifications/:notificationId/read
 */
export const markAsRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const userId = req.userId;

  const notification = await Notification.findOne({
    _id: notificationId,
    userId,
  });

  if (!notification) {
    return res.status(404).json(
      errorResponse('Notification not found')
    );
  }

  await notification.markAsRead();

  res.json(
    successResponse(notification, 'Notification marked as read')
  );
});

/**
 * Mark all notifications as read
 * PUT /api/notifications/mark-all-read
 */
export const markAllAsRead = asyncHandler(async (req, res) => {
  const userId = req.userId;

  await Notification.markAllAsRead(userId);

  res.json(
    successResponse(null, 'All notifications marked as read')
  );
});

/**
 * Delete notification
 * DELETE /api/notifications/:notificationId
 */
export const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const userId = req.userId;

  const result = await Notification.findOneAndDelete({
    _id: notificationId,
    userId,
  });

  if (!result) {
    return res.status(404).json(
      errorResponse('Notification not found')
    );
  }

  res.json(
    successResponse(null, 'Notification deleted successfully')
  );
});

/**
 * Clear all notifications
 * DELETE /api/notifications
 */
export const clearAllNotifications = asyncHandler(async (req, res) => {
  const userId = req.userId;

  await Notification.deleteMany({ userId });

  res.json(
    successResponse(null, 'All notifications cleared')
  );
});

export default {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
};
