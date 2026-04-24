import mongoose from "mongoose";

const InventoryLogSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  change: { type: Number, required: true }, // positive or negative
  reason: { type: String, required: true }, // e.g., "sold", "restock", "adjustment", "reserved", "released"
  note: { type: String },
  beforeQty: { type: Number, required: true },
  afterQty: { type: Number, required: true }
}, { timestamps: true });

export default mongoose.model("InventoryLog", InventoryLogSchema);
