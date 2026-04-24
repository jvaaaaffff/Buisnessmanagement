import express from "express";
import { protect, permit } from "../middleware/authMiddleware.js";
import {
  createInvoiceFromOrder,
  createOfflineSaleInvoice,
  listInvoices,
  getInvoiceById,
  updateInvoiceStatus,
  downloadInvoicePdf
} from "../controllers/invoiceController.js";

const router = express.Router();

router.get("/", protect, permit("admin", "manager", "staff"), listInvoices);
router.get("/:id", protect, permit("admin", "manager", "staff"), getInvoiceById);
router.get("/:id/pdf", protect, permit("admin", "manager", "staff"), downloadInvoicePdf);
router.post("/from-order/:orderId", protect, permit("admin", "manager", "staff"), createInvoiceFromOrder);
router.post("/offline-sale", protect, permit("admin", "manager", "staff"), createOfflineSaleInvoice);
router.patch("/:id/status", protect, permit("admin", "manager", "staff"), updateInvoiceStatus);

export default router;
