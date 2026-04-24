import Product from "../models/Product.js";
import Order from "../models/Order.js";
import Invoice from "../models/Invoice.js";

export const getDashboardSummary = async (req, res, next) => {
  try {
    const [totalProducts, lowStockItems, totalOrders, paidInvoices] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ quantity: { $lte: 5 } }),
      Order.countDocuments(),
      Invoice.countDocuments({ status: "paid" })
    ]);

    const orderRevenueAgg = await Order.aggregate([
      { $group: { _id: null, totalRevenue: { $sum: "$total" } } }
    ]);

    const totalRevenue = orderRevenueAgg[0]?.totalRevenue || 0;

    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(7)
      .select("createdAt total");

    const salesByDayMap = new Map();
    recentOrders.forEach((order) => {
      const day = new Date(order.createdAt).toLocaleDateString("en-US", { weekday: "short" });
      salesByDayMap.set(day, (salesByDayMap.get(day) || 0) + Number(order.total || 0));
    });

    const dayOrder = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weeklySales = dayOrder.map((day) => ({ name: day, sales: Number((salesByDayMap.get(day) || 0).toFixed(2)) }));

    res.json({
      totalRevenue,
      totalOrders,
      totalProducts,
      lowStockItems,
      paidInvoices,
      weeklySales
    });
  } catch (err) {
    next(err);
  }
};
