const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { createNotification } = require('../utils/notify');
const Razorpay = require('razorpay');
const { deductStockAndNotify } = require('../utils/stockHelper');
const { computePaymentBreakdown } = require('../utils/paymentHelper');

// Create a new order (Buyer purchases product from Farmer)
const createOrder = async (req, res) => {
  try {
    const {
      productId,
      quantity,
      pricePerUnit,
      deliveryAddress,
      paymentMethod,
      paymentPlan,
      transactionRef,
      razorpayOrderId,
      razorpayPaymentId,
      paymentInstrument,
      notes,
    } = req.body;

    const buyerId = req.user.id;
    if (!productId || !quantity || !deliveryAddress) {
      return res.status(400).json({ message: 'Product, quantity, and delivery address are required' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const unitPrice = Number(pricePerUnit) || product.priceRange.min;
    const orderQuantity = Number(quantity);
    const totalAmount = unitPrice * orderQuantity;

    // Validate & deduct available stock (notifies farmer if Low Stock or Out of Stock)
    await deductStockAndNotify(productId, orderQuantity);

    const productImage = product.images && product.images.length > 0 ? product.images[0] : '';

    const pay = computePaymentBreakdown(totalAmount, paymentPlan, paymentMethod);
    const initialLabel =
      pay.paymentPlan === 'FULL_ONLINE'
        ? '100% Full Payment'
        : pay.paymentPlan === 'SPLIT_50_50'
          ? '50% Advance Payment'
          : pay.paymentPlan === 'COD_20_ADVANCE'
            ? '20% Advance Token'
            : 'Advance Payment';
    const initialPaymentHistory =
      pay.paidAmount > 0
        ? [
            {
              label: initialLabel,
              amount: pay.paidAmount,
              paidAt: new Date(),
              transactionRef: transactionRef || razorpayPaymentId || '',
              method: paymentInstrument || pay.paymentMethod,
            },
          ]
        : [];

    const order = new Order({
      buyer: buyerId,
      farmer: product.farmerId,
      product: product._id,
      productName: product.name,
      productImage,
      quantity: orderQuantity,
      unit: product.unit || 'kg',
      pricePerUnit: unitPrice,
      totalAmount,
      deliveryAddress: {
        street: deliveryAddress.street || '',
        city: deliveryAddress.city || '',
        state: deliveryAddress.state || '',
        pincode: deliveryAddress.pincode || '',
        phone: deliveryAddress.phone || '',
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
      paymentHistory: initialPaymentHistory,
      notes: notes || '',
    });

    await order.save();

    await createNotification({
      userId: product.farmerId,
      type: 'order',
      title: `New Order: ${product.name}`,
      message: `Order for ${orderQuantity} ${product.unit || 'kg'} worth ₹${totalAmount.toLocaleString('en-IN')} (${paymentMethod || 'Cash on Delivery'}).`,
      link: '/sold-products',
    });

    res.status(201).json({
      message: 'Order placed successfully!',
      order,
    });
  } catch (error) {
    console.error('CREATE ORDER ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to place order' });
  }
};

// Get orders received by the logged-in Farmer
const getFarmerOrders = async (req, res) => {
  try {
    const farmerId = req.user.id;
    const orders = await Order.find({ farmer: farmerId })
      .populate('buyer', 'firstName lastName email phone state city')
      .populate('farmer', 'firstName lastName email phone state')
      .populate('product', 'name category images priceRange unit')
      .sort({ createdAt: -1 });

    const safeOrders = orders.map(ord => {
      const o = ord.toObject();
      delete o.deliveryOtp; // Security: Farmer must get OTP from Buyer upon physical delivery
      if (!o.buyer) {
        o.buyer = { firstName: 'Commercial', lastName: 'Buyer (Inactive)', email: 'N/A', phone: 'N/A' };
      }
      return o;
    });

    res.status(200).json(safeOrders);
  } catch (error) {
    console.error('FETCH FARMER ORDERS ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch farmer orders' });
  }
};

// Get orders placed by the logged-in Buyer
const getBuyerOrders = async (req, res) => {
  try {
    const buyerId = req.user.id;
    const orders = await Order.find({ buyer: buyerId })
      .populate('farmer', 'firstName lastName email phone state')
      .populate('buyer', 'firstName lastName email phone state city')
      .populate('product', 'name category images priceRange unit')
      .sort({ createdAt: -1 });

    const safeOrders = orders.map(ord => {
      const o = ord.toObject();
      if (!o.farmer) {
        o.farmer = { firstName: 'FarmBridge', lastName: 'Farmer (Inactive)', email: 'N/A', phone: 'N/A' };
      }
      return o;
    });

    res.status(200).json(safeOrders);
  } catch (error) {
    console.error('FETCH BUYER ORDERS ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch buyer orders' });
  }
};

// Update order status (Farmer can confirm, dispatch, or deliver)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, paymentStatus } = req.body;
    const userId = req.user.id;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Verify user is the farmer or the buyer
    if (order.farmer.toString() !== userId && order.buyer.toString() !== userId) {
      return res.status(403).json({ message: 'Unauthorized to update this order' });
    }

    // If buyer is attempting to cancel, verify order has NOT been dispatched or delivered
    if (order.buyer.toString() === userId && (status === 'Cancelled' || status === 'Rejected')) {
      if (order.status === 'Dispatched' || order.status === 'Delivered') {
        return res.status(400).json({
          message: 'Order has already been dispatched by the farmer and cannot be cancelled.'
        });
      }
    }

    if (status) order.status = status;
    if (paymentStatus) order.paymentStatus = paymentStatus;

    // Auto-initiate refund (including real Razorpay Refund API if razorpayPaymentId exists)
    if ((status === 'Cancelled' || status === 'Rejected') && (order.paidAmount || 0) > 0 && order.refundStatus === 'None') {
      order.refundStatus = 'Initiated';
      order.refundAmount = order.paidAmount;
      order.refundDestination = order.paymentInstrument || order.paymentMethod || 'Original Payment Method';

      const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (order.razorpayPaymentId && keyId && keySecret) {
        try {
          const rzpClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
          await rzpClient.payments.refund(order.razorpayPaymentId, {
            amount: Math.round(order.paidAmount * 100),
            notes: { orderId: order._id.toString(), reason: 'Order Cancelled on FarmBridge' },
          });
        } catch (refundErr) {
          console.warn('Razorpay refund API warning:', refundErr?.error?.description || refundErr.message);
        }
      }
    }

    await order.save();

    const isFarmerUpdating = order.farmer.toString() === userId;
    const recipientId = isFarmerUpdating ? order.buyer : order.farmer;
    const targetLink = isFarmerUpdating ? '/history' : '/sold-products';
    await createNotification({
      userId: recipientId,
      type: 'order',
      title: `Order ${order.status}: ${order.productName}`,
      message: `${isFarmerUpdating ? 'Farmer' : 'Buyer'} updated order status to ${order.status}.${order.refundStatus === 'Initiated' && isFarmerUpdating
          ? ` Refund of ₹${order.refundAmount.toLocaleString('en-IN')} initiated to ${order.refundDestination}.`
          : ''
        }`,
      link: targetLink,
    });

    if (order.refundStatus === 'Initiated' && !isFarmerUpdating) {
      await createNotification({
        userId: order.buyer,
        type: 'order',
        title: `Refund Initiated: ${order.productName}`,
        message: `₹${order.refundAmount.toLocaleString('en-IN')} refund has been initiated to ${order.refundDestination}.`,
        link: '/history',
      });
    }

    res.status(200).json({
      message: `Order status updated to ${order.status}`,
      order,
    });
  } catch (error) {
    console.error('UPDATE ORDER STATUS ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to update order status' });
  }
};

