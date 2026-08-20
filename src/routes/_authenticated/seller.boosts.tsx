import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { PanelCard, StatusPill } from "@/components/seller/SellerShell";
import { Rocket, TrendingUp, Sparkles, Zap, Star, LayoutGrid, QrCode, Upload, RefreshCw, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { useSellerTier, tierAtLeast } from "@/lib/seller/tier-context";
import { useAuth } from "@/lib/auth/auth-context";
import { getSupabase } from "@/lib/supabase-client";
import { getOrCreateWallet, purchaseBoost } from "@/lib/wallet.functions";
import { activateBoostWithToken } from "@/lib/seller/subscription.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/seller/boosts")({
  head: () => ({ meta: [{ title: "Promotion Center — HUXZAIN Seller" }] }),
  component: Page,
});

type PromotionType = "boost_to_top" | "glow_highlight" | "urgent_sale" | "featured_listing" | "homepage_featured";

type DurationOption = {
  label: string;
  days: number | "until_expiry";
  price: number;
};

const GLOW_COLORS = [
  { id: "gold", name: "Gold", hex: "#E8C53A", borderCls: "border-gold", bgCls: "bg-gold/20" },
  { id: "blue", name: "Blue", hex: "#38BDF8", borderCls: "border-sky-400", bgCls: "bg-sky-400/20" },
  { id: "purple", name: "Purple", hex: "#A855F7", borderCls: "border-purple-400", bgCls: "bg-purple-400/20" },
  { id: "green", name: "Green", hex: "#34D399", borderCls: "border-emerald-400", bgCls: "bg-emerald-400/20" },
  { id: "red", name: "Red", hex: "#F43F5E", borderCls: "border-rose-400", bgCls: "bg-rose-400/20" },
];

const PROMOTION_FEATURES = [
  {
    id: "boost_to_top" as PromotionType,
    name: "Boost To Top",
    icon: Rocket,
    desc: "Refreshes your listing position so it appears at the top of normal category results.",
    durations: [
      { label: "24 Hours", days: 1, price: 49 },
      { label: "1 Week", days: 7, price: 199 },
      { label: "Until Listing Expires", days: "until_expiry", price: 349 },
    ] as DurationOption[],
    supportsCredits: false,
  },
  {
    id: "glow_highlight" as PromotionType,
    name: "Glow Highlight",
    icon: Sparkles,
    desc: "Purely visual feature with premium border and soft glow. Choose your favorite glow color.",
    durations: [
      { label: "24 Hours", days: 1, price: 49 },
      { label: "1 Week", days: 7, price: 199 },
      { label: "Until Listing Expires", days: "until_expiry", price: 349 },
    ] as DurationOption[],
    supportsCredits: false,
    hasColors: true,
  },
  {
    id: "urgent_sale" as PromotionType,
    name: "Urgent Sale Tag",
    icon: Zap,
    desc: "Clearly visible Urgent Sale badge on Category Pages, Search Results, Listing Page, and Seller Profile.",
    durations: [
      { label: "Until Listing Expires", days: "until_expiry", price: 149 },
    ] as DurationOption[],
    supportsCredits: false,
  },
  {
    id: "featured_listing" as PromotionType,
    name: "Featured Listing (Category)",
    icon: Star,
    desc: "Appears in dedicated Featured Listings section at the top of category pages with Featured badge, gold border, and subtle gold glow.",
    durations: [
      { label: "10 Days (Pro Plan Credit)", days: 10, price: 0 },
      { label: "20 Days (Elite Plan Credit)", days: 20, price: 0 },
      { label: "30 Days (Enterprise Plan Credit)", days: 30, price: 0 },
    ] as DurationOption[],
    supportsCredits: true,
  },
  {
    id: "homepage_featured" as PromotionType,
    name: "Homepage Featured",
    icon: LayoutGrid,
    desc: "Places the listing directly on the HUXZAIN homepage for maximum visibility (24 Hours). Subject to slot availability.",
    durations: [
      { label: "24 Hours (1 Homepage Credit)", days: 1, price: 0 },
    ] as DurationOption[],
    supportsCredits: true,
  },
];

