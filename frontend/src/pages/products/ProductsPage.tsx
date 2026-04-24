import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Filter, Loader2, Upload, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { productApi } from "@/api/productApi";
import { inventoryApi } from "@/api/inventoryApi";
import { getApiErrorMessage } from "@/api/apiClient";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

type Channel = "woo" | "etsy";

const BULK_PREFS_KEY = "clistra.bulk-import.preferences.v1";

const readBulkImportPreferences = (): { syncToPlatforms: boolean; channels: Record<Channel, boolean> } => {
  if (typeof window === "undefined") {
    return { syncToPlatforms: true, channels: { woo: true, etsy: true } };
  }

  try {
    const raw = localStorage.getItem(BULK_PREFS_KEY);
    if (!raw) return { syncToPlatforms: true, channels: { woo: true, etsy: true } };
    const parsed = JSON.parse(raw) as {
      syncToPlatforms?: boolean;
      channels?: Partial<Record<Channel, boolean>>;
    };
    return {
      syncToPlatforms: parsed.syncToPlatforms ?? true,
      channels: {
        woo: parsed.channels?.woo ?? true,
        etsy: parsed.channels?.etsy ?? true,
      },
    };
  } catch {
    return { syncToPlatforms: true, channels: { woo: true, etsy: true } };
  }
};

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [setQuantityValues, setSetQuantityValues] = useState<Record<string, string>>({});

  const [syncToPlatforms, setSyncToPlatforms] = useState(() => readBulkImportPreferences().syncToPlatforms);
  const [channels, setChannels] = useState<Record<Channel, boolean>>(() => readBulkImportPreferences().channels);

  useEffect(() => {
    localStorage.setItem(BULK_PREFS_KEY, JSON.stringify({ syncToPlatforms, channels }));
  }, [syncToPlatforms, channels]);

  const { data: products = [], isLoading, error } = useQuery({
    queryKey: ["products"],
    queryFn: productApi.list,
  });

  const selectedChannels = (["woo", "etsy"] as Channel[]).filter((channel) => channels[channel]);

  const bulkImportMutation = useMutation({
    mutationFn: ({ file, sync, platforms }: { file: File; sync: boolean; platforms: Channel[] }) =>
      productApi.bulkImport(file, {
        syncToPlatforms: sync,
        platforms: sync ? platforms : [],
      }),
    onSuccess: (result) => {
      const message = `Imported ${result.summary.created}/${result.summary.totalRows} products`;
      if (result.summary.failed > 0) {
        toast.warning(`${message} (${result.summary.failed} failed rows)`);
      } else {
        toast.success(message);
      }
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Bulk import failed")),
  });

  const setQuantityMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) =>
      inventoryApi.set(id, quantity, "manual set quantity from products list"),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-overview"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-logs"] });
      setSetQuantityValues((prev) => {
        const next = { ...prev };
        delete next[vars.id];
        return next;
      });
      toast.success("Quantity updated");
    },
    onError: (error: unknown) => {
      const msg = getApiErrorMessage(error, "Failed to set quantity");
      toast.error(msg === "Forbidden" ? "You do not have permission to set quantity" : msg);
    },
  });

  const filtered = products.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    (p.sku || "").toLowerCase().includes(search.toLowerCase()),
  );

  const handleFileImport = (file: File | undefined) => {
    if (!file) return;
    if (syncToPlatforms && selectedChannels.length === 0) {
      toast.error("Select at least one channel (WooCommerce or Etsy)");
      return;
    }
    bulkImportMutation.mutate({ file, sync: syncToPlatforms, platforms: selectedChannels });
  };

  const handleSetQuantity = (id: string) => {
    const raw = setQuantityValues[id];
    if (raw == null || raw.trim() === "") {
      toast.error("Enter quantity first");
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error("Quantity must be a non-negative number");
      return;
    }
    setQuantityMutation.mutate({ id, quantity: parsed });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div className="page-header mb-0">
          <h1 className="page-title">Products</h1>
          <p className="page-description">Manage catalog, set quantities inline, and bulk list to WooCommerce/Etsy</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => handleFileImport(e.target.files?.[0])}
          />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={bulkImportMutation.isPending}>
            {bulkImportMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
            Import CSV/Excel
          </Button>
          <label className="text-xs text-muted-foreground inline-flex items-center gap-1.5 px-2 py-1 border rounded-md bg-card">
            <input type="checkbox" checked={syncToPlatforms} onChange={(e) => setSyncToPlatforms(e.target.checked)} />
            Sync channels
          </label>
          {syncToPlatforms ? (
            <div className="inline-flex items-center gap-2 px-2 py-1 border rounded-md bg-card text-xs text-muted-foreground">
              <label className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={channels.woo}
                  onChange={(e) => setChannels((prev) => ({ ...prev, woo: e.target.checked }))}
                />
                WooCommerce
              </label>
              <label className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={channels.etsy}
                  onChange={(e) => setChannels((prev) => ({ ...prev, etsy: e.target.checked }))}
                />
                Etsy
              </label>
            </div>
          ) : null}
          <Link to="/products/create">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Add Product
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name or SKU..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button variant="outline" size="sm">
          <Filter className="w-4 h-4 mr-2" />
          Filters
        </Button>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      )}

      {error && (
        <div className="stat-card text-center py-10">
          <p className="text-destructive text-sm">Failed to load products. Make sure your backend is running at localhost:4000.</p>
        </div>
      )}

      {!isLoading && !error && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="table-container">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Product</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">SKU</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Stock</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Set Qty</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Woo</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Etsy</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground text-sm">
                    {search ? "No products match your search" : "No products yet. Create your first product!"}
                  </td>
                </tr>
              ) : (
                filtered.map((product) => (
                  <tr key={product._id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {product.images?.[0] ? (
                          <img src={product.images[0]} alt={product.title} className="w-10 h-10 rounded-lg object-cover" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center text-lg">📦</div>
                        )}
                        <div>
                          <Link to={`/products/${product._id}`} className="text-sm font-medium text-card-foreground hover:text-primary transition-colors">
                            {product.title}
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-muted-foreground font-mono">{product.sku || "—"}</td>
                    <td className="p-4 text-sm font-medium text-card-foreground">${product.price?.toFixed(2)}</td>
                    <td className="p-4">
                      <span className={product.quantity === 0 ? "badge-destructive" : product.quantity <= 5 ? "badge-warning" : "badge-success"}>
                        {product.quantity} in stock
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Input
                          className="w-20 h-8"
                          type="number"
                          min={0}
                          placeholder={String(product.quantity)}
                          value={setQuantityValues[product._id] ?? ""}
                          onChange={(e) =>
                            setSetQuantityValues((prev) => ({
                              ...prev,
                              [product._id]: e.target.value,
                            }))
                          }
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSetQuantity(product._id)}
                          disabled={setQuantityMutation.isPending || !user}
                          title={!user ? "Login required" : "Save quantity"}
                        >
                          {setQuantityMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                        </Button>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={product.wooListing?.status === "success" ? "badge-success" : "badge-warning"}>
                        {product.wooListing?.status || "not_synced"}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={product.etsyListing?.status === "success" ? "badge-success" : "badge-warning"}>
                        {product.etsyListing?.status || "not_synced"}
                      </span>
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
