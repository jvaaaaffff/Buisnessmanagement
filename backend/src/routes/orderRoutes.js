import express from "express";
import { protect, permit } from "../middleware/authMiddleware.js";
import {
  createOrder,
  listOrders,
  updateOrderStatus,
  getShippingStats
} from "../controllers/orderController.js";

const router = express.Router();

router.get("/", protect, permit("admin", "manager", "staff"), listOrders);
router.get("/stats/shipping", protect, permit("admin", "manager", "staff"), getShippingStats);
router.post("/", protect, permit("admin", "manager", "staff"), createOrder);
router.patch("/:id/status", protect, permit("admin", "manager", "staff"), updateOrderStatus);

export default router;
