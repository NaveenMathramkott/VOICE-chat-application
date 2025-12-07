import { body, param, query, validationResult } from 'express-validator';

/**
 * Validation middleware to check for errors
 */
export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array(),
    });
  }
  next();
};

/**
 * Registration validation rules
 */
export const registerValidation = [
  body('username')
    .trim()
    .notEmpty()
    .withMessage('Username is required')
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
];

/**
 * Login validation rules
 */
export const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
];

/**
 * Update profile validation rules
 */
export const updateProfileValidation = [
  body('username')
    .optional()
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Bio cannot exceed 200 characters'),
];

/**
 * Send message validation rules
 */
export const sendMessageValidation = [
  body('chatId')
    .notEmpty()
    .withMessage('Chat ID is required')
    .isMongoId()
    .withMessage('Invalid chat ID'),
  
  body('content')
    .optional()
    .trim(),
  
  body('messageType')
    .notEmpty()
    .withMessage('Message type is required')
    .isIn(['text', 'image', 'video', 'audio', 'file', 'location'])
    .withMessage('Invalid message type'),
];

/**
 * Create chat validation rules
 */
export const createChatValidation = [
  body('participants')
    .isArray({ min: 1 })
    .withMessage('At least one participant is required'),
  
  body('participants.*')
    .isMongoId()
    .withMessage('Invalid participant ID'),
  
  body('chatType')
    .notEmpty()
    .withMessage('Chat type is required')
    .isIn(['direct', 'group'])
    .withMessage('Chat type must be either direct or group'),
  
  body('groupName')
    .if(body('chatType').equals('group'))
    .notEmpty()
    .withMessage('Group name is required for group chats')
    .trim()
    .isLength({ max: 100 })
    .withMessage('Group name cannot exceed 100 characters'),
];

/**
 * MongoDB ObjectId validation
 */
export const mongoIdValidation = (paramName = 'id') => [
  param(paramName)
    .isMongoId()
    .withMessage(`Invalid ${paramName}`),
];

/**
 * Pagination validation
 */
export const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
];

/**
 * Search validation
 */
export const searchValidation = [
  query('q')
    .trim()
    .notEmpty()
    .withMessage('Search query is required')
    .isLength({ min: 1 })
    .withMessage('Search query must be at least 1 character'),
];

export default {
  validate,
  registerValidation,
  loginValidation,
  updateProfileValidation,
  sendMessageValidation,
  createChatValidation,
  mongoIdValidation,
  paginationValidation,
  searchValidation,
};
