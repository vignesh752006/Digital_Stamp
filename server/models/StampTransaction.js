const mongoose = require('mongoose');

const stampTransactionSchema = new mongoose.Schema(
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
    // The staff member who issued the stamps (optional if issued via QR)
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
    },
    stampsAdded: {
      type: Number,
      required: [true, 'Stamps added is required'],
      min: [1, 'At least 1 stamp must be added'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

module.exports = mongoose.model('StampTransaction', stampTransactionSchema);
