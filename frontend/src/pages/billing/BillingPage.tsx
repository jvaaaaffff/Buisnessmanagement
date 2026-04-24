import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, FileText, PlusCircle, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { invoiceApi } from "@/api/invoiceApi";
import { productApi } from "@/api/productApi";
import { getApiErrorMessage } from "@/api/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const invoiceStatusClass: Record<string, string> = {
  draft: "badge-info",
  sent: "badge-warning",
  paid: "badge-success",
  overdue: "badge-destructive",
};

interface OfflineLineItem {
  productId: string;
  qty: number;
  price?: number;
}

export default function BillingPage() {
  const queryClient = useQueryClient();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "upi">("cash");
  const [lineItems, setLineItems] = useState<OfflineLineItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedQty, setSelectedQty] = useState("1");

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ["invoices"],
    queryFn: invoiceApi.list,
  });

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: productApi.list,
  });

  const productsMap = useMemo(
    () => new Map(products.map((product) => [product._id, product])),
    [products],
  );

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "draft" | "sent" | "paid" | "overdue" }) =>
      invoiceApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice status updated");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to update invoice status")),
  });

  const openPdfMutation = useMutation({
    mutationFn: (id: string) => invoiceApi.openPdf(id),
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to open invoice PDF")),
  });

  const createOfflineBillMutation = useMutation({
    mutationFn: () =>
      invoiceApi.createOfflineSale({
        customerName,
        customerEmail,
        billingAddress,
        paymentMethod,
        paymentStatus: "paid",
        items: lineItems.map((item) => ({
          productId: item.productId,
          qty: item.qty,
          price: item.price,
        })),
      }),
    onSuccess: async (result) => {
      toast.success(`Offline bill created (${result.invoice.invoiceNumber})`);
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders", "shipping-stats"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-overview"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-logs"] });
      await invoiceApi.openPdf(result.invoice._id);

      setCustomerName("");
      setCustomerEmail("");
      setBillingAddress("");
      setPaymentMethod("cash");
      setLineItems([]);
      setSelectedProductId("");
      setSelectedQty("1");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Failed to create offline bill")),
  });

  const addLineItem = () => {
    if (!selectedProductId) {
      toast.error("Select a product first");
      return;
    }
    const qty = Number(selectedQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error("Quantity must be greater than 0");
      return;
    }

    setLineItems((prev) => {
      const existing = prev.find((item) => item.productId === selectedProductId);
      if (existing) {
        return prev.map((item) =>
          item.productId === selectedProductId
            ? { ...item, qty: item.qty + qty }
            : item,
        );
      }
      return [...prev, { productId: selectedProductId, qty }];
    });
  };

  const removeLineItem = (productId: string) => {
    setLineItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  const lineTotal = (item: OfflineLineItem) => {
    const product = productsMap.get(item.productId);
    const price = item.price ?? product?.price ?? 0;
    return price * item.qty;
  };

  const subtotal = lineItems.reduce((sum, item) => sum + lineTotal(item), 0);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Billing & Invoices</h1>
        <p className="page-description">POS offline bills, invoice tracking, and printable PDF invoices</p>
      </div>

      <div className="stat-card mb-6">
        <h2 className="text-sm font-semibold text-card-foreground mb-3">Create Offline Store Bill (POS)</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
          <Input placeholder="Customer name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          <Input placeholder="Customer email (optional)" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
          <Input placeholder="Billing address (optional)" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} />
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as "cash" | "card" | "upi")}
          >
            <option value="cash">cash</option>
            <option value="card">card</option>
            <option value="upi">upi</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm md:col-span-3"
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
          >
            <option value="">Select product</option>
            {products.map((product) => (
              <option key={product._id} value={product._id}>
                {product.title} ({product.sku || "no-sku"}) - stock {product.quantity}
              </option>
            ))}
          </select>
          <Input type="number" min={1} placeholder="Qty" value={selectedQty} onChange={(e) => setSelectedQty(e.target.value)} />
          <Button type="button" variant="outline" onClick={addLineItem}>
            <PlusCircle className="w-4 h-4 mr-2" />
            Add Item
          </Button>
        </div>

        <div className="table-container">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Product</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Qty</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Total</th>
                <th className="text-right p-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody>
              {lineItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-sm text-muted-foreground">No items added</td>
                </tr>
              ) : (
                lineItems.map((item) => {
                  const product = productsMap.get(item.productId);
                  const price = item.price ?? product?.price ?? 0;
                  return (
                    <tr key={item.productId} className="border-b border-border/30">
                      <td className="p-3 text-sm">{product?.title || "Unknown product"}</td>
                      <td className="p-3 text-sm">{item.qty}</td>
                      <td className="p-3 text-sm">${price.toFixed(2)}</td>
                      <td className="p-3 text-sm font-semibold">${lineTotal(item).toFixed(2)}</td>
                      <td className="p-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => removeLineItem(item.productId)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-muted-foreground">Subtotal: <span className="font-semibold text-card-foreground">${subtotal.toFixed(2)}</span></p>
          <Button onClick={() => createOfflineBillMutation.mutate()} disabled={createOfflineBillMutation.isPending || lineItems.length === 0}>
            {createOfflineBillMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Create Offline Bill
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="table-container">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Invoice</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Order</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Customer</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Payment</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Amount</th>
                <th className="text-left p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="text-right p-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground text-sm">No invoices yet</td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice._id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                    <td className="p-4 text-sm font-medium text-card-foreground">{invoice.invoiceNumber}</td>
                    <td className="p-4 text-sm text-muted-foreground">{invoice.order?.orderId || "-"}</td>
                    <td className="p-4 text-sm text-card-foreground">{invoice.customerName || "Customer"}</td>
                    <td className="p-4 text-sm text-muted-foreground">{invoice.paymentMethod || "-"}</td>
                    <td className="p-4 text-sm font-medium text-card-foreground">${Number(invoice.total || 0).toFixed(2)}</td>
                    <td className="p-4">
                      <select
                        className={`text-xs rounded-md border px-2 py-1 ${invoiceStatusClass[invoice.status] || "badge-info"}`}
                        value={invoice.status}
                        onChange={(e) => updateStatusMutation.mutate({ id: invoice._id, status: e.target.value as "draft" | "sent" | "paid" | "overdue" })}
                        disabled={updateStatusMutation.isPending}
                      >
                        <option value="draft">draft</option>
                        <option value="sent">sent</option>
                        <option value="paid">paid</option>
                        <option value="overdue">overdue</option>
                      </select>
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openPdfMutation.mutate(invoice._id)}
                        disabled={openPdfMutation.isPending}
                      >
                        <FileText className="w-3.5 h-3.5 mr-2" />
                        Open PDF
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
