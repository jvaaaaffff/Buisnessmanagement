import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Edit, Loader2, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { productApi, RelistPayload } from "@/api/productApi";
import { getApiErrorMessage } from "@/api/apiClient";
import { motion } from "framer-motion";
import { toast } from "sonner";

type Platform = "woo" | "etsy";

const RELIST_PREFS_KEY = "clistra.relist.preferences.v1";

interface RelistPreferences {
  platforms: Platform[];
  usePreviousEtsyValues: boolean;
  etsy: {
    taxonomy_id?: number;
    shipping_profile_id?: number;
    who_made: string;
    when_made: string;
  };
}

const defaultRelistPreferences: RelistPreferences = {
  platforms: ["woo", "etsy"],
  usePreviousEtsyValues: true,
  etsy: {
    who_made: "i_did",
    when_made: "made_to_order",
  },
};

const readRelistPreferences = (): RelistPreferences => {
  if (typeof window === "undefined") return defaultRelistPreferences;
  try {
    const raw = localStorage.getItem(RELIST_PREFS_KEY);
    if (!raw) return defaultRelistPreferences;
    const parsed = JSON.parse(raw) as Partial<RelistPreferences>;
    const platforms = Array.isArray(parsed.platforms)
      ? parsed.platforms.filter((p): p is Platform => p === "woo" || p === "etsy")
      : defaultRelistPreferences.platforms;

    return {
      platforms: platforms.length ? platforms : defaultRelistPreferences.platforms,
      usePreviousEtsyValues: parsed.usePreviousEtsyValues ?? true,
      etsy: {
        taxonomy_id: parsed.etsy?.taxonomy_id,
        shipping_profile_id: parsed.etsy?.shipping_profile_id,
        who_made: parsed.etsy?.who_made || defaultRelistPreferences.etsy.who_made,
        when_made: parsed.etsy?.when_made || defaultRelistPreferences.etsy.when_made,
      },
    };
  } catch {
    return defaultRelistPreferences;
  }
};

