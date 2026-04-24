import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  orderId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  source: {
    type: String,
    enum: ["pos", "woocommerce", "shopify", "amazon", "manual"],
    default: "manual"
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Customer"
  },
  customerName: String,
  customerEmail: String,
  shippingAddress: String,
  items: [
    {
      product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
      name: String,
      sku: String,
      qty: Number,
      price: Number,
      total: Number
    }
  ],
  subtotal: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  shippingCost: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  shippingProvider: String,
  trackingNumber: String,
  paymentMethod: {
    type: String,
    enum: ["cash", "card", "upi", "bank_transfer", "wallet", "other"],
    default: "cash"
  },
  paymentReference: String,
  paymentStatus: {
    type: String,
    enum: ["unpaid", "paid", "refunded", "partially_paid"],
    default: "unpaid"
  },
  status: {
    type: String,
    enum: [
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled"
    ],
    default: "pending"
  },
  shippedAt: Date,
  deliveredAt: Date,
  billingStatus: {
    type: String,
    enum: ["unpaid", "partially_paid", "paid"],
    default: "unpaid"
  },
  invoiceNumber: String
}, { timestamps: true });

export default mongoose.model("Order", orderSchema);
