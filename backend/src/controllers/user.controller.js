import User from '../models/User.js';
import Chat from '../models/Chat.js';
import { successResponse, errorResponse, getPaginationParams } from '../utils/helpers.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadToFirebase, deleteFromFirebase } from '../services/firebase-storage.service.js';

/**
 * Get user profile
 * GET /api/users/profile/:userId
 */
export const getUserProfile = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
    );
  }

  res.json(
    successResponse(user.getPublicProfile())
  );
});

/**
 * Update user profile
 * PUT /api/users/profile
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const { username, bio } = req.body;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
    );
  }

  // Update fields
  if (username) user.username = username;
  if (bio !== undefined) user.bio = bio;

  // Handle profile picture upload
  if (req.file) {
    // Delete old profile picture from Firebase Storage if exists
    if (user.profilePicture) {
      // Extract the file path from the URL
      // URL format: https://storage.googleapis.com/bucket-name/path/to/file.jpg
      const urlParts = user.profilePicture.split('/');
      const bucketIndex = urlParts.indexOf(urlParts.find(part => part.includes('.appspot.com') || part === 'storage.googleapis.com'));
      if (bucketIndex !== -1 && urlParts.length > bucketIndex + 1) {
        const oldKey = urlParts.slice(bucketIndex + 1).join('/');
        await deleteFromFirebase(oldKey).catch((err) =>
          console.error('Error deleting old profile picture:', err)
        );
      }
    }

    // Upload new profile picture
    const uploadResult = await uploadToFirebase(req.file, 'profile-pictures');
    user.profilePicture = uploadResult.url;
  }

  await user.save();

  res.json(
    successResponse(user.getPublicProfile(), SUCCESS_MESSAGES.PROFILE_UPDATED)
  );
});

/**
 * Search users
 * GET /api/users/search?q=searchTerm
 */
export const searchUsers = asyncHandler(async (req, res) => {
  const { q: searchTerm } = req.query;
  const { page, limit, skip } = getPaginationParams(req.query);

  const searchRegex = new RegExp(searchTerm, 'i');

  const users = await User.find({
    $or: [
      { username: searchRegex },
      { email: searchRegex },
    ],
    isActive: true,
  })
    .select('username email profilePicture bio status')
    .limit(limit)
    .skip(skip);

  const total = await User.countDocuments({
    $or: [
      { username: searchRegex },
      { email: searchRegex },
    ],
    isActive: true,
  });

  res.json(
    successResponse({
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  );
});

/**
 * Update user status
 * PUT /api/users/status
 */
export const updateStatus = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const { status } = req.body;

  const user = await User.findByIdAndUpdate(
    userId,
    { status, lastSeen: new Date() },
    { new: true }
  );

  if (!user) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
    );
  }

  res.json(
    successResponse({ status: user.status }, 'Status updated successfully')
  );
});

/**
 * Get user contacts (users they've chatted with)
 * GET /api/users/contacts
 */
export const getContacts = asyncHandler(async (req, res) => {
  const userId = req.userId;

  // Find all chats the user is part of
  const chats = await Chat.find({
    participants: userId,
    isActive: true,
  }).populate('participants', 'username email profilePicture status lastSeen');

  // Extract unique contacts from chats
  const contactsSet = new Set();
  chats.forEach((chat) => {
    chat.participants.forEach((participant) => {
      if (participant._id.toString() !== userId) {
        contactsSet.add(JSON.stringify(participant));
      }
    });
  });

  const contacts = Array.from(contactsSet).map((contact) => JSON.parse(contact));

  res.json(
    successResponse({ contacts })
  );
});

/**
 * Update FCM token
 * PUT /api/users/fcm-token
 */
export const updateFCMToken = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const { fcmToken } = req.body;

  const user = await User.findByIdAndUpdate(
    userId,
    { fcmToken },
    { new: true }
  );

  if (!user) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.USER_NOT_FOUND)
    );
  }

  res.json(
    successResponse(null, 'FCM token updated successfully')
  );
});

export default {
  getUserProfile,
  updateProfile,
  searchUsers,
  updateStatus,
  getContacts,
  updateFCMToken,
};
