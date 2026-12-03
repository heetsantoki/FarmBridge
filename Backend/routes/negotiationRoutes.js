const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authmiddleware');
const Negotiation = require('../models/Negotiation');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const { createNotification } = require('../utils/notify');
const { deductStockAndNotify } = require('../utils/stockHelper');
const { computePaymentBreakdown } = require('../utils/paymentHelper');

router.use(verifyToken);

// POST /api/negotiations - Buyer creates a price negotiation offer
router.post('/', async (req, res) => {
  try {
    const { productId, quantity, proposedPrice, message } = req.body;
    const buyerId = req.user.id;

    if (!productId || !quantity || !proposedPrice) {
      return res.status(400).json({ message: 'Product, quantity, and proposed price are required' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.farmerId.toString() === buyerId) {
      return res.status(400).json({ message: 'You cannot negotiate on your own crop listing' });
    }
    if (product.availableQuantity !== null && product.availableQuantity !== undefined && product.availableQuantity <= 0) {
      return res.status(400).json({ message: 'This crop is currently Out of Stock' });
    }

    const buyer = await User.findById(buyerId).select('firstName lastName');
    const buyerName = buyer ? `${buyer.firstName || ''} ${buyer.lastName || ''}`.trim() : 'A commercial buyer';

    const negotiation = new Negotiation({
      buyer: buyerId,
      farmer: product.farmerId,
      product: product._id,
      productName: product.name,
      productImage: product.images?.[0] || '',
      unit: product.unit || 'kg',
      originalPrice: product.priceRange.min,
      quantity: Number(quantity),
      proposedPrice: Number(proposedPrice),
      message: message || '',
      status: 'Pending',
      history: [
        {
          senderRole: 'buyer',
          price: Number(proposedPrice),
          note: message || `Offered ₹${proposedPrice}/${product.unit} for ${quantity} ${product.unit}`,
        },
      ],
    });

    await negotiation.save();

    await createNotification({
      userId: product.farmerId,
      type: 'negotiation',
      title: `New Price Bid on ${product.name}`,
      message: `${buyerName} offered ₹${proposedPrice}/${product.unit} for ${quantity} ${product.unit}.`,
      link: '/requests',
    });

    res.status(201).json({
      message: 'Price negotiation request sent to farmer!',
      negotiation,
    });
  } catch (error) {
    console.error('CREATE NEGOTIATION ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to submit negotiation' });
  }
});

// GET /api/negotiations/farmer - Farmer gets incoming bids
router.get('/farmer', async (req, res) => {
  try {
    const negotiations = await Negotiation.find({ farmer: req.user.id })
      .populate('buyer', 'firstName lastName email phone state city')
      .populate('product', 'name category images priceRange unit minQuantity')
      .sort({ updatedAt: -1 });

    res.status(200).json(negotiations);
  } catch (error) {
    console.error('FETCH FARMER NEGOTIATIONS ERROR:', error);
    res.status(500).json({ message: 'Failed to load price negotiations' });
  }
});

// GET /api/negotiations/buyer - Buyer gets outgoing bids
router.get('/buyer', async (req, res) => {
  try {
    const negotiations = await Negotiation.find({ buyer: req.user.id })
      .populate('farmer', 'firstName lastName email phone state')
      .populate('product', 'name category images priceRange unit minQuantity')
      .sort({ updatedAt: -1 });

    res.status(200).json(negotiations);
  } catch (error) {
    console.error('FETCH BUYER NEGOTIATIONS ERROR:', error);
    res.status(500).json({ message: 'Failed to load your price negotiations' });
  }
});

// PUT /api/negotiations/:id/respond - Farmer accepts/rejects/counters OR Buyer accepts/counters
router.put('/:id/respond', async (req, res) => {
  try {
    const { action, counterPrice, note } = req.body; // action: 'accept' | 'reject' | 'counter'
    const userId = req.user.id;

    const negotiation = await Negotiation.findById(req.params.id);
    if (!negotiation) {
      return res.status(404).json({ message: 'Negotiation not found' });
    }

    const isFarmer = negotiation.farmer.toString() === userId;
    const isBuyer = negotiation.buyer.toString() === userId;
    if (!isFarmer && !isBuyer) {
      return res.status(403).json({ message: 'Unauthorized to respond to this negotiation' });
    }

    if (negotiation.status === 'Ordered' || negotiation.status === 'Rejected') {
      return res.status(400).json({ message: `Negotiation is already ${negotiation.status}` });
    }

    const actorRole = isFarmer ? 'farmer' : 'buyer';

    if (action === 'accept') {
      const agreed =
        isFarmer
          ? negotiation.proposedPrice
          : negotiation.counterPrice || negotiation.proposedPrice;

      negotiation.status = 'Accepted';
      negotiation.finalAgreedPrice = agreed;
      negotiation.history.push({
        senderRole: actorRole,
        price: agreed,
        note: note || `Accepted offer at ₹${agreed}/${negotiation.unit}`,
      });

      await negotiation.save();

      const targetUser = isFarmer ? negotiation.buyer : negotiation.farmer;
      await createNotification({
        userId: targetUser,
        type: 'negotiation',
        title: `Bid Accepted for ${negotiation.productName}!`,
        message: `Agreed price: ₹${agreed}/${negotiation.unit}. ${
          isFarmer ? 'You can now place the order at this rate.' : 'Buyer confirmed the counter-offer.'
        }`,
        link: '/requests',
      });
    } else if (action === 'reject') {
      negotiation.status = 'Rejected';
      negotiation.history.push({
        senderRole: actorRole,
        price: negotiation.counterPrice || negotiation.proposedPrice,
        note: note || 'Offer declined',
      });

      await negotiation.save();

      const targetUser = isFarmer ? negotiation.buyer : negotiation.farmer;
      await createNotification({
        userId: targetUser,
        type: 'negotiation',
        title: `Price Bid Declined (${negotiation.productName})`,
        message: note || 'The negotiation offer was declined.',
        link: '/requests',
      });
    } else if (action === 'counter') {
      const nextPrice = Number(counterPrice);
      if (!nextPrice || nextPrice <= 0) {
        return res.status(400).json({ message: 'Valid counter price is required' });
      }

      if (isFarmer) {
        negotiation.counterPrice = nextPrice;
        negotiation.status = 'Countered';
      } else {
        negotiation.proposedPrice = nextPrice;
        negotiation.status = 'Pending';
      }

      negotiation.history.push({
        senderRole: actorRole,
        price: nextPrice,
        note: note || `Counter-offered ₹${nextPrice}/${negotiation.unit}`,
      });

      await negotiation.save();

      const targetUser = isFarmer ? negotiation.buyer : negotiation.farmer;
      await createNotification({
        userId: targetUser,
        type: 'negotiation',
        title: `New Counter-Offer on ${negotiation.productName}`,
        message: `${isFarmer ? 'Farmer' : 'Buyer'} counter-offered ₹${nextPrice}/${negotiation.unit}.`,
        link: '/requests',
      });
    } else {
      return res.status(400).json({ message: 'Invalid action. Use accept, reject, or counter.' });
    }

    res.status(200).json({
      message: `Negotiation updated (${negotiation.status})`,
      negotiation,
    });
  } catch (error) {
    console.error('RESPOND NEGOTIATION ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to update negotiation' });
  }
});

