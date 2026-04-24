import mongoose from "mongoose";

const invoiceItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
  name: String,
  sku: String,
  qty: Number,
  price: Number,
  total: Number
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  invoiceNumber: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Order",
    required: true,
    unique: true
  },
  customerName: String,
  customerEmail: String,
  billingAddress: String,
  items: [invoiceItemSchema],
  subtotal: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  shippingCost: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  currency: { type: String, default: "USD" },
  paymentMethod: {
    type: String,
    enum: ["cash", "card", "upi", "bank_transfer", "wallet", "other"],
    default: "cash"
  },
  status: {
    type: String,
    enum: ["draft", "sent", "paid", "overdue"],
    default: "draft"
  },
  issueDate: { type: Date, default: Date.now },
  dueDate: Date,
  paidAt: Date,
  notes: String
}, { timestamps: true });

export default mongoose.model("Invoice", invoiceSchema);
