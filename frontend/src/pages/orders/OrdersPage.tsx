import { motion } from "framer-motion";
import { Loader2, Truck, CircleCheck, Clock3, Receipt } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { orderApi } from "@/api/orderApi";
import { invoiceApi } from "@/api/invoiceApi";
import { getApiErrorMessage } from "@/api/apiClient";
import { Button } from "@/components/ui/button";

const statusClass: Record<string, string> = {
  pending: "badge-warning",
  confirmed: "badge-warning",
  processing: "badge-info",
  shipped: "badge-info",
  delivered: "badge-success",
  cancelled: "badge-destructive",
};

export default function OrdersPage() {
  const queryClient = useQueryClient();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: () => orderApi.list(),
  });

  const { data: shippingStats, isLoading: statsLoading } = useQuery({
    queryKey: ["orders", "shipping-stats"],
    queryFn: orderApi.shippingStats,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => orderApi.updateStatus(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders", "shipping-stats"] });
      toast.success("Order status updated");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to update order status")),
  });

  const invoiceMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const result = await invoiceApi.createFromOrder(orderId);
      await invoiceApi.openPdf(result.invoice._id);
      return result;
    },
    onSuccess: (result) => {
      toast.success(result.alreadyExists ? "Opened existing invoice" : "Invoice created");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to generate invoice")),
  });

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Orders</h1>
        <p className="page-description">Shipping stats, live order status, and one-click invoice generation</p>
      </div>

      {statsLoading ? (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Total Orders</p>
            <p className="text-2xl font-bold text-card-foreground">{shippingStats?.totalOrders ?? 0}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Pending Shipment</p>
            <p className="text-2xl font-bold text-card-foreground flex items-center gap-2"><Clock3 className="w-5 h-5 text-warning" />{shippingStats?.pendingShipment ?? 0}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Shipped (7 days)</p>
            <p className="text-2xl font-bold text-card-foreground flex items-center gap-2"><Truck className="w-5 h-5 text-info" />{shippingStats?.shippedLast7Days ?? 0}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Fulfillment Rate</p>
            <p className="text-2xl font-bold text-card-foreground flex items-center gap-2"><CircleCheck className="w-5 h-5 text-success" />{shippingStats?.fulfillmentRate ?? 0}%</p>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="table-container">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Order</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Customer</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Source</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Total</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Shipping</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Date</th>
                <th className="text-right p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground text-sm">No orders yet</td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order._id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                    <td className="p-4 text-sm font-medium text-card-foreground">{order.orderId}</td>
                    <td className="p-4 text-sm text-card-foreground">{order.customerName || "Walk-in customer"}</td>
                    <td className="p-4">
                      <span className="badge-info">{order.source || "manual"}</span>
                    </td>
                    <td className="p-4 text-sm font-medium text-card-foreground">${Number(order.total || 0).toFixed(2)}</td>
                    <td className="p-4">
                      <select
                        className={`text-xs rounded-md border px-2 py-1 ${statusClass[order.status] || "badge-info"}`}
                        value={order.status}
                        onChange={(e) => updateStatusMutation.mutate({ id: order._id, status: e.target.value })}
                        disabled={updateStatusMutation.isPending}
                      >
                        <option value="pending">pending</option>
                        <option value="confirmed">confirmed</option>
                        <option value="processing">processing</option>
                        <option value="shipped">shipped</option>
                        <option value="delivered">delivered</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                    <td className="p-4 text-sm text-muted-foreground">{new Date(order.createdAt).toLocaleDateString()}</td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => invoiceMutation.mutate(order._id)}
                        disabled={invoiceMutation.isPending}
                      >
                        <Receipt className="w-3.5 h-3.5 mr-2" />
                        Invoice
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </motion.div>
      )}
    </div>
  );
}
