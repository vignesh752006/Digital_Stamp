const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    businessId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Business',
      required: true,
      index:    true,
    },
    customerId: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Customer',
      default: null,
    },
    /** 'reward_unlocked' | 'new_customer' | 'general' */
    type: {
      type:    String,
      enum:    ['reward_unlocked', 'new_customer', 'general'],
      default: 'general',
    },
    title:   { type: String, required: true },
    message: { type: String, required: true },
    /** Extra context: customer email, phone, rewardName, redemptionCode, etc. */
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isRead:   { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Efficient per-business queries, newest first
notificationSchema.index({ businessId: 1, createdAt: -1 });
// Quick unread count
notificationSchema.index({ businessId: 1, isRead: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
