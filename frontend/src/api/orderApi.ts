import apiClient from "./apiClient";

export interface ApiOrderItem {
  product?: string;
  name?: string;
  sku?: string;
  qty: number;
  price: number;
  total: number;
}

export interface ApiOrder {
  _id: string;
  orderId: string;
  source?: string;
  customerName?: string;
  customerEmail?: string;
  shippingAddress?: string;
  shippingProvider?: string;
  trackingNumber?: string;
  invoiceNumber?: string;
  billingStatus?: string;
  paymentMethod?: "cash" | "card" | "upi" | "bank_transfer" | "wallet" | "other";
  paymentStatus?: "unpaid" | "paid" | "refunded" | "partially_paid";
  status: string;
  subtotal: number;
  tax: number;
  shippingCost: number;
  discount: number;
  total: number;
  items: ApiOrderItem[];
  createdAt: string;
}

export interface ShippingStats {
  totalOrders: number;
  totalRevenue: number;
  pendingShipment: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  shippedLast7Days: number;
  fulfillmentRate: number;
}

export const orderApi = {
  list: async (limit = 200): Promise<ApiOrder[]> => {
    const { data } = await apiClient.get("/api/orders", { params: { limit } });
    return Array.isArray(data?.orders) ? (data.orders as ApiOrder[]) : [];
  },

  shippingStats: async (): Promise<ShippingStats> => {
    const { data } = await apiClient.get("/api/orders/stats/shipping");
    return data as ShippingStats;
  },

  create: async (payload: {
    customerName?: string;
    customerEmail?: string;
    shippingAddress?: string;
    items: Array<{ product: string; qty: number; price?: number }>;
    tax?: number;
    shippingCost?: number;
    discount?: number;
    source?: string;
  }) => {
    const { data } = await apiClient.post("/api/orders", payload);
    return data as { success: boolean; order: ApiOrder };
  },

  updateStatus: async (id: string, payload: { status?: string; trackingNumber?: string; shippingProvider?: string }) => {
    const { data } = await apiClient.patch(`/api/orders/${id}/status`, payload);
    return data as { success: boolean; order: ApiOrder };
  },
};
