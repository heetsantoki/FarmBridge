const Notification = require('../models/Notification');

/**
 * Safely creates a notification without throwing or interrupting the primary business transaction.
 */
async function createNotification({ userId, type = 'system', title, message, link = '/home' }) {
  try {
    if (!userId || !title || !message) return null;
    const notif = new Notification({
      user: userId,
      type,
      title,
      message,
      link,
    });
    await notif.save();
    return notif;
  } catch (err) {
    console.warn('[NotifyHelper] Failed to create notification:', err.message);
    return null;
  }
}

module.exports = { createNotification };
