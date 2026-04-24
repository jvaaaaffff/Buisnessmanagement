import Order from "../models/Order.js";
import Product from "../models/Product.js";
import InventoryLog from "../models/InventoryLog.js";

const generateOrderId = () => `ORD-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;

const toNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const createOrder = async (req, res, next) => {
  try {
    const { items = [] } = req.body;
    if (!Array.isArray(items) || !items.length) {
      res.status(400);
      throw new Error("items array is required");
    }

    const orderItems = [];
    let subtotal = 0;

    for (const item of items) {
      const productId = item.product || item.productId;
      const qty = toNumber(item.qty, 0);
      if (!productId || qty <= 0) {
        res.status(400);
        throw new Error("Each item requires valid product and qty");
      }

      const product = await Product.findById(productId);
      if (!product) {
        res.status(404);
        throw new Error(`Product not found: ${productId}`);
      }
      if (product.quantity < qty) {
        res.status(400);
        throw new Error(`Not enough stock for ${product.title}`);
      }

      const linePrice = toNumber(item.price, product.price);
      const lineTotal = qty * linePrice;

      const before = product.quantity;
      product.quantity -= qty;
      await product.save();

      await InventoryLog.create({
        productId: product._id,
        userId: req.user?._id,
        change: -qty,
        reason: "sold",
        note: `Order ${req.body.orderId || "pending-id"}`,
        beforeQty: before,
        afterQty: product.quantity
      });

      subtotal += lineTotal;
      orderItems.push({
        product: product._id,
        name: product.title,
        sku: product.sku,
        qty,
        price: linePrice,
        total: lineTotal
      });
    }

    const tax = toNumber(req.body.tax);
    const discount = toNumber(req.body.discount);
    const shippingCost = toNumber(req.body.shippingCost);
    const total = subtotal + tax + shippingCost - discount;
    const paymentStatus = req.body.paymentStatus || "unpaid";
    const billingStatus = paymentStatus === "paid" ? "paid" : "unpaid";

    const order = await Order.create({
      orderId: req.body.orderId || generateOrderId(),
      source: req.body.source || "manual",
      customer: req.body.customer,
      customerName: req.body.customerName,
      customerEmail: req.body.customerEmail,
      shippingAddress: req.body.shippingAddress,
      items: orderItems,
      subtotal,
      tax,
      shippingCost,
      discount,
      total,
      shippingProvider: req.body.shippingProvider,
      trackingNumber: req.body.trackingNumber,
      paymentMethod: req.body.paymentMethod || "cash",
      paymentReference: req.body.paymentReference,
      paymentStatus,
      billingStatus,
      status: req.body.status || "pending"
    });

    res.status(201).json({ success: true, order });
  } catch (err) {
    next(err);
  }
};

export const listOrders = async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("items.product", "title sku");

    res.json({ orders });
  } catch (err) {
    next(err);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error("Order not found");
    }

    const { status, trackingNumber, shippingProvider } = req.body;
    if (status) {
      order.status = status;
      if (status === "shipped" && !order.shippedAt) order.shippedAt = new Date();
      if (status === "delivered" && !order.deliveredAt) order.deliveredAt = new Date();
    }
    if (trackingNumber != null) order.trackingNumber = trackingNumber;
    if (shippingProvider != null) order.shippingProvider = shippingProvider;

    await order.save();
    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
};

export const getShippingStats = async (req, res, next) => {
  try {
    const totalOrders = await Order.countDocuments();
    const grouped = await Order.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]);

    const counts = {
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0
    };

    grouped.forEach((entry) => {
      if (counts[entry._id] != null) counts[entry._id] = entry.count;
    });

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const shippedLast7Days = await Order.countDocuments({
      status: { $in: ["shipped", "delivered"] },
      updatedAt: { $gte: sevenDaysAgo }
    });

    const totalRevenueAgg = await Order.aggregate([
      { $group: { _id: null, revenue: { $sum: "$total" } } }
    ]);
    const totalRevenue = totalRevenueAgg[0]?.revenue || 0;

    const fulfillmentRate = totalOrders
      ? Number((((counts.shipped + counts.delivered) / totalOrders) * 100).toFixed(1))
      : 0;

    res.json({
      totalOrders,
      totalRevenue,
      pendingShipment: counts.pending + counts.confirmed,
      processing: counts.processing,
      shipped: counts.shipped,
      delivered: counts.delivered,
      cancelled: counts.cancelled,
      shippedLast7Days,
      fulfillmentRate
    });
  } catch (err) {
    next(err);
  }
};
