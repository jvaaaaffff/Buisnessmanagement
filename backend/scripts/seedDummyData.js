import bcrypt from "bcrypt";
import dotenv from "dotenv";
import connectDB from "../src/config/db.js";
import User from "../src/models/User.js";
import Product from "../src/models/Product.js";
import Order from "../src/models/Order.js";
import Invoice from "../src/models/Invoice.js";
import InventoryLog from "../src/models/InventoryLog.js";

dotenv.config();

const args = process.argv.slice(2);
const shouldReset = args.includes("--reset");

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const dummyUsers = [
  { name: "Test User", email: "test@dummy.local", role: "admin", password: "Test@123" }
];

const productTemplates = [
  "Gold Ring",
  "Silver Ring",
  "Rose Bracelet",
  "Pearl Necklace",
  "Diamond Pendant",
  "Classic Earrings",
  "Minimal Chain",
  "Crystal Anklet",
  "Charm Bangle",
  "Wedding Band",
  "Casual Bracelet",
  "Layered Necklace",
  "Moonstone Ring",
  "Stud Earrings",
  "Vintage Pendant",
  "Gemstone Band",
  "Statement Ring",
  "Sterling Chain",
  "Designer Bracelet",
  "Classic Choker"
];

async function resetDummyRecords() {
  await Promise.all([
    User.deleteMany({ email: /@dummy\.local$/ }),
    Product.deleteMany({ sku: /^DMY-/ }),
    Order.deleteMany({ orderId: /^DUMMY-/ }),
    Invoice.deleteMany({ invoiceNumber: /^DUMMY-/ }),
    InventoryLog.deleteMany({ note: /dummy seed/i })
  ]);
}

