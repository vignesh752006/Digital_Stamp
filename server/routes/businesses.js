const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/auth');
const Business = require('../models/Business');

// ── Multer configuration ──────────────────────────────────────────────────────
const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads/logos');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, WebP, or SVG are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

/** Helper: safely remove a file without throwing */
const safeUnlink = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
};

// ── GET /api/businesses ───────────────────────────────────────────────────────
router.get('/', protect, async (_req, res) => {
  try {
    const businesses = await Business.find()
      .sort({ createdAt: -1 })
      .select('-passwordHash');
    res.json({ businesses });
  } catch (err) {
    console.error('GET /businesses error:', err);
    res.status(500).json({ message: 'Server error fetching businesses.' });
  }
});

// ── GET /api/businesses/qr/:qrCodeValue — PUBLIC (no auth) ────────────────────
// Used by the customer Join page to display business info before sign-in
router.get('/qr/:qrCodeValue', async (req, res) => {
  try {
    const business = await Business.findOne({
      qrCodeValue: req.params.qrCodeValue,
      isActive: true,
    }).select('name logoUrl maxStamps rewardName rewardExpiryDays stampRuleType amountPerStamp');

    if (!business) {
      return res.status(404).json({ message: 'Business not found or no longer active.' });
    }
    res.json({ business });
  } catch (err) {
    console.error('GET /businesses/qr/:qrCodeValue error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── GET /api/businesses/:id ───────────────────────────────────────────────────
router.get('/:id', protect, async (req, res) => {
  try {
    const business = await Business.findById(req.params.id).select('-passwordHash');
    if (!business) return res.status(404).json({ message: 'Business not found.' });
    res.json({ business });
  } catch (err) {
    console.error('GET /businesses/:id error:', err);
    res.status(500).json({ message: 'Server error fetching business.' });
  }
});

// ── POST /api/businesses ──────────────────────────────────────────────────────
router.post('/', protect, upload.single('logo'), async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      stampRuleType,
      amountPerStamp,
      maxStamps,
      rewardName,
      rewardExpiryDays,
    } = req.body;

    // Validate required fields
    if (!name || !email || !password || !stampRuleType || !maxStamps || !rewardName || !rewardExpiryDays) {
      safeUnlink(req.file?.path);
      return res.status(400).json({ message: 'All required fields must be provided.' });
    }

    if (stampRuleType === 'per_amount' && (!amountPerStamp || Number(amountPerStamp) < 1)) {
      safeUnlink(req.file?.path);
      return res.status(400).json({ message: 'A valid amount per stamp is required for the per_amount rule.' });
    }

    // Check for duplicate email
    const existing = await Business.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      safeUnlink(req.file?.path);
      return res.status(409).json({ message: 'A business with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const qrCodeValue = uuidv4();
    const logoUrl = req.file ? `/uploads/logos/${req.file.filename}` : null;

    const business = await Business.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      logoUrl,
      stampRuleType,
      amountPerStamp: stampRuleType === 'per_amount' ? Number(amountPerStamp) : null,
      maxStamps: Number(maxStamps),
      rewardName: rewardName.trim(),
      rewardExpiryDays: Number(rewardExpiryDays),
      qrCodeValue,
    });

    const result = business.toObject();
    delete result.passwordHash;

    res.status(201).json({
      message: 'Business created successfully.',
      business: result,
    });
  } catch (err) {
    safeUnlink(req.file?.path);
    console.error('POST /businesses error:', err);
    res.status(500).json({ message: err.message || 'Server error creating business.' });
  }
});

// ── PUT /api/businesses/:id ───────────────────────────────────────────────────
router.put('/:id', protect, upload.single('logo'), async (req, res) => {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) {
      safeUnlink(req.file?.path);
      return res.status(404).json({ message: 'Business not found.' });
    }

    const {
      name,
      email,
      password,
      stampRuleType,
      amountPerStamp,
      maxStamps,
      rewardName,
      rewardExpiryDays,
    } = req.body;

    // Check email uniqueness if it changed
    if (email) {
      const normalizedEmail = email.toLowerCase().trim();
      if (normalizedEmail !== business.email) {
        const duplicate = await Business.findOne({
          email: normalizedEmail,
          _id: { $ne: business._id },
        });
        if (duplicate) {
          safeUnlink(req.file?.path);
          return res.status(409).json({ message: 'Another business with this email already exists.' });
        }
        business.email = normalizedEmail;
      }
    }

    if (name) business.name = name.trim();
    if (stampRuleType) business.stampRuleType = stampRuleType;
    if (stampRuleType === 'per_amount' && amountPerStamp !== undefined) {
      business.amountPerStamp = Number(amountPerStamp) || null;
    } else if (stampRuleType === 'per_visit') {
      business.amountPerStamp = null;
    }
    if (maxStamps) business.maxStamps = Number(maxStamps);
    if (rewardName) business.rewardName = rewardName.trim();
    if (rewardExpiryDays) business.rewardExpiryDays = Number(rewardExpiryDays);

    // Update password only if a new one is provided
    if (password) {
      business.passwordHash = await bcrypt.hash(password, 12);
    }

    // Handle new logo upload
    if (req.file) {
      // Remove old logo from disk
      if (business.logoUrl) {
        safeUnlink(path.join(__dirname, '..', business.logoUrl));
      }
      business.logoUrl = `/uploads/logos/${req.file.filename}`;
    }

    await business.save();

    const result = business.toObject();
    delete result.passwordHash;

    res.json({ message: 'Business updated successfully.', business: result });
  } catch (err) {
    safeUnlink(req.file?.path);
    console.error('PUT /businesses/:id error:', err);
    res.status(500).json({ message: 'Server error updating business.' });
  }
});

// ── PATCH /api/businesses/:id/deactivate — toggle isActive ───────────────────
router.patch('/:id/deactivate', protect, async (req, res) => {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) return res.status(404).json({ message: 'Business not found.' });

    business.isActive = !business.isActive;
    await business.save();

    res.json({
      message: `Business ${business.isActive ? 'activated' : 'deactivated'} successfully.`,
      isActive: business.isActive,
    });
  } catch (err) {
    console.error('PATCH /businesses/:id/deactivate error:', err);
    res.status(500).json({ message: 'Server error toggling business status.' });
  }
});

module.exports = router;
