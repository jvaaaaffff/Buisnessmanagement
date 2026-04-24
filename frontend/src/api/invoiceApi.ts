import apiClient from "./apiClient";

export interface ApiInvoiceItem {
  name?: string;
  sku?: string;
  qty: number;
  price: number;
  total: number;
}

export interface ApiInvoice {
  _id: string;
  invoiceNumber: string;
  status: "draft" | "sent" | "paid" | "overdue";
  customerName?: string;
  customerEmail?: string;
  total: number;
  subtotal: number;
  tax: number;
  shippingCost: number;
  discount: number;
  paymentMethod?: "cash" | "card" | "upi" | "bank_transfer" | "wallet" | "other";
  issueDate: string;
  dueDate?: string;
  paidAt?: string;
  items: ApiInvoiceItem[];
  order?: {
    _id: string;
    orderId: string;
    status: string;
    total: number;
  };
}

export interface OfflineSalePayload {
  customerName?: string;
  customerEmail?: string;
  billingAddress?: string;
  paymentMethod?: "cash" | "card" | "upi" | "bank_transfer" | "wallet" | "other";
  paymentReference?: string;
  paymentStatus?: "paid" | "unpaid";
  tax?: number;
  shippingCost?: number;
  discount?: number;
  notes?: string;
  items: Array<{
    productId: string;
    qty: number;
    price?: number;
  }>;
}

export const invoiceApi = {
  list: async (): Promise<ApiInvoice[]> => {
    const { data } = await apiClient.get("/api/invoices");
    return Array.isArray(data?.invoices) ? (data.invoices as ApiInvoice[]) : [];
  },

  createFromOrder: async (orderId: string) => {
    const { data } = await apiClient.post(`/api/invoices/from-order/${orderId}`);
    return data as { success: boolean; invoice: ApiInvoice; alreadyExists?: boolean };
  },

  createOfflineSale: async (payload: OfflineSalePayload) => {
    const { data } = await apiClient.post("/api/invoices/offline-sale", payload);
    return data as { success: boolean; invoice: ApiInvoice; order: { _id: string; orderId: string } };
  },

  updateStatus: async (id: string, status: ApiInvoice["status"]) => {
    const { data } = await apiClient.patch(`/api/invoices/${id}/status`, { status });
    return data as { success: boolean; invoice: ApiInvoice };
  },

  openPdf: async (id: string) => {
    const { data } = await apiClient.get(`/api/invoices/${id}/pdf`, { responseType: "blob" });
    const fileUrl = URL.createObjectURL(data as Blob);
    window.open(fileUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(fileUrl), 60_000);
  },
};
