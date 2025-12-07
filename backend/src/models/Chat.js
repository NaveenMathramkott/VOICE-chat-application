import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    chatType: {
      type: String,
      enum: ['direct', 'group'],
      required: true,
      default: 'direct',
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    groupName: {
      type: String,
      trim: true,
      maxlength: [100, 'Group name cannot exceed 100 characters'],
    },
    groupIcon: {
      type: String,
      default: '',
    },
    groupAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
    },
    unreadCount: {
      type: Map,
      of: Number,
      default: {},
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
chatSchema.index({ participants: 1 });
chatSchema.index({ chatType: 1 });
chatSchema.index({ updatedAt: -1 });

// Validate participants for direct chat
chatSchema.pre('save', function (next) {
  if (this.chatType === 'direct' && this.participants.length !== 2) {
    return next(new Error('Direct chat must have exactly 2 participants'));
  }
  if (this.chatType === 'group' && this.participants.length < 2) {
    return next(new Error('Group chat must have at least 2 participants'));
  }
  next();
});

// Method to increment unread count for a user
chatSchema.methods.incrementUnreadCount = function (userId) {
  const currentCount = this.unreadCount.get(userId.toString()) || 0;
  this.unreadCount.set(userId.toString(), currentCount + 1);
  return this.save();
};

// Method to reset unread count for a user
chatSchema.methods.resetUnreadCount = function (userId) {
  this.unreadCount.set(userId.toString(), 0);
  return this.save();
};

// Method to check if user is participant
chatSchema.methods.isParticipant = function (userId) {
  return this.participants.some((participant) => participant.toString() === userId.toString());
};

const Chat = mongoose.model('Chat', chatSchema);

export default Chat;
