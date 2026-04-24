import PDFDocument from "pdfkit";
import Invoice from "../models/Invoice.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import InventoryLog from "../models/InventoryLog.js";

const generateInvoiceNumber = () => `INV-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
const generateOrderId = () => `ORD-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;

const money = (value = 0) => Number(value || 0).toFixed(2);
const toNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const createInvoiceFromOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId).populate("items.product", "title sku");
    if (!order) {
      res.status(404);
      throw new Error("Order not found");
    }

    const existing = await Invoice.findOne({ order: order._id });
    if (existing) {
      return res.json({ success: true, invoice: existing, alreadyExists: true });
    }

    const issueDate = new Date();
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + 7);

    const invoice = await Invoice.create({
      invoiceNumber: generateInvoiceNumber(),
      order: order._id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      billingAddress: order.shippingAddress,
      items: order.items.map((item) => ({
        product: item.product?._id || item.product,
        name: item.name || item.product?.title,
        sku: item.sku || item.product?.sku,
        qty: item.qty,
        price: item.price,
        total: item.total
      })),
      subtotal: order.subtotal,
      tax: order.tax,
      shippingCost: order.shippingCost,
      discount: order.discount,
      total: order.total,
      paymentMethod: order.paymentMethod || "cash",
      status: "sent",
      issueDate,
      dueDate
    });

    order.invoiceNumber = invoice.invoiceNumber;
    await order.save();

    res.status(201).json({ success: true, invoice });
  } catch (err) {
    next(err);
  }
};

export const listInvoices = async (req, res, next) => {
  try {
    const invoices = await Invoice.find()
      .sort({ createdAt: -1 })
      .limit(300)
      .populate("order", "orderId status total");

    res.json({ invoices });
  } catch (err) {
    next(err);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate("order");
    if (!invoice) {
      res.status(404);
      throw new Error("Invoice not found");
    }

    res.json({ invoice });
  } catch (err) {
    next(err);
  }
};

export const updateInvoiceStatus = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      res.status(404);
      throw new Error("Invoice not found");
    }

    if (req.body.status) {
      invoice.status = req.body.status;
      if (req.body.status === "paid" && !invoice.paidAt) {
        invoice.paidAt = new Date();
      }
    }

    if (req.body.notes != null) invoice.notes = req.body.notes;
    if (req.body.dueDate) invoice.dueDate = new Date(req.body.dueDate);

    await invoice.save();

    if (invoice.order) {
      const order = await Order.findById(invoice.order);
      if (order) {
        if (invoice.status === "paid") order.billingStatus = "paid";
        else if (invoice.status === "draft" || invoice.status === "sent" || invoice.status === "overdue") order.billingStatus = "unpaid";
        await order.save();
      }
    }

    res.json({ success: true, invoice });
  } catch (err) {
    next(err);
  }
};

