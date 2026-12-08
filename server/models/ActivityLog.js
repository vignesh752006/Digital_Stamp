const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      default: null,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
    },
    type: {
      type: String,
      enum: ['stamp', 'reward_unlocked', 'redeemed', 'customer_registered'],
      required: [true, 'Activity type is required'],
    },
    message: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

// Index for efficient per-business querying in Phase 2
activityLogSchema.index({ businessId: 1, timestamp: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
