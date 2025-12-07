import express from 'express';
import {
  getUserProfile,
  updateProfile,
  searchUsers,
  updateStatus,
  getContacts,
  updateFCMToken,
} from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.js';
import { uploadProfilePicture } from '../middleware/upload.js';
import {
  updateProfileValidation,
  searchValidation,
  validate,
  mongoIdValidation,
} from '../utils/validators.js';

const router = express.Router();

// All user routes require authentication
router.use(authenticate);

// Get user profile by ID
router.get('/profile/:userId', mongoIdValidation('userId'), validate, getUserProfile);

// Update current user profile
router.put(
  '/profile',
  uploadProfilePicture,
  updateProfileValidation,
  validate,
  updateProfile
);

// Search users
router.get('/search', searchValidation, validate, searchUsers);

// Update user status
router.put('/status', updateStatus);

// Get user contacts
router.get('/contacts', getContacts);

// Update FCM token
router.put('/fcm-token', updateFCMToken);

export default router;
