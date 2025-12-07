import express from 'express';
import {
  createChat,
  getUserChats,
  getChatDetails,
  updateGroupChat,
  deleteChat,
  leaveGroupChat,
} from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import {
  createChatValidation,
  validate,
  mongoIdValidation,
  paginationValidation,
} from '../utils/validators.js';

const router = express.Router();

// All chat routes require authentication
router.use(authenticate);

// Create new chat
router.post(
  '/',
  uploadSingle('groupIcon'),
  createChatValidation,
  validate,
  createChat
);

// Get user chats
router.get('/', paginationValidation, validate, getUserChats);

// Get chat details
router.get('/:chatId', mongoIdValidation('chatId'), validate, getChatDetails);

// Update group chat
router.put(
  '/:chatId',
  uploadSingle('groupIcon'),
  mongoIdValidation('chatId'),
  validate,
  updateGroupChat
);

// Delete chat
router.delete('/:chatId', mongoIdValidation('chatId'), validate, deleteChat);

// Leave group chat
router.post(
  '/:chatId/leave',
  mongoIdValidation('chatId'),
  validate,
  leaveGroupChat
);

export default router;
