import Product from "../models/Product.js";
import InventoryLog from "../models/InventoryLog.js";

/**
 * setQuantity: set absolute quantity (admin/manager/staff)
 * adjustQuantity: delta change (+/-)
 * reserve: decrease available (used for carts/orders) with reason "reserved"
 * release: increase available back (reason "released")
 * getStock: return current quantity
 */

export const setQuantity = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { quantity, reason, note } = req.body;
    if (quantity == null) { res.status(400); throw new Error("quantity required"); }
    const product = await Product.findById(productId);
    if (!product) { res.status(404); throw new Error("Product not found"); }

    const before = product.quantity || 0;
    product.quantity = Number(quantity);
    await product.save();

    await InventoryLog.create({
      productId: product._id,
      userId: req.user._id,
      change: product.quantity - before,
      reason: reason || "set",
      note,
      beforeQty: before,
      afterQty: product.quantity
    });

    res.json({ success: true, product });
  } catch (err) { next(err); }
};

export const adjustQuantity = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { delta, reason, note } = req.body;
    if (delta == null) { res.status(400); throw new Error("delta required"); }
    const product = await Product.findById(productId);
    if (!product) { res.status(404); throw new Error("Product not found"); }

    const before = product.quantity || 0;
    product.quantity = Math.max(0, Number(before) + Number(delta));
    await product.save();

    await InventoryLog.create({
      productId: product._id,
      userId: req.user._id,
      change: Number(delta),
      reason: reason || "adjust",
      note,
      beforeQty: before,
      afterQty: product.quantity
    });

    res.json({ success: true, product });
  } catch (err) { next(err); }
};

export const getStock = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const product = await Product.findById(productId).select("quantity title images");
    if (!product) { res.status(404); throw new Error("Product not found"); }
    res.json({ product });
  } catch (err) { next(err); }
};

export const listLogs = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const q = { ...(productId ? { productId } : {}) };
    const logs = await InventoryLog.find(q)
      .populate("productId", "title sku")
      .sort({ createdAt: -1 })
      .limit(500);

    const normalized = logs.map((log) => ({
      ...log.toObject(),
      delta: log.change
    }));

    res.json(normalized);
  } catch (err) { next(err); }
};

export const getInventoryOverview = async (req, res, next) => {
  try {
    const [totalProducts, lowStockItems, outOfStockItems, unitsAgg] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ quantity: { $gt: 0, $lte: 5 } }),
      Product.countDocuments({ quantity: 0 }),
      Product.aggregate([{ $group: { _id: null, totalUnits: { $sum: "$quantity" } } }])
    ]);

    res.json({
      totalProducts,
      lowStockItems,
      outOfStockItems,
      totalUnits: unitsAgg[0]?.totalUnits || 0
    });
  } catch (err) { next(err); }
};
