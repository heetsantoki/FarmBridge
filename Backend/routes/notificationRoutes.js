const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authmiddleware');
const Notification = require('../models/Notification');

// All notification routes require authentication
router.use(verifyToken);

// GET /api/notifications - Fetch latest 30 notifications & unread count
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ user: userId, isRead: false }),
    ]);

    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    console.error('FETCH NOTIFICATIONS ERROR:', error);
    res.status(500).json({ message: 'Failed to load notifications' });
  }
});

// PUT /api/notifications/read-all - Mark all as read
router.put('/read-all', async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user.id, isRead: false },
      { $set: { isRead: true } }
    );
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to mark notifications read' });
  }
});

// PUT /api/notifications/:id/read - Mark single notification as read
router.put('/:id/read', async (req, res) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Notification not found' });
    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notification' });
  }
});

// DELETE /api/notifications/:id
router.delete('/:id', async (req, res) => {
  try {
    await Notification.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.status(200).json({ message: 'Notification removed' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete notification' });
  }
});

module.exports = router;
