import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Message from '../models/Message.js';
import Chat from '../models/Chat.js';
import Call from '../models/Call.js';
import { SOCKET_EVENTS, USER_STATUS } from '../config/constants.js';
import { sendMessageNotification } from './notification.service.js';

let io;
const onlineUsers = new Map(); // userId -> socketId mapping
const userSockets = new Map(); // socketId -> userId mapping

/**
 * Initialize Socket.IO server
 */
export const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Socket.IO middleware for authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

      if (!token) {
        return next(new Error('Authentication error: Token not provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId);

      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  // Handle socket connections
  io.on(SOCKET_EVENTS.CONNECTION, async (socket) => {
    const userId = socket.userId;
    console.log(`User connected: ${userId} (${socket.id})`);

    // Store online user
    onlineUsers.set(userId, socket.id);
    userSockets.set(socket.id, userId);

    // Update user status to online
    await User.findByIdAndUpdate(userId, {
      status: USER_STATUS.ONLINE,
      lastSeen: new Date(),
    });

    // Broadcast user online status
    socket.broadcast.emit(SOCKET_EVENTS.USER_ONLINE, { userId });

    // Join user to their personal room
    socket.join(`user:${userId}`);

    // Handle joining a chat
    socket.on(SOCKET_EVENTS.JOIN_CHAT, async (data) => {
      try {
        const { chatId } = data;
        socket.join(`chat:${chatId}`);
        console.log(`User ${userId} joined chat ${chatId}`);
      } catch (error) {
        console.error('Error joining chat:', error);
      }
    });

    // Handle leaving a chat
    socket.on(SOCKET_EVENTS.LEAVE_CHAT, (data) => {
      const { chatId } = data;
      socket.leave(`chat:${chatId}`);
      console.log(`User ${userId} left chat ${chatId}`);
    });

    // Handle sending message
    socket.on(SOCKET_EVENTS.SEND_MESSAGE, async (data) => {
      try {
        const { chatId, content, messageType, fileUrl, fileName, fileSize, mimeType } = data;

        // Create message
        const message = new Message({
          chat: chatId,
          sender: userId,
          content,
          messageType,
          fileUrl,
          fileName,
          fileSize,
          mimeType,
        });

        await message.save();
        await message.populate('sender', 'username profilePicture');

        // Update chat's last message
        await Chat.findByIdAndUpdate(chatId, { lastMessage: message._id });

        // Send message to all participants in the chat room
        io.to(`chat:${chatId}`).emit(SOCKET_EVENTS.RECEIVE_MESSAGE, {
          message,
          chatId,
        });

        // Send push notifications to offline users
        const chat = await Chat.findById(chatId).populate('participants', 'fcmToken username');
        const offlineParticipants = chat.participants.filter(
          (participant) =>
            participant._id.toString() !== userId &&
            !onlineUsers.has(participant._id.toString())
        );

        for (const participant of offlineParticipants) {
          await sendMessageNotification(participant, socket.user, message);
        }
      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicator
    socket.on(SOCKET_EVENTS.TYPING, (data) => {
      const { chatId } = data;
      socket.to(`chat:${chatId}`).emit(SOCKET_EVENTS.TYPING, {
        chatId,
        userId,
        username: socket.user.username,
      });
    });

    // Handle stop typing
    socket.on(SOCKET_EVENTS.STOP_TYPING, (data) => {
      const { chatId } = data;
      socket.to(`chat:${chatId}`).emit(SOCKET_EVENTS.STOP_TYPING, {
        chatId,
        userId,
      });
    });

    // Handle message read
    socket.on(SOCKET_EVENTS.MESSAGE_READ, async (data) => {
      try {
        const { messageId, chatId } = data;

        const message = await Message.findById(messageId);
        if (message) {
          await message.markAsRead(userId);

          // Notify sender about read receipt
          io.to(`chat:${chatId}`).emit(SOCKET_EVENTS.MESSAGE_READ, {
            messageId,
            userId,
            chatId,
          });
        }
      } catch (error) {
        console.error('Error marking message as read:', error);
      }
    });

    // Handle call initiation
    socket.on(SOCKET_EVENTS.CALL_INITIATE, async (data) => {
      try {
        const { receiverId, callType } = data;

        // Create call record
        const call = new Call({
          caller: userId,
          receiver: receiverId,
          callType,
          status: 'initiated',
          roomId: `${userId}-${receiverId}-${Date.now()}`,
        });

        await call.save();

        // Send call notification to receiver
        const receiverSocketId = onlineUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit(SOCKET_EVENTS.CALL_INITIATE, {
            callId: call._id,
            caller: socket.user.getPublicProfile(),
            callType,
            roomId: call.roomId,
          });
        } else {
          // Send push notification if receiver is offline
          const receiver = await User.findById(receiverId);
          await sendCallNotification(receiver, socket.user, callType);
        }
      } catch (error) {
        console.error('Error initiating call:', error);
        socket.emit('error', { message: 'Failed to initiate call' });
      }
    });

    // Handle call acceptance
    socket.on(SOCKET_EVENTS.CALL_ACCEPT, async (data) => {
      try {
        const { callId, callerId } = data;

        const call = await Call.findById(callId);
        if (call) {
          await call.accept();

          // Notify caller
          const callerSocketId = onlineUsers.get(callerId);
          if (callerSocketId) {
            io.to(callerSocketId).emit(SOCKET_EVENTS.CALL_ACCEPT, {
              callId,
              roomId: call.roomId,
            });
          }
        }
      } catch (error) {
        console.error('Error accepting call:', error);
      }
    });

    // Handle call rejection
    socket.on(SOCKET_EVENTS.CALL_REJECT, async (data) => {
      try {
        const { callId, callerId } = data;

        const call = await Call.findById(callId);
        if (call) {
          await call.reject();

          // Notify caller
          const callerSocketId = onlineUsers.get(callerId);
          if (callerSocketId) {
            io.to(callerSocketId).emit(SOCKET_EVENTS.CALL_REJECT, { callId });
          }
        }
      } catch (error) {
        console.error('Error rejecting call:', error);
      }
    });

    // Handle call end
    socket.on(SOCKET_EVENTS.CALL_END, async (data) => {
      try {
        const { callId, otherUserId } = data;

        const call = await Call.findById(callId);
        if (call) {
          await call.end();

          // Notify other user
          const otherSocketId = onlineUsers.get(otherUserId);
          if (otherSocketId) {
            io.to(otherSocketId).emit(SOCKET_EVENTS.CALL_END, { callId });
          }
        }
      } catch (error) {
        console.error('Error ending call:', error);
      }
    });

    // Handle WebRTC signaling
    socket.on(SOCKET_EVENTS.WEBRTC_OFFER, (data) => {
      const { receiverId, offer } = data;
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit(SOCKET_EVENTS.WEBRTC_OFFER, {
          senderId: userId,
          offer,
        });
      }
    });

    socket.on(SOCKET_EVENTS.WEBRTC_ANSWER, (data) => {
      const { callerId, answer } = data;
      const callerSocketId = onlineUsers.get(callerId);
      if (callerSocketId) {
        io.to(callerSocketId).emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
          senderId: userId,
          answer,
        });
      }
    });

    socket.on(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, (data) => {
      const { receiverId, candidate } = data;
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
          senderId: userId,
          candidate,
        });
      }
    });

    // Handle disconnect
    socket.on(SOCKET_EVENTS.DISCONNECT, async () => {
      console.log(`User disconnected: ${userId} (${socket.id})`);

      // Remove from online users
      onlineUsers.delete(userId);
      userSockets.delete(socket.id);

      // Update user status to offline
      await User.findByIdAndUpdate(userId, {
        status: USER_STATUS.OFFLINE,
        lastSeen: new Date(),
      });

      // Broadcast user offline status
      socket.broadcast.emit(SOCKET_EVENTS.USER_OFFLINE, { userId });
    });
  });

  console.log('✅ Socket.IO server initialized');
  return io;
};

/**
 * Get Socket.IO instance
 */
export const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};

/**
 * Get online users
 */
export const getOnlineUsers = () => {
  return Array.from(onlineUsers.keys());
};

/**
 * Check if user is online
 */
export const isUserOnlineSocket = (userId) => {
  return onlineUsers.has(userId);
};

/**
 * Send event to specific user
 */
export const emitToUser = (userId, event, data) => {
  const socketId = onlineUsers.get(userId);
  if (socketId && io) {
    io.to(socketId).emit(event, data);
    return true;
  }
  return false;
};

export default {
  initializeSocket,
  getIO,
  getOnlineUsers,
  isUserOnlineSocket,
  emitToUser,
};
