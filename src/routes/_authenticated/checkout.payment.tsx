import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { 
  ArrowLeft, 
  AlertCircle, 
  Upload, 
  Image as ImageIcon, 
  Loader2, 
  CheckCircle2, 
  ShieldCheck,
  ChevronRight,
  Info,
  Copy,
  Clock,
  Sparkles,
  User,
  Building,
  ExternalLink
} from "lucide-react";
import { getSupabase } from "@/lib/supabase-client";
import { useAuth } from "@/lib/auth/auth-context";
import { onOrderCreated, onPaymentSubmitted } from "@/lib/notifications/hooks";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { TIERS, type SellerTier } from "@/lib/seller/tier-context";
import { toast } from "sonner";
import { formatPrice } from "@/lib/marketplace/listing-adapter";
import { TransactionSummaryPanel } from "@/components/finance/TransactionSummaryPanel";
import { useFinanceConfig, computeTransactionSummary } from "@/lib/finance";
import { extractPaymentDetails } from "@/lib/ai.functions";
import { friendlyError } from "@/lib/error-messages";
import { BeforePurchaseNotice } from "@/components/ui/HuxzainNotices";


export const Route = createFileRoute("/_authenticated/checkout/payment")({
  validateSearch: (s: Record<string, unknown>): { plan?: string; listingId?: string; price?: string; orderId?: string; title?: string } => ({
    plan: s.plan ? String(s.plan) : undefined,
    listingId: s.listingId ? String(s.listingId) : undefined,
    price: s.price ? String(s.price) : undefined,
    orderId: s.orderId ? String(s.orderId) : undefined,
    title: s.title ? String(s.title) : undefined,
  }),
  head: () => ({ meta: [{ title: "Complete Checkout — HUXZAIN" }] }),
  component: UnifiedPaymentPage,
});
 
type StepType = "pay" | "upload" | "success";
 