// POST /api/negotiations/:id/convert-to-order - Buyer converts an Accepted negotiation into a live Order
router.post('/:id/convert-to-order', async (req, res) => {
  try {
    const {
      deliveryAddress,
      paymentMethod,
      paymentPlan,
      transactionRef,
      razorpayOrderId,
      razorpayPaymentId,
      paymentInstrument,
    } = req.body;
    const buyerId = req.user.id;

    const negotiation = await Negotiation.findById(req.params.id);
    if (!negotiation) return res.status(404).json({ message: 'Negotiation not found' });
    if (negotiation.buyer.toString() !== buyerId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    if (negotiation.status !== 'Accepted') {
      return res.status(400).json({ message: 'Only Accepted negotiations can be converted to an order' });
    }
    if (!deliveryAddress || !deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.phone) {
      return res.status(400).json({ message: 'Delivery street, city, and phone are required' });
    }

    const agreedPrice = negotiation.finalAgreedPrice || negotiation.proposedPrice;
    const totalAmount = agreedPrice * negotiation.quantity;

    // Validate & deduct available stock (notifies farmer if Low Stock or Out of Stock)
    await deductStockAndNotify(negotiation.product, negotiation.quantity);

    const pay = computePaymentBreakdown(totalAmount, paymentPlan, paymentMethod);

    const order = new Order({
      buyer: buyerId,
      farmer: negotiation.farmer,
      product: negotiation.product,
      productName: negotiation.productName,
      productImage: negotiation.productImage,
      quantity: negotiation.quantity,
      unit: negotiation.unit,
      pricePerUnit: agreedPrice,
      totalAmount,
      deliveryAddress: {
        street: deliveryAddress.street,
        city: deliveryAddress.city,
        state: deliveryAddress.state || 'Gujarat',
        pincode: deliveryAddress.pincode || '',
        phone: deliveryAddress.phone,
      },
      paymentMethod: pay.paymentMethod,
      paymentPlan: pay.paymentPlan,
      paymentStatus: pay.paymentStatus,
      paidAmount: pay.paidAmount,
      dueAmount: pay.dueAmount,
      transactionRef: transactionRef || razorpayPaymentId || '',
      razorpayOrderId: razorpayOrderId || '',
      razorpayPaymentId: razorpayPaymentId || '',
      paymentInstrument: paymentInstrument || pay.paymentMethod,
      notes: `Negotiated Order (Agreed at ₹${agreedPrice}/${negotiation.unit} vs original ₹${negotiation.originalPrice})`,
      status: 'Confirmed',
    });

    await order.save();

    negotiation.status = 'Ordered';
    negotiation.history.push({
      senderRole: 'buyer',
      price: agreedPrice,
      note: `Converted to Order #${order._id.toString().slice(-6).toUpperCase()}`,
    });
    await negotiation.save();

    await createNotification({
      userId: negotiation.farmer,
      type: 'order',
      title: `Negotiated Order Confirmed: ${negotiation.productName}`,
      message: `Buyer placed order for ${negotiation.quantity} ${negotiation.unit} at agreed price ₹${agreedPrice}/${negotiation.unit} (Total: ₹${totalAmount.toLocaleString('en-IN')}).`,
      link: '/sold-products',
    });

    res.status(201).json({
      message: 'Negotiated order placed successfully!',
      order,
      negotiation,
    });
  } catch (error) {
    console.error('CONVERT NEGOTIATION TO ORDER ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to place negotiated order' });
  }
});

module.exports = router;
