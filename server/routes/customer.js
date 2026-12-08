const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { verifyFirebaseToken } = require('../middleware/firebaseAuth');
const Customer = require('../models/Customer');
const Business = require('../models/Business');
const CustomerBusinessLink = require('../models/CustomerBusinessLink');
const ActivityLog = require('../models/ActivityLog');

// ── POST /api/customer/auth/verify ────────────────────────────────────────────
// Verifies Firebase ID token. Creates Customer record on first sign-in,
// or fetches the existing one. Called by the client on every auth state change.
router.post('/auth/verify', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid, email, name, picture } = req.firebaseUser;

    let customer = await Customer.findOne({ firebaseUid: uid });

    if (!customer) {
      // First time this Firebase user has signed in — create record
      customer = await Customer.create({
        firebaseUid: uid,
        name:  name  || (email ? email.split('@')[0] : 'Customer'),
        email: email?.toLowerCase() || '',
        phone: null,
      });
    } else {
      // Update displayName / email if they changed in Firebase
      let dirty = false;
      if (name && customer.name !== name) { customer.name = name; dirty = true; }
      if (email && customer.email !== email.toLowerCase()) {
        customer.email = email.toLowerCase(); dirty = true;
      }
      if (dirty) await customer.save();
    }

    res.json({ message: 'Verified.', customer });
  } catch (err) {
    console.error('customer/auth/verify error:', err);
    res.status(500).json({ message: 'Server error during verification.' });
  }
});

// ── POST /api/customer/join ───────────────────────────────────────────────────
// Links a customer to a business via QR code value.
// Creates CustomerBusinessLink if not already linked.
router.post('/join', verifyFirebaseToken, async (req, res) => {
  try {
    const { qrCodeValue } = req.body;
    if (!qrCodeValue) {
      return res.status(400).json({ message: 'qrCodeValue is required.' });
    }

    const customer = await Customer.findOne({ firebaseUid: req.firebaseUser.uid });
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found. Please call /auth/verify first.' });
    }

    const business = await Business.findOne({ qrCodeValue, isActive: true }).select('-passwordHash');
    if (!business) {
      return res.status(404).json({ message: 'Business not found or is currently inactive.' });
    }

    let link = await CustomerBusinessLink.findOne({
      customerId: customer._id,
      businessId: business._id,
    });
    const isNew = !link;

    if (isNew) {
      link = await CustomerBusinessLink.create({
        customerId: customer._id,
        businessId: business._id,
      });

      await ActivityLog.create({
        businessId: business._id,
        customerId: customer._id,
        type:    'customer_registered',
        message: `${customer.name} joined ${business.name}`,
      });
    }

    res.json({
      message: isNew ? 'Successfully joined business!' : 'Already linked to this business.',
      isNew,
      business,
      link,
    });
  } catch (err) {
    console.error('customer/join error:', err);
    res.status(500).json({ message: 'Server error joining business.' });
  }
});

// ── GET /api/customer/me/businesses ──────────────────────────────────────────
// Returns all businesses this customer is linked to, with stamp/reward data.
router.get('/me/businesses', verifyFirebaseToken, async (req, res) => {
  try {
    const customer = await Customer.findOne({ firebaseUid: req.firebaseUser.uid });
    if (!customer) return res.status(404).json({ message: 'Customer not found.' });

    const links = await CustomerBusinessLink.find({ customerId: customer._id })
      .populate({
        path:   'businessId',
        select: '-passwordHash',
      })
      .sort({ createdAt: -1 });

    // Filter out links whose business was deleted
    const valid = links.filter((l) => l.businessId != null);

    res.json({ customer, links: valid });
  } catch (err) {
    console.error('customer/me/businesses error:', err);
    res.status(500).json({ message: 'Server error fetching businesses.' });
  }
});

// ── GET /api/customer/me/card/:businessId ─────────────────────────────────────
// Returns detailed card data for one business: link (stamps, rewardStatus,
// redemptionCode) + business info + computed rewardExpiresAt.
router.get('/me/card/:businessId', verifyFirebaseToken, async (req, res) => {
  try {
    const customer = await Customer.findOne({ firebaseUid: req.firebaseUser.uid });
    if (!customer) return res.status(404).json({ message: 'Customer not found.' });

    const link = await CustomerBusinessLink.findOne({
      customerId: customer._id,
      businessId: req.params.businessId,
    }).populate({ path: 'businessId', select: '-passwordHash' });

    if (!link) {
      return res.status(404).json({ message: 'Not linked to this business.' });
    }

    // Compute reward expiry from unlock timestamp + business setting
    let rewardExpiresAt = null;
    if (link.rewardStatus === 'unlocked' && link.rewardUnlockedAt && link.businessId) {
      const ms = link.businessId.rewardExpiryDays * 24 * 60 * 60 * 1000;
      rewardExpiresAt = new Date(link.rewardUnlockedAt.getTime() + ms);
    }

    res.json({ customer, link, rewardExpiresAt });
  } catch (err) {
    console.error('customer/me/card error:', err);
    res.status(500).json({ message: 'Server error fetching card.' });
  }
});

// ── GET /api/customer/me/activity/:businessId ─────────────────────────────────
// Activity log entries for this customer at a specific business.
router.get('/me/activity/:businessId', verifyFirebaseToken, async (req, res) => {
  try {
    const customer = await Customer.findOne({ firebaseUid: req.firebaseUser.uid });
    if (!customer) return res.status(404).json({ message: 'Customer not found.' });

    const activities = await ActivityLog.find({
      customerId: customer._id,
      businessId: req.params.businessId,
    })
      .sort({ timestamp: -1 })
      .limit(100);

    res.json({ activities });
  } catch (err) {
    console.error('customer/me/activity error:', err);
    res.status(500).json({ message: 'Server error fetching activity.' });
  }
});

module.exports = router;