const toOptionalNumber = (value: string): number | undefined => {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedPlatforms, setSelectedPlatforms] = useState<Record<Platform, boolean>>({
    woo: true,
    etsy: true,
  });
  const [usePreviousEtsyValues, setUsePreviousEtsyValues] = useState(true);
  const [taxonomyId, setTaxonomyId] = useState("");
  const [shippingProfileId, setShippingProfileId] = useState("");
  const [whoMade, setWhoMade] = useState("i_did");
  const [whenMade, setWhenMade] = useState("made_to_order");

  const { data: product, isLoading, error } = useQuery({
    queryKey: ["product", id],
    queryFn: () => productApi.get(id!),
    enabled: !!id,
  });

  useEffect(() => {
    if (!product) return;
    const prefs = readRelistPreferences();
    setSelectedPlatforms({
      woo: prefs.platforms.includes("woo"),
      etsy: prefs.platforms.includes("etsy"),
    });
    setUsePreviousEtsyValues(prefs.usePreviousEtsyValues);
    setTaxonomyId(String(prefs.etsy.taxonomy_id ?? product.taxonomy_id ?? ""));
    setShippingProfileId(String(prefs.etsy.shipping_profile_id ?? product.shipping_profile_id ?? ""));
    setWhoMade(prefs.etsy.who_made);
    setWhenMade(prefs.etsy.when_made);
  }, [product]);

  const relistMutation = useMutation({
    mutationFn: (payload: RelistPayload) => productApi.relist(id!, payload),
    onSuccess: (_, payload) => {
      queryClient.invalidateQueries({ queryKey: ["product", id] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      const existing = readRelistPreferences();
      localStorage.setItem(
        RELIST_PREFS_KEY,
        JSON.stringify({
          platforms: payload.platforms || ["woo", "etsy"],
          usePreviousEtsyValues,
          etsy: {
            taxonomy_id: payload.taxonomy_id ?? existing.etsy.taxonomy_id,
            shipping_profile_id: payload.shipping_profile_id ?? existing.etsy.shipping_profile_id,
            who_made: payload.who_made || whoMade,
            when_made: payload.when_made || whenMade,
          },
        } satisfies RelistPreferences),
      );
      toast.success("Product relisted successfully");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Relist failed")),
  });

  const buildRelistPayload = (platformsOverride?: Platform[]): RelistPayload | null => {
    if (!product) return null;

    const platforms = platformsOverride || (["woo", "etsy"] as Platform[]).filter((platform) => selectedPlatforms[platform]);
    if (!platforms.length) {
      toast.error("Select at least one platform to relist");
      return null;
    }

    const payload: RelistPayload = { platforms };
    if (platforms.includes("etsy")) {
      const taxonomy = toOptionalNumber(taxonomyId) ?? (usePreviousEtsyValues ? product.taxonomy_id : undefined);
      const shippingProfile =
        toOptionalNumber(shippingProfileId) ?? (usePreviousEtsyValues ? product.shipping_profile_id : undefined);

      if (!taxonomy) {
        toast.error("taxonomy_id is required for Etsy relisting");
        return null;
      }

      payload.taxonomy_id = taxonomy;
      if (shippingProfile) payload.shipping_profile_id = shippingProfile;
      payload.who_made = whoMade || "i_did";
      payload.when_made = whenMade || "made_to_order";
    }

    return payload;
  };

  const handleRelist = (platformsOverride?: Platform[]) => {
    const payload = buildRelistPayload(platformsOverride);
    if (!payload) return;
    relistMutation.mutate(payload);
  };

  if (isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  if (error || !product) return <div className="text-center py-20 text-muted-foreground">Product not found</div>;

  return (
    <div className="max-w-4xl">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Back to Products
      </button>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-start justify-between mb-6 gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            {product.images?.[0] ? (
              <img src={product.images[0]} alt={product.title} className="w-16 h-16 rounded-xl object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center text-3xl">📦</div>
            )}
            <div>
              <h1 className="page-title">{product.title}</h1>
              <p className="text-sm text-muted-foreground font-mono">{product.sku || "No SKU"}</p>
              {product.lastRelistedAt ? (
                <p className="text-xs text-muted-foreground mt-1">
                  Last relisted: {new Date(product.lastRelistedAt).toLocaleString()}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => handleRelist(["woo", "etsy"])} disabled={relistMutation.isPending}>
              {relistMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCcw className="w-4 h-4 mr-2" />}
              Relist All
            </Button>
            <Button variant="outline">
              <Edit className="w-4 h-4 mr-2" />
              Edit Product
            </Button>
          </div>
        </div>

        <div className="stat-card mb-4">
          <h2 className="text-sm font-semibold text-card-foreground mb-3">Relist Settings</h2>
          <div className="flex flex-wrap items-center gap-4 mb-3">
            <label className="text-xs text-muted-foreground inline-flex items-center gap-1.5 px-2 py-1 border rounded-md bg-card">
              <input
                type="checkbox"
                checked={selectedPlatforms.woo}
                onChange={(e) => setSelectedPlatforms((prev) => ({ ...prev, woo: e.target.checked }))}
              />
              WooCommerce
            </label>
            <label className="text-xs text-muted-foreground inline-flex items-center gap-1.5 px-2 py-1 border rounded-md bg-card">
              <input
                type="checkbox"
                checked={selectedPlatforms.etsy}
                onChange={(e) => setSelectedPlatforms((prev) => ({ ...prev, etsy: e.target.checked }))}
              />
              Etsy
            </label>
            <label className="text-xs text-muted-foreground inline-flex items-center gap-1.5 px-2 py-1 border rounded-md bg-card">
              <input
                type="checkbox"
                checked={usePreviousEtsyValues}
                onChange={(e) => setUsePreviousEtsyValues(e.target.checked)}
              />
              Use previous Etsy values by default
            </label>
          </div>

          {selectedPlatforms.etsy ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <Label htmlFor="taxonomy-id" className="text-xs">taxonomy_id</Label>
                <Input
                  id="taxonomy-id"
                  className="mt-1.5"
                  type="number"
                  min={1}
                  value={taxonomyId}
                  onChange={(e) => setTaxonomyId(e.target.value)}
                  disabled={usePreviousEtsyValues}
                />
              </div>
              <div>
                <Label htmlFor="shipping-profile-id" className="text-xs">shipping_profile_id</Label>
                <Input
                  id="shipping-profile-id"
                  className="mt-1.5"
                  type="number"
                  min={1}
                  value={shippingProfileId}
                  onChange={(e) => setShippingProfileId(e.target.value)}
                  disabled={usePreviousEtsyValues}
                />
              </div>
              <div>
                <Label htmlFor="who-made" className="text-xs">who_made</Label>
                <select
                  id="who-made"
                  className="h-10 mt-1.5 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={whoMade}
                  onChange={(e) => setWhoMade(e.target.value)}
                  disabled={usePreviousEtsyValues}
                >
                  <option value="i_did">i_did</option>
                  <option value="collective">collective</option>
                  <option value="someone_else">someone_else</option>
                </select>
              </div>
              <div>
                <Label htmlFor="when-made" className="text-xs">when_made</Label>
                <select
                  id="when-made"
                  className="h-10 mt-1.5 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={whenMade}
                  onChange={(e) => setWhenMade(e.target.value)}
                  disabled={usePreviousEtsyValues}
                >
                  <option value="made_to_order">made_to_order</option>
                  <option value="2020_2026">2020_2026</option>
                  <option value="2010_2019">2010_2019</option>
                  <option value="2000_2009">2000_2009</option>
                  <option value="before_2000">before_2000</option>
                </select>
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <Button onClick={() => handleRelist()} disabled={relistMutation.isPending}>
              {relistMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCcw className="w-4 h-4 mr-2" />}
              Relist Selected
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">WooCommerce Listing</p>
            <p className="text-sm font-semibold text-card-foreground mb-2">{product.wooListing?.status || "not_synced"}</p>
            {product.wooListing?.url ? <a className="text-xs text-primary hover:underline" href={product.wooListing.url} target="_blank" rel="noreferrer">Open Woo Listing</a> : null}
            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={() => handleRelist(["woo"])} disabled={relistMutation.isPending}>Relist Woo</Button>
            </div>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Etsy Listing</p>
            <p className="text-sm font-semibold text-card-foreground mb-2">{product.etsyListing?.status || "not_synced"}</p>
            {product.etsyListing?.url ? <a className="text-xs text-primary hover:underline" href={product.etsyListing.url} target="_blank" rel="noreferrer">Open Etsy Listing</a> : null}
            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={() => handleRelist(["etsy"])} disabled={relistMutation.isPending}>Relist Etsy</Button>
            </div>
          </div>
        </div>

        {product.description && (
          <div className="stat-card mb-4">
            <p className="text-sm text-muted-foreground">{product.description}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Price</p>
            <p className="text-2xl font-bold text-card-foreground">${product.price?.toFixed(2)}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Stock</p>
            <p className="text-2xl font-bold text-card-foreground">{product.quantity} units</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground mb-1">Created</p>
            <p className="text-2xl font-bold text-card-foreground">{product.createdAt ? new Date(product.createdAt).toLocaleDateString() : "—"}</p>
          </div>
        </div>

        {product.images && product.images.length > 1 && (
          <div className="stat-card">
            <h2 className="text-sm font-semibold text-card-foreground mb-4">All Images</h2>
            <div className="flex flex-wrap gap-3">
              {product.images.map((img, i) => (
                <img key={i} src={img} alt="" className="w-24 h-24 rounded-lg object-cover" />
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
