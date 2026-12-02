const mongoose = require('mongoose');

const negotiationHistorySchema = new mongoose.Schema({
  senderRole: {
    type: String,
    enum: ['buyer', 'farmer'],
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  note: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const negotiationSchema = new mongoose.Schema({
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
  unit: {
    type: String,
    default: 'kg',
  },
  originalPrice: {
    type: Number,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  proposedPrice: {
    type: Number,
    required: true,
    min: 1,
  },
  counterPrice: {
    type: Number,
    default: null,
  },
  finalAgreedPrice: {
    type: Number,
    default: null,
  },
  message: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['Pending', 'Countered', 'Accepted', 'Rejected', 'Ordered'],
    default: 'Pending',
  },
  history: {
    type: [negotiationHistorySchema],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

negotiationSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Negotiation', negotiationSchema);
