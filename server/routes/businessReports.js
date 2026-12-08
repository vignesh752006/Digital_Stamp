const express = require('express');
const router  = express.Router();
const mongoose = require('mongoose');
const { authenticateBusiness } = require('../middleware/businessAuth');
const CustomerBusinessLink = require('../models/CustomerBusinessLink');
const StampTransaction     = require('../models/StampTransaction');

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseDate(str, fallback) {
  const d = str ? new Date(str) : fallback;
  return isNaN(d.getTime()) ? fallback : d;
}

/** Fill missing days in a sparse daily aggregate with 0 */
function fillDays(sparseRows, from, to) {
  const map = {};
  sparseRows.forEach((r) => { map[r.date] = r.stamps; });

  const result = [];
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(23, 59, 59, 999);

  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10);
    result.push({ date: key, stamps: map[key] ?? 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

// ── GET /api/business/reports/summary ────────────────────────────────────────
// Query params: from (ISO date), to (ISO date)
router.get('/summary', authenticateBusiness, async (req, res) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.business.id);

    const defaultFrom = new Date();
    defaultFrom.setDate(defaultFrom.getDate() - 29);
    defaultFrom.setHours(0, 0, 0, 0);
    const defaultTo = new Date();
    defaultTo.setHours(23, 59, 59, 999);

    const from = parseDate(req.query.from, defaultFrom);
    const to   = parseDate(req.query.to,   defaultTo);
    to.setHours(23, 59, 59, 999);

    const [
      customersStamped,
      stampsInRange,
      rewardsUnlockedInRange,
      rewardsRedeemedInRange,
    ] = await Promise.all([
      // Distinct customers with stamps > 0 for this business
      CustomerBusinessLink.countDocuments({ businessId, stamps: { $gt: 0 } }),

      // Total stamps issued in range
      StampTransaction.aggregate([
        { $match: { businessId, timestamp: { $gte: from, $lte: to } } },
        { $group: { _id: null, total: { $sum: '$stampsAdded' } } },
      ]),

      // Rewards unlocked in range (via ActivityLog alternative: use CustomerBusinessLink join date is tricky,
      // so track via StampTransactions' reward_unlocked — use Notification or ActivityLog)
      // Using ActivityLog is cleanest:
      mongoose.model('ActivityLog').countDocuments({
        businessId,
        type:      'reward_unlocked',
        timestamp: { $gte: from, $lte: to },
      }),

      mongoose.model('ActivityLog').countDocuments({
        businessId,
        type:      'redeemed',
        timestamp: { $gte: from, $lte: to },
      }),
    ]);

    res.json({
      from:                    from.toISOString().slice(0, 10),
      to:                      to.toISOString().slice(0, 10),
      customersStamped,
      stampsInRange:           stampsInRange[0]?.total ?? 0,
      rewardsUnlockedInRange,
      rewardsRedeemedInRange,
    });
  } catch (err) {
    console.error('GET /reports/summary error:', err);
    res.status(500).json({ message: 'Server error generating report summary.' });
  }
});

// ── GET /api/business/reports/daily ──────────────────────────────────────────
// Stamps per day for chart. Query params: from, to
router.get('/daily', authenticateBusiness, async (req, res) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.business.id);

    const defaultFrom = new Date();
    defaultFrom.setDate(defaultFrom.getDate() - 29);
    defaultFrom.setHours(0, 0, 0, 0);
    const defaultTo = new Date();
    defaultTo.setHours(23, 59, 59, 999);

    const from = parseDate(req.query.from, defaultFrom);
    const to   = parseDate(req.query.to,   defaultTo);
    to.setHours(23, 59, 59, 999);

    const raw = await StampTransaction.aggregate([
      { $match: { businessId, timestamp: { $gte: from, $lte: to } } },
      {
        $group: {
          _id:    { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'Asia/Kolkata' } },
          stamps: { $sum: '$stampsAdded' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const rows = raw.map((r) => ({ date: r._id, stamps: r.stamps }));
    res.json({ daily: fillDays(rows, from, to) });
  } catch (err) {
    console.error('GET /reports/daily error:', err);
    res.status(500).json({ message: 'Server error generating daily report.' });
  }
});

// ── GET /api/business/reports/export ─────────────────────────────────────────
// Downloads a CSV of all customers for this business
router.get('/export', authenticateBusiness, async (req, res) => {
  try {
    const links = await CustomerBusinessLink.find({ businessId: req.business.id })
      .populate({ path: 'customerId', select: 'name email phone createdAt' })
      .sort({ createdAt: -1 });

    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const header = ['Name', 'Email', 'Phone', 'Current Stamps', 'Reward Status', 'Joined'].map(escape).join(',');

    const rows = links
      .filter((l) => l.customerId)
      .map((l) => {
        const c = l.customerId;
        const joined = c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-IN') : '';
        return [
          escape(c.name),
          escape(c.email),
          escape(c.phone),
          escape(l.stamps),
          escape(l.rewardStatus),
          escape(joined),
        ].join(',');
      });

    const csv = [header, ...rows].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="stamp-card-customers.csv"');
    res.send('\uFEFF' + csv); // BOM for Excel compatibility
  } catch (err) {
    console.error('GET /reports/export error:', err);
    res.status(500).json({ message: 'Server error generating CSV.' });
  }
});

module.exports = router;
