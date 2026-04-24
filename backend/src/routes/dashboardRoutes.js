import express from "express";
import { protect, permit } from "../middleware/authMiddleware.js";
import { getDashboardSummary } from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/summary", protect, permit("admin", "manager", "staff"), getDashboardSummary);

export default router;
