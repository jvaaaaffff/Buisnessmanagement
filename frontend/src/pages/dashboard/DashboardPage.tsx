import { Package, Warehouse, DollarSign, ShoppingCart, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import StatCard from "@/components/dashboard/StatCard";
import SalesChart from "@/components/dashboard/SalesChart";
import RecentActivity from "@/components/dashboard/RecentActivity";
import { dashboardApi } from "@/api/dashboardApi";

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: dashboardApi.summary,
  });

  const stats = [
    { title: "Total Revenue", value: `$${Number(data?.totalRevenue || 0).toLocaleString()}`, change: "Live", changeType: "neutral" as const, icon: DollarSign },
    { title: "Orders", value: String(data?.totalOrders || 0), change: "Live", changeType: "neutral" as const, icon: ShoppingCart },
    { title: "Products", value: String(data?.totalProducts || 0), change: "Live", changeType: "neutral" as const, icon: Package },
    { title: "Low Stock Items", value: String(data?.lowStockItems || 0), change: "Live", changeType: "neutral" as const, icon: Warehouse },
  ];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-description">Welcome back. Here is your live business overview.</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stats.map((stat, i) => (
              <StatCard key={stat.title} {...stat} index={i} />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <SalesChart data={data?.weeklySales} />
            </div>
            <RecentActivity />
          </div>
        </>
      )}
    </div>
  );
}
