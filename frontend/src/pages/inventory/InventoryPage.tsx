import { useState } from "react";
import { ArrowUp, ArrowDown, History, Search, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productApi } from "@/api/productApi";
import { inventoryApi } from "@/api/inventoryApi";
import { getApiErrorMessage } from "@/api/apiClient";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"stock" | "logs">("stock");
  const [search, setSearch] = useState("");
  const [setQuantityValues, setSetQuantityValues] = useState<Record<string, string>>({});

  const { data: products = [], isLoading: loadingProducts } = useQuery({
    queryKey: ["products"],
    queryFn: productApi.list,
  });

  const { data: overview } = useQuery({
    queryKey: ["inventory-overview"],
    queryFn: inventoryApi.overview,
  });

  const { data: logs = [], isLoading: loadingLogs } = useQuery({
    queryKey: ["inventory-logs"],
    queryFn: inventoryApi.logs,
    enabled: tab === "logs",
  });

  const adjustMutation = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      inventoryApi.adjust(id, delta, delta > 0 ? "manual increase" : "manual decrease"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-overview"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-logs"] });
      toast.success("Stock adjusted");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to adjust stock")),
  });

  const setMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) =>
      inventoryApi.set(id, quantity, "manual set quantity"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-overview"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-logs"] });
      toast.success("Quantity updated");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to set quantity")),
  });

  const filtered = products.filter((p) => p.title.toLowerCase().includes(search.toLowerCase()));

  const handleSetQuantity = (id: string) => {
    const raw = setQuantityValues[id];
    if (raw == null || raw.trim() === "") return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error("Quantity must be a valid non-negative number");
      return;
    }
    setMutation.mutate({ id, quantity: parsed });
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Inventory</h1>
        <p className="page-description">Track stock, update quantities, and review movement logs</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        <div className="stat-card">
          <p className="text-xs text-muted-foreground mb-1">Products Tracked</p>
          <p className="text-2xl font-bold text-card-foreground">{overview?.totalProducts ?? 0}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-muted-foreground mb-1">Low Stock Items</p>
          <p className="text-2xl font-bold text-card-foreground">{overview?.lowStockItems ?? 0}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-muted-foreground mb-1">Total Units</p>
          <p className="text-2xl font-bold text-card-foreground">{overview?.totalUnits ?? 0}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => setTab("stock")} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${tab === "stock" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
          Stock Overview
        </button>
        <button onClick={() => setTab("logs")} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${tab === "logs" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
          <History className="w-4 h-4 inline mr-1" />
          Activity Logs
        </button>
      </div>

      {tab === "stock" && (
        <>
          <div className="relative max-w-sm mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search products..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>

          {loadingProducts ? (
            <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="table-container">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Product</th>
                    <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">SKU</th>
                    <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Current Stock</th>
                    <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                    <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Set Quantity</th>
                    <th className="text-right p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-muted-foreground text-sm">No products found</td></tr>
                  ) : (
                    filtered.map((p) => (
                      <tr key={p._id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            {p.images?.[0] ? (
                              <img src={p.images[0]} alt="" className="w-8 h-8 rounded-lg object-cover" />
                            ) : (
                              <span className="text-xl">📦</span>
                            )}
                            <span className="text-sm font-medium text-card-foreground">{p.title}</span>
                          </div>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground font-mono">{p.sku || "—"}</td>
                        <td className="p-4 text-sm font-semibold text-card-foreground">{p.quantity}</td>
                        <td className="p-4">
                          <span className={p.quantity === 0 ? "badge-destructive" : p.quantity <= 5 ? "badge-warning" : "badge-success"}>
                            {p.quantity === 0 ? "Out of stock" : p.quantity <= 5 ? "Low stock" : "In stock"}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <Input
                              className="w-20 h-8"
                              type="number"
                              min={0}
                              placeholder="0"
                              value={setQuantityValues[p._id] ?? ""}
                              onChange={(e) => setSetQuantityValues((prev) => ({ ...prev, [p._id]: e.target.value }))}
                            />
                            <Button size="sm" variant="outline" onClick={() => handleSetQuantity(p._id)} disabled={setMutation.isPending}>
                              <Save className="w-3 h-3" />
                            </Button>
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="outline" size="sm" onClick={() => adjustMutation.mutate({ id: p._id, delta: 1 })} disabled={adjustMutation.isPending}>
                              <ArrowUp className="w-3 h-3" />
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => adjustMutation.mutate({ id: p._id, delta: -1 })} disabled={adjustMutation.isPending}>
                              <ArrowDown className="w-3 h-3" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </motion.div>
          )}
        </>
      )}

      {tab === "logs" && (
        loadingLogs ? (
          <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="table-container">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Product</th>
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Change</th>
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Reason</th>
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Before → After</th>
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Date</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={5} className="p-8 text-center text-muted-foreground text-sm">No inventory logs yet</td></tr>
                ) : (
                  logs.map((log) => {
                    const delta = log.delta ?? log.change ?? 0;
                    return (
                      <tr key={log._id} className="border-b border-border/30">
                        <td className="p-4 text-sm font-medium text-card-foreground">{log.productId?.title || "Unknown product"}</td>
                        <td className="p-4">
                          <span className={delta > 0 ? "badge-success" : "badge-destructive"}>
                            {delta > 0 ? `+${delta}` : delta}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground">{log.reason}</td>
                        <td className="p-4 text-sm text-muted-foreground">{log.beforeQty ?? "-"} → {log.afterQty ?? "-"}</td>
                        <td className="p-4 text-sm text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </motion.div>
        )
      )}
    </div>
  );
}
