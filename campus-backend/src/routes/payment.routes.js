const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');

const router = express.Router();

// Initialize Razorpay
let razorpayInstance = null;
try {
  if (process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpayInstance = new Razorpay({
      key_id: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  } else {
    console.warn('[WARNING] Razorpay keys not found in .env');
  }
} catch (error) {
  console.error('[ERROR] Failed to initialize Razorpay:', error);
}

/**
 * Route: POST /api/payments/create-order
 * Description: Creates a Razorpay Order ID for checkout
 */
router.post('/create-order', async (req, res) => {
  try {
    const { amount, eventId, userId } = req.body;

    if (!amount) {
      return res.status(400).json({ error: 'Amount is required' });
    }

    if (!razorpayInstance) {
      return res.status(500).json({ error: 'Razorpay is not configured on the server' });
    }

    // Razorpay amount is in smallest currency unit (paise for INR)
    const options = {
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt: `rcpt_${(userId || '').slice(0, 8)}_${(eventId || 'evt').slice(0, 8)}_${Date.now().toString().slice(-4)}`,
    };

    const order = await razorpayInstance.orders.create(options);

    res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.error('[ERROR] Razorpay Create Order Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

module.exports = router;
