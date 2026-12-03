const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  buyer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  productName: {
    type: String,
    required: true,
  },
  productImage: {
    type: String,
    default: '',
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  unit: {
    type: String,
    default: 'kg',
  },
  pricePerUnit: {
    type: Number,
    required: true,
  },
  totalAmount: {
    type: Number,
    required: true,
  },
  deliveryAddress: {
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, default: '' },
    phone: { type: String, required: true },
  },
  status: {
    type: String,
    enum: ['Pending', 'Confirmed', 'Dispatched', 'Delivered', 'Cancelled'],
    default: 'Pending',
  },
  paymentMethod: {
    type: String,
    enum: [
      'Cash on Delivery',
      'Online UPI',
      'Bank Transfer',
      '100% Online (UPI)',
      '50-50 Split Pay',
      'Token COD (20% Advance)',
    ],
    default: 'Cash on Delivery',
  },
  paymentPlan: {
    type: String,
    enum: ['FULL_ONLINE', 'SPLIT_50_50', 'COD_20_ADVANCE', 'FULL_COD'],
    default: 'FULL_COD',
  },
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Partial', 'Paid'],
    default: 'Pending',
  },
  paidAmount: {
    type: Number,
    default: 0,
  },
  dueAmount: {
    type: Number,
    default: 0,
  },
  transactionRef: {
    type: String,
    default: '',
  },
  razorpayOrderId: {
    type: String,
    default: '',
  },
  razorpayPaymentId: {
    type: String,
    default: '',
  },
  paymentInstrument: {
    type: String,
    default: '',
  },
  paymentHistory: [
    {
      label: { type: String, default: '' },
      amount: { type: Number, default: 0 },
      paidAt: { type: Date, default: Date.now },
      transactionRef: { type: String, default: '' },
      method: { type: String, default: '' },
    },
  ],
  refundStatus: {
    type: String,
    enum: ['None', 'Initiated', 'Refunded'],
    default: 'None',
  },
  refundAmount: {
    type: Number,
    default: 0,
  },
  refundDestination: {
    type: String,
    default: '',
  },
  dispatchDetails: {
    vehicleNumber: { type: String, default: '' },
    driverName: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    vehicleType: { type: String, default: '' },
    expectedDelivery: { type: String, default: '' },
    dispatchPhoto: { type: String, default: '' },
    dispatchedAt: { type: Date },
  },
  deliveryOtp: {
    type: String,
    default: '',
  },
  deliveredAt: {
    type: Date,
  },
  notes: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Order', orderSchema);