// Farmer dashboard statistics (Total products, orders, revenue, pending)
const getFarmerStats = async (req, res) => {
  try {
    const farmerId = req.user.id;

    const [totalProducts, orders] = await Promise.all([
      Product.countDocuments({ farmerId }),
      Order.find({ farmer: farmerId }),
    ]);

    const totalOrders = orders.length;
    const pendingOrders = orders.filter(o => o.status === 'Pending' || o.status === 'Confirmed').length;
    const deliveredOrders = orders.filter(o => o.status === 'Delivered').length;
    const totalRevenue = orders
      .filter(o => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    res.status(200).json({
      totalProducts,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      totalRevenue,
    });
  } catch (error) {
    console.error('FETCH FARMER STATS ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch farmer stats' });
  }
};

// Buyer settles remaining dueAmount (for 50-50 Split or 20% Token COD)
const payRemainingOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { transactionRef, razorpayOrderId, razorpayPaymentId, paymentInstrument } = req.body;
    const buyerId = req.user.id;

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.buyer.toString() !== buyerId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    if (order.dueAmount <= 0 && order.paymentStatus === 'Paid') {
      return res.status(400).json({ message: 'Order is already fully paid' });
    }

    const paidNow = order.dueAmount > 0 ? order.dueAmount : Math.max(0, order.totalAmount - (order.paidAmount || 0));
    order.paidAmount = order.totalAmount;
    order.dueAmount = 0;
    order.paymentStatus = 'Paid';
    const refToAdd = transactionRef || razorpayPaymentId;
    if (refToAdd) {
      order.transactionRef = order.transactionRef ? `${order.transactionRef}, ${refToAdd}` : refToAdd;
    }
    if (razorpayOrderId) order.razorpayOrderId = razorpayOrderId;
    if (razorpayPaymentId) order.razorpayPaymentId = razorpayPaymentId;
    if (paymentInstrument) {
      order.paymentInstrument = paymentInstrument;
    }

    const remLabel =
      order.paymentPlan === 'SPLIT_50_50'
        ? '50% Remaining Payment'
        : order.paymentPlan === 'COD_20_ADVANCE'
          ? '80% Remaining Payment'
          : 'Remaining Balance Payment';
    order.paymentHistory = order.paymentHistory || [];
    order.paymentHistory.push({
      label: remLabel,
      amount: paidNow,
      paidAt: new Date(),
      transactionRef: refToAdd || '',
      method: paymentInstrument || 'Razorpay',
    });

    await order.save();

    await createNotification({
      userId: order.farmer,
      type: 'order',
      title: `Remaining Payment Received: ${order.productName}`,
      message: `Buyer paid remaining ₹${paidNow.toLocaleString('en-IN')} online. Order is now 100% Paid!`,
      link: '/sold-products',
    });

    res.status(200).json({
      message: `Remaining ₹${paidNow.toLocaleString('en-IN')} paid successfully!`,
      order,
    });
  } catch (error) {
    console.error('PAY REMAINING ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to record remaining payment' });
  }
};

