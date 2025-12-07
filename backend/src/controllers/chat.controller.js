import Chat from '../models/Chat.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { successResponse, errorResponse, getPaginationParams } from '../utils/helpers.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES, CHAT_TYPES } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadToFirebase } from '../services/firebase-storage.service.js';

/**
 * Create new chat
 * POST /api/chats
 */
export const createChat = asyncHandler(async (req, res) => {
  const { participants, chatType, groupName} = req.body;
  const userId = req.userId;

  // Validate chatType
  if (!Object.values(CHAT_TYPES).includes(chatType)) {
    return res.status(400).json(
      errorResponse('Invalid chat type')
    );
  }

  // For direct chat, check if chat already exists
  if (chatType === CHAT_TYPES.DIRECT) {
    if (!participants || participants.length !== 1) {
      return res.status(400).json(
        errorResponse('Direct chat requires exactly one other participant')
      );
    }

    const otherUserId = participants[0];
    const existingChat = await Chat.findOne({
      chatType: CHAT_TYPES.DIRECT,
      participants: { $all: [userId, otherUserId] },
      isActive: true,
    });

    if (existingChat) {
      return res.json(
        successResponse(existingChat, 'Chat already exists')
      );
    }

    const chatData = {
      participants: [userId, otherUserId],
      chatType: CHAT_TYPES.DIRECT,
    };

    const chat = new Chat(chatData);
    await chat.save();

    const populatedChat = await Chat.findById(chat._id).populate(
      'participants',
      'username email profilePicture status'
    );

    return res.status(201).json(
      successResponse(populatedChat, SUCCESS_MESSAGES.CHAT_CREATED)
    );
  }

  // For group chat
  if (chatType === CHAT_TYPES.GROUP) {
    if (!groupName) {
      return res.status(400).json(
        errorResponse('Group name is required for group chats')
      );
    }

    const chatData = {
      participants: [userId, ...participants],
      chatType: CHAT_TYPES.GROUP,
      groupName,
      groupAdmin: userId,
    };

    // Handle group icon upload
    if (req.file) {
      const uploadResult = await uploadToFirebase(req.file, 'group-icons');
      chatData.groupIcon = uploadResult.url;
    }

    const chat = new Chat(chatData);
    await chat.save();

    const populatedChat = await Chat.findById(chat._id).populate(
      'participants groupAdmin',
      'username email profilePicture status'
    );

    return res.status(201).json(
      successResponse(populatedChat, SUCCESS_MESSAGES.CHAT_CREATED)
    );
  }
});

/**
 * Get user chats
 * GET /api/chats
 */
export const getUserChats = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const { page, limit, skip } = getPaginationParams(req.query);

  const chats = await Chat.find({
    participants: userId,
    isActive: true,
  })
    .populate('participants', 'username email profilePicture status lastSeen')
    .populate('groupAdmin', 'username email')
    .populate('lastMessage')
    .sort({ updatedAt: -1 })
    .limit(limit)
    .skip(skip);

  const total = await Chat.countDocuments({
    participants: userId,
    isActive: true,
  });

  res.json(
    successResponse({
      chats,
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
 * Get chat details
 * GET /api/chats/:chatId
 */
export const getChatDetails = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.userId;

  const chat = await Chat.findById(chatId)
    .populate('participants', 'username email profilePicture status lastSeen')
    .populate('groupAdmin', 'username email profilePicture')
    .populate('lastMessage');

  if (!chat) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.CHAT_NOT_FOUND)
    );
  }

  // Check if user is participant
  if (!chat.participants.some((p) => p._id.toString() === userId)) {
    return res.status(403).json(
      errorResponse('You are not a participant in this chat')
    );
  }

  res.json(
    successResponse(chat)
  );
});

/**
 * Update group chat
 * PUT /api/chats/:chatId
 */
export const updateGroupChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.userId;
  const { groupName, participants } = req.body;

  const chat = await Chat.findById(chatId);

  if (!chat) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.CHAT_NOT_FOUND)
    );
  }

  // Only group admin can update group
  if (chat.groupAdmin.toString() !== userId) {
    return res.status(403).json(
      errorResponse('Only group admin can update group details')
    );
  }

  // Update group name
  if (groupName) {
    chat.groupName = groupName;
  }

  // Update participants
  if (participants && Array.isArray(participants)) {
    // Ensure admin is always in participants
    const uniqueParticipants = [...new Set([userId, ...participants])];
    chat.participants = uniqueParticipants;
  }

  // Update group icon
  if (req.file) {
    const uploadResult = await uploadToFirebase(req.file, 'group-icons');
    chat.groupIcon = uploadResult.url;
  }

  await chat.save();

  const updatedChat = await Chat.findById(chatId)
    .populate('participants groupAdmin', 'username email profilePicture status');

  res.json(
    successResponse(updatedChat, 'Group updated successfully')
  );
});

/**
 * Delete chat
 * DELETE /api/chats/:chatId
 */
export const deleteChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.userId;

  const chat = await Chat.findById(chatId);

  if (!chat) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.CHAT_NOT_FOUND)
    );
  }

  // For group chats, only admin can delete
  if (chat.chatType === CHAT_TYPES.GROUP && chat.groupAdmin.toString() !== userId) {
    return res.status(403).json(
      errorResponse('Only group admin can delete the group')
    );
  }

  // Soft delete
  chat.isActive = false;
  await chat.save();

  res.json(
    successResponse(null, 'Chat deleted successfully')
  );
});

/**
 * Leave group chat
 * POST /api/chats/:chatId/leave
 */
export const leaveGroupChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.userId;

  const chat = await Chat.findById(chatId);

  if (!chat) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.CHAT_NOT_FOUND)
    );
  }

  if (chat.chatType !== CHAT_TYPES.GROUP) {
    return res.status(400).json(
      errorResponse('Can only leave group chats')
    );
  }

  // Remove user from participants
  chat.participants = chat.participants.filter(
    (p) => p.toString() !== userId
  );

  // If user is admin, assign new admin
  if (chat.groupAdmin.toString() === userId && chat.participants.length > 0) {
    chat.groupAdmin = chat.participants[0];
  }

  // If no participants left, soft delete the chat
  if (chat.participants.length === 0) {
    chat.isActive = false;
  }

  await chat.save();

  res.json(
    successResponse(null, 'Left group successfully')
  );
});

export default {
  createChat,
  getUserChats,
  getChatDetails,
  updateGroupChat,
  deleteChat,
  leaveGroupChat,
};