export const downloadInvoicePdf = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate("order");
    if (!invoice) {
      res.status(404);
      throw new Error("Invoice not found");
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=${invoice.invoiceNumber}.pdf`);

    const doc = new PDFDocument({ size: "A4", margin: 50 });
    doc.pipe(res);

    doc.fontSize(24).text("INVOICE", { align: "left" });
    doc.moveDown(0.4);
    doc.fontSize(11).text(`Invoice: ${invoice.invoiceNumber}`);
    doc.text(`Issue Date: ${new Date(invoice.issueDate).toLocaleDateString()}`);
    doc.text(`Due Date: ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : "-"}`);
    doc.text(`Status: ${invoice.status.toUpperCase()}`);
    doc.moveDown(1);

    doc.fontSize(12).text("Bill To");
    doc.fontSize(10).text(invoice.customerName || "Customer");
    if (invoice.customerEmail) doc.text(invoice.customerEmail);
    if (invoice.billingAddress) doc.text(invoice.billingAddress);
    doc.moveDown(1);

    const tableTop = doc.y;
    doc.fontSize(10).text("Item", 50, tableTop);
    doc.text("Qty", 280, tableTop, { width: 40, align: "right" });
    doc.text("Price", 340, tableTop, { width: 90, align: "right" });
    doc.text("Total", 450, tableTop, { width: 90, align: "right" });
    doc.moveTo(50, tableTop + 15).lineTo(540, tableTop + 15).stroke();

    let y = tableTop + 24;
    invoice.items.forEach((item) => {
      doc.text(item.name || "-", 50, y, { width: 220 });
      doc.text(String(item.qty || 0), 280, y, { width: 40, align: "right" });
      doc.text(`$${money(item.price)}`, 340, y, { width: 90, align: "right" });
      doc.text(`$${money(item.total)}`, 450, y, { width: 90, align: "right" });
      y += 22;
    });

    doc.moveTo(50, y).lineTo(540, y).stroke();
    y += 16;

    const totalsX = 360;
    doc.text("Subtotal", totalsX, y, { width: 90 });
    doc.text(`$${money(invoice.subtotal)}`, 450, y, { width: 90, align: "right" });
    y += 18;
    doc.text("Tax", totalsX, y, { width: 90 });
    doc.text(`$${money(invoice.tax)}`, 450, y, { width: 90, align: "right" });
    y += 18;
    doc.text("Shipping", totalsX, y, { width: 90 });
    doc.text(`$${money(invoice.shippingCost)}`, 450, y, { width: 90, align: "right" });
    y += 18;
    doc.text("Discount", totalsX, y, { width: 90 });
    doc.text(`-$${money(invoice.discount)}`, 450, y, { width: 90, align: "right" });
    y += 22;
    doc.fontSize(12).text("Total", totalsX, y, { width: 90 });
    doc.fontSize(12).text(`$${money(invoice.total)}`, 450, y, { width: 90, align: "right" });

    doc.moveDown(3);
    doc.fontSize(10).fillColor("#666666").text("Thank you for your business.", 50, doc.y);

    doc.end();
  } catch (err) {
    next(err);
  }
};

export const createOfflineSaleInvoice = async (req, res, next) => {
  try {
    const {
      customerName,
      customerEmail,
      billingAddress,
      shippingAddress,
      paymentMethod,
      paymentReference,
      paymentStatus,
      tax = 0,
      shippingCost = 0,
      discount = 0,
      notes,
      items = []
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400);
      throw new Error("At least one item is required");
    }

    const normalizedItems = [];
    let subtotal = 0;

    for (const input of items) {
      const productId = input.product || input.productId;
      const qty = toNumber(input.qty, 0);
      if (!productId || qty <= 0) {
        res.status(400);
        throw new Error("Each item requires productId and qty > 0");
      }

      const product = await Product.findById(productId);
      if (!product) {
        res.status(404);
        throw new Error(`Product not found: ${productId}`);
      }
      if (product.quantity < qty) {
        res.status(400);
        throw new Error(`Insufficient stock for ${product.title}`);
      }

      const linePrice = toNumber(input.price, product.price);
      const lineTotal = linePrice * qty;

      const beforeQty = product.quantity;
      product.quantity -= qty;
      await product.save();

      await InventoryLog.create({
        productId: product._id,
        userId: req.user?._id,
        change: -qty,
        reason: "sold_offline",
        note: `Offline bill${customerName ? ` for ${customerName}` : ""}`,
        beforeQty,
        afterQty: product.quantity
      });

      subtotal += lineTotal;
      normalizedItems.push({
        product: product._id,
        name: product.title,
        sku: product.sku,
        qty,
        price: linePrice,
        total: lineTotal
      });
    }

    const total = subtotal + toNumber(tax) + toNumber(shippingCost) - toNumber(discount);
    const isPaid = (paymentStatus || "paid") === "paid";

    const order = await Order.create({
      orderId: generateOrderId(),
      source: "pos",
      customerName,
      customerEmail,
      shippingAddress: shippingAddress || billingAddress,
      items: normalizedItems,
      subtotal,
      tax: toNumber(tax),
      shippingCost: toNumber(shippingCost),
      discount: toNumber(discount),
      total,
      paymentMethod: paymentMethod || "cash",
      paymentReference,
      paymentStatus: isPaid ? "paid" : "unpaid",
      billingStatus: isPaid ? "paid" : "unpaid",
      status: "delivered",
      shippedAt: new Date(),
      deliveredAt: new Date()
    });

    const invoice = await Invoice.create({
      invoiceNumber: generateInvoiceNumber(),
      order: order._id,
      customerName,
      customerEmail,
      billingAddress,
      items: normalizedItems,
      subtotal,
      tax: toNumber(tax),
      shippingCost: toNumber(shippingCost),
      discount: toNumber(discount),
      total,
      paymentMethod: paymentMethod || "cash",
      status: isPaid ? "paid" : "sent",
      issueDate: new Date(),
      dueDate: new Date(),
      paidAt: isPaid ? new Date() : undefined,
      notes
    });

    order.invoiceNumber = invoice.invoiceNumber;
    await order.save();

    res.status(201).json({
      success: true,
      order,
      invoice
    });
  } catch (err) {
    next(err);
  }
};
