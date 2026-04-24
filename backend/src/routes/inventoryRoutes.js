import express from "express";
import { protect, permit } from "../middleware/authMiddleware.js";
import {
  setQuantity,
  adjustQuantity,
  getStock,
  listLogs,
  getInventoryOverview
} from "../controllers/inventoryController.js";

const router = express.Router();

router.get("/product/:productId", protect, getStock);

router.get("/overview", protect, permit("admin","manager","staff"), getInventoryOverview);
router.get("/logs", protect, permit("admin","manager","staff"), listLogs);
router.get("/logs/:productId", protect, permit("admin","manager","staff"), listLogs);

router.patch("/set/:productId", protect, permit("admin","manager","staff"), setQuantity);

router.patch(
  "/adjust/:productId",
  protect,
  permit("admin","manager","staff"),
  adjustQuantity
);

export default router;
