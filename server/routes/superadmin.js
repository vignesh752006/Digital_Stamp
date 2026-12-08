const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const SuperAdmin = require('../models/SuperAdmin');
const Business = require('../models/Business');
const CustomerBusinessLink = require('../models/CustomerBusinessLink');
const StampTransaction = require('../models/StampTransaction');
const { protect } = require('../middleware/auth');

/**
 * POST /api/superadmin/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    const admin = await SuperAdmin.findOne({ email: email.toLowerCase().trim() });
    if (!admin) return res.status(401).json({ message: 'Invalid credentials.' });
    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials.' });
    const token = jwt.sign(
      { id: admin._id, email: admin.email, role: 'superadmin' },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({ message: 'Login successful.', token, admin: { id: admin._id, email: admin.email } });
  } catch (err) {
    console.error('SuperAdmin login error:', err);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

/**
 * GET /api/superadmin/platform-stats
 * Platform-wide overview for the super admin reporting view.
 */
router.get('/platform-stats', protect, async (req, res) => {
  try {
    const businesses = await Business.find().select('-passwordHash').sort({ createdAt: -1 });

    const stats = await Promise.all(
      businesses.map(async (biz) => {
        const [customerCount, stampsAgg] = await Promise.all([
          CustomerBusinessLink.countDocuments({ businessId: biz._id }),
          StampTransaction.aggregate([
            { $match: { businessId: biz._id } },
            { $group: { _id: null, total: { $sum: '$stampsAdded' } } },
          ]),
        ]);
        return {
          _id:           biz._id,
          name:          biz.name,
          email:         biz.email,
          isActive:      biz.isActive,
          createdAt:     biz.createdAt,
          customerCount,
          totalStamps:   stampsAgg[0]?.total ?? 0,
        };
      })
    );

    const totalBusinesses = businesses.length;
    const totalCustomers  = stats.reduce((s, b) => s + b.customerCount, 0);
    const totalStamps     = stats.reduce((s, b) => s + b.totalStamps, 0);

    res.json({ totalBusinesses, totalCustomers, totalStamps, businesses: stats });
  } catch (err) {
    console.error('GET /platform-stats error:', err);
    res.status(500).json({ message: 'Server error fetching platform stats.' });
  }
});

module.exports = router;