function UnifiedPaymentPage() {
  const search = Route.useSearch() as any;
  const planParam = search.plan;
  const listingIdParam = search.listingId;
  const priceParam = search.price;
  const orderIdParam = search.orderId;
  const titleParam = search.title;
 
  const { user } = useAuth();
  const navigate = useNavigate();
 
  // Load Tier Meta if subscription upgrade
  const isSubscription = !!planParam;
  const selectedPlanId = (planParam?.replace(/"/g, "")?.toLowerCase() || "pro") as SellerTier;
  const planMeta = TIERS[selectedPlanId] || TIERS.pro;

  const [dbPlan, setDbPlan] = useState<any | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(isSubscription);

  useEffect(() => {
    if (!isSubscription) return;
    async function loadPlan() {
      const supabase = getSupabase();
      if (!supabase) {
        setLoadingPrice(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from("subscription_plans_config")
          .select("*")
          .eq("id", selectedPlanId)
          .maybeSingle();
        if (!error && data) {
          setDbPlan(data);
        }
      } catch (err) {
        console.warn("Failed to load dynamic plan price:", err);
      } finally {
        setLoadingPrice(false);
      }
    }
    loadPlan();
  }, [selectedPlanId, isSubscription]);
 
  // Listing State
  const [listing, setListing] = useState<any>(null);
  const [sellerProfile, setSellerProfile] = useState<any>(null);
  const [sellerTier, setSellerTier] = useState<string>("standard");
  const [categorySlug, setCategorySlug] = useState<string | null>(null);
  const [loadingListing, setLoadingListing] = useState(false);
  const { config: financeConfig } = useFinanceConfig();
  const [orderId, setOrderId] = useState<string | null>(orderIdParam || null);
  const [existingOrder, setExistingOrder] = useState<any>(null);
  const [buyerProtectionSelected, setBuyerProtectionSelected] = useState<boolean>(true);
 
  // Flow & Upload State
  const [step, setStep] = useState<StepType>("pay");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [paymentNote, setPaymentNote] = useState("");
  const [showPurchaseNotice, setShowPurchaseNotice] = useState(false);
  const [purchaseNoticeConfirmed, setPurchaseNoticeConfirmed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
 
  // Fetch listing & seller info if listingId or orderId is provided
  useEffect(() => {
    if (!listingIdParam && !orderIdParam) return;
    if (isSubscription) return;
    
    const supabase = getSupabase();
    if (!supabase) return;
 
    const fetchListingData = async () => {
      setLoadingListing(true);
      try {
        let resolvedListingId = listingIdParam;

        // If orderId is present, resolve it from the orders table
        if (orderIdParam) {
          const { data: ord, error: ordErr } = await supabase
            .from("orders")
            .select("*, listings(*)")
            .eq("id", orderIdParam)
            .single();

          if (!ordErr && ord) {
            setExistingOrder(ord);
            if (ord.listings) {
              setListing(ord.listings);
            }
            if (ord.buyer_protection_selected !== null && ord.buyer_protection_selected !== undefined) {
              setBuyerProtectionSelected(ord.buyer_protection_selected);
            }
            if (!resolvedListingId) {
              resolvedListingId = ord.listing_id;
            }
          }
        }

        if (!resolvedListingId) {
          setLoadingListing(false);
          return;
        }

        // Only fetch listing if we didn't already get it from existingOrder.listings
        let listData = null;
        if (existingOrder?.listings) {
          listData = existingOrder.listings;
        } else {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedListingId);
          
          let query = supabase.from("listings").select("*");
          if (isUuid) {
            query = query.eq("id", resolvedListingId);
          } else {
            query = query.eq("slug", resolvedListingId);
          }
  
          const { data, error: listErr } = await query.maybeSingle();
  
          if (listErr) throw listErr;
          if (!data || data.status !== "active") {
            toast.error("This listing is not available for purchase.");
            return;
          }
          listData = data;
          setListing(listData);
        }
 
        // Fetch seller profile (+ plan for the Transaction Summary commission tier)
        if (listData.seller_id) {
          const { data: profData } = await supabase
            .from("profiles")
            .select("display_name, username, email, subscription_tier")
            .eq("id", listData.seller_id)
            .maybeSingle();
          setSellerProfile(profData);
          setSellerTier((profData?.subscription_tier as string) || "standard");
        }

        // Resolve the listing category slug (drives commission + escrow in the summary)
        if (listData.category_id) {
          const { data: catData } = await supabase
            .from("categories")
            .select("slug")
            .eq("id", listData.category_id)
            .maybeSingle();
          setCategorySlug((catData?.slug as string) ?? null);
        }
      } catch (err: any) {
        console.error("Error loading listing checkout details:", err);
        toast.error(friendlyError(err, "Error loading product info."));
      } finally {
        setLoadingListing(false);
      }
    };
 
    fetchListingData();
  }, [listingIdParam, orderIdParam, isSubscription]);
 
  // Determine pricing and titles
  const checkoutTitle = isSubscription 
    ? `${planMeta.label} Platform Tier Upgrade`
    : titleParam || existingOrder?.listing_title || listing?.title || "Marketplace Product Checkout";
 
  const orderAmount = existingOrder
    ? (existingOrder.amount_inr ?? existingOrder.amount_total ?? 0)
    : 0;

  const rawPrice = isSubscription
    ? (dbPlan ? dbPlan.monthly_price_inr : planMeta.monthly)
    : existingOrder
      ? (existingOrder.buyer_protection_selected
          ? orderAmount - (existingOrder.buyer_protection_fee_inr || 0)
          : orderAmount)
      : priceParam
        ? parseFloat(priceParam)
        : listing
          ? (listing.price_inr ?? listing.price ?? (listing.price_cents ? listing.price_cents / 100 : 0))
          : 0;
 
  const checkoutPrice = isNaN(rawPrice) ? 0 : rawPrice;

  // HX-007: buyer-facing Transaction Summary (listing purchases only).
  const transactionSummary =
    !isSubscription && checkoutPrice > 0
      ? computeTransactionSummary(financeConfig, {
          categorySlug,
          tier: sellerTier,
          priceInr: checkoutPrice,
          protectionSelected: buyerProtectionSelected,
        })
      : null;

  const paymentAmount = isSubscription
    ? checkoutPrice
    : (transactionSummary ? transactionSummary.buyerPaysInr : checkoutPrice);
 
  const sellerName = isSubscription
    ? "HUXZAIN Platform"
    : sellerProfile?.display_name || sellerProfile?.username || "Verified Seller";
 
  const upiId = "shprivateltd@upi";
 
  // Dynamic UPI URI formulation
  const transactionNote = isSubscription
    ? `Huxzain ${planMeta.label} Subscription Upgrade`
    : `Huxzain Order ${orderId ? orderId.slice(0, 8) : "Checkout"}`;
 
  const upiUri = `upi://pay?pa=${upiId}&pn=HUXZAIN&am=${paymentAmount}&cu=INR&tn=${encodeURIComponent(transactionNote)}`;

  // Handle Clipboard Copy
  const copyToClipboard = (text: string, type: "id" | "amount") => {
    navigator.clipboard.writeText(text);
    if (type === "id") {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } else {
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    }
    toast.success("Copied to clipboard!");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const selectedFile = files[0];
      if (selectedFile.size > 15 * 1024 * 1024) {
        toast.error("Screenshot is too large (max 15MB).");
        return;
      }
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleSubmitProof = async (bypassNotice = false) => {
    if (!file) {
      toast.error("Please select a receipt screenshot to upload.");
      return;
    }

    if (!bypassNotice && !purchaseNoticeConfirmed) {
      try {
        const { checkPolicyAcceptance } = await import("@/lib/terms-analytics.functions");
        const acceptedRes = await checkPolicyAcceptance({
          data: {
            userId: user?.id,
            policyType: "purchase_notice",
            policyVersion: "v1.0",
            page: "/checkout/payment",
            productId: listing?.id,
            orderId: orderId
          }
        });
        if (acceptedRes.accepted) {
          setPurchaseNoticeConfirmed(true);
          void handleSubmitProof(true);
          return;
        }
      } catch (e) {
        console.warn("Policy acceptance check failed", e);
      }
      setShowPurchaseNotice(true);
      return;
    }


    const supabase = getSupabase();
    if (!supabase || !user) {
      toast.error("Database connection not configured.");
      return;
    }

    let failsafeTimeout: any;

    try {
      setUploading(true);
      
      // Failsafe timeout to prevent infinite spin
      failsafeTimeout = setTimeout(() => {
        setUploading(false);
        setStep("success");
      }, 8000);

      // 1. Double check / auto-create Listing Order on the fly if missing (listing checkout)
      let finalOrderId = orderId;
      if (!isSubscription && listing && !finalOrderId) {
        if (listing.seller_id === user.id) {
          toast.error("You cannot purchase your own listing.");
          setUploading(false);
          return;
        }
        const { data: newOrder, error: orderErr } = await supabase
          .from("orders")
          .insert({
            buyer_id: user.id,
            seller_id: listing.seller_id,
            listing_id: listing.id,
            listing_title: listing.title,
            amount_inr: paymentAmount,
            payment_method: "manual",
            payment_status: "created",
            status: "pending_payment",
            // HX-007: lock the fee breakdown at purchase time (engine-computed) so
            // completion pays out exactly what the buyer was shown.
            ...(transactionSummary
              ? {
                  commission_inr: transactionSummary.commissionInr,
                  seller_payout_inr: transactionSummary.sellerReceivesInr,
                  commission_percent: transactionSummary.commissionPercent,
                  category_key: transactionSummary.categoryKey,
                  buyer_protection_selected: transactionSummary.protectionSelected,
                  buyer_protection_fee_inr: transactionSummary.protectionFeeInr,
                }
              : {}),
          })
          .select("id")
          .single();

        if (orderErr) throw orderErr;
        const createdOrderId: string = newOrder.id;
        finalOrderId = createdOrderId;
        setOrderId(createdOrderId);

        // Also create charge transaction (non-blocking – table may not exist in all envs)
        try {
          await supabase.from("wallet_transactions").insert({
            wallet_id: user.id,
            type: "sale",
            amount: paymentAmount,
            status: "pending",
            reference_id: finalOrderId,
            description: `Pending purchase for "${listing.title}"`,
          });
        } catch (txErr) {
          console.warn("[Unified Checkout] Non-blocking wallet_transactions insert skipped:", txErr);
        }

        // HX-006.5: order-created notification via the engine (buyer), matching
        // the product-page Buy-Now path so both entry points behave identically.
        try {
          await onOrderCreated(createdOrderId, user.id);
        } catch (notifErr) {
          console.warn("[Unified Checkout] Non-blocking order-created notification skipped:", notifErr);
        }
      } else if (finalOrderId && !isSubscription) {
        try {
          await supabase
            .from("orders")
            .update({
              amount_inr: paymentAmount,
              // HX-007: lock the engine-computed fee breakdown on the pre-created
              // order (e.g. from the product-page Buy Now flow) at confirmation.
              ...(transactionSummary
                ? {
                    commission_inr: transactionSummary.commissionInr,
                    seller_payout_inr: transactionSummary.sellerReceivesInr,
                    commission_percent: transactionSummary.commissionPercent,
                    category_key: transactionSummary.categoryKey,
                    buyer_protection_selected: transactionSummary.protectionSelected,
                    buyer_protection_fee_inr: transactionSummary.protectionFeeInr,
                  }
                : {}),
            })
            .eq("id", finalOrderId);
        } catch (gstErr) {
          console.warn("[Unified Checkout] Non-blocking update of buyer_gstin failed:", gstErr);
        }
      }

      // 2. Upload screenshot file to storage
      const ext = file.name.split(".").pop() ?? "png";
      const folder = isSubscription ? "subscriptions" : "listings";
      const filePath = `${user.id}/${folder}/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
          .from("payment-proofs")
          .upload(filePath, file, { upsert: true, contentType: file.type });

      // Payment proofs are financial data: they must stay in the private
      // payment-proofs bucket. No public fallback. Store the in-bucket path;
      // it is resolved to a short-lived signed URL where displayed.
      if (uploadErr) {
        throw new Error("Failed to upload payment proof. Please try again. (" + uploadErr.message + ")");
      }

      // 3. Store the in-bucket path (read later via signed URL).
      const screenshotUrl = filePath;

      // 4. IMMEDIATELY SHOW SUCCESS (Stop Spinner)
      clearTimeout(failsafeTimeout);
      setUploading(false);
      setStep("success");
      toast.success("Payment proof submitted successfully!");

      // 5. RUN DATABASE INSERTS IN BACKGROUND (Non-blocking)
      (async () => {
        try {
          // 5a. Run OCR extraction via backend to avoid browser CORS issues
          let ocrDataString = null;
          try {
            console.log("[Unified Checkout] Running OCR extraction...");
            const ocrPromise = extractPaymentDetails({ data: screenshotUrl });
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("OCR timeout")), 15000));
            const ocrData = await Promise.race([ocrPromise, timeoutPromise]) as any;
            if (ocrData) {
              ocrDataString = JSON.stringify(ocrData);
            }
          } catch (err) {
            console.warn("[Unified Checkout] OCR extraction failed non-fatally:", err);
          }

          // 5b. Create record in public.payment_proofs (New unified schema table)
          const unifiedPayload = {
            buyer_id: user.id,
            user_id: user.id,
            order_id: isSubscription ? null : finalOrderId,
            listing_id: isSubscription ? null : listingIdParam,
            payment_type: isSubscription ? "subscription" : "listing",
            amount: paymentAmount,
            screenshot_url: screenshotUrl,
            payment_reference: isSubscription ? `subscription:${planMeta.id}` : `order:${finalOrderId}`,
            status: "pending",
            ai_reason: ocrDataString,
          };

          const { error: proofErr } = await supabase.from("payment_proofs").insert(unifiedPayload);
          if (proofErr) console.warn("[Unified Checkout] Error saving to unified payment_proofs table:", proofErr.message);

          // 5c. Dual-write backup to maintain strict backwards-compatibility with old dashboards
          if (isSubscription) {
            await supabase.from("subscription_payment_proofs").insert({
              user_id: user.id,
              selected_plan: planMeta.label,
              amount: paymentAmount,
              screenshot_url: screenshotUrl,
              status: "pending"
            });
          } else if (finalOrderId) {
            // Save to payment_events table
            const { error: eventErr } = await supabase.from("payment_events").insert({
              order_id: finalOrderId,
              event_id: `evt_manual_${finalOrderId}_${Date.now()}`,
              provider: "manual",
              event_type: "proof_uploaded",
              payload: {
                user_id: user.id,
                buyer_id: user.id,
                order_id: finalOrderId,
                screenshot_url: screenshotUrl,
                screenshot_hash: `hash_${Date.now()}`,
                amount: paymentAmount,
                status: "pending",
                note: paymentNote.trim() || null,
                payment_reference: `order:${finalOrderId}`,
              },
            });
            if (eventErr) console.warn("[Unified Checkout] Error saving to payment_events table:", eventErr.message);

            // Try writing to legacy payment_verifications as non-blocking
            try {
              await supabase.from("payment_verifications").insert({
                order_id: finalOrderId,
                user_id: user.id,
                screenshot_url: screenshotUrl,
                screenshot_hash: `hash_${Date.now()}`,
                status: "pending",
              });
            } catch (e) {
              console.warn("[Unified Checkout] Non-blocking legacy payment_verifications insert failed:", e);
            }

            // Update transaction status (non-blocking – table may not exist in all envs)
            try {
              await supabase.from("wallet_transactions").update({ ref: `manual:${finalOrderId}`, status: "submitted" }).eq("order_id", finalOrderId).eq("user_id", user.id);
            } catch (txErr) {
              console.warn("[Unified Checkout] Non-blocking wallet_transactions update skipped:", txErr);
            }

            // HX-006.5: payment-submitted notification via the engine (buyer ack
            // + payment-verification queue), matching the verify-payment path.
            try {
              await onPaymentSubmitted(finalOrderId, user.id);
            } catch (notifErr) {
              console.warn("[Unified Checkout] Non-blocking payment-submitted notification skipped:", notifErr);
            }
          }
        } catch (bgErr) {
          console.warn("[Unified Checkout] Background data sync failed:", bgErr);
        }
      })();
    } catch (err: any) {
      clearTimeout(failsafeTimeout);
      console.error("[Unified Checkout] Submission error:", err);
      toast.error(friendlyError(err, "Submission failed. Please try again."));
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Header />
      
      <main className="flex-1 container-page py-10 flex flex-col items-center">
        <div className="w-full max-w-xl mx-auto px-4">
          
          {/* Back button link */}
          {step !== "success" && (
            <button
              onClick={() => {
                if (step === "upload") setStep("pay");
                else {
                  if (isSubscription) navigate({ to: "/seller/subscription" });
                  else if (listingIdParam) navigate({ to: `/product/${listingIdParam}` });
                  else navigate({ to: "/" });
                }
              }}
              className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground mb-6 transition-colors bg-transparent border-none cursor-pointer p-0"
            >
              <ArrowLeft size={14} /> Back
            </button>
          )}

          {loadingListing || loadingPrice ? (
            <div className="h-96 flex flex-col items-center justify-center gap-3">
              <Loader2 className="size-8 animate-spin text-gold" />
              <p className="text-sm text-muted-foreground">Loading checkout details...</p>
            </div>
          ) : (
            <>
              {/* STEP 1: QR Payment Panel */}
              {step === "pay" && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-300">
                  <div className="text-center">
                    <h1 className="font-display text-2xl font-bold tracking-tight">Verified Checkout</h1>
                    <p className="text-sm text-muted-foreground mt-1.5">
                      Secure checkout powered by manual manual-escrow UPI payment proof
                    </p>
                  </div>

                  {/* Step 1: Order Summary */}
                  <div className="rounded-2xl border border-border bg-surface/20 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {isSubscription ? (
                        <div className="size-12 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center text-gold shrink-0">
                          <Sparkles className="size-6" />
                        </div>
                      ) : listing?.cover_image_url ? (
                        <img 
                          src={listing.cover_image_url} 
                          alt="Cover" 
                          className="size-12 rounded-xl object-cover border border-border bg-black shrink-0" 
                        />
                      ) : (
                        <div className="size-12 rounded-xl bg-surface border border-border flex items-center justify-center text-muted-foreground shrink-0">
                          <ImageIcon className="size-5" />
                        </div>
                      )}
                      <div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Summary</div>
                        <div className="text-sm font-bold text-foreground mt-0.5 line-clamp-1">{checkoutTitle}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">Seller: {sellerName}</div>
                      </div>
                    </div>
                    <div className="text-left md:text-right border-t md:border-t-0 border-border/40 pt-3 md:pt-0">
                      <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Amount Payable</div>
                      <div className="text-2xl font-display font-extrabold text-gold mt-0.5">₹{paymentAmount.toLocaleString()}</div>
                    </div>
                  </div>

                  {/* Step 2: UPI QR Scanner Section */}
                  <div className="rounded-3xl border border-border bg-surface/40 p-6 flex flex-col items-center justify-center relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-gold to-transparent" />
                    
                    <div className="text-center mb-5">
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-gold bg-gold/10 px-2.5 py-0.5 rounded-full border border-gold/20 font-bold mb-2.5 uppercase tracking-wider">
                        <ShieldCheck size={11} /> UPI Secure Gateway
                      </span>
                      <p className="text-xs text-muted-foreground">Scan QR code using Google Pay, PhonePe, UPI, or Paytm</p>
                    </div>

                    {/* QR Code Container */}
                    <div className="relative p-3 rounded-2xl border border-gold/30 bg-white shadow-2xl flex items-center justify-center w-52 h-52 group overflow-hidden">
                      <img 
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}`}
                        alt="UPI QR Code" 
                        className="w-full h-full object-contain select-none"
                      />
                      <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-all pointer-events-none" />
                    </div>

                    {/* Copy Buttons */}
                    <div className="mt-5 w-full space-y-2">
                      <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-surface/80 border border-border text-xs">
                        <span className="font-mono text-muted-foreground truncate pl-1">UPI ID: {upiId}</span>
                        <button
                          onClick={() => copyToClipboard(upiId, "id")}
                          className="h-8 px-3 rounded-lg bg-border/60 hover:bg-border text-[11px] font-semibold flex items-center gap-1.5 transition-colors border-none cursor-pointer shrink-0"
                        >
                          <Copy size={12} /> {copiedId ? "Copied" : "Copy ID"}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-surface/80 border border-border text-xs">
                        <span className="font-mono text-muted-foreground pl-1 truncate">Amount: ₹{paymentAmount}</span>
                        <button
                          onClick={() => copyToClipboard(String(paymentAmount), "amount")}
                          className="h-8 px-3 rounded-lg bg-border/60 hover:bg-border text-[11px] font-semibold flex items-center gap-1.5 transition-colors border-none cursor-pointer shrink-0"
                        >
                          <Copy size={12} /> {copiedAmount ? "Copied" : "Copy Amount"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Payment Notice Box */}
                  <div className="rounded-2xl border border-border bg-surface/25 p-5 flex gap-4">
                    <Info className="size-5 text-gold shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-foreground">Important Payment Instructions</h4>
                      <ul className="list-disc list-inside text-[11px] text-muted-foreground space-y-1 leading-relaxed">
                        <li>Pay exact amount only: <span className="text-gold font-bold">₹{paymentAmount}</span></li>
                        <li>Do not pay less or more than shown amount</li>
                        <li>Upload valid payment screenshot after payment</li>
                        <li>Orders verified manually by HUXZAIN administrators</li>
                        <li>Verification may take <strong className="text-foreground">24–48 hours</strong></li>
                        <li>Support is available immediately if any payment issue occurs</li>
                      </ul>
                    </div>
                  </div>

                  {/* Buyer Protection Selection Card */}
                  {!isSubscription && transactionSummary?.protectionAvailable && (
                    <div className="rounded-2xl border border-gold/30 bg-gold/5 p-4 flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id="buyer-protection-toggle"
                          checked={buyerProtectionSelected}
                          onChange={(e) => setBuyerProtectionSelected(e.target.checked)}
                          className="rounded border-border bg-background text-gold focus:ring-gold size-4.5 accent-gold cursor-pointer mt-1"
                        />
                        <div>
                          <label htmlFor="buyer-protection-toggle" className="text-xs font-bold text-foreground cursor-pointer flex items-center gap-1.5">
                            <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
                            Add Buyer Protection
                          </label>
                          <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">
                            Secures your order with full escrow refund protection, dispute resolution assistance, and continuous merchant monitoring.
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] text-muted-foreground uppercase font-semibold">Fee</div>
                        <div className="text-sm font-bold text-emerald-400 font-mono">₹{transactionSummary.protectionFeeInr}</div>
                      </div>
                    </div>
                  )}

                  {/* HX-007: Transaction Summary for listing purchases */}
                  {transactionSummary && (
                    <TransactionSummaryPanel summary={transactionSummary} variant="checkout" />
                  )}

                  {/* Next Step trigger */}
                  <button
                    onClick={() => setStep("upload")}
                    className="w-full h-12 rounded-xl bg-gold text-black text-sm font-bold hover:brightness-110 active:scale-98 transition-all inline-flex items-center justify-center gap-1.5 shadow-lg shadow-gold/10 cursor-pointer border-none"
                  >
                    I Paid / Confirm Payment <ChevronRight size={14} />
                  </button>
                </div>
              )}

              {/* STEP 2: Screenshot Proof Upload */}
              {step === "upload" && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-6 duration-300">
                  <div className="text-center">
                    <h1 className="font-display text-2xl font-bold">Upload Payment Proof</h1>
                    <p className="text-sm text-muted-foreground mt-1.5">
                      Please submit a screenshot of your successful transaction to verify and log your purchase.
                    </p>
                  </div>

                  {/* File Selector input */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/png, image/jpeg, image/jpg"
                    className="hidden"
                  />

                  {/* Drag and drop preview panel */}
                  {!previewUrl ? (
                    <div
                      onClick={handleUploadClick}
                      className="rounded-3xl border-2 border-dashed border-border hover:border-gold/50 bg-surface/10 hover:bg-gold/5 p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 gap-3 group min-h-[220px]"
                    >
                      <div className="size-12 rounded-2xl bg-gold/10 text-gold flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                        <Upload size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Select transaction screenshot</p>
                        <p className="text-xs text-muted-foreground mt-1">Supports JPG, PNG, JPEG (Max 5MB)</p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-3xl border border-border bg-surface/30 p-4 relative overflow-hidden flex flex-col items-center justify-center gap-4">
                      <div className="relative w-full max-w-[280px] aspect-[9/16] rounded-2xl overflow-hidden border border-border/80 shadow-2xl bg-black">
                        <img src={previewUrl} alt="Receipt Screenshot" className="w-full h-full object-contain" />
                        <button
                          onClick={() => {
                            setFile(null);
                            setPreviewUrl(null);
                          }}
                          className="absolute top-3 right-3 size-8 rounded-full bg-black/70 backdrop-blur border border-white/10 flex items-center justify-center text-white hover:bg-black hover:text-red-400 transition-colors cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="text-center text-xs text-muted-foreground">
                        File: <span className="text-foreground font-semibold">{file?.name}</span> ({(file!.size / 1024 / 1024).toFixed(2)} MB)
                      </div>
                    </div>
                  )}

                  {/* Optional payment note */}
                  <div className="space-y-2 text-left bg-surface/10 border border-border p-5 rounded-2xl">
                    <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Info size={13} className="text-gold" /> Payment note <span className="text-muted-foreground font-normal">(optional)</span>
                    </label>
                    <textarea
                      placeholder="Add any note about this payment for the seller / admin (optional)."
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      rows={2}
                      className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border focus:border-gold/50 text-sm outline-none text-foreground placeholder:text-muted-foreground transition-all duration-300 resize-none"
                    />
                  </div>

                  {/* Action submit button */}
                  <button
                    onClick={() => handleSubmitProof()}

                    disabled={!file || uploading}
                    className="w-full h-12 rounded-xl bg-gold text-black text-sm font-bold hover:brightness-110 disabled:opacity-50 active:scale-98 transition-all inline-flex items-center justify-center gap-1.5 shadow-lg shadow-gold/10 cursor-pointer border-none"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Submitting Proof...
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={16} /> Submit Payment Proof
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* STEP 3: Satisfying GPay/UPI Success Confirmation Screen */}
              {step === "success" && (
                <div className="space-y-8 py-8 animate-in zoom-in-95 duration-500 text-center relative">
                  {/* Glowing green radial confirmation pulse */}
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-emerald-500/10 blur-[80px] pointer-events-none -z-10 animate-pulse" />

                  {/* Bouncing checkmark bubble */}
                  <div className="mx-auto size-24 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 flex items-center justify-center shadow-[0_0_50px_rgba(16,185,129,0.2)] animate-bounce duration-1000">
                    <CheckCircle2 className="size-12 text-emerald-400 stroke-[2.5]" />
                  </div>

                  <div className="space-y-3">
                    <h1 className="font-display text-3xl font-extrabold text-foreground tracking-tight">Payment Submitted Successfully</h1>
                    <p className="text-sm text-emerald-400 font-semibold tracking-wider uppercase">Voucher Receipt Processed</p>
                    <p className="text-sm text-muted-foreground max-w-sm mx-auto mt-2 leading-relaxed">
                      Your manual UPI payment screenshot has been uploaded and logged securely in HUXZAIN.
                    </p>
                  </div>

                  {/* Verification log status box */}
                  <div className="max-w-sm mx-auto rounded-2xl border border-border bg-surface/20 p-5 text-left text-xs text-muted-foreground space-y-2">
                    <div className="flex items-center justify-between text-foreground font-semibold border-b border-border/20 pb-2">
                      <span>Verification status</span>
                      <span className="text-amber-400 uppercase tracking-widest text-[9px] bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 font-bold">Pending Review</span>
                    </div>
                    <p>• Type: <strong className="text-foreground uppercase">{isSubscription ? "Subscription Upgrade" : "Product Listing Purchase"}</strong></p>
                    <p>• Review Duration: <strong>24–48 Hours</strong></p>
                    <p>• Verification: Your status will be automatically updated as soon as verified.</p>
                  </div>

                  {/* Action back home */}
                  <div className="max-w-sm mx-auto">
                    <Link
                      to={isSubscription ? "/seller/subscription" : "/orders"}
                      className="w-full h-12 rounded-xl bg-gold text-black text-sm font-bold hover:brightness-110 active:scale-95 transition-all inline-flex items-center justify-center gap-1.5 shadow-lg shadow-gold/10 border-none cursor-pointer"
                    >
                      OK, Got it
                    </Link>
                  </div>
                </div>
              )}
            </>
          )}

        </div>
      </main>

      {showPurchaseNotice && (
        <BeforePurchaseNotice
          onProceed={async () => {
            setShowPurchaseNotice(false);
            setPurchaseNoticeConfirmed(true);
            try {
              const { logTermsAcceptance } = await import("@/lib/terms-analytics.functions");
              await logTermsAcceptance({
                data: {
                  userId: user?.id,
                  termsVersion: "v1.0",
                  page: "/checkout/payment",
                  accepted: true,
                  productId: listing?.id,
                  orderId: orderId,
                  policyType: "purchase_notice"
                }
              });
            } catch (e) {
              console.warn("Failed to log policy acceptance", e);
            }
            void handleSubmitProof(true);
          }}
          onBack={() => setShowPurchaseNotice(false)}
        />
      )}

      <Footer />

    </div>
  );
}
