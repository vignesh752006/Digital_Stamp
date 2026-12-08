const mongoose = require('mongoose');

const businessSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
    },
    logoUrl: {
      type: String,
      default: null,
    },
    email: {
      type: String,
      required: [true, 'Business email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    stampRuleType: {
      type: String,
      enum: ['per_visit', 'per_amount'],
      required: [true, 'Stamp rule type is required'],
    },
    // Only populated when stampRuleType === 'per_amount'
    amountPerStamp: {
      type: Number,
      default: null,
    },
    maxStamps: {
      type: Number,
      required: [true, 'Max stamps is required'],
      min: [1, 'Max stamps must be at least 1'],
    },
    rewardName: {
      type: String,
      required: [true, 'Reward name is required'],
      trim: true,
    },
    rewardExpiryDays: {
      type: Number,
      required: [true, 'Reward expiry days is required'],
      min: [1, 'Expiry must be at least 1 day'],
    },
    // Unique token that identifies this business's QR code
    qrCodeValue: {
      type: String,
      required: true,
      unique: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Business', businessSchema);
