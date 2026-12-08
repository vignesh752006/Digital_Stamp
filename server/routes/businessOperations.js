const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { authenticateBusiness } = require('../middleware/businessAuth');
const Business = require('../models/Business');
const Staff = require('../models/Staff');
const Customer = require('../models/Customer');
const CustomerBusinessLink = require('../models/CustomerBusinessLink');
const StampTransaction = require('../models/StampTransaction');
const ActivityLog = require('../models/ActivityLog');
const { notifyRewardUnlocked } = require('../services/notificationService');

/** Generate an 8-character alphanumeric redemption code */
function generateRedemptionCode() {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

/**
 * Find active staff for this business whose PIN matches the entered PIN.
 * Returns the matched Staff document or null.
 */
async function matchStaffPin(businessId, pin) {
  if (!pin) return null;
  const staffList = await Staff.find({ businessId, isActive: true });
  for (const member of staffList) {
    if (await bcrypt.compare(pin, member.pin)) return member;
  }
  return null;
}

// ── GET /api/business/stats ───────────────────────────────────────────────────
router.get('/stats', authenticateBusiness, async (req, res) => {
  try {
    const businessId  = new mongoose.Types.ObjectId(req.business.id);
    const todayStart  = new Date(); todayStart.setHours(0, 0, 0, 0);

    const [
      totalCustomers,
      stampsTodayAgg,
      rewardsUnlocked,
      rewardsRedeemed,
    ] = await Promise.all([
      CustomerBusinessLink.countDocuments({ businessId }),
      StampTransaction.aggregate([
        { $match: { businessId, timestamp: { $gte: todayStart } } },
        { $group: { _id: null, total: { $sum: '$stampsAdded' } } },
      ]),
      CustomerBusinessLink.countDocuments({ businessId, rewardStatus: 'unlocked' }),
      CustomerBusinessLink.countDocuments({ businessId, rewardStatus: 'redeemed' }),
    ]);

    res.json({
      totalCustomers,
      stampsToday:    stampsTodayAgg[0]?.total ?? 0,
      rewardsUnlocked,
      rewardsRedeemed,
    });
  } catch (err) {
    console.error('GET /stats error:', err);
    res.status(500).json({ message: 'Server error fetching stats.' });
  }
});

// ── GET /api/business/customers ───────────────────────────────────────────────
// All customers linked to this business with stamp/reward data
router.get('/customers', authenticateBusiness, async (req, res) => {
  try {
    const { q } = req.query;

    const links = await CustomerBusinessLink.find({ businessId: req.business.id })
      .populate({ path: 'customerId', select: 'name email phone firebaseUid' })
      .sort({ createdAt: -1 });

    // Filter deleted customers, apply search
    let results = links.filter((l) => l.customerId != null);
    if (q?.trim()) {
      const query = q.trim().toLowerCase();
      results = results.filter((l) => {
        const c = l.customerId;
        return (
          c.name?.toLowerCase().includes(query) ||
          c.email?.toLowerCase().includes(query) ||
          c.phone?.toLowerCase().includes(query)
        );
      });
    }

    res.json({ customers: results });
  } catch (err) {
    console.error('GET /customers error:', err);
    res.status(500).json({ message: 'Server error fetching customers.' });
  }
});

// ── POST /api/business/stamps/add ─────────────────────────────────────────────
router.post('/stamps/add', authenticateBusiness, async (req, res) => {
  try {
    const { customerId, pin, amount } = req.body;
    const businessId = req.business.id;

    if (!customerId || !pin) {
      return res.status(400).json({ message: 'customerId and pin are required.' });
    }

    const [business, link, customer] = await Promise.all([
      Business.findById(businessId),
      CustomerBusinessLink.findOne({ customerId, businessId }),
      Customer.findById(customerId).select('name email'),
    ]);

    if (!business) return res.status(404).json({ message: 'Business not found.' });
    if (!link)     return res.status(404).json({ message: 'Customer not linked to this business.' });
    if (!customer) return res.status(404).json({ message: 'Customer not found.' });

    // Block if reward already unlocked — must be redeemed first
    if (link.rewardStatus === 'unlocked') {
      return res.status(400).json({
        message: `${customer.name} has an unlocked reward. Please redeem it before adding more stamps.`,
      });
    }

    // Validate staff PIN
    const staff = await matchStaffPin(businessId, pin);
    if (!staff) return res.status(401).json({ message: 'Invalid PIN. Please try again.' });

    // Calculate stamps to add
    let stampsToAdd;
    if (business.stampRuleType === 'per_visit') {
      stampsToAdd = 1;
    } else {
      const amt = parseFloat(amount);
      if (!amount || isNaN(amt) || amt <= 0) {
        return res.status(400).json({ message: 'A valid purchase amount is required.' });
      }
      stampsToAdd = Math.floor(amt / business.amountPerStamp);
      if (stampsToAdd < 1) {
        return res.status(400).json({
          message: `Minimum purchase of ₹${business.amountPerStamp} required to earn a stamp.`,
        });
      }
    }

    // Apply stamps (cap at maxStamps)
    const prevStamps = link.stamps;
    link.stamps      = Math.min(link.stamps + stampsToAdd, business.maxStamps);
    const actualAdded = link.stamps - prevStamps;
    link.lastStampAt  = new Date();

    // Check reward unlock
    let rewardUnlocked = false;
    if (link.stamps >= business.maxStamps && link.rewardStatus === 'locked') {
      link.rewardStatus    = 'unlocked';
      link.redemptionCode  = generateRedemptionCode();
      link.rewardUnlockedAt = new Date();
      rewardUnlocked       = true;
    }

    await link.save();

    // Persist transaction records
    await StampTransaction.create({
      customerId,
      businessId,
      staffId:     staff._id,
      stampsAdded: actualAdded,
    });

    await ActivityLog.create({
      businessId,
      customerId,
      staffId: staff._id,
      type:    'stamp',
      message: `${actualAdded} stamp${actualAdded > 1 ? 's' : ''} added by ${staff.name}`,
    });

    if (rewardUnlocked) {
      await ActivityLog.create({
        businessId,
        customerId,
        staffId: staff._id,
        type:    'reward_unlocked',
        message: `Reward unlocked: "${business.rewardName}" for ${customer.name}`,
      });

      // Fire notification (email + in-dashboard) — non-blocking
      notifyRewardUnlocked({
        business,
        customer,
        rewardName:     business.rewardName,
        redemptionCode: link.redemptionCode,
        staffName:      staff.name,
      }).catch((err) => console.error('[stamps/add] Notification failed:', err.message));
    }

    res.json({
      message:        `${actualAdded} stamp${actualAdded > 1 ? 's' : ''} added to ${customer.name}.`,
      stampsAdded:    actualAdded,
      totalStamps:    link.stamps,
      maxStamps:      business.maxStamps,
      rewardUnlocked,
      redemptionCode: rewardUnlocked ? link.redemptionCode : undefined,
      staffName:      staff.name,
      customerName:   customer.name,
    });
  } catch (err) {
    console.error('POST /stamps/add error:', err);
    res.status(500).json({ message: 'Server error adding stamps.' });
  }
});

// ── POST /api/business/rewards/redeem ────────────────────────────────────────
router.post('/rewards/redeem', authenticateBusiness, async (req, res) => {
  try {
    const { customerId, pin } = req.body;
    const businessId = req.business.id;

    if (!customerId || !pin) {
      return res.status(400).json({ message: 'customerId and pin are required.' });
    }

    const [link, customer, business] = await Promise.all([
      CustomerBusinessLink.findOne({ customerId, businessId }),
      Customer.findById(customerId).select('name'),
      Business.findById(businessId).select('rewardName'),
    ]);

    if (!link)     return res.status(404).json({ message: 'Customer not linked to this business.' });
    if (!customer) return res.status(404).json({ message: 'Customer not found.' });

    if (link.rewardStatus !== 'unlocked') {
      return res.status(400).json({ message: 'This customer does not have an unlocked reward.' });
    }

    // Validate staff PIN
    const staff = await matchStaffPin(businessId, pin);
    if (!staff) return res.status(401).json({ message: 'Invalid PIN. Please try again.' });

    // Redeem: reset stamps for a new cycle
    const prevCode         = link.redemptionCode;
    link.rewardStatus      = 'redeemed';
    link.stamps            = 0;
    link.redemptionCode    = null;
    link.rewardUnlockedAt  = null;

    await link.save();

    await ActivityLog.create({
      businessId,
      customerId,
      staffId: staff._id,
      type:    'redeemed',
      message: `Reward "${business.rewardName}" redeemed for ${customer.name} by ${staff.name} (code: ${prevCode})`,
    });

    res.json({
      message:      `Reward redeemed for ${customer.name}. Stamp counter reset.`,
      staffName:    staff.name,
      customerName: customer.name,
    });
  } catch (err) {
    console.error('POST /rewards/redeem error:', err);
    res.status(500).json({ message: 'Server error redeeming reward.' });
  }
});

// ── PUT /api/business/settings ────────────────────────────────────────────────
router.put('/settings', authenticateBusiness, async (req, res) => {
  try {
    const business = await Business.findById(req.business.id);
    if (!business) return res.status(404).json({ message: 'Business not found.' });

    const { stampRuleType, amountPerStamp, maxStamps, rewardName, rewardExpiryDays } = req.body;

    if (stampRuleType) business.stampRuleType = stampRuleType;
    if (maxStamps)     business.maxStamps = Number(maxStamps);
    if (rewardName?.trim()) business.rewardName = rewardName.trim();
    if (rewardExpiryDays)   business.rewardExpiryDays = Number(rewardExpiryDays);

    if (stampRuleType === 'per_amount') {
      if (!amountPerStamp || Number(amountPerStamp) < 1) {
        return res.status(400).json({ message: 'amountPerStamp must be >= 1 for per_amount rule.' });
      }
      business.amountPerStamp = Number(amountPerStamp);
    } else if (stampRuleType === 'per_visit') {
      business.amountPerStamp = null;
    }

    await business.save();

    const result = business.toObject();
    delete result.passwordHash;

    res.json({ message: 'Settings updated successfully.', business: result });
  } catch (err) {
    console.error('PUT /settings error:', err);
    res.status(500).json({ message: 'Server error updating settings.' });
  }
});

module.exports = router;
