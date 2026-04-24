import express from "express";
import {
  createProduct,
  getProduct,
  listProducts,
  bulkImportProducts,
  relistProduct
} from "../controllers/productController.js";
import upload from "../middleware/uploadMiddleware.js";
import { protect, permit } from "../middleware/authMiddleware.js";

const router = express.Router();

// Accepts multipart/form-data with images
router.post("/", protect, permit("admin", "manager", "staff"), upload.array("images", 10), createProduct);
router.post("/bulk-import", protect, permit("admin", "manager", "staff"), upload.single("file"), bulkImportProducts);
router.post("/:id/relist", protect, permit("admin", "manager", "staff"), relistProduct);
router.get("/", listProducts);
router.get("/:id", getProduct);

export default router;
