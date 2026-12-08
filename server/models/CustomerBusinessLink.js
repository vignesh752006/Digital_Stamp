const mongoose = require('mongoose');

const customerBusinessLinkSchema = new mongoose.Schema(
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
    // Current stamp count for this business
    stamps: {
      type: Number,
      default: 0,
      min: [0, 'Stamps cannot be negative'],
    },
    // Reward lifecycle state
    rewardStatus: {
      type: String,
      enum: ['locked', 'unlocked', 'redeemed'],
      default: 'locked',
    },
    // Set when rewardStatus transitions to 'unlocked'
    redemptionCode: {
      type: String,
      default: null,
    },
    rewardUnlockedAt: {
      type: Date,
      default: null,
    },
    // Timestamp of the most recent stamp event (for activity ordering)
    lastStampAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// One link per customer+business pair
customerBusinessLinkSchema.index({ customerId: 1, businessId: 1 }, { unique: true });

module.exports = mongoose.model('CustomerBusinessLink', customerBusinessLinkSchema);
