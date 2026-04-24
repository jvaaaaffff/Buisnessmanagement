import apiClient from "./apiClient";

interface PlatformListing {
  status?: string;
  listingId?: string | number;
  url?: string;
  error?: string;
}

export interface RelistPayload {
  platforms?: Array<"woo" | "etsy">;
  taxonomy_id?: number;
  shipping_profile_id?: number;
  who_made?: string;
  when_made?: string;
}

export interface ApiProduct {
  _id: string;
  title: string;
  description?: string;
  price: number;
  quantity: number;
  sku?: string;
  images?: string[];
  tags?: string[];
  materials?: string[];
  taxonomy_id?: number;
  shipping_profile_id?: number;
  createdAt?: string;
  lastRelistedAt?: string;
  wooListing?: PlatformListing;
  etsyListing?: PlatformListing;
}

export interface BulkImportResult {
  success: boolean;
  summary: {
    totalRows: number;
    created: number;
    failed: number;
  };
  created: Array<{
    row: number;
    id: string;
    title: string;
    sku?: string;
  }>;
  failed: Array<{
    row: number;
    error: string;
  }>;
}

export interface BulkImportOptions {
  syncToPlatforms?: boolean;
  platforms?: Array<"woo" | "etsy">;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const unwrapProduct = (data: unknown): ApiProduct => {
  if (isRecord(data) && isRecord(data.product)) {
    return data.product as ApiProduct;
  }
  return data as ApiProduct;
};

const unwrapProductList = (data: unknown): ApiProduct[] => {
  if (Array.isArray(data)) return data as ApiProduct[];
  if (isRecord(data) && Array.isArray(data.items)) return data.items as ApiProduct[];
  if (isRecord(data) && Array.isArray(data.products)) return data.products as ApiProduct[];
  return [];
};

export const productApi = {
  list: async (): Promise<ApiProduct[]> => {
    const { data } = await apiClient.get("/api/products");
    return unwrapProductList(data);
  },

  get: async (id: string): Promise<ApiProduct> => {
    const { data } = await apiClient.get(`/api/products/${id}`);
    return unwrapProduct(data);
  },

  create: async (formData: FormData): Promise<ApiProduct> => {
    const { data } = await apiClient.post("/api/products", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrapProduct(data);
  },

  bulkImport: async (file: File, options: BulkImportOptions = {}): Promise<BulkImportResult> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("syncToPlatforms", String(Boolean(options.syncToPlatforms)));
    if (options.platforms && options.platforms.length > 0) {
      formData.append("platforms", options.platforms.join(","));
    }

    const { data } = await apiClient.post("/api/products/bulk-import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data as BulkImportResult;
  },

  relist: async (id: string, payload: RelistPayload = { platforms: ["woo", "etsy"] }) => {
    const { data } = await apiClient.post(`/api/products/${id}/relist`, payload);
    return data as { success: boolean; product: ApiProduct };
  },
};
