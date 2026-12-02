const Product = require('../models/Product');
const { createNotification } = require('./notify');

/**
 * Compute low-stock threshold based on unit and initial stock.
 * Example: for kg -> 500 kg (or 15% of initial stock if smaller, min 50 kg).
 */
function getLowStockThreshold(product) {
  const unit = (product.unit || 'kg').toLowerCase();
  const baseByUnit =
    unit === 'kg'
      ? 500
      : unit === 'quintal'
      ? 5
      : unit === 'ton'
      ? 1
      : 10;

  if (product.initialQuantity && product.initialQuantity > 0) {
    const fifteenPct = Math.round(product.initialQuantity * 0.15);
    return Math.min(baseByUnit, Math.max(product.minQuantity || 1, fifteenPct));
  }
  return baseByUnit;
}

/**
 * Validate and atomically deduct stock on order placement,
 * and notify the Farmer when stock becomes Low/Limited or Out of Stock.
 */
async function deductStockAndNotify(productId, orderQuantity) {
  const product = await Product.findById(productId);
  if (!product) {
    const err = new Error('Product not found');
    err.status = 404;
    throw err;
  }

  // Only enforce & deduct if product has tracked stock (availableQuantity !== null/undefined)
  if (product.availableQuantity === null || product.availableQuantity === undefined) {
    return product;
  }

  if (product.availableQuantity <= 0) {
    const err = new Error(`"${product.name}" is currently Out of Stock.`);
    err.status = 400;
    throw err;
  }

  if (orderQuantity > product.availableQuantity) {
    const err = new Error(
      `Only ${product.availableQuantity} ${product.unit || 'kg'} available in stock for "${product.name}".`
    );
    err.status = 400;
    throw err;
  }

  const prevStock = product.availableQuantity;
  const newStock = Math.max(0, prevStock - orderQuantity);
  product.availableQuantity = newStock;
  await product.save();

  const threshold = getLowStockThreshold(product);
  const unit = product.unit || 'kg';

  if (newStock === 0) {
    await createNotification({
      userId: product.farmerId,
      type: 'system',
      title: `Out of Stock: ${product.name}`,
      message: `All stock of ${product.name} has been sold out! Edit the listing in My Uploaded Crops if you have more harvest available.`,
      link: '/manageProduct',
    });
  } else if (newStock <= threshold && prevStock > threshold) {
    await createNotification({
      userId: product.farmerId,
      type: 'system',
      title: `Limited Stock Alert: ${product.name}`,
      message: `Only ${newStock} ${unit} remaining for ${product.name}. Update stock in My Uploaded Crops if you have additional produce.`,
      link: '/manageProduct',
    });
  } else if (newStock <= threshold) {
    // Also notify if stock keeps dropping within limited zone so farmer knows exact remaining stock
    await createNotification({
      userId: product.farmerId,
      type: 'system',
      title: `Low Stock Update: ${product.name}`,
      message: `Remaining stock is now ${newStock} ${unit} for ${product.name}. Restock anytime from My Uploaded Crops.`,
      link: '/manageProduct',
    });
  }

  return product;
}

module.exports = {
  getLowStockThreshold,
  deductStockAndNotify,
};
