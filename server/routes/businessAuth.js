const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Business = require('../models/Business');
const { authenticateBusiness } = require('../middleware/businessAuth');

// ── POST /api/business/auth/login ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const business = await Business.findOne({ email: email.toLowerCase().trim() });
    if (!business || !business.isActive) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, business.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: business._id.toString(), role: 'business' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    const result = business.toObject();
    delete result.passwordHash;

    res.json({ message: 'Login successful.', token, business: result });
  } catch (err) {
    console.error('business/auth/login error:', err);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

// ── GET /api/business/auth/me ─────────────────────────────────────────────────
// Returns current business data (used on dashboard mount to hydrate context)
router.get('/me', authenticateBusiness, async (req, res) => {
  try {
    const business = await Business.findById(req.business.id).select('-passwordHash');
    if (!business) return res.status(404).json({ message: 'Business not found.' });
    res.json({ business });
  } catch (err) {
    console.error('business/auth/me error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
