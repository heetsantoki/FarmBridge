const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authmiddleware');
const Review = require('../models/Review');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { createNotification } = require('../utils/notify');

// GET /api/reviews/product/:productId - Public route to get reviews for a crop listing
router.get('/product/:productId', async (req, res) => {
  try {
    const reviews = await Review.find({ product: req.params.productId }).sort({ createdAt: -1 });
    const count = reviews.length;
    const avg = count > 0 ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1)) : 0;
    res.status(200).json({ reviews, averageRating: avg, numReviews: count });
  } catch (error) {
    console.error('GET PRODUCT REVIEWS ERROR:', error);
    res.status(500).json({ message: 'Failed to fetch product reviews' });
  }
});

// GET /api/reviews/my-reviews - Protected route to get orders already reviewed by buyer
router.get('/my-reviews', verifyToken, async (req, res) => {
  try {
    const reviews = await Review.find({ buyer: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(reviews);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch your reviews' });
  }
});

// POST /api/reviews - Protected: Buyer rates & reviews a delivered order
router.post('/', verifyToken, async (req, res) => {
  try {
    const { orderId, rating, comment } = req.body;
    const buyerId = req.user.id;

    if (!orderId || !rating) {
      return res.status(400).json({ message: 'Order ID and rating (1-5) are required' });
    }

    const numericRating = Number(rating);
    if (numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.buyer.toString() !== buyerId) {
      return res.status(403).json({ message: 'You can only review your own orders' });
    }
    if (order.status !== 'Delivered') {
      return res.status(400).json({ message: 'You can review an order only after it is Delivered' });
    }

    const existing = await Review.findOne({ order: orderId });
    if (existing) {
      return res.status(400).json({ message: 'You have already reviewed this order' });
    }

    const buyer = await User.findById(buyerId).select('firstName lastName');
    const buyerName = buyer ? `${buyer.firstName || ''} ${buyer.lastName || ''}`.trim() : 'Verified Buyer';

    const review = new Review({
      product: order.product,
      order: order._id,
      buyer: buyerId,
      farmer: order.farmer,
      buyerName,
      rating: numericRating,
      comment: comment || '',
    });

    await review.save();

    // Recalculate product rating stats
    const allProductReviews = await Review.find({ product: order.product });
    const numReviews = allProductReviews.length;
    const avg = numReviews > 0
      ? Number((allProductReviews.reduce((acc, r) => acc + r.rating, 0) / numReviews).toFixed(1))
      : 0;

    await Product.findByIdAndUpdate(order.product, {
      averageRating: avg,
      numReviews,
    });

    // Notify Farmer
    await createNotification({
      userId: order.farmer,
      type: 'review',
      title: `New ${numericRating}★ Review on ${order.productName}`,
      message: `${buyerName} rated your harvest ${numericRating}/5${comment ? `: "${comment.slice(0, 60)}"` : '.'}`,
      link: '/manageProduct',
    });

    res.status(201).json({
      message: 'Thank you! Your review has been submitted.',
      review,
      averageRating: avg,
      numReviews,
    });
  } catch (error) {
    console.error('SUBMIT REVIEW ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to submit review' });
  }
});

module.exports = router;
