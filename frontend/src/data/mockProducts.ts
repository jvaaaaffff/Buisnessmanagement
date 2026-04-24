export interface Product {
  id: string;
  title: string;
  sku: string;
  price: number;
  quantity: number;
  category: string;
  wooStatus: "synced" | "pending" | "error" | "not_connected";
  etsyStatus: "synced" | "pending" | "error" | "not_connected";
  image: string;
  createdAt: string;
}

export const mockProducts: Product[] = [
  { id: "1", title: "Silver Moonlight Ring", sku: "SLV-001", price: 89.99, quantity: 24, category: "Rings", wooStatus: "synced", etsyStatus: "synced", image: "💍", createdAt: "2024-01-15" },
  { id: "2", title: "Gold Chain Necklace", sku: "GLD-002", price: 149.99, quantity: 12, category: "Necklaces", wooStatus: "synced", etsyStatus: "pending", image: "📿", createdAt: "2024-01-18" },
  { id: "3", title: "Diamond Stud Earrings", sku: "DIA-003", price: 299.99, quantity: 8, category: "Earrings", wooStatus: "pending", etsyStatus: "synced", image: "💎", createdAt: "2024-02-01" },
  { id: "4", title: "Bronze Viking Bracelet", sku: "BRZ-004", price: 59.99, quantity: 2, category: "Bracelets", wooStatus: "synced", etsyStatus: "error", image: "⚙️", createdAt: "2024-02-05" },
  { id: "5", title: "Pearl Drop Pendant", sku: "PRL-005", price: 119.99, quantity: 18, category: "Pendants", wooStatus: "not_connected", etsyStatus: "synced", image: "🦪", createdAt: "2024-02-10" },
  { id: "6", title: "Titanium Wedding Band", sku: "TTN-006", price: 199.99, quantity: 31, category: "Rings", wooStatus: "synced", etsyStatus: "synced", image: "💍", createdAt: "2024-02-12" },
  { id: "7", title: "Rose Gold Anklet", sku: "RSG-007", price: 74.99, quantity: 0, category: "Anklets", wooStatus: "error", etsyStatus: "not_connected", image: "✨", createdAt: "2024-02-20" },
  { id: "8", title: "Sapphire Cocktail Ring", sku: "SPH-008", price: 349.99, quantity: 5, category: "Rings", wooStatus: "synced", etsyStatus: "synced", image: "💎", createdAt: "2024-03-01" },
];

export interface InventoryLog {
  id: string;
  productId: string;
  productTitle: string;
  change: number;
  reason: string;
  date: string;
}

export const mockInventoryLogs: InventoryLog[] = [
  { id: "l1", productId: "1", productTitle: "Silver Moonlight Ring", change: -1, reason: "Sold on WooCommerce", date: "2024-03-08 14:23" },
  { id: "l2", productId: "2", productTitle: "Gold Chain Necklace", change: -2, reason: "Sold on Etsy", date: "2024-03-08 12:10" },
  { id: "l3", productId: "4", productTitle: "Bronze Viking Bracelet", change: +5, reason: "Restock", date: "2024-03-08 09:00" },
  { id: "l4", productId: "3", productTitle: "Diamond Stud Earrings", change: -1, reason: "Sold on WooCommerce", date: "2024-03-07 16:45" },
  { id: "l5", productId: "7", productTitle: "Rose Gold Anklet", change: -3, reason: "Damaged", date: "2024-03-07 11:30" },
  { id: "l6", productId: "1", productTitle: "Silver Moonlight Ring", change: +10, reason: "Restock", date: "2024-03-06 08:15" },
];
