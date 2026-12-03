const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const verifyToken = require('../middleware/authmiddleware');

router.use(verifyToken);

function getRazorpayClient() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) {
    return null;
  }
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
}

// POST /api/payments/create-order - Create Razorpay order for 100%, 50%, or 20% amount
router.post('/create-order', async (req, res) => {
  try {
    const { amount, notes } = req.body;
    const numericAmount = Number(amount);

    if (!numericAmount || numericAmount <= 0) {
      return res.status(400).json({ message: 'Valid payment amount in INR is required' });
    }

    const rzp = getRazorpayClient();
    if (!rzp) {
      return res.status(400).json({
        message: 'Razorpay API keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) are not configured in Backend .env',
      });
    }

    const order = await rzp.client.orders.create({
      amount: Math.round(numericAmount * 100), // paise
      currency: 'INR',
      receipt: `fb_rcpt_${Date.now()}`,
      notes: notes || {},
    });

    res.status(200).json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: rzp.keyId,
    });
  } catch (error) {
    console.error('RAZORPAY CREATE ORDER ERROR:', error);
    res.status(500).json({
      message: error?.error?.description || error.message || 'Failed to create Razorpay order',
    });
  }
});

// POST /api/payments/verify - Verify HMAC SHA256 signature & extract card/UPI instrument
router.post('/verify', async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay verification fields' });
    }

    const rzp = getRazorpayClient();
    if (!rzp) {
      return res.status(400).json({ message: 'Razorpay API keys are not configured' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', rzp.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: 'Invalid Razorpay payment signature' });
    }

    // Fetch masked instrument details (e.g. Visa •••• 1111 or UPI vpa)
    let paymentInstrument = 'Razorpay Online';
    try {
      const payment = await rzp.client.payments.fetch(razorpay_payment_id);
      if (payment?.method === 'card' && payment?.card) {
        const net = payment.card.network || 'Card';
        const last4 = payment.card.last4 || '****';
        paymentInstrument = `${net} •••• ${last4}`;
      } else if (payment?.method === 'upi') {
        paymentInstrument = payment.vpa ? `UPI (${payment.vpa})` : 'Razorpay UPI';
      } else if (payment?.method) {
        paymentInstrument = `Razorpay ${payment.method.toUpperCase()}`;
      }
    } catch (fetchErr) {
      console.warn('Razorpay fetch instrument warning:', fetchErr.message);
    }

    res.status(200).json({
      success: true,
      verified: true,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      paymentInstrument,
    });
  } catch (error) {
    console.error('RAZORPAY VERIFY ERROR:', error);
    res.status(500).json({ message: error.message || 'Payment verification failed' });
  }
});

module.exports = router;
