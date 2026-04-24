import fs from "fs";
import xlsx from "xlsx";
import Product from "../models/Product.js";
import { uploadToCloudinary } from "../services/imageService.js";
import { createEtsyListing } from "../services/etsyService.js";
import { createWooProduct } from "../services/wooService.js";
import { withRetry } from "../utils/retry.js";

const parseStringList = (value) => {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(/[;,]/g)
    .map((v) => v.trim())
    .filter(Boolean);
};

const parseNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const isTruthy = (value) => ["1", "true", "yes", "on"].includes(String(value).toLowerCase());

const normalizePlatforms = (platforms) => {
  const raw = Array.isArray(platforms) ? platforms : parseStringList(platforms);
  const mapped = raw
    .map((platform) => platform.toLowerCase().trim())
    .map((platform) => {
      if (platform === "woocommerce") return "woo";
      return platform;
    })
    .filter((platform) => platform === "woo" || platform === "etsy");

  return mapped.length ? Array.from(new Set(mapped)) : ["woo", "etsy"];
};

const buildEtsyPayload = (product, overrides = {}) => ({
  ...product.toObject(),
  who_made: overrides.who_made || "i_did",
  when_made: overrides.when_made || "made_to_order",
  taxonomy_id: overrides.taxonomy_id ? Number(overrides.taxonomy_id) : product.taxonomy_id,
  shipping_profile_id: overrides.shipping_profile_id ? Number(overrides.shipping_profile_id) : product.shipping_profile_id
});

const syncProductToPlatforms = async (product, options = {}) => {
  const platforms = normalizePlatforms(options.platforms);
  const syncResults = {};

  if (platforms.includes("woo")) {
    try {
      const woo = await withRetry(() => createWooProduct(product), { retries: 2, delay: 1000 });
      product.wooListing = woo;
      syncResults.woo = woo;
    } catch (error) {
      syncResults.woo = { status: "failed", error: String(error.message || error) };
      product.wooListing = syncResults.woo;
    }
  }

  if (platforms.includes("etsy")) {
    const etsyPayload = buildEtsyPayload(product, options.etsyOverrides);
    if (!etsyPayload.taxonomy_id) {
      syncResults.etsy = {
        status: "failed",
        error: "taxonomy_id is required for Etsy listing"
      };
      product.etsyListing = syncResults.etsy;
    } else {
      try {
        const etsy = await withRetry(() => createEtsyListing(etsyPayload), { retries: 2, delay: 1000 });
        product.etsyListing = etsy;
        syncResults.etsy = etsy;
      } catch (error) {
        syncResults.etsy = { status: "failed", error: String(error.message || error) };
        product.etsyListing = syncResults.etsy;
      }
    }
  }

  product.lastRelistedAt = new Date();
  await product.save();

  return syncResults;
};

const readRowsFromSpreadsheet = (filePath) => {
  const workbook = xlsx.readFile(filePath, { cellDates: true });
  if (!workbook.SheetNames.length) return [];
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  return xlsx.utils.sheet_to_json(sheet, { defval: "" });
};

const pickFirst = (row, keys) => {
  for (const key of keys) {
    if (row[key] != null && String(row[key]).trim() !== "") return row[key];
  }
  return undefined;
};

const normalizeImportRow = (row) => {
  const title = pickFirst(row, ["title", "name", "product_name"]);
  const description = pickFirst(row, ["description", "details", "product_description"]);
  const price = parseNumber(pickFirst(row, ["price", "sale_price"]));
  const quantity = parseNumber(pickFirst(row, ["quantity", "qty", "stock"]));
  const sku = pickFirst(row, ["sku", "code"]);
  const taxonomyId = parseNumber(pickFirst(row, ["taxonomy_id", "taxonomyId"]));
  const shippingProfileId = parseNumber(pickFirst(row, ["shipping_profile_id", "shippingProfileId"]));
  const tags = parseStringList(pickFirst(row, ["tags"]));
  const materials = parseStringList(pickFirst(row, ["materials"]));
  const images = parseStringList(pickFirst(row, ["images", "image_urls", "image"]));
  const platforms = parseStringList(pickFirst(row, ["platforms", "channels"]));

  return {
    title: title ? String(title).trim() : "",
    description: description ? String(description).trim() : "",
    price,
    quantity,
    sku: sku ? String(sku).trim() : undefined,
    taxonomy_id: taxonomyId || undefined,
    shipping_profile_id: shippingProfileId || undefined,
    tags,
    materials,
    images,
    platforms
  };
};

