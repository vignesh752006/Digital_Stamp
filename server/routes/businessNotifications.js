const express = require('express');
const router  = express.Router();
const { authenticateBusiness } = require('../middleware/businessAuth');
const Notification = require('../models/Notification');

// ── GET /api/business/notifications ──────────────────────────────────────────
// Returns recent notifications for this business (newest 50)
router.get('/', authenticateBusiness, async (req, res) => {
  try {
    const notifications = await Notification.find({ businessId: req.business.id })
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await Notification.countDocuments({
      businessId: req.business.id,
      isRead:     false,
    });

    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error('GET /notifications error:', err);
    res.status(500).json({ message: 'Server error fetching notifications.' });
  }
});

// ── PATCH /api/business/notifications/read-all ────────────────────────────────
// Mark all notifications for this business as read
router.patch('/read-all', authenticateBusiness, async (req, res) => {
  try {
    await Notification.updateMany(
      { businessId: req.business.id, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('PATCH /notifications/read-all error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── PATCH /api/business/notifications/:id/read ────────────────────────────────
// Mark a single notification as read
router.patch('/:id/read', authenticateBusiness, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, businessId: req.business.id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!notification) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ notification });
  } catch (err) {
    console.error('PATCH /notifications/:id/read error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
