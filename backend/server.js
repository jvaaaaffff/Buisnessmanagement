import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import connectDB from "./src/config/db.js";
import productRoutes from "./src/routes/productRoutes.js";
import auth from "./src/routes/authRoutes.js";
import inventoryRoutes from "./src/routes/inventoryRoutes.js";
import orderRoutes from "./src/routes/orderRoutes.js";
import invoiceRoutes from "./src/routes/invoiceRoutes.js";
import dashboardRoutes from "./src/routes/dashboardRoutes.js";
import { errorHandler, notFound } from "./src/middleware/errorMiddleware.js";
import dotenv from "dotenv";
dotenv.config();

const PORT = process.env.PORT || 4000;

await connectDB();

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(helmet());
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 1000),
  standardHeaders: true,
  legacyHeaders: false
});

app.use("/api", apiLimiter);

app.use("/api/products", productRoutes);
app.use("/api/auth", auth);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
