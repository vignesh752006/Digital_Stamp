const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: [true, 'Business ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Staff name is required'],
      trim: true,
    },
    // Hashed PIN (e.g. bcrypt of a 4-6 digit PIN)
    pin: {
      type: String,
      required: [true, 'Staff PIN is required'],
    },
    role: {
      type: String,
      trim: true,
      default: 'staff',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Staff', staffSchema);
