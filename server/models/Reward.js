const mongoose = require('mongoose');

const rewardSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID is required'],
    },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: [true, 'Business ID is required'],
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
    redeemedAt: {
      type: Date,
      default: null,
    },
    // Short unique code used by staff to verify reward redemption
    redemptionCode: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['locked', 'unlocked', 'redeemed'],
      default: 'locked',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Reward', rewardSchema);
