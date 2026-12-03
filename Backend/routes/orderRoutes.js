const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authmiddleware');
const upload = require('../config/multerConfig');
const {
  createOrder,
  getFarmerOrders,
  getBuyerOrders,
  updateOrderStatus,
  getFarmerStats,
  payRemainingOrder,
  dispatchOrder,
  verifyDeliveryOtp,
} = require('../controllers/orderController');

// All order routes require authentication
router.use(verifyToken);

router.post('/create', createOrder);
router.get('/farmer-orders', getFarmerOrders);
router.get('/my-orders', getBuyerOrders);
router.get('/farmer-stats', getFarmerStats);
router.put('/:id/status', updateOrderStatus);
router.post('/:id/pay-remaining', payRemainingOrder);
router.post('/:id/dispatch', upload.single('dispatchPhoto'), dispatchOrder);
router.post('/:id/verify-delivery', verifyDeliveryOtp);

module.exports = router;
