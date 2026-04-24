import mongoose from "mongoose";

const platformSchema = new mongoose.Schema({
  listingId: { type: mongoose.Schema.Types.Mixed },
  status: String,
  url: String,
  rawResponse: mongoose.Schema.Types.Mixed
}, { _id: false });

const ProductSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true },
  sku: String,
  importBatchId: String,
  lastRelistedAt: Date,
  taxonomy_id: Number, // Etsy taxonomy id
  shipping_profile_id: Number, // Etsy shipping profile ID
  tags: [String],
  materials: [String],
  images: [String], // cloudinary URLs
  wooListing: platformSchema,
  etsyListing: platformSchema
}, { timestamps: true });

export default mongoose.model("Product", ProductSchema);
