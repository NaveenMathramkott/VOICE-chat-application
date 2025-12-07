import express from 'express';
import {
  register,
  login,
  logout,
  refreshToken,
  getCurrentUser,
} from '../controllers/auth.controller.js';
import { authenticate, verifyRefreshToken } from '../middleware/auth.js';
import {
  registerValidation,
  loginValidation,
  validate,
} from '../utils/validators.js';

const router = express.Router();

// Register new user
router.post('/register', registerValidation, validate, register);

// Login user
router.post('/login', loginValidation, validate, login);

// Logout user (protected)
router.post('/logout', authenticate, logout);

// Refresh access token
router.post('/refresh-token', verifyRefreshToken, refreshToken);

// Get current user profile (protected)
router.get('/me', authenticate, getCurrentUser);

export default router;