export const createProduct = async (req, res, next) => {
  try {
    const body = req.body;
    const files = req.files || [];

    if (!body.title || !body.description || !body.price || !body.quantity) {
      res.status(400);
      throw new Error("title, description, price and quantity are required");
    }

    const uploadedImageUrls = [];
    for (const file of files) {
      const url = await uploadToCloudinary(file.path);
      uploadedImageUrls.push(url);
    }

    const product = await Product.create({
      title: body.title,
      description: body.description,
      price: Number(body.price),
      quantity: Number(body.quantity),
      sku: body.sku,
      taxonomy_id: body.taxonomy_id ? Number(body.taxonomy_id) : undefined,
      shipping_profile_id: body.shipping_profile_id ? Number(body.shipping_profile_id) : undefined,
      tags: parseStringList(body.tags),
      materials: parseStringList(body.materials),
      images: uploadedImageUrls
    });

    const syncResults = await syncProductToPlatforms(product, {
      platforms: body.platforms,
      etsyOverrides: body
    });

    res.status(201).json({ success: true, product, syncResults });
  } catch (err) {
    next(err);
  }
};

export const bulkImportProducts = async (req, res, next) => {
  const uploadedFilePath = req.file?.path;

  try {
    if (!req.file) {
      res.status(400);
      throw new Error("CSV or Excel file is required");
    }

    const syncToPlatforms = isTruthy(req.body.syncToPlatforms);
    const defaultDescription = req.body.defaultDescription || "Imported product";
    const defaultPlatforms = normalizePlatforms(req.body.platforms);
    const batchId = `batch_${Date.now()}`;

    const rows = readRowsFromSpreadsheet(req.file.path);
    if (!rows.length) {
      res.status(400);
      throw new Error("No rows found in the uploaded file");
    }

    const created = [];
    const failed = [];

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const rowNumber = index + 2;

      try {
        const normalized = normalizeImportRow(row);
        if (!normalized.title) throw new Error("title is required");
        if (normalized.price == null) throw new Error("price is required and must be numeric");
        if (normalized.quantity == null) throw new Error("quantity is required and must be numeric");

        const product = await Product.create({
          title: normalized.title,
          description: normalized.description || defaultDescription,
          price: normalized.price,
          quantity: normalized.quantity,
          sku: normalized.sku,
          importBatchId: batchId,
          taxonomy_id: normalized.taxonomy_id,
          shipping_profile_id: normalized.shipping_profile_id,
          tags: normalized.tags,
          materials: normalized.materials,
          images: normalized.images
        });

        let syncResults = null;
        if (syncToPlatforms) {
          syncResults = await syncProductToPlatforms(product, {
            platforms: normalized.platforms.length ? normalized.platforms : defaultPlatforms,
            etsyOverrides: normalized
          });
        }

        created.push({
          row: rowNumber,
          id: product._id,
          title: product.title,
          sku: product.sku,
          syncResults
        });
      } catch (rowError) {
        failed.push({
          row: rowNumber,
          error: String(rowError.message || rowError)
        });
      }
    }

    res.status(201).json({
      success: true,
      summary: {
        totalRows: rows.length,
        created: created.length,
        failed: failed.length
      },
      created,
      failed
    });
  } catch (err) {
    next(err);
  } finally {
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      try {
        fs.unlinkSync(uploadedFilePath);
      } catch (cleanupError) {}
    }
  }
};

export const relistProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error("Product not found");
    }

    const syncResults = await syncProductToPlatforms(product, {
      platforms: req.body.platforms,
      etsyOverrides: req.body
    });

    res.json({
      success: true,
      product,
      syncResults
    });
  } catch (err) {
    next(err);
  }
};

export const getProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error("Product not found");
    }

    res.json(product);
  } catch (err) {
    next(err);
  }
};

export const listProducts = async (req, res, next) => {
  try {
    const items = await Product.find().sort({ createdAt: -1 }).limit(500);
    res.json(items);
  } catch (err) {
    next(err);
  }
};