function Page() {
  const { user } = useAuth();
  const { tier, subscription, refreshSubscription } = useSellerTier();

  const [wallet, setWallet] = useState<any>(null);
  const [listings, setListings] = useState<any[]>([]);
  const [activeBoosts, setActiveBoosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [selectedListing, setSelectedListing] = useState("");
  const [selectedFeature, setSelectedFeature] = useState(PROMOTION_FEATURES[0]);
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>(PROMOTION_FEATURES[0].durations[0]);
  const [selectedColor, setSelectedColor] = useState(GLOW_COLORS[0]);
  const [payMethod, setPayMethod] = useState<"credit" | "wallet" | "manual">("wallet");
  const [paymentFile, setPaymentFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingBoostRef = useRef(false);
  const [spotlightCount, setSpotlightCount] = useState(0);
  const [spotlightLimit, setSpotlightLimit] = useState(5);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Update duration options when feature changes
  const handleFeatureSelect = (feat: typeof PROMOTION_FEATURES[0]) => {
    setSelectedFeature(feat);
    setSelectedDuration(feat.durations[0]);
    if (feat.supportsCredits && (subscription?.boost_tokens_remaining ?? 0) > 0) {
      setPayMethod("credit");
    } else {
      setPayMethod("wallet");
    }
  };

  async function loadData() {
    if (!user) { setLoading(false); return; }
    try {
      setLoading(true);
      const w = await getOrCreateWallet(user.id);
      setWallet(w);

      const supabase = getSupabase();
      if (supabase) {
        // Load active seller listings
        const { data: lst } = await supabase
          .from("listings")
          .select("id, title, expiry_date, status, price, cover_image_url")
          .eq("seller_id", user.id)
          .eq("status", "active");
        if (lst) {
          setListings(lst);
          if (lst.length > 0 && !selectedListing) setSelectedListing(lst[0].id);
        }

        // Load boost history
        const { data: bst } = await supabase
          .from("listing_boosts")
          .select("*, listings:listing_id(title)")
          .eq("seller_id", user.id)
          .order("created_at", { ascending: false });
        if (bst) setActiveBoosts(bst);

        // Load active homepage spotlights count
        const { count: sCount, error: countErr } = await supabase
          .from("listing_boosts")
          .select("id", { count: "exact", head: true })
          .in("boost_type", ["homepage_featured", "homepage_spotlight"])
          .eq("status", "active")
          .gt("ends_at", new Date().toISOString());

        if (!countErr && sCount !== null) {
          setSpotlightCount(sCount);
        }

        // Load spotlight limit from platform_settings
        const { data: ps } = await supabase
          .from("platform_settings")
          .select("value")
          .eq("key", "homepage_boosts")
          .maybeSingle();

        if (ps?.value?.max_spotlight_slots) {
          setSpotlightLimit(ps.value.max_spotlight_slots);
        } else {
          setSpotlightLimit(5);
        }
      }
    } catch (e: any) {
      toast.error("Failed to load promotion data: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.id]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Unsupported file type. Please upload JPG, PNG, or PDF.");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast.error("File is too large (max 15MB).");
      return;
    }

    setPaymentFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    toast.success("Receipt screenshot proof loaded successfully!");
  }

  async function handleBoost(bypassConfirm = false) {
    if (!user) { setLoading(false); return; }
    if (!selectedListing) {
      toast.error("Please select a listing to promote first. You must have at least one active listing.");
      return;
    }

    // Homepage slot check
    if (selectedFeature.id === "homepage_featured" && spotlightCount >= spotlightLimit) {
      toast.error(`Sorry, all Homepage Featured slots are currently occupied (Limit: ${spotlightLimit}). Please try again later.`);
      return;
    }

    // Plan credit check
    if (payMethod === "credit" && (!subscription || subscription.boost_tokens_remaining <= 0)) {
      toast.error("You do not have any promotional credits remaining under your active subscription.");
      return;
    }

    if ((payMethod === "wallet" || payMethod === "credit") && !bypassConfirm) {
      setShowConfirmModal(true);
      return;
    }

    if (payMethod === "manual" && !paymentFile) {
      toast.error("Please upload your payment screenshot first.");
      return;
    }

    if (isSubmittingBoostRef.current) return;

    try {
      isSubmittingBoostRef.current = true;
      setSubmitting(true);

      // Calculate days
      const currentListing = listings.find((x) => x.id === selectedListing);
      let durationDays = 1;
      if (selectedDuration.days === "until_expiry") {
        if (currentListing?.expiry_date) {
          const d = Math.ceil((new Date(currentListing.expiry_date).getTime() - Date.now()) / 86400000);
          durationDays = d > 0 ? d : 30;
        } else {
          durationDays = 30;
        }
      } else {
        durationDays = Number(selectedDuration.days) || 1;
      }

      const boostTypeKey = selectedFeature.id;

      if (payMethod === "credit") {
        await activateBoostWithToken({
          data: {
            sellerId: user.id,
            listingId: selectedListing,
            boostType: boostTypeKey,
            durationDays,
          }
        });
        toast.success("Promotion activated successfully using subscription credit! Live immediately.");
      } else {
        let finalScreenshotUrl = "";
        if (payMethod === "manual" && paymentFile) {
          setUploading(true);
          const supabaseClient = getSupabase();
          if (!supabaseClient) throw new Error("Supabase client not initialized");

          const ext = paymentFile.name.split(".").pop() ?? "png";
          const filePath = `${user.id}/promotions/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;

          const { error: uploadErr } = await supabaseClient.storage
            .from("payment-proofs")
            .upload(filePath, paymentFile, { upsert: true, contentType: paymentFile.type });

          if (uploadErr) {
            throw new Error("Failed to upload payment proof: " + uploadErr.message);
          }
          finalScreenshotUrl = filePath;
          setUploading(false);
        }

        await purchaseBoost(
          user.id,
          selectedListing,
          boostTypeKey,
          selectedDuration.price,
          payMethod === "manual" ? "manual" : "wallet",
          finalScreenshotUrl || undefined
        );

        // If glow highlight, also update listing color in DB
        if (selectedFeature.id === "glow_highlight") {
          const supabase = getSupabase();
          if (supabase) {
            await supabase
              .from("listings")
              .update({ has_glow: true, glow_color: selectedColor.id })
              .eq("id", selectedListing);
          }
        }

        toast.success(
          payMethod === "wallet"
            ? "Promotion activated successfully! Live immediately."
            : "Promotion request submitted successfully. Awaiting admin review."
        );
      }

      setPaymentFile(null);
      setPreviewUrl(null);
      setShowConfirmModal(false);
      await loadData();
      await refreshSubscription();
    } catch (err: any) {
      toast.error("Failed to activate promotion: " + err.message);
      setUploading(false);
    } finally {
      setSubmitting(false);
      isSubmittingBoostRef.current = false;
    }
  }

  const fmt = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  const tokensCount = subscription?.boost_tokens_remaining || 0;

  // Format promotion status according to document
  const getPromotionStatus = (boost: any) => {
    if (boost.status !== "active") {
      return { label: "Expired", cls: "text-muted-foreground bg-surface border-border" };
    }
    const endsAt = new Date(boost.ends_at).getTime();
    const now = Date.now();
    const diffDays = Math.ceil((endsAt - now) / 86400000);

    if (diffDays <= 0) {
      return { label: "Expired", cls: "text-muted-foreground bg-surface border-border" };
    }
    if (diffDays === 1) {
      return { label: "Expires Tomorrow", cls: "text-amber-400 bg-amber-500/10 border-amber-500/20" };
    }
    return { label: `Expires in ${diffDays} Days`, cls: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Promotion Center</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Boost visibility with Featured Listing, Homepage Featured, Boost To Top, Glow Highlight, and Urgent Sale.
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border hover:bg-surface text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">
          Loading promotions catalog...
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Promotion Form Card */}
            <PanelCard title="Activate a Promotion" action={<Sparkles className="text-gold size-4" />}>
              <div className="space-y-5 text-sm">
                {/* Select Listing */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Select Listing</label>
                  {listings.length === 0 ? (
                    <div className="mt-1.5 text-xs text-amber-400 border border-amber-500/20 bg-amber-500/10 p-3 rounded-lg flex items-center gap-2">
                      <AlertCircle className="size-4 shrink-0" />
                      No active listings found. You must create and publish a listing before promoting.
                    </div>
                  ) : (
                    <select
                      value={selectedListing}
                      onChange={(e) => setSelectedListing(e.target.value)}
                      className="mt-1.5 w-full h-11 px-3 rounded-xl bg-background border border-border text-sm font-medium focus:border-gold outline-none"
                    >
                      {listings.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title} ({fmt(l.price)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Choose Promotional Feature */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Choose Promotional Feature</label>
                  <div className="grid sm:grid-cols-2 gap-3 mt-1.5">
                    {PROMOTION_FEATURES.map((feat) => {
                      const active = selectedFeature.id === feat.id;
                      const Icon = feat.icon;
                      const isSpotlightBooked = feat.id === "homepage_featured" && spotlightCount >= spotlightLimit;
                      return (
                        <button
                          key={feat.id}
                          type="button"
                          onClick={() => handleFeatureSelect(feat)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? "bg-gold/10 border-gold ring-1 ring-gold/30 shadow-md"
                              : "border-border/60 hover:bg-surface/30"
                          } ${isSpotlightBooked ? "border-rose-500/30" : ""}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={`size-8 rounded-lg flex items-center justify-center ${active ? "bg-gold text-black" : "bg-surface text-gold border border-border"}`}>
                              <Icon className="size-4" />
                            </div>
                            <span className="font-bold text-foreground text-xs">{feat.name}</span>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">{feat.desc}</p>
                          {isSpotlightBooked && (
                            <span className="inline-block mt-2 text-[9px] font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded uppercase">
                              Slots Occupied ({spotlightCount}/{spotlightLimit})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Duration / Pricing Options */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Select Duration &amp; Pricing</label>
                  <div className="grid sm:grid-cols-3 gap-2.5 mt-1.5">
                    {selectedFeature.durations.map((dur, i) => {
                      const active = selectedDuration.label === dur.label;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setSelectedDuration(dur)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? "bg-gold/10 border-gold ring-1 ring-gold/30"
                              : "border-border hover:bg-surface/30"
                          }`}
                        >
                          <div className="font-semibold text-xs text-foreground">{dur.label}</div>
                          <div className="font-display font-bold text-gold text-sm mt-1">
                            {dur.price === 0 ? "Included with Plan" : fmt(dur.price)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Glow Color Selection (if Glow Highlight) */}
                {selectedFeature.hasColors && (
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Choose Glow Color</label>
                    <div className="flex gap-2.5 mt-1.5 flex-wrap">
                      {GLOW_COLORS.map((col) => {
                        const active = selectedColor.id === col.id;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => setSelectedColor(col)}
                            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                              active
                                ? `${col.borderCls} ${col.bgCls} ring-1`
                                : "border-border hover:bg-surface"
                            }`}
                          >
                            <span className="size-3 rounded-full" style={{ backgroundColor: col.hex }} />
                            <span>{col.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Payment Method Selection */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Method</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1.5">
                    {selectedFeature.supportsCredits && (
                      <button
                        type="button"
                        disabled={tokensCount <= 0}
                        onClick={() => setPayMethod("credit")}
                        className={`h-11 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                          payMethod === "credit"
                            ? "bg-gold text-black border-gold font-bold shadow-md"
                            : "border-border hover:bg-surface disabled:opacity-40"
                        }`}
                      >
                        Plan Credit ({tokensCount} left)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPayMethod("wallet")}
                      className={`h-11 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        payMethod === "wallet"
                          ? "bg-gold text-black border-gold font-bold shadow-md"
                          : "border-border hover:bg-surface"
                      }`}
                    >
                      Wallet Balance ({fmt(wallet?.available_balance || 0)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMethod("manual")}
                      className={`h-11 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        payMethod === "manual"
                          ? "bg-gold text-black border-gold font-bold shadow-md"
                          : "border-border hover:bg-surface"
                      }`}
                    >
                      UPI QR Code
                    </button>
                  </div>
                </div>

                {/* Manual UPI upload */}
                {payMethod === "manual" && (
                  <div className="p-4 rounded-2xl border border-border bg-surface/30 space-y-4 animate-in fade-in duration-200">
                    <div className="flex gap-4 items-center flex-wrap sm:flex-nowrap">
                      <div className="size-24 bg-white p-1 rounded-xl flex items-center justify-center shrink-0 shadow-md">
                        <QrCode className="size-20 text-black" />
                      </div>
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-foreground">Scan UPI QR to Pay {fmt(selectedDuration.price)}</p>
                        <p className="text-muted-foreground leading-relaxed">
                          Scan the QR code using any UPI app (GPay, PhonePe, Paytm). Upload the transaction receipt below.
                        </p>
                        <p className="text-[11px] text-gold font-bold">UPI ID: shprivateltd@upi</p>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Upload Payment Screenshot</span>
                      <label className="mt-1 flex flex-col items-center justify-center w-full h-24 border border-dashed border-border/80 rounded-xl cursor-pointer hover:bg-surface/40 transition-all">
                        <div className="flex flex-col items-center justify-center pt-3 pb-3">
                          <Upload className="size-6 text-muted-foreground mb-1" />
                          <p className="text-xs text-muted-foreground">Click to browse or drop screenshot receipt</p>
                        </div>
                        <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                      </label>
                      {previewUrl && (
                        <div className="mt-2 text-xs text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-xl">
                          ✓ Screenshot Proof Loaded: {paymentFile?.name}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Homepage slot full warning */}
                {selectedFeature.id === "homepage_featured" && spotlightCount >= spotlightLimit && (
                  <div className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/10 text-xs text-rose-400 font-medium">
                    ⚠️ Sorry, all Homepage Featured slots are currently occupied. Please try again later.
                  </div>
                )}

                {/* Action button */}
                <button
                  type="button"
                  onClick={() => handleBoost()}
                  disabled={submitting || uploading || (selectedFeature.id === "homepage_featured" && spotlightCount >= spotlightLimit)}
                  className="w-full h-12 rounded-xl bg-gold text-black font-bold text-sm hover:brightness-110 transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer shadow-lg"
                >
                  {selectedFeature.id === "homepage_featured" && spotlightCount >= spotlightLimit
                    ? "Homepage Slots Full — Try Later"
                    : submitting 
                      ? "Activating Promotion..." 
                      : payMethod === "credit"
                        ? `Activate with 1 Subscription Credit`
                        : `Activate ${selectedFeature.name} (${selectedDuration.label}) — ${fmt(selectedDuration.price)}`}
                </button>
              </div>
            </PanelCard>
          </div>

          <div className="space-y-6">
            {/* Quick Stats */}
            <PanelCard title="Live Promotions" action={<TrendingUp className="text-gold size-4" />}>
              <div className="space-y-3">
                <div className="rounded-xl border border-border bg-background/30 p-4">
                  <div className="text-xs text-muted-foreground">Active Running Promotions</div>
                  <div className="font-display text-2xl font-bold text-white mt-1">
                    {activeBoosts.filter((b) => b.status === "active").length}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-background/30 p-4">
                  <div className="text-xs text-muted-foreground">Included Promotional Credits</div>
                  <div className="font-display text-2xl font-bold text-gold mt-1">
                    {tokensCount} Available
                  </div>
                </div>
              </div>
            </PanelCard>

            {/* Currently Active Promotions List */}
            <PanelCard title="Active Promotions">
              {activeBoosts.filter((b) => b.status === "active").length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No active promotions running. Select a listing on the left to start promoting.
                </div>
              ) : (
                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                  {activeBoosts
                    .filter((b) => b.status === "active")
                    .map((b) => {
                      const statusInfo = getPromotionStatus(b);
                      return (
                        <div key={b.id} className="p-3.5 rounded-xl border border-border bg-surface/20 text-xs space-y-1.5">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-gold uppercase">{b.boost_type.replace(/_/g, " ")}</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusInfo.cls}`}>
                              {statusInfo.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">
                            Listing: {b.listings?.title || "Marketplace listing"}
                          </p>
                          <div className="text-[10px] text-muted-foreground/80 flex items-center gap-1 pt-1 border-t border-white/5">
                            <Clock className="size-3" /> Ends: {new Date(b.ends_at).toLocaleDateString()}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </PanelCard>
          </div>
        </div>
      )}

      {/* Promotion History Table (Part 3 requirement) */}
      <PanelCard title="Promotion History">
        {activeBoosts.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            No promotion history recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="py-3 px-3">Promotion Name</th>
                  <th className="py-3 px-3">Listing Used</th>
                  <th className="py-3 px-3">Purchase Date</th>
                  <th className="py-3 px-3">Activation Date</th>
                  <th className="py-3 px-3">Expiry Date</th>
                  <th className="py-3 px-3 text-right">Current Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {activeBoosts.map((b) => {
                  const statusInfo = getPromotionStatus(b);
                  return (
                    <tr key={b.id} className="hover:bg-surface/30 transition-colors">
                      <td className="py-3 px-3 font-semibold text-foreground">
                        {b.boost_type.replace(/_/g, " ").toUpperCase()}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground max-w-[200px] truncate">
                        {b.listings?.title || "Marketplace Listing"}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground font-mono">
                        {new Date(b.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground font-mono">
                        {b.starts_at ? new Date(b.starts_at).toLocaleDateString() : new Date(b.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-muted-foreground font-mono">
                        {new Date(b.ends_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PanelCard>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface-elevated p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <div className="size-10 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center text-gold">
                <Sparkles className="size-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-foreground">Confirm Promotion Activation</h3>
                <p className="text-[11px] text-muted-foreground">
                  {payMethod === "credit" ? "Deduct 1 Subscription Credit" : "Wallet Balance Checkout"}
                </p>
              </div>
            </div>
            <div className="space-y-2 py-2">
              <p className="text-xs text-muted-foreground leading-relaxed">
                {payMethod === "credit" 
                  ? `Do you want to activate this promotion using 1 included subscription promotional credit?`
                  : `Do you want to purchase this promotion for ${fmt(selectedDuration.price)} from your wallet balance?`}
              </p>
              <div className="rounded-xl bg-background/50 border border-border p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Listing:</span>
                  <span className="font-semibold text-foreground truncate max-w-[200px]">
                    {listings.find(l => l.id === selectedListing)?.title || "Selected Listing"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Promotion:</span>
                  <span className="font-semibold text-gold uppercase">{selectedFeature.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duration:</span>
                  <span className="font-semibold text-foreground">{selectedDuration.label}</span>
                </div>
                {selectedFeature.hasColors && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Glow Color:</span>
                    <span className="font-semibold text-foreground flex items-center gap-1">
                      <span className="size-2 rounded-full" style={{ backgroundColor: selectedColor.hex }} />
                      {selectedColor.name}
                    </span>
                  </div>
                )}
                {payMethod === "credit" ? (
                  <div className="flex justify-between border-t border-border/60 pt-1.5 mt-1.5">
                    <span className="text-muted-foreground">Remaining Credits:</span>
                    <span className="font-semibold text-foreground">{tokensCount} left</span>
                  </div>
                ) : (
                  <div className="flex justify-between border-t border-border/60 pt-1.5 mt-1.5">
                    <span className="text-muted-foreground">Available Balance:</span>
                    <span className="font-semibold text-foreground">{fmt(wallet?.available_balance || 0)}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 h-10 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-surface hover:text-foreground transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleBoost(true)}
                disabled={submitting}
                className="flex-1 h-10 rounded-xl bg-gold text-black text-xs font-bold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Activating..." : "Confirm & Activate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
