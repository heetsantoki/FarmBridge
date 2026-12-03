/**
 * Compute payment breakdown for FarmBridge orders.
 * Supports:
 * - FULL_ONLINE: 100% paid at booking
 * - SPLIT_50_50: 50% advance at booking + 50% on delivery
 * - COD_20_ADVANCE: 20% token advance at booking + 80% on delivery
 * - FULL_COD: 100% on delivery (for small orders <= ₹2,000)
 */
function computePaymentBreakdown(totalAmount, requestedPlan, fallbackMethod) {
  let plan = requestedPlan;
  if (!plan) {
    plan = fallbackMethod === 'Online UPI' || fallbackMethod === 'Bank Transfer' ? 'FULL_ONLINE' : 'FULL_COD';
  }

  if (plan === 'FULL_ONLINE') {
    return {
      paymentPlan: 'FULL_ONLINE',
      paymentMethod: '100% Online (UPI)',
      paidAmount: totalAmount,
      dueAmount: 0,
      paymentStatus: 'Paid',
    };
  }

  if (plan === 'SPLIT_50_50') {
    const paidAmount = Math.round(totalAmount * 0.5);
    return {
      paymentPlan: 'SPLIT_50_50',
      paymentMethod: '50-50 Split Pay',
      paidAmount,
      dueAmount: Math.max(0, totalAmount - paidAmount),
      paymentStatus: 'Partial',
    };
  }

  if (plan === 'COD_20_ADVANCE') {
    const paidAmount = Math.round(totalAmount * 0.2);
    return {
      paymentPlan: 'COD_20_ADVANCE',
      paymentMethod: 'Token COD (20% Advance)',
      paidAmount,
      dueAmount: Math.max(0, totalAmount - paidAmount),
      paymentStatus: 'Partial',
    };
  }

  return {
    paymentPlan: 'FULL_COD',
    paymentMethod: 'Cash on Delivery',
    paidAmount: 0,
    dueAmount: totalAmount,
    paymentStatus: 'Pending',
  };
}

module.exports = { computePaymentBreakdown };
