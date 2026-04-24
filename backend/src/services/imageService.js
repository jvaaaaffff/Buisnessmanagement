import cloudinary from "cloudinary";
import fs from "fs";
import fetch from "node-fetch";
import FormData from "form-data";
import dotenv from "dotenv";
dotenv.config();

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

export async function uploadToCloudinary(filePath) {
  try {
    const res = await cloudinary.v2.uploader.upload(filePath, { folder: "multichannel_products" });
    // remove local file after upload
    try { fs.unlinkSync(filePath); } catch (e) {}
    return res.secure_url;
  } catch (err) {
    throw err;
  }
}

/**
 * Attach images to an Etsy listing using Etsy API:
 * POST /application/shops/{shop_id}/listings/{listing_id}/files
 * (multipart/form-data) — per Etsy spec (image upload endpoint). :contentReference[oaicite:3]{index=3}
 *
 * Note: Etsy requires oauth + x-api-key headers.
 */
export async function uploadImageToEtsy(shopId, listingId, filePath) {
  const url = `https://openapi.etsy.com/v3/application/shops/${shopId}/listings/${listingId}/files`;
  const form = new FormData();
  form.append("file", fs.createReadStream(filePath));
  form.append("name", filePath.split("/").pop());

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "x-api-key": process.env.ETSY_API_KEY,
      "Authorization": `Bearer ${process.env.ETSY_TOKEN}`
      // NOTE: do NOT set Content-Type; node-fetch + form-data will set boundary
    },
    body: form
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || JSON.stringify(data));
  return data;
}
