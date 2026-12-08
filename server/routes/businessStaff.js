const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { authenticateBusiness } = require('../middleware/businessAuth');
const Staff = require('../models/Staff');
const StampTransaction = require('../models/StampTransaction');
const Customer = require('../models/Customer');

// ── GET /api/business/staff ───────────────────────────────────────────────────
router.get('/', authenticateBusiness, async (req, res) => {
  try {
    const staff = await Staff.find({ businessId: req.business.id })
      .select('-pin')
      .sort({ createdAt: -1 });
    res.json({ staff });
  } catch (err) {
    console.error('GET /staff error:', err);
    res.status(500).json({ message: 'Server error fetching staff.' });
  }
});

// ── POST /api/business/staff ──────────────────────────────────────────────────
router.post('/', authenticateBusiness, async (req, res) => {
  try {
    const { name, pin, role } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ message: 'Staff name is required.' });
    }
    if (!pin || !/^\d{4}$/.test(pin)) {
      return res.status(400).json({ message: 'PIN must be exactly 4 digits.' });
    }

    const pinHash = await bcrypt.hash(pin, 12);

    const member = await Staff.create({
      businessId: req.business.id,
      name:       name.trim(),
      pin:        pinHash,
      role:       role || 'staff',
    });

    const result = member.toObject();
    delete result.pin; // never return the hash

    res.status(201).json({ message: 'Staff member added.', staff: result });
  } catch (err) {
    console.error('POST /staff error:', err);
    res.status(500).json({ message: 'Server error adding staff.' });
  }
});

// ── PUT /api/business/staff/:staffId ─────────────────────────────────────────
// Update name, role, or reset PIN
router.put('/:staffId', authenticateBusiness, async (req, res) => {
  try {
    const member = await Staff.findOne({
      _id:        req.params.staffId,
      businessId: req.business.id,
    });
    if (!member) return res.status(404).json({ message: 'Staff member not found.' });

    const { name, pin, role } = req.body;

    if (name?.trim())  member.name = name.trim();
    if (role?.trim())  member.role = role.trim();

    if (pin) {
      if (!/^\d{4}$/.test(pin)) {
        return res.status(400).json({ message: 'New PIN must be exactly 4 digits.' });
      }
      member.pin = await bcrypt.hash(pin, 12);
    }

    await member.save();

    const result = member.toObject();
    delete result.pin;

    res.json({ message: 'Staff member updated.', staff: result });
  } catch (err) {
    console.error('PUT /staff/:id error:', err);
    res.status(500).json({ message: 'Server error updating staff.' });
  }
});

// ── PATCH /api/business/staff/:staffId/toggle ────────────────────────────────
// Toggle isActive
router.patch('/:staffId/toggle', authenticateBusiness, async (req, res) => {
  try {
    const member = await Staff.findOne({
      _id:        req.params.staffId,
      businessId: req.business.id,
    });
    if (!member) return res.status(404).json({ message: 'Staff member not found.' });

    member.isActive = !member.isActive;
    await member.save();

    res.json({
      message: `Staff member ${member.isActive ? 'activated' : 'deactivated'}.`,
      isActive: member.isActive,
    });
  } catch (err) {
    console.error('PATCH /staff/:id/toggle error:', err);
    res.status(500).json({ message: 'Server error toggling staff status.' });
  }
});

// ── GET /api/business/staff/audit ───────────────────────────────────────────
// Aggregate stamp totals per staff member for the audit dashboard
router.get('/audit', authenticateBusiness, async (req, res) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.business.id);
    const { from, to } = req.query;

    const match = { businessId, staffId: { $ne: null } };
    if (from || to) {
      match.timestamp = {};
      if (from) match.timestamp.$gte = new Date(from);
      if (to)   match.timestamp.$lte = new Date(new Date(to).setHours(23, 59, 59, 999));
    }

    const agg = await StampTransaction.aggregate([
      { $match: match },
      { $group: {
        _id:              '$staffId',
        totalStamps:      { $sum: '$stampsAdded' },
        transactions:     { $sum: 1 },
        lastActivity:     { $max: '$timestamp' },
        uniqueCustomers:  { $addToSet: '$customerId' },
      }},
      { $lookup: { from: 'staff', localField: '_id', foreignField: '_id', as: 'staffInfo' }},
      { $unwind: { path: '$staffInfo', preserveNullAndEmpty: true }},
      { $project: {
        _id:            0,
        staffId:        '$_id',
        name:           '$staffInfo.name',
        role:           '$staffInfo.role',
        isActive:       '$staffInfo.isActive',
        totalStamps:    1,
        transactions:   1,
        lastActivity:   1,
        uniqueCustomers: { $size: '$uniqueCustomers' },
      }},
      { $sort: { totalStamps: -1 } },
    ]);

    res.json({ audit: agg });
  } catch (err) {
    console.error('GET /staff/audit error:', err);
    res.status(500).json({ message: 'Server error fetching staff audit.' });
  }
});

// ── GET /api/business/staff/:staffId/logs ─────────────────────────────────────
// Paginated stamp-by-stamp detail for one staff member (audit trail)
router.get('/:staffId/logs', authenticateBusiness, async (req, res) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.business.id);
    const staffId    = new mongoose.Types.ObjectId(req.params.staffId);
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 25);
    const skip  = (page - 1) * limit;

    // Verify staff belongs to this business
    const member = await Staff.findOne({ _id: staffId, businessId }).select('name role');
    if (!member) return res.status(404).json({ message: 'Staff member not found.' });

    const [logs, total] = await Promise.all([
      StampTransaction.find({ businessId, staffId })
        .populate({ path: 'customerId', select: 'name email' })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StampTransaction.countDocuments({ businessId, staffId }),
    ]);

    res.json({
      staff:      { name: member.name, role: member.role },
      logs,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error('GET /staff/:id/logs error:', err);
    res.status(500).json({ message: 'Server error fetching staff logs.' });
  }
});

module.exports = router;
