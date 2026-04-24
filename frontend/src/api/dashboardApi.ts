import apiClient from "./apiClient";

export interface WeeklySalesPoint {
  name: string;
  sales: number;
}

export interface DashboardSummary {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  lowStockItems: number;
  paidInvoices: number;
  weeklySales: WeeklySalesPoint[];
}

export const dashboardApi = {
  summary: async (): Promise<DashboardSummary> => {
    const { data } = await apiClient.get("/api/dashboard/summary");
    return data as DashboardSummary;
  },
};
