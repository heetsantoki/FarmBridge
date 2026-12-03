const express = require('express');
const upload = require('../config/multerConfig');
const { 
  sendRegistrationOTP,
  registerUser, 
  loginUser, 
  googleAuth,
  requestPasswordReset,
  confirmPasswordReset,
  completePasswordReset,
  updateProfile, 
  getAllUsers,
  deleteAccount 
} = require('../controllers/userController');
const verifyToken = require("../middleware/authmiddleware");
const User = require('../models/User');

const router = express.Router();

// Registration with OTP
router.post('/send-otp', sendRegistrationOTP);
router.post('/register', upload.fields([{ name: 'proofDocument' }, { name: 'profilePhoto' }]), registerUser);

// Login & Google Auth
router.post('/login', loginUser);
router.post('/google-auth', upload.fields([{ name: 'proofDocument' }]), googleAuth);

// Enhanced 3-Step Password Reset
router.post('/forgot-password', requestPasswordReset);
router.post('/confirm-password-reset', confirmPasswordReset);
router.post('/reset-password', completePasswordReset);

// User Profile
router.get('/profile', verifyToken, async (req, res) => {
    try {
      const user = await User.findById(req.user.id).select("-password");
      if (!user) return res.status(404).json({ message: "User not found" });
  
      const profilePicUrl = user?.profilePhoto
        ? (user.profilePhoto.startsWith('http') ? user.profilePhoto : `http://localhost:5000/uploads/${user.profilePhoto}`)
        : "http://localhost:5000/default-avatar.png";
  
      const proofDocumentUrl = user?.proofDocument
        ? `http://localhost:5000/uploads/${user.proofDocument}`
        : "http://localhost:5000/default-proof.png";
  
      res.json({
        user: {
          ...user._doc,
          profilePhoto: profilePicUrl,
          proofDocument: proofDocumentUrl
        }
      });
    } catch (error) {
      console.error("Error fetching profile:", error);
      res.status(500).json({ message: "Server error" });
    }
});

router.put('/profile', verifyToken, upload.fields([{ name: 'proofDocument' }, { name: 'profilePhoto' }]), updateProfile);

// Tokenized Saved Cards (stores ONLY brand, last4, expiry, holderName & tokenId — never full card/CVV)
router.post('/saved-cards', verifyToken, async (req, res) => {
  try {
    const { cardNumber, expiry, holderName } = req.body;
    const digits = (cardNumber || '').replace(/\D/g, '');
    if (digits.length < 12) {
      return res.status(400).json({ message: 'Valid card number is required' });
    }
    const last4 = digits.slice(-4);
    const brand = digits.startsWith('4')
      ? 'Visa'
      : digits.startsWith('5')
      ? 'Mastercard'
      : digits.startsWith('6')
      ? 'RuPay'
      : 'Card';

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const tokenId = `tok_fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const cardEntry = {
      tokenId,
      brand,
      last4,
      expiry: (expiry || '').trim(),
      holderName: (holderName || `${user.firstName || ''} ${user.lastName || ''}`).trim(),
    };

    user.savedCards = [cardEntry, ...(user.savedCards || []).filter((c) => c.last4 !== last4)].slice(0, 5);
    await user.save();

    res.status(201).json({ message: 'Card tokenized & saved securely', card: cardEntry, savedCards: user.savedCards });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to save card' });
  }
});

router.delete('/saved-cards/:tokenId', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.savedCards = (user.savedCards || []).filter((c) => c.tokenId !== req.params.tokenId);
    await user.save();

    res.status(200).json({ message: 'Saved card removed', savedCards: user.savedCards });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to remove card' });
  }
});

router.delete('/account', verifyToken, deleteAccount);
router.get('/all', verifyToken, getAllUsers);

module.exports = router;
