import Message from '../models/Message.js';
import Chat from '../models/Chat.js';
import { successResponse, errorResponse, getPaginationParams } from '../utils/helpers.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../config/constants.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadToFirebase } from '../services/firebase-storage.service.js';
import { getIO } from '../services/socket.service.js';
import { sendMessageNotification } from '../services/notification.service.js';

/**
 * Send message
 * POST /api/messages
 */
export const sendMessage = asyncHandler(async (req, res) => {
  const { chatId, content, messageType, replyTo } = req.body;
  const userId = req.userId;

  // Check if chat exists and user is participant
  const chat = await Chat.findById(chatId);

  if (!chat) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.CHAT_NOT_FOUND)
    );
  }

  if (!chat.participants.includes(userId)) {
    return res.status(403).json(
      errorResponse('You are not a participant in this chat')
    );
  }

  // Create message data
  const messageData = {
    chatId,
    sender: userId,
    content,
    messageType,
  };

  if (replyTo) {
    messageData.replyTo = replyTo;
  }

  // Handle file upload
  if (req.file) {
    const uploadResult = await uploadToFirebase(req.file, 'messages');
    messageData.fileUrl = uploadResult.url;
    messageData.fileName = req.file.originalname;
    messageData.fileSize = req.file.size;
  }

  // Create message
  const message = new Message(messageData);
  await message.save();

  // Update chat's last message and increment unread count
  chat.lastMessage = message._id;
  chat.participants.forEach((participantId) => {
    if (participantId.toString() !== userId) {
      if (!chat.unreadCount) {
        chat.unreadCount = new Map();
      }
      const currentCount = chat.unreadCount.get(participantId.toString()) || 0;
      chat.unreadCount.set(participantId.toString(), currentCount + 1);
    }
  });
  await chat.save();

  // Populate message
  const populatedMessage = await Message.findById(message._id)
    .populate('sender', 'username profilePicture')
    .populate('replyTo');

  // Emit socket event to all participants
  const io = getIO();
  chat.participants.forEach((participantId) => {
    if (participantId.toString() !== userId) {
      io.to(participantId.toString()).emit('receive_message', {
        message: populatedMessage,
        chatId,
      });
    }
  });

  // Send push notifications to offline participants
  const offlineParticipants = chat.participants.filter(
    (p) => p.toString() !== userId
  );
  
  for (const participantId of offlineParticipants) {
    await sendMessageNotification(participantId, userId, chatId, content);
  }

  res.status(201).json(
    successResponse(populatedMessage, SUCCESS_MESSAGES.MESSAGE_SENT)
  );
});

/**
 * Get chat messages
 * GET /api/messages/:chatId
 */
export const getChatMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.userId;
  const { page, limit, skip } = getPaginationParams(req.query);

  // Check if user is participant
  const chat = await Chat.findById(chatId);

  if (!chat) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.CHAT_NOT_FOUND)
    );
  }

  if (!chat.participants.includes(userId)) {
    return res.status(403).json(
      errorResponse('You are not a participant in this chat')
    );
  }

  // Get messages (exclude deleted for user)
  const messages = await Message.find({
    chatId,
    $or: [
      { deletedFor: { $ne: userId } },
      { deletedFor: { $exists: false } },
    ],
  })
    .populate('sender', 'username profilePicture')
    .populate('replyTo')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);

  const total = await Message.countDocuments({
    chatId,
    $or: [
      { deletedFor: { $ne: userId } },
      { deletedFor: { $exists: false } },
    ],
  });

  res.json(
    successResponse({
      messages: messages.reverse(),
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
 * Mark messages as read
 * PUT /api/messages/:chatId/read
 */
export const markMessagesAsRead = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.userId;

  // Update all unread messages in the chat
  await Message.updateMany(
    {
      chatId,
      sender: { $ne: userId },
      'readBy.user': { $ne: userId },
    },
    {
      $push: {
        readBy: {
          user: userId,
          readAt: new Date(),
        },
      },
    }
  );

  // Reset unread count for this user in the chat
  const chat = await Chat.findById(chatId);
  if (chat) {
    chat.unreadCount.set(userId, 0);
    await chat.save();
  }

  // Emit socket event
  const io = getIO();
  io.to(chatId).emit('messages_read', {
    chatId,
    userId,
  });

  res.json(
    successResponse(null, 'Messages marked as read')
  );
});

/**
 * Delete message
 * DELETE /api/messages/:messageId
 */
export const deleteMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { deleteForEveryone } = req.body;
  const userId = req.userId;

  const message = await Message.findById(messageId);

  if (!message) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.MESSAGE_NOT_FOUND)
    );
  }

  // Only sender can delete
  if (message.sender.toString() !== userId) {
    return res.status(403).json(
      errorResponse('You can only delete your own messages')
    );
  }

  if (deleteForEveryone) {
    // Delete for everyone (only allowed within 1 hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    if (message.createdAt < oneHourAgo) {
      return res.status(400).json(
        errorResponse('Can only delete for everyone within 1 hour of sending')
      );
    }

    message.isDeleted = true;
    message.content = 'This message was deleted';
    await message.save();
  } else {
    // Delete for self only
    if (!message.deletedFor) {
      message.deletedFor = [];
    }
    message.deletedFor.push(userId);
    await message.save();
  }

  res.json(
    successResponse(null, SUCCESS_MESSAGES.MESSAGE_DELETED)
  );
});

/**
 * Edit message
 * PUT /api/messages/:messageId
 */
export const editMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { content } = req.body;
  const userId = req.userId;

  const message = await Message.findById(messageId);

  if (!message) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.MESSAGE_NOT_FOUND)
    );
  }

  // Only sender can edit
  if (message.sender.toString() !== userId) {
    return res.status(403).json(
      errorResponse('You can only edit your own messages')
    );
  }

  // Can only edit text messages
  if (message.messageType !== 'text') {
    return res.status(400).json(
      errorResponse('Can only edit text messages')
    );
  }

  message.content = content;
  message.isEdited = true;
  await message.save();

  const populatedMessage = await Message.findById(messageId)
    .populate('sender', 'username profilePicture');

  res.json(
    successResponse(populatedMessage, 'Message edited successfully')
  );
});

/**
 * Get single message
 * GET /api/messages/single/:messageId
 */
export const getSingleMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;

  const message = await Message.findById(messageId)
    .populate('sender', 'username profilePicture')
    .populate('replyTo');

  if (!message) {
    return res.status(404).json(
      errorResponse(ERROR_MESSAGES.MESSAGE_NOT_FOUND)
    );
  }

  res.json(
    successResponse(message)
  );
});

export default {
  sendMessage,
  getChatMessages,
  markMessagesAsRead,
  deleteMessage,
  editMessage,
  getSingleMessage,
};
