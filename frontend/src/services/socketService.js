import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config/api.config';
import useAuthStore from '../store/authStore';

class SocketService {
  socket = null;
  listeners = new Map();

  connect() {
    const { token } = useAuthStore.getState();

    if (!token) {
      console.warn('Socket connection attempted without token');
      return;
    }

    if (this.socket?.connected) return;

    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket.id);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
    });

    this.socket.on('error', (error) => {
      console.error('⚠️ Socket error:', error);
    });

    // Re-register all listeners on reconnect
    this.socket.on('reconnect', () => {
      this.listeners.forEach((callback, event) => {
        this.socket.on(event, callback);
      });
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  emit(event, data) {
    if (!this.socket?.connected) {
      console.warn(`Socket not connected, cannot emit: ${event}`);
      return;
    }
    this.socket.emit(event, data);
  }

  on(event, callback) {
    this.listeners.set(event, callback);
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  off(event) {
    this.listeners.delete(event);
    if (this.socket) {
      this.socket.off(event);
    }
  }

  // Helper methods for chat
  joinChat(chatId) {
    this.emit('join_chat', { chatId });
  }

  leaveChat(chatId) {
    this.emit('leave_chat', { chatId });
  }

  sendMessage(messageData) {
    this.emit('send_message', messageData);
  }

  sendTypingStatus(chatId, isTyping) {
    const event = isTyping ? 'typing' : 'stop_typing';
    this.emit(event, { chatId });
  }
}

const socketService = new SocketService();
export default socketService;
