import apiClient from "./apiClient";

export interface InventoryStock {
  product?: {
    _id: string;
    quantity: number;
    title: string;
    images?: string[];
  };
}

export interface InventoryOverview {
  totalProducts: number;
  lowStockItems: number;
  outOfStockItems: number;
  totalUnits: number;
}

export interface InventoryLogEntry {
  _id: string;
  productId?: {
    _id: string;
    title?: string;
    sku?: string;
  };
  change?: number;
  delta?: number;
  reason: string;
  note?: string;
  beforeQty?: number;
  afterQty?: number;
  createdAt: string;
}

export const inventoryApi = {
  getStock: async (productId: string): Promise<InventoryStock> => {
    const { data } = await apiClient.get(`/api/inventory/product/${productId}`);
    return data as InventoryStock;
  },

  overview: async (): Promise<InventoryOverview> => {
    const { data } = await apiClient.get("/api/inventory/overview");
    return data as InventoryOverview;
  },

  adjust: async (productId: string, delta: number, reason: string) => {
    const { data } = await apiClient.patch(`/api/inventory/adjust/${productId}`, { delta, reason });
    return data;
  },

  set: async (productId: string, quantity: number, reason: string) => {
    const { data } = await apiClient.patch(`/api/inventory/set/${productId}`, { quantity, reason });
    return data;
  },

  logs: async (): Promise<InventoryLogEntry[]> => {
    const { data } = await apiClient.get("/api/inventory/logs");
    if (Array.isArray(data)) return data as InventoryLogEntry[];
    return [];
  },
};
