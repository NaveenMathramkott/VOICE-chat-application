import User from '../models/User.js';
import { generateTokens } from '../utils/jwt.js';
import { successResponse, errorResponse } from '../utils/helpers.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * Register new user
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({
    $or: [{ email }, { username }],
  });

  if (existingUser) {
    return res.status(400).json(
      errorResponse(ERROR_MESSAGES.USER_EXISTS)
    );
  }

  // Create new user
  const user = new User({
    username,
    email,
    password, // Will be hashed by the pre-save hook
  });

  await user.save();

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user._id);

  res.status(201).json(
    successResponse(
      {
        user: user.getPublicProfile(),
        accessToken,
        refreshToken,
      },
      SUCCESS_MESSAGES.REGISTRATION_SUCCESS
    )
  );
});

/**
 * Login user
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password, fcmToken } = req.body;

  // Find user and include password field
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    return res.status(401).json(
      errorResponse(ERROR_MESSAGES.INVALID_CREDENTIALS)
    );
  }

  // Check password
  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    return res.status(401).json(
      errorResponse(ERROR_MESSAGES.INVALID_CREDENTIALS)
    );
  }

  // Update FCM token if provided
  if (fcmToken) {
    user.fcmToken = fcmToken;
  }

  // Update status to online
  user.status = 'online';
  user.lastSeen = new Date();
  await user.save();

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user._id);

  res.json(
    successResponse(
      {
        user: user.getPublicProfile(),
        accessToken,
        refreshToken,
      },
      SUCCESS_MESSAGES.LOGIN_SUCCESS
    )
  );
});

/**
 * Logout user
 * POST /api/auth/logout
 */
export const logout = asyncHandler(async (req, res) => {
  const userId = req.userId;

  // Update user status and clear FCM token
  await User.findByIdAndUpdate(userId, {
    status: 'offline',
    lastSeen: new Date(),
    fcmToken: '',
  });

  res.json(
    successResponse(null, SUCCESS_MESSAGES.LOGOUT_SUCCESS)
  );
});

/**
 * Refresh access token
 * POST /api/auth/refresh-token
 */
export const refreshToken = asyncHandler(async (req, res) => {
  const userId = req.userId; // Set by verifyRefreshToken middleware

  // Generate new access token
  const { accessToken } = generateTokens(userId);

  res.json(
    successResponse({ accessToken }, 'Token refreshed successfully')
  );
});

/**
 * Get current user profile
 * GET /api/auth/me
 */
export const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
    );
  }

  res.json(
    successResponse(user.getPublicProfile())
  );
});

export default {
  register,
  login,
  logout,
  refreshToken,
  getCurrentUser,
};
