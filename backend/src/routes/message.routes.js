import express from 'express';
import {
  sendMessage,
  getChatMessages,
  markMessagesAsRead,
  deleteMessage,
  editMessage,
  getSingleMessage,
} from '../controllers/message.controller.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import {
  sendMessageValidation,
  validate,
  mongoIdValidation,
  paginationValidation,
} from '../utils/validators.js';

const router = express.Router();

// All message routes require authentication
router.use(authenticate);

// Send message
router.post(
  '/',
  uploadSingle('file'),
  sendMessageValidation,
  validate,
  sendMessage
);

// Get chat messages
router.get(
  '/:chatId',
  mongoIdValidation('chatId'),
  paginationValidation,
  validate,
  getChatMessages
);

// Get single message
router.get(
  '/single/:messageId',
  mongoIdValidation('messageId'),
  validate,
  getSingleMessage
);

// Mark messages as read
router.put(
  '/:chatId/read',
  mongoIdValidation('chatId'),
  validate,
  markMessagesAsRead
);

// Edit message
router.put(
  '/:messageId',
  mongoIdValidation('messageId'),
  validate,
  editMessage
);

// Delete message
router.delete(
  '/:messageId',
  mongoIdValidation('messageId'),
  validate,
  deleteMessage
);

export default router;