// Farmer dispatches order with mandatory transport & driver verification + generates 4-digit Delivery OTP
const dispatchOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { vehicleNumber, driverName, driverPhone, vehicleType, expectedDelivery } = req.body;
    const farmerId = req.user.id;

    if (!vehicleNumber || !driverName || !driverPhone) {
      return res.status(400).json({
        message: 'Vehicle number, driver name, and driver phone are required to dispatch.',
      });
    }

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.farmer.toString() !== farmerId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    if (order.status === 'Cancelled' || order.status === 'Delivered') {
      return res.status(400).json({ message: `Cannot dispatch a ${order.status} order.` });
    }

    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const dispatchPhoto = req.file ? `/uploads/${req.file.filename}` : '';

    order.status = 'Dispatched';
    order.deliveryOtp = otp;
    order.dispatchDetails = {
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      vehicleType: (vehicleType || 'Pickup / Tempo').trim(),
      expectedDelivery: (expectedDelivery || '').trim(),
      dispatchPhoto,
      dispatchedAt: new Date(),
    };

    await order.save();

    await createNotification({
      userId: order.buyer,
      type: 'order',
      title: `Dispatched: ${order.productName}`,
      message: `Vehicle ${order.dispatchDetails.vehicleNumber} (Driver: ${order.dispatchDetails.driverName}, ${order.dispatchDetails.driverPhone}) is on the way! Your Delivery OTP is ${otp}.`,
      link: '/history',
    });

    const safeOrder = order.toObject();
    delete safeOrder.deliveryOtp;

    res.status(200).json({
      message: 'Order dispatched with transport verification! Delivery OTP sent to buyer.',
      order: safeOrder,
    });
  } catch (error) {
    console.error('DISPATCH ORDER ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to dispatch order' });
  }
};

// Farmer verifies 4-digit Delivery OTP provided by Buyer to mark Delivered
const verifyDeliveryOtp = async (req, res) => {
  try {
    const { id } = req.params;
    const { otp } = req.body;
    const farmerId = req.user.id;

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.farmer.toString() !== farmerId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    if (order.status !== 'Dispatched') {
      return res.status(400).json({ message: 'Only Dispatched orders can be verified for delivery.' });
    }

    if (order.deliveryOtp && String(otp || '').trim() !== order.deliveryOtp) {
      return res.status(400).json({
        message: 'Invalid Delivery OTP! Please ask the buyer for the 4-digit code shown in their Order History.',
      });
    }

    order.status = 'Delivered';
    order.deliveredAt = new Date();
    await order.save();

    await createNotification({
      userId: order.buyer,
      type: 'order',
      title: `Delivered: ${order.productName}`,
      message: `Your order has been verified & delivered!${
        (order.dueAmount || 0) > 0
          ? ` Please settle remaining ₹${order.dueAmount.toLocaleString('en-IN')} in Order History.`
          : ' Share your 5-star review in Order History!'
      }`,
      link: '/history',
    });

    const safeOrder = order.toObject();
    delete safeOrder.deliveryOtp;

    res.status(200).json({
      message: 'Delivery OTP verified! Order marked as Delivered.',
      order: safeOrder,
    });
  } catch (error) {
    console.error('VERIFY DELIVERY OTP ERROR:', error);
    res.status(500).json({ message: error.message || 'Failed to verify delivery OTP' });
  }
};

module.exports = {
  createOrder,
  getFarmerOrders,
  getBuyerOrders,
  updateOrderStatus,
  getFarmerStats,
  payRemainingOrder,
  dispatchOrder,
  verifyDeliveryOtp,
};
