import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { orderApi } from "@/api/orderApi";
import { productApi } from "@/api/productApi";
import { getApiErrorMessage } from "@/api/apiClient";

type ChannelKey = "woo" | "etsy" | "pos" | "manual" | "other";
type MonthRange = 3 | 6 | 12;

const CHANNEL_COLORS: Record<ChannelKey, string> = {
  woo: "hsl(var(--primary))",
  etsy: "hsl(var(--warning))",
  pos: "hsl(var(--success))",
  manual: "hsl(var(--info))",
  other: "hsl(var(--destructive))",
};

const STATUS_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--success))",
  "hsl(var(--warning))",
  "hsl(var(--info))",
  "hsl(var(--destructive))",
  "hsl(220 8% 55%)",
];

const money = (value: number) => `$${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

const normalizeChannel = (source?: string): ChannelKey => {
  const normalized = String(source || "").toLowerCase();
  if (normalized.includes("woo")) return "woo";
  if (normalized.includes("etsy")) return "etsy";
  if (normalized.includes("pos")) return "pos";
  if (normalized.includes("manual")) return "manual";
  return "other";
};

export default function AnalyticsPage() {
  const [monthRange, setMonthRange] = useState<MonthRange>(6);

  const { data: orders = [], isLoading: loadingOrders, error: ordersError } = useQuery({
    queryKey: ["orders", "analytics"],
    queryFn: () => orderApi.list(500),
  });

  const { data: products = [], isLoading: loadingProducts, error: productsError } = useQuery({
    queryKey: ["products", "analytics"],
    queryFn: productApi.list,
  });

  const analytics = useMemo(() => {
    const now = new Date();
    const monthlyRows: Array<{
      month: string;
      woo: number;
      etsy: number;
      pos: number;
      manual: number;
      other: number;
      total: number;
    }> = [];
    const monthlyMap = new Map<string, (typeof monthlyRows)[number]>();

    for (let i = monthRange - 1; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const row = {
        month: date.toLocaleDateString("en-US", { month: "short" }),
        woo: 0,
        etsy: 0,
        pos: 0,
        manual: 0,
        other: 0,
        total: 0,
      };
      monthlyRows.push(row);
      monthlyMap.set(monthKey(date), row);
    }

    const trendDays = 14;
    const trendRows: Array<{ day: string; revenue: number; orders: number }> = [];
    const trendMap = new Map<string, (typeof trendRows)[number]>();
    for (let i = trendDays - 1; i >= 0; i -= 1) {
      const date = new Date(now);
      date.setHours(0, 0, 0, 0);
      date.setDate(now.getDate() - i);
      const row = {
        day: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        revenue: 0,
        orders: 0,
      };
      trendRows.push(row);
      trendMap.set(dayKey(date), row);
    }

    const statusMap = new Map<string, number>();
    const topProductsMap = new Map<string, { name: string; qty: number; revenue: number }>();

    let totalRevenue = 0;
    let deliveredOrShipped = 0;

    orders.forEach((order) => {
      const created = new Date(order.createdAt);
      if (Number.isNaN(created.getTime())) return;

      const total = Number(order.total || 0);
      totalRevenue += total;

      const status = String(order.status || "unknown").toLowerCase();
      statusMap.set(status, (statusMap.get(status) || 0) + 1);
      if (status === "shipped" || status === "delivered") deliveredOrShipped += 1;

      const monthBucket = monthlyMap.get(monthKey(created));
      if (monthBucket) {
        const channel = normalizeChannel(order.source);
        monthBucket[channel] += total;
        monthBucket.total += total;
      }

      const trendBucket = trendMap.get(dayKey(new Date(created.getFullYear(), created.getMonth(), created.getDate())));
      if (trendBucket) {
        trendBucket.revenue += total;
        trendBucket.orders += 1;
      }

      order.items.forEach((item) => {
        const key = item.sku || item.name || item.product || "unknown";
        const name = item.name || item.sku || "Unknown product";
        const qty = Number(item.qty || 0);
        const lineRevenue = Number(item.total || qty * Number(item.price || 0));
        const prev = topProductsMap.get(key);
        if (prev) {
          prev.qty += qty;
          prev.revenue += lineRevenue;
        } else {
          topProductsMap.set(key, { name, qty, revenue: lineRevenue });
        }
      });
    });

    const totalOrders = orders.length;
    const averageOrderValue = totalOrders ? totalRevenue / totalOrders : 0;
    const fulfillmentRate = totalOrders ? Number(((deliveredOrShipped / totalOrders) * 100).toFixed(1)) : 0;

    const inventoryValue = products.reduce((sum, product) => sum + Number(product.price || 0) * Number(product.quantity || 0), 0);
    const outOfStock = products.filter((p) => Number(p.quantity || 0) === 0).length;
    const lowStock = products.filter((p) => {
      const q = Number(p.quantity || 0);
      return q > 0 && q <= 5;
    }).length;

    const statusRows = Array.from(statusMap.entries()).map(([name, value]) => ({ name, value }));
    const topProducts = Array.from(topProductsMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);

    return {
      totalOrders,
      totalRevenue,
      averageOrderValue,
      fulfillmentRate,
      inventoryValue,
      lowStock,
      outOfStock,
      monthlyRows,
      trendRows,
      statusRows,
      topProducts,
    };
  }, [orders, products, monthRange]);

  const isLoading = loadingOrders || loadingProducts;
  const errorMessage =
    ordersError || productsError
      ? getApiErrorMessage(ordersError || productsError, "Failed to load analytics")
      : null;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Analytics</h1>
        <p className="page-description">Live channel revenue, order health, and inventory performance</p>
      </div>

      <div className="flex items-center gap-2 mb-5">
        {[3, 6, 12].map((months) => (
          <button
            key={months}
            onClick={() => setMonthRange(months as MonthRange)}
            className={`px-3 py-1.5 text-xs rounded-md border ${
              monthRange === months ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground"
            }`}
          >
            {months} months
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : errorMessage ? (
        <div className="stat-card text-center py-10">
          <p className="text-destructive text-sm">{errorMessage}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <div className="stat-card">
              <p className="text-xs text-muted-foreground mb-1">Revenue</p>
              <p className="text-2xl font-bold text-card-foreground">{money(analytics.totalRevenue)}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs text-muted-foreground mb-1">Orders</p>
              <p className="text-2xl font-bold text-card-foreground">{analytics.totalOrders}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs text-muted-foreground mb-1">Avg Order Value</p>
              <p className="text-2xl font-bold text-card-foreground">{money(analytics.averageOrderValue)}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs text-muted-foreground mb-1">Fulfillment Rate</p>
              <p className="text-2xl font-bold text-card-foreground">{analytics.fulfillmentRate}%</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
              <h3 className="text-sm font-semibold text-card-foreground mb-1">Revenue by Channel</h3>
              <p className="text-xs text-muted-foreground mb-6">Stacked monthly revenue from live orders</p>
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={analytics.monthlyRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} formatter={(value: number) => money(Number(value || 0))} />
                  <Bar dataKey="woo" stackId="rev" name="WooCommerce" fill={CHANNEL_COLORS.woo} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="etsy" stackId="rev" name="Etsy" fill={CHANNEL_COLORS.etsy} />
                  <Bar dataKey="pos" stackId="rev" name="POS" fill={CHANNEL_COLORS.pos} />
                  <Bar dataKey="manual" stackId="rev" name="Manual" fill={CHANNEL_COLORS.manual} />
                  <Bar dataKey="other" stackId="rev" name="Other" fill={CHANNEL_COLORS.other} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="stat-card">
              <h3 className="text-sm font-semibold text-card-foreground mb-1">14-Day Trend</h3>
              <p className="text-xs text-muted-foreground mb-6">Revenue and order velocity</p>
              <ResponsiveContainer width="100%" height={290}>
                <AreaChart data={analytics.trendRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`} />
                  <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                  <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.18)" name="Revenue" />
                  <Line yAxisId="right" type="monotone" dataKey="orders" stroke="hsl(var(--warning))" strokeWidth={2} dot={false} name="Orders" />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card lg:col-span-1">
              <h3 className="text-sm font-semibold text-card-foreground mb-1">Order Status Mix</h3>
              <p className="text-xs text-muted-foreground mb-6">Current distribution by status</p>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={analytics.statusRows} cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={3} dataKey="value">
                    {analytics.statusRows.map((_, i) => (
                      <Cell key={i} fill={STATUS_COLORS[i % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-3 justify-center mt-2">
                {analytics.statusRows.map((status, i) => (
                  <div key={status.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS_COLORS[i % STATUS_COLORS.length] }} />
                    {status.name} ({status.value})
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card lg:col-span-2">
              <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
                <div>
                  <h3 className="text-sm font-semibold text-card-foreground mb-1">Top Selling Products</h3>
                  <p className="text-xs text-muted-foreground">Ranked by sold quantity from real order lines</p>
                </div>
                <div className="text-xs text-muted-foreground">
                  Inventory Value: <span className="font-semibold text-card-foreground">{money(analytics.inventoryValue)}</span>
                  {" · "}
                  Low Stock: <span className="font-semibold text-card-foreground">{analytics.lowStock}</span>
                  {" · "}
                  Out of Stock: <span className="font-semibold text-card-foreground">{analytics.outOfStock}</span>
                </div>
              </div>
              <div className="table-container">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border/50">
                      <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Product</th>
                      <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Qty Sold</th>
                      <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.topProducts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-6 text-center text-sm text-muted-foreground">No sales data yet</td>
                      </tr>
                    ) : (
                      analytics.topProducts.map((item) => (
                        <tr key={item.name} className="border-b border-border/30">
                          <td className="p-3 text-sm text-card-foreground">{item.name}</td>
                          <td className="p-3 text-sm font-medium text-card-foreground">{item.qty}</td>
                          <td className="p-3 text-sm font-medium text-card-foreground">{money(item.revenue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </div>
  );
}