async function seedUsers() {
  const [testingUser] = dummyUsers;
  if (!testingUser) return;

  // Enforce one dummy account only, even if legacy dummy users exist.
  await User.deleteMany({
    email: {
      $regex: /@dummy\.local$/,
      $ne: testingUser.email
    }
  });

  const passwordHash = await bcrypt.hash(testingUser.password, 10);
  await User.findOneAndUpdate(
    { email: testingUser.email },
    {
      name: testingUser.name,
      role: testingUser.role,
      passwordHash
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
}

async function seedProducts() {
  const products = [];

  for (let index = 0; index < productTemplates.length; index += 1) {
    const sku = `DMY-${String(index + 1).padStart(3, "0")}`;
    let product = await Product.findOne({ sku });

    if (!product) {
      const title = productTemplates[index];
      const price = randomInt(25, 250);
      const quantity = randomInt(20, 120);

      product = await Product.create({
        title,
        description: `${title} generated for dummy testing dataset`,
        price,
        quantity,
        sku,
        tags: ["dummy", "seed", "test"],
        materials: ["gold", "silver"],
        images: []
      });
    }

    products.push(product);
  }

  return products;
}

async function seedOrdersAndInvoices(products) {
  const existingDummyOrders = await Order.countDocuments({ orderId: /^DUMMY-/ });
  if (existingDummyOrders > 0 && !shouldReset) {
    console.log(`Dummy orders already exist (${existingDummyOrders}). Use --reset to recreate.`);
    return;
  }

  const statuses = ["pending", "confirmed", "processing", "shipped", "delivered"];
  const paymentMethods = ["cash", "card", "upi"];

  const orders = [];
  const logs = [];

  for (let i = 1; i <= 35; i += 1) {
    const lineCount = randomInt(1, 3);
    const usedProductIds = new Set();
    const items = [];
    let subtotal = 0;

    for (let line = 0; line < lineCount; line += 1) {
      const product = pick(products);
      if (!product || usedProductIds.has(String(product._id))) continue;
      usedProductIds.add(String(product._id));

      const qty = randomInt(1, 3);
      const beforeQty = product.quantity;
      const saleQty = Math.min(qty, beforeQty);
      if (saleQty === 0) continue;

      const lineTotal = saleQty * Number(product.price);
      subtotal += lineTotal;
      product.quantity = beforeQty - saleQty;

      items.push({
        product: product._id,
        name: product.title,
        sku: product.sku,
        qty: saleQty,
        price: product.price,
        total: lineTotal
      });

      logs.push({
        productId: product._id,
        change: -saleQty,
        reason: "sold",
        note: "dummy seed sale",
        beforeQty,
        afterQty: product.quantity,
        createdAt: new Date(Date.now() - randomInt(1, 12) * 24 * 60 * 60 * 1000)
      });
    }

    if (!items.length) continue;

    const tax = Number((subtotal * 0.08).toFixed(2));
    const shippingCost = Number((randomInt(0, 10)).toFixed(2));
    const discount = Number((randomInt(0, 5)).toFixed(2));
    const total = Number((subtotal + tax + shippingCost - discount).toFixed(2));
    const status = pick(statuses);
    const paymentStatus = pick(["paid", "unpaid"]);
    const createdAt = new Date(Date.now() - randomInt(1, 12) * 24 * 60 * 60 * 1000);

    const order = {
      orderId: `DUMMY-${String(i).padStart(5, "0")}`,
      source: pick(["pos", "manual", "woocommerce"]),
      customerName: `Dummy Customer ${i}`,
      customerEmail: `customer${i}@dummy.local`,
      shippingAddress: `Street ${i}, Test City`,
      items,
      subtotal,
      tax,
      shippingCost,
      discount,
      total,
      paymentMethod: pick(paymentMethods),
      paymentStatus,
      billingStatus: paymentStatus === "paid" ? "paid" : "unpaid",
      status,
      shippedAt: status === "shipped" || status === "delivered" ? createdAt : undefined,
      deliveredAt: status === "delivered" ? createdAt : undefined,
      createdAt,
      updatedAt: createdAt
    };

    orders.push(order);
  }

  for (const product of products) {
    await product.save();
  }

  if (!orders.length) {
    console.log("No dummy orders generated.");
    return;
  }

  const createdOrders = await Order.insertMany(orders);
  await InventoryLog.insertMany(logs);

  const invoices = createdOrders
    .filter((order, idx) => idx % 2 === 0)
    .map((order, idx) => ({
      invoiceNumber: `DUMMY-INV-${String(idx + 1).padStart(5, "0")}`,
      order: order._id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      billingAddress: order.shippingAddress,
      items: order.items,
      subtotal: order.subtotal,
      tax: order.tax,
      shippingCost: order.shippingCost,
      discount: order.discount,
      total: order.total,
      paymentMethod: order.paymentMethod || "cash",
      status: order.paymentStatus === "paid" ? "paid" : "sent",
      issueDate: order.createdAt,
      dueDate: order.createdAt,
      paidAt: order.paymentStatus === "paid" ? order.createdAt : undefined,
      notes: "dummy seed invoice",
      createdAt: order.createdAt,
      updatedAt: order.updatedAt
    }));

  if (invoices.length) {
    const createdInvoices = await Invoice.insertMany(invoices);
    const invoiceMap = new Map(createdInvoices.map((invoice) => [String(invoice.order), invoice.invoiceNumber]));
    for (const order of createdOrders) {
      order.invoiceNumber = invoiceMap.get(String(order._id));
      await order.save();
    }
  }

  console.log(`Created ${createdOrders.length} dummy orders and ${invoices.length} dummy invoices.`);
}

async function main() {
  await connectDB();

  if (shouldReset) {
    await resetDummyRecords();
    console.log("Dummy records reset.");
  }

  await seedUsers();
  const products = await seedProducts();
  await seedOrdersAndInvoices(products);

  console.log("Dummy dataset ready.");
  console.log("Login credentials:");
  const testingUser = dummyUsers[0];
  console.log(`- testing-id: ${testingUser.email} / ${testingUser.password}`);

  process.exit(0);
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
