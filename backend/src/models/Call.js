import mongoose from 'mongoose';

const callSchema = new mongoose.Schema(
  {
    caller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    callType: {
      type: String,
      enum: ['audio', 'video'],
      required: true,
    },
    status: {
      type: String,
      enum: ['initiated', 'ringing', 'accepted', 'rejected', 'missed', 'ended', 'busy', 'failed'],
      default: 'initiated',
    },
    startTime: {
      type: Date,
    },
    endTime: {
      type: Date,
    },
    duration: {
      type: Number, // in seconds
      default: 0,
    },
    roomId: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
callSchema.index({ caller: 1, createdAt: -1 });
callSchema.index({ receiver: 1, createdAt: -1 });
callSchema.index({ status: 1 });

// Calculate duration when call ends
callSchema.pre('save', function (next) {
  if (this.status === 'ended' && this.startTime && this.endTime) {
    const durationMs = this.endTime - this.startTime;
    this.duration = Math.floor(durationMs / 1000); // Convert to seconds
  }
  next();
});

// Method to accept call
callSchema.methods.accept = function () {
  this.status = 'accepted';
  this.startTime = new Date();
  return this.save();
};

// Method to reject call
callSchema.methods.reject = function () {
  this.status = 'rejected';
  this.endTime = new Date();
  return this.save();
};

// Method to end call
callSchema.methods.end = function () {
  this.status = 'ended';
  this.endTime = new Date();
  return this.save();
};

// Method to mark as missed
callSchema.methods.miss = function () {
  this.status = 'missed';
  this.endTime = new Date();
  return this.save();
};

// Static method to get call history for a user
callSchema.statics.getCallHistory = function (userId, limit = 20) {
  return this.find({
    $or: [{ caller: userId }, { receiver: userId }],
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('caller receiver', 'username profilePicture');
};

const Call = mongoose.model('Call', callSchema);

export default Call;
