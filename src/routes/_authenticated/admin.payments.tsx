import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase-client";
import { scorePayment, type PaymentScore } from "@/lib/payment-scoring";
import { resolveSignedUrl } from "@/lib/storage/signedUrls";
import { onPaymentSuccess, onSubscriptionActivated } from "@/lib/notifications/hooks";
import { triggerNotification } from "@/lib/notifications.functions";
import {
  CreditCard,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  ExternalLink,
  Eye,
  X,
  Check,
  Loader2,
  RefreshCw,
  Search,
  AlertCircle,
  ShoppingBag,
  Sparkles,
  Rocket,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth/auth-context";
import { getFinanceConfig, computeTransactionSummary } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/admin/payments")({
  head: () => ({ meta: [{ title: "Payment Verifications — HUXZAIN Admin" }] }),
  component: AdminPayments,
});

interface UnifiedProofRow {
  id: string;
  user_id: string;
  listing_id: string | null;
  payment_type: "listing" | "subscription" | "badge" | "boost";
  amount: number;
  screenshot_url: string;
  payment_reference: string | null;
  utr_reference: string | null;
  status: string;
  rejection_reason: string | null;
  created_at: string;
  order_id?: string | null;
  ai_score?: number | null;
  ai_risk_label?: string | null;
  ai_model_used?: string | null;
  ai_recommendation?: string | null;
  ai_reason?: string | null;
  ai_amount_match?: boolean | null;
  ai_timestamp_match?: string | null;
  ai_utr?: string | null;
  ai_authenticity_score?: number | null;
  ai_checked_at?: string | null;
  admin_notes?: string | null;
  ocr_risk_level?: string | null;
  // Joined
  profiles?: {
    display_name?: string | null;
    username?: string | null;
    email?: string | null;
  } | null;
  listings?: {
    title?: string | null;
    cover_image_url?: string | null;
  } | null;
  order_data?: any | null;
}

function AdminPayments() {
  const { user } = useAuth();
  const [proofs, setProofs] = useState<UnifiedProofRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeProof, setActiveProof] = useState<UnifiedProofRow | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showReuploadModal, setShowReuploadModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reuploadReason, setReuploadReason] = useState("");
  const [approveOverrideReason, setApproveOverrideReason] = useState("");
  const [actioning, setActioning] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [typeFilter, setTypeFilter] = useState<"all" | "listing" | "subscription" | "badge" | "boost">("all");
  const [search, setSearch] = useState("");
  const [ocrData, setOcrData] = useState<any | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [paymentScore, setPaymentScore] = useState<PaymentScore | null>(null);
  const [signedScreenshotUrl, setSignedScreenshotUrl] = useState<string>("");

  const supabase = getSupabase();

  // Payment proofs live in the private payment-proofs bucket. Resolve a fresh
  // signed URL whenever the active proof changes. Legacy rows that already hold
  // a full URL are passed through unchanged by resolveSignedUrl/extractObjectPath.
  useEffect(() => {
    let active = true;
    const stored = activeProof?.screenshot_url;
    if (!stored) {
      setSignedScreenshotUrl("");
      return;
    }
    if (/^https?:\/\//i.test(stored) && stored.includes("/payment-proofs/") === false) {
      // Legacy absolute URL (e.g. old public-bucket fallback) — use as-is.
      setSignedScreenshotUrl(stored);
      return;
    }
    resolveSignedUrl(stored, "payment-proofs").then((url) => {
      if (active) setSignedScreenshotUrl(url || stored);
    });
    return () => {
      active = false;
    };
  }, [activeProof?.id, activeProof?.screenshot_url]);

  async function fetchProofs() {
    if (!supabase) return;
    setLoading(true);
    try {
      // Fetch all proofs directly from the single unified table payment_proofs
      const { data: proofsData, error: proofsErr } = await supabase
        .from("payment_proofs")
        .select(`
          *,
          listings:listing_id (
            title,
            cover_image_url
          )
        `)
        .order("created_at", { ascending: false });

      if (proofsErr) throw proofsErr;

      if (proofsData && proofsData.length > 0) {
        // Collect all unique user IDs to fetch buyer profiles in batch
        const userIds = proofsData.map(p => p.user_id).filter(Boolean);
        
        if (userIds.length > 0) {
          const { data: profiles, error: profsErr } = await supabase
            .from("profiles")
            .select("id, display_name, username") // Omit email column as it does not exist
            .in("id", userIds);

          if (profsErr) {
            console.error("[AdminPayments] Error fetching profiles:", profsErr);
          }

          // Map profiles onto the proofs
          const mappedProofs = proofsData.map(proof => {
            const prof = profiles?.find(p => p.id === proof.user_id);
            return {
              ...proof,
              profiles: prof ? {
                display_name: prof.display_name,
                username: prof.username,
                email: null // email column does not exist on profiles in production DB
              } : null
            };
          });
          setProofs(mappedProofs);
        } else {
          setProofs(proofsData as UnifiedProofRow[]);
        }
      } else {
        setProofs([]);
      }
    } catch (err: any) {
      console.error("[AdminPayments] Error fetching payment_proofs:", err);
      toast.error(`Failed to load payment proofs: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProofs();

    if (!supabase) return;
    // Realtime subscription for live updates on unified payment_proofs table
    const subscription = supabase
      .channel("payment_proofs_admin_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payment_proofs" },
        () => {
          fetchProofs();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [supabase]);

  useEffect(() => {
    if (!activeProof) {
      setOcrData(null);
      setOcrLoading(false);
      setOcrError(null);
      return;
    }

    setOcrError(null);

    if (activeProof.ai_reason) {
      // OCR data already cached at checkout time — parse and use it
      try {
        const parsed = JSON.parse(activeProof.ai_reason);
        const normalized = {
          amount: parsed?.amount ?? null,
          currency: parsed?.currency ?? "INR",
          date: parsed?.date ?? null,
          time: parsed?.time ?? null,
          transaction_id: parsed?.transaction_id ?? null,
          payment_status: parsed?.payment_status ?? null,
          sender_name: parsed?.sender_name ?? null,
          receiver_name: parsed?.receiver_name ?? null,
          payment_app: parsed?.payment_app ?? null,
        };
        console.log("[AdminPayments] OCR from ai_reason:", normalized);
        setOcrData(normalized);
        setOcrLoading(false);
      } catch (err) {
        console.error("[AdminPayments] Failed to parse ai_reason:", err);
        setOcrData(null);
        setOcrLoading(false);
      }
      return;
    }

    // No cached OCR — call Lovable API directly from browser (same as Hoppscotch test)
    if (!activeProof.screenshot_url) {
      setOcrData(null);
      setOcrLoading(false);
      return;
    }

    setOcrLoading(true);
    console.log("[AdminPayments] Running direct browser OCR for:", activeProof.screenshot_url);

    const proofId = activeProof.id;
    const storedUrl = activeProof.screenshot_url;

    (async () => {
      try {
        // Resolve a signed URL for the private payment-proofs object before fetching.
        const screenshotUrl =
          /^https?:\/\//i.test(storedUrl) && !storedUrl.includes("/payment-proofs/")
            ? storedUrl
            : (await resolveSignedUrl(storedUrl, "payment-proofs")) || storedUrl;
        // Step 1: Fetch the screenshot image as a blob
        const imgRes = await fetch(screenshotUrl);
        if (!imgRes.ok) throw new Error(`Image fetch failed: ${imgRes.status}`);
        const imgBlob = await imgRes.blob();

        // Step 2: Build FormData with field name "image" (confirmed from API test)
        const formData = new FormData();
        formData.append("image", imgBlob, "screenshot.jpg");

        // Step 3: POST directly to Lovable OCR API (no server proxy needed)
        const ocrRes = await fetch("https://pay-slip-miner.lovable.app/api/extract-payment", {
          method: "POST",
          body: formData,
        });

        if (!ocrRes.ok) {
          const errText = await ocrRes.text().catch(() => "");
          throw new Error(`OCR API ${ocrRes.status}: ${errText}`);
        }

        const raw = await ocrRes.json();
        console.log("[AdminPayments] Direct OCR result:", raw);

        // Step 4: Normalize to confirmed field names
        const normalized = {
          amount: raw?.amount ?? null,
          currency: raw?.currency ?? "INR",
          date: raw?.date ?? null,
          time: raw?.time ?? null,
          transaction_id: raw?.transaction_id ?? null,
          payment_status: raw?.payment_status ?? null,
          sender_name: raw?.sender_name ?? null,
          receiver_name: raw?.receiver_name ?? null,
          payment_app: raw?.payment_app ?? null,
        };

        setOcrData(normalized);
        setOcrLoading(false);

        // Step 5: Cache result back to ai_reason so future opens are instant
        if (supabase) {
          supabase
            .from("payment_proofs")
            .update({ ai_reason: JSON.stringify(normalized) })
            .eq("id", proofId)
            .then(({ error }) => {
              if (error) console.warn("[AdminPayments] Non-blocking ai_reason cache failed:", error.message);
              else console.log("[AdminPayments] OCR result cached to ai_reason for proof:", proofId);
            });
        }
      } catch (err: any) {
        console.warn("[AdminPayments] Direct browser OCR failed:", err?.message);
        setOcrData(null);
        setOcrError("OCR extraction failed — please review the screenshot manually.");
        setOcrLoading(false);
      }
    })();
  }, [activeProof?.id]);

  // Fetch full order data for the active proof to extract dynamic fields (like urgent delivery fee)
  useEffect(() => {
    if (activeProof && activeProof.order_id && !activeProof.order_data) {
      (async () => {
        try {
          const sb = supabase;
          if (!sb) return;
          const { data } = await sb
            .from("orders")
            .select("*")
            .eq("id", activeProof.order_id)
            .single();
          if (data) {
            setActiveProof((prev) => prev ? { ...prev, order_data: data } : null);
          }
        } catch (e) {
          console.warn("[AdminPayments] Could not fetch active order data:", e);
        }
      })();
    }
  }, [activeProof?.id]);

  // ── Compute fraud score whenever OCR data is ready ──
  useEffect(() => {
    if (ocrData && !ocrLoading) {
      const expectedAmount = activeProof?.amount ? Number(activeProof.amount) : null;
      const score = scorePayment(ocrData, expectedAmount);
      console.log("[AdminPayments] Payment score:", score);
      setPaymentScore(score);
    } else {
      setPaymentScore(null);
    }
  }, [ocrData, ocrLoading]);


  // ── Approve Handler ──
  const executeApprove = async () => {
    if (!supabase || !activeProof) return;

    const isHighRisk =
      paymentScore?.risk_level === "High Risk" ||
      (paymentScore && paymentScore.score < 50) ||
      activeProof.ocr_risk_level === "High Risk" ||
      activeProof.ocr_risk_level === "HIGH RISK" ||
      activeProof.ai_risk_label === "High Risk" ||
      activeProof.ai_risk_label === "HIGH RISK";

    if (isHighRisk && !approveOverrideReason.trim()) {
      toast.error("An explicit override reason is required to approve high-risk payment proofs.");
      return;
    }

    setActioning(true);
    console.log("[AdminPayments] Initiating approval for payment proof ID:", activeProof.id);
    
    try {
      // 1. Update payment_proofs row directly.
      // IDEMPOTENCY GUARD: only transition pending -> approved. The `.eq(status,
      // pending)` makes this an atomic conditional update (row-locked), so a
      // double-click or two concurrent admins can never re-run the downstream
      // seller-crediting / order-approval flow twice (double-credit protection).
      const noteContent = approveOverrideReason.trim()
        ? `[High Risk Override Reason]: ${approveOverrideReason.trim()}`
        : activeProof.admin_notes || null;

      const { data: updateData, error: proofErr } = await supabase
        .from("payment_proofs")
        .update({
          status: "approved",
          rejection_reason: null,
          admin_notes: noteContent,
          updated_at: new Date().toISOString()
        })
        .eq("id", activeProof.id)
        .eq("status", "pending")
        .select("*");

      console.log("[AdminPayments] Supabase update response for payment_proofs:", updateData);
      if (proofErr) {
        console.error("[AdminPayments] Supabase update error for payment_proofs:", proofErr);
        throw proofErr;
      }
      if (!updateData || updateData.length === 0) {
        // Row was already approved (or no longer pending) — abort before crediting.
        toast.info("This payment has already been processed.");
        setActioning(false);
        setShowApproveModal(false);
        return;
      }

      // Safe non-blocking sync to legacy/active tables
      try {
        if (activeProof.payment_type === "listing") {
          let orderId = activeProof.order_id;
          if (!orderId && activeProof.payment_reference) {
            orderId = activeProof.payment_reference.replace("order:", "");
          }
          if (orderId) {
            const { data: eventData, error } = await supabase
              .from("payment_events")
              .select("*")
              .eq("order_id", orderId)
              .eq("provider", "manual")
              .limit(1);

            const event = eventData?.[0];
            if (!event || error) {
              console.warn("Non-blocking fetch:", error?.message);
            } else {
              const newPayload = { ...event.payload, status: "approved", rejection_reason: null };
              await supabase
                .from("payment_events")
                .update({ payload: newPayload, processed: true })
                .eq("id", event.id);
            }
          }
        } else if (activeProof.payment_type === "subscription") {
          await supabase
            .from("subscription_payment_proofs")
            .update({ status: "approved", rejection_reason: null })
            .eq("user_id", activeProof.user_id)
            .eq("status", "pending");
        }
      } catch (syncEx) {
        console.warn("[AdminPayments] Non-blocking legacy sync exception:", syncEx);
      }

      // 2. For listing purchases — process order approval flow
      if (activeProof.payment_type === "listing") {
        if (activeProof.payment_reference && activeProof.payment_reference.startsWith("boost:")) {
          // It's a boost payment!
          // Format: boost:${type}:${listingId}
          const parts = activeProof.payment_reference.split(":");
          const boostType = parts[1];
          const listingId = parts[2];
          
          if (boostType && listingId) {
            const startsAt = new Date().toISOString();
            const endsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
            
            const { error: bErr } = await supabase
              .from("listing_boosts")
              .insert({
                listing_id: listingId,
                seller_id: activeProof.user_id,
                boost_type: boostType as any,
                amount_inr: activeProof.amount,
                duration_days: 7,
                starts_at: startsAt,
                ends_at: endsAt,
                status: "active" as any
              });
              
            if (bErr) {
              console.error("[AdminPayments] Error inserting listing_boosts:", bErr);
            } else {
              // Notify user
              await supabase.from("notifications").insert({
                user_id: activeProof.user_id,
                kind: "boost.active",
                title: "Listing Boost Activated!",
                body: `Your payment of ₹${activeProof.amount} was verified and your listing boost "${boostType.replace(/_/g, ' ').toUpperCase()}" is now active!`
              });
              console.log(`[AdminPayments] Activated boost of type ${boostType} for listing ${listingId}`);
            }
          }
        } else {
          let orderId = activeProof.order_id;
          if (!orderId && activeProof.payment_reference) {
            const orderIdMatch = activeProof.payment_reference.match(/^order:(.+)$/);
            if (orderIdMatch) {
              orderId = orderIdMatch[1];
            } else if (activeProof.payment_reference.length === 36) {
              orderId = activeProof.payment_reference;
            }
          }
          if (orderId) {
            await processListingOrderApproval(orderId, Number(activeProof.amount), activeProof.user_id);
          } else {
            console.warn("[AdminPayments] No valid orderId found for listing proof approval!");
          }
        }
      }

      // 3. For subscription purchases — activate plan
      if (activeProof.payment_type === "subscription" && activeProof.payment_reference) {
        const planMatch = activeProof.payment_reference.match(/^subscription:(.+)$/);
        if (planMatch) {
          const planId = planMatch[1];
          const planName = planId.charAt(0).toUpperCase() + planId.slice(1);
          const expiryDate = new Date();
          expiryDate.setDate(expiryDate.getDate() + 30); // 30 days subscription

          await supabase
            .from("seller_subscriptions")
            .upsert({
              seller_id: activeProof.user_id,
              plan_name: planName,
              start_date: new Date().toISOString(),
              expiry_date: expiryDate.toISOString(),
              status: "Active",
              suspension_status: false,
              boost_tokens_remaining: planId === "pro" ? 10 : planId === "elite" ? 20 : planId === "enterprise" ? 50 : 0,
              updated_at: new Date().toISOString()
            }, { onConflict: "seller_id" });

          // HX-006: subscription-activated notification via the engine.
          try {
            await onSubscriptionActivated(activeProof.user_id, planId);
          } catch (notifEx) {
            console.warn("[AdminPayments] Subscription-activated notification non-blocking exception:", notifEx);
          }
        }

        // Also update subscription_payment_proofs if exists (backwards compatibility)
        try {
          await supabase
            .from("subscription_payment_proofs")
            .update({ status: "approved", rejection_reason: null })
            .eq("user_id", activeProof.user_id)
            .eq("status", "pending");
        } catch (e) {
          console.warn("[AdminPayments] subscription_payment_proofs sync skipped:", e);
        }
      }

      // 4. For verified seller badge purchases — activate badge
      if (activeProof.payment_type === "badge" && activeProof.payment_reference) {
        const planMatch = activeProof.payment_reference.match(/^badge:(.+)$/);
        if (planMatch) {
          const planId = planMatch[1];
          const planName = planId === "monthly" ? "Monthly" : planId === "6months" ? "6 Months" : "Yearly";
          const days = planId === "monthly" ? 30 : planId === "6months" ? 180 : 365;
          const expiryDate = new Date();
          expiryDate.setDate(expiryDate.getDate() + days);

          await supabase
            .from("badge_subscriptions")
            .upsert({
              user_id: activeProof.user_id,
              plan_name: planName,
              start_date: new Date().toISOString(),
              expiry_date: expiryDate.toISOString(),
              status: "active",
            }, { onConflict: "user_id" });

          await supabase
            .from("profile_badges")
            .upsert({
              user_id: activeProof.user_id,
              badge_type: "verified_seller",
            }, { onConflict: "user_id,badge_type" });

          await supabase
            .from("profiles")
            .update({
              is_verified: true,
            })
            .eq("id", activeProof.user_id);

          await supabase
            .from("verifications")
            .upsert({
              id: activeProof.user_id,
              status: "approved",
              reviewed_at: new Date().toISOString(),
              admin_notes: `KYC approved automatically via Verified Seller Badge purchase approval [plan: ${planName}].`
            }, { onConflict: "id" });

          await supabase.from("notifications").insert({
            user_id: activeProof.user_id,
            kind: "badge.activated",
            title: "Verified Seller Badge Activated!",
            body: `Your Verified Seller badge is now active (${planName} Plan). A golden verification mark is now displayed on your profile and listings!`,
          });
        }
      }

      // 4.5 For boost purchases — activate boost and update boost_request
      if (activeProof.payment_type === "boost" && activeProof.payment_reference) {
        const parts = activeProof.payment_reference.split(":");
        if (parts[0] === "boost") {
          const boostType = parts[1];
          const listingId = parts[2];

          if (boostType && listingId) {
            // Update boost request
            const { data: bReq, error: bReqErr } = await supabase
              .from("boost_requests")
              .update({ status: "approved" })
              .eq("payment_proof_id", activeProof.id)
              .select("*")
              .maybeSingle();

            if (bReqErr) {
              console.error("[AdminPayments] Error updating boost_requests status:", bReqErr);
            }

            const startsAt = new Date().toISOString();
            const endsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

            // Insert listing boost
            const { error: bErr } = await supabase
              .from("listing_boosts")
              .insert({
                listing_id: listingId,
                seller_id: activeProof.user_id,
                boost_type: boostType as any,
                amount_inr: activeProof.amount,
                duration_days: 7,
                starts_at: startsAt,
                ends_at: endsAt,
                status: "active" as any
              });

            if (bErr) {
              console.error("[AdminPayments] Error inserting listing_boosts:", bErr);
            } else {
              // Create staff action log
              try {
                await supabase.from("staff_action_logs").insert({
                  staff_id: user?.id || activeProof.user_id,
                  action: "approve_boost_payment",
                  target_type: "boost_request",
                  target_id: bReq?.id || activeProof.id,
                  previous_value: "pending",
                  new_value: "approved",
                  notes: `Approved manual boost payment of ₹${activeProof.amount}`
                });
              } catch (e) { console.error("Staff log failed:", e); }

              // Notify user
              await supabase.from("notifications").insert({
                user_id: activeProof.user_id,
                kind: "boost.active",
                title: "Listing Boost Activated!",
                body: `Your payment of ₹${activeProof.amount} was verified and your listing boost "${boostType.replace(/_/g, ' ').toUpperCase()}" is now active!`
              });
            }
          }
        }
      }

      toast.success(
        `Payment ${
          activeProof.payment_type === "listing"
            ? "order"
            : activeProof.payment_type === "subscription"
              ? "subscription"
              : activeProof.payment_type === "badge"
                ? "badge"
                : "boost"
        } approved successfully!`,
      );

      // OPTIMISTIC STATE UPDATE
      setProofs(prevProofs => 
        prevProofs.map(p => 
          p.id === activeProof.id 
            ? { ...p, status: "approved", rejection_reason: null } 
            : p
        )
      );

      setShowApproveModal(false);
      setActiveProof(null);

      console.log("[AdminPayments] Reloading payments from DB...");
      await fetchProofs();
      console.log("[AdminPayments] Reload completed successfully!");
    } catch (err: any) {
      console.error("[AdminPayments] Approve error:", err);
      toast.error(`Approval failed: ${err.message}`);
    } finally {
      setActioning(false);
    }
  };

  // ── Listing Order Approval Logic ──
  async function processListingOrderApproval(
    orderId: string,
    amount: number,
    buyerId: string,
  ) {
    if (!supabase) return;

    // Fetch order + listing details
    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select("*, listings:listing_id(title, seller_id, category_id)")
      .eq("id", orderId)
      .limit(1);

    const order = orderData?.[0];
    if (!order || orderError) {
      console.warn("Non-blocking fetch:", orderError?.message);
      return;
    }

    const finalAmount = amount || Number(order.amount_total || 0);
    const sellerId = order.seller_id;
    const listingTitle = order.listings?.title || "Order";

    let commission = order.commission_inr != null ? Number(order.commission_inr) : null;
    let sellerPayout = order.seller_payout_inr != null ? Number(order.seller_payout_inr) : null;
    let commissionPercent = order.commission_percent != null ? Number(order.commission_percent) : null;
    let categoryKey = order.category_key ?? null;

    // If order payout fields are missing or if the manually approved amount differs from checkout amount_inr, compute dynamically!
    if (commission === null || sellerPayout === null || (amount && amount !== Number(order.amount_inr))) {
      // Fetch seller plan
      let sellerTier = "standard";
      const { data: sellerSub } = await supabase
        .from("seller_subscriptions")
        .select("plan")
        .eq("seller_id", sellerId)
        .eq("status", "active")
        .maybeSingle();
      if (sellerSub?.plan) {
        sellerTier = sellerSub.plan;
      }

      // Fetch category slug from listing if needed
      let catSlug = null;
      if (order.listings?.category_id) {
        const { data: cat } = await supabase
          .from("categories")
          .select("slug")
          .eq("id", order.listings.category_id)
          .maybeSingle();
        catSlug = cat?.slug || null;
      }

      const financeConfig = await getFinanceConfig();
      const summary = computeTransactionSummary(financeConfig, {
        categorySlug: catSlug,
        tier: sellerTier,
        priceInr: finalAmount,
        protectionSelected: !!order.buyer_protection_selected
      });

      commission = summary.commissionInr;
      sellerPayout = summary.sellerReceivesInr;
      commissionPercent = summary.commissionPercent;
      categoryKey = summary.categoryKey;
    }

    // Update order status → paid
    await supabase
      .from("orders")
      .update({
        status: "paid",
        payment_status: "paid",
        commission_inr: commission,
        seller_payout_inr: sellerPayout,
        commission_percent: commissionPercent,
        category_key: categoryKey,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    // Update transactions (non-blocking – table may not exist in all envs)
    try {
      await supabase
        .from("wallet_transactions")
        .update({ status: "completed", ref: `manual:${orderId}` })
        .eq("order_id", orderId)
        .eq("user_id", buyerId);
    } catch (e) {
      console.warn("[AdminPayments] wallet_transactions update skipped:", e);
    }

    // Also update legacy payment_verifications
    try {
      await supabase
        .from("payment_verifications")
        .update({ status: "approved" })
        .eq("order_id", orderId)
        .eq("status", "pending");
    } catch (e) {
      console.warn("[AdminPayments] payment_verifications sync skipped:", e);
    }

    // Create seller payout record
    try {
      await supabase.from("seller_payouts").insert({
        seller_id: sellerId,
        amount_inr: sellerPayout,
        status: "pending",
        notes: `Marketplace order ${orderId} — manual payment verified`,
      });
    } catch (e) {
      console.warn("[AdminPayments] seller_payouts insert skipped:", e);
    }

    // HX-006: payment-approved notifications for buyer + seller via the engine.
    try {
      await onPaymentSuccess(orderId, buyerId, sellerId);
    } catch (notifEx) {
      console.warn("[AdminPayments] Payment-approved notification non-blocking exception:", notifEx);
    }

    // Unlock chat / conversation
    try {
      const { data: convData } = await supabase
        .from("conversations")
        .insert({
          order_id: orderId,
          buyer_id: buyerId,
          seller_id: sellerId,
          subject: `Order: ${listingTitle}`,
          last_message_preview: "Chat unlocked. Order payment verified.",
          last_message_at: new Date().toISOString(),
        })
        .select("id");

      const conv = convData?.[0];
      if (conv) {
        await supabase.from("messages").insert({
          conversation_id: conv.id,
          sender_id: sellerId,
          body: "Thank you for your purchase. Your payment has been confirmed. You can collect your item here or message me anytime if you need help.",
          is_system: false,
        });
      }
    } catch (e) {
      console.warn("[AdminPayments] Conversation creation skipped:", e);
    }
  }

  // ── Reject Handler ──
  const handleRejectSubmit = async () => {
    if (!supabase || !activeProof) return;

    const trimmedReason = rejectionReason.trim() || "No reason specified";
    setActioning(true);
    console.log("[AdminPayments] Initiating rejection for payment proof ID:", activeProof.id, "with reason:", trimmedReason);

    try {
      // 1. Update payment_proofs directly
      const { data: updateData, error } = await supabase
        .from("payment_proofs")
        .update({
          status: "rejected",
          rejection_reason: trimmedReason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeProof.id)
        .select("*");

      console.log("[AdminPayments] Supabase update response for rejection:", updateData);
      if (error) {
        console.error("[AdminPayments] Supabase rejection error:", error);
        throw error;
      }

      // Safe non-blocking sync to legacy/active tables
      try {
        if (activeProof.payment_type === "listing") {
          let orderId = activeProof.order_id;
          if (!orderId && activeProof.payment_reference) {
            orderId = activeProof.payment_reference.replace("order:", "");
          }
          if (orderId) {
            const { data: eventData, error } = await supabase
              .from("payment_events")
              .select("*")
              .eq("order_id", orderId)
              .eq("provider", "manual")
              .limit(1);

            const event = eventData?.[0];
            if (!event || error) {
              console.warn("Non-blocking fetch:", error?.message);
            } else {
              const newPayload = { ...event.payload, status: "rejected", rejection_reason: trimmedReason };
              await supabase
                .from("payment_events")
                .update({ payload: newPayload, processed: false })
                .eq("id", event.id);
            }
          }
        } else if (activeProof.payment_type === "subscription") {
          await supabase
            .from("subscription_payment_proofs")
            .update({ status: "rejected", rejection_reason: trimmedReason })
            .eq("user_id", activeProof.user_id)
            .eq("status", "pending");
        }
      } catch (syncEx) {
        console.warn("[AdminPayments] Non-blocking legacy reject sync exception:", syncEx);
      }

      // For listing type — update order status
      if (activeProof.payment_type === "listing") {
        if (activeProof.payment_reference && activeProof.payment_reference.startsWith("boost:")) {
          // It's a boost rejection! Do not cancel any listing orders.
          console.log("[AdminPayments] Boost proof rejected.");
        } else {
          let orderId = activeProof.order_id;
          if (!orderId && activeProof.payment_reference) {
            const orderIdMatch = activeProof.payment_reference.match(/^order:(.+)$/);
            if (orderIdMatch) {
              orderId = orderIdMatch[1];
            } else if (activeProof.payment_reference.length === 36) {
              orderId = activeProof.payment_reference;
            }
          }
          if (orderId) {
            await supabase
              .from("orders")
              .update({ status: "cancelled", payment_status: "failed" })
              .eq("id", orderId);

            // Also update legacy payment_verifications
            try {
              await supabase
                .from("payment_verifications")
                .update({ status: "rejected" })
                .eq("order_id", orderId)
                .eq("status", "pending");
            } catch (e) {
              console.warn("[AdminPayments] payment_verifications reject sync skipped:", e);
            }
          }
        }
      }

      // For subscription type — sync old table
      if (activeProof.payment_type === "subscription") {
        try {
          await supabase
            .from("subscription_payment_proofs")
            .update({ status: "rejected", rejection_reason: trimmedReason })
            .eq("user_id", activeProof.user_id)
            .eq("status", "pending");
        } catch (e) {
          console.warn("[AdminPayments] subscription_payment_proofs reject sync skipped:", e);
        }
      }

      // For boost type — update boost request status
      if (activeProof.payment_type === "boost") {
        const { data: bReq } = await supabase
          .from("boost_requests")
          .update({ status: "rejected", rejection_reason: trimmedReason })
          .eq("payment_proof_id", activeProof.id)
          .select("id")
          .maybeSingle();

        // Create staff action log
        try {
          await supabase.from("staff_action_logs").insert({
            staff_id: user?.id || activeProof.user_id,
            action: "reject_boost_payment",
            target_type: "boost_request",
            target_id: bReq?.id || activeProof.id,
            previous_value: "pending",
            new_value: "rejected",
            notes: `Rejected boost payment: ${trimmedReason}`
          });
        } catch (e) { console.error("Staff log failed:", e); }
      }

      // Notify buyer
      await supabase.from("notifications").insert({
        user_id: activeProof.user_id,
        kind: "payment.rejected",
        title: "Payment Proof Rejected",
        body: `Your payment proof was rejected. Reason: ${trimmedReason}. Please submit a valid proof.`,
      });

      toast.success("Payment proof rejected.");

      // OPTIMISTIC STATE UPDATE
      setProofs(prevProofs => 
        prevProofs.map(p => 
          p.id === activeProof.id 
            ? { ...p, status: "rejected", rejection_reason: trimmedReason } 
            : p
        )
      );

      setShowRejectModal(false);
      setRejectionReason("");
      setActiveProof(null);

      console.log("[AdminPayments] Reloading payments after rejection...");
      await fetchProofs();
      console.log("[AdminPayments] Reload completed successfully!");
    } catch (err: any) {
      console.error("[AdminPayments] Reject error:", err);
      toast.error(`Rejection failed: ${err.message}`);
    } finally {
      setActioning(false);
    }
  };

  const handleReuploadSubmit = async () => {
    if (!supabase || !activeProof) return;

    const trimmedReason = reuploadReason.trim() || "No reason specified";
    setActioning(true);
    console.log("[AdminPayments] Initiating re-upload request for payment proof ID:", activeProof.id, "with reason:", trimmedReason);

    try {
      // 1. Update payment_proofs directly
      const { data: updateData, error } = await supabase
        .from("payment_proofs")
        .update({
          status: "REUPLOAD_REQUIRED",
          rejection_reason: trimmedReason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeProof.id)
        .select("*");

      if (error) throw error;

      // 2. Reset order status to 'pending_payment' if it is listing payment
      if (activeProof.payment_type === "listing") {
        let orderId = activeProof.order_id;
        if (!orderId && activeProof.payment_reference) {
          const orderIdMatch = activeProof.payment_reference.match(/^order:(.+)$/);
          if (orderIdMatch) {
            orderId = orderIdMatch[1];
          } else if (activeProof.payment_reference.length === 36) {
            orderId = activeProof.payment_reference;
          }
        }
        if (orderId) {
          await supabase
            .from("orders")
            .update({ status: "pending_payment", payment_status: "failed" })
            .eq("id", orderId);

          // Sync legacy payment_events if exists
          try {
            const { data: eventData } = await supabase
              .from("payment_events")
              .select("*")
              .eq("order_id", orderId)
              .eq("provider", "manual")
              .limit(1);

            const event = eventData?.[0];
            if (event) {
              const newPayload = { ...event.payload, status: "REUPLOAD_REQUIRED", rejection_reason: trimmedReason };
              await supabase
                .from("payment_events")
                .update({ payload: newPayload, processed: false })
                .eq("id", event.id);
            }
          } catch (syncEx) {
            console.warn("[AdminPayments] Non-blocking legacy re-upload sync exception:", syncEx);
          }
        }
      } else if (activeProof.payment_type === "subscription") {
        // Sync legacy subscription_payment_proofs status
        try {
          await supabase
            .from("subscription_payment_proofs")
            .update({
              status: "REUPLOAD_REQUIRED",
              rejection_reason: trimmedReason,
              updated_at: new Date().toISOString()
            })
            .eq("user_id", activeProof.user_id)
            .eq("screenshot_url", activeProof.screenshot_url);
        } catch (subErr) {
          console.warn("[AdminPayments] Legacy subscription status sync error:", subErr);
        }
      }

      // 3. Log staff action
      try {
        await supabase.from("staff_action_logs").insert({
          staff_id: user?.id || activeProof.user_id,
          action: "request_reupload",
          target_type: "payment_proof",
          target_id: activeProof.id,
          previous_value: activeProof.status,
          new_value: "REUPLOAD_REQUIRED"
        });
      } catch (logErr) {
        console.warn("[AdminPayments] Failed to write staff action log:", logErr);
      }

      // 4. Notify user via triggerNotification (in-app + email)
      const siteUrl = window.location.origin;
      const isSubscription = activeProof.payment_type === "subscription";
      let uploadAgainUrl = "";
      if (isSubscription) {
        const planId = activeProof.payment_reference?.replace(/^subscription:/, "") || "pro";
        uploadAgainUrl = `${siteUrl}/seller/subscription/payment?plan=${planId}`;
      } else {
        uploadAgainUrl = `${siteUrl}/checkout/verify-payment?orderId=${activeProof.order_id || activeProof.payment_reference}`;
      }

      try {
        await triggerNotification({
          data: {
            userId: activeProof.user_id,
            kind: "payment.reupload_required",
            title: "Payment Screenshot Re-upload Required",
            body: `Your payment screenshot requires another upload. Reason: "${trimmedReason}". Please upload a clearer screenshot to continue verification.`,
            link: isSubscription ? "/seller/subscription" : `/checkout/verify-payment?orderId=${activeProof.order_id || activeProof.payment_reference}`,
            category: "finance",
            emailPayload: {
              template: "paymentReuploadRequired",
              args: [
                activeProof.payment_reference || "N/A",
                activeProof.order_id || activeProof.payment_reference || "N/A",
                trimmedReason,
                uploadAgainUrl
              ]
            }
          }
        });
      } catch (notifErr) {
        console.error("[AdminPayments] Failed to dispatch notifications:", notifErr);
      }

      toast.success("Payment proof re-upload requested successfully.");

      // OPTIMISTIC STATE UPDATE
      setProofs(prevProofs => 
        prevProofs.map(p => 
          p.id === activeProof.id 
            ? { ...p, status: "REUPLOAD_REQUIRED", rejection_reason: trimmedReason } 
            : p
        )
      );

      setShowReuploadModal(false);
      setReuploadReason("");
      setActiveProof(null);

      await fetchProofs();
    } catch (err: any) {
      console.error("[AdminPayments] Re-upload request error:", err);
      toast.error(`Re-upload request failed: ${err.message}`);
    } finally {
      setActioning(false);
    }
  };

  // ── Filtered list ──
  const filtered = proofs.filter((p) => {
    if (!p) return false;
    const matchesStatus = filter === "all" || (p.status ?? "pending") === filter;
    const matchesType = typeFilter === "all" || p.payment_type === typeFilter;
    const name = p.profiles?.display_name || p.profiles?.username || "";
    const email = p.profiles?.email || "";
    const listingName = p.listings?.title || "";
    const matchesSearch =
      name.toLowerCase().includes(search.toLowerCase()) ||
      email.toLowerCase().includes(search.toLowerCase()) ||
      listingName.toLowerCase().includes(search.toLowerCase()) ||
      (p.payment_reference || "").toLowerCase().includes(search.toLowerCase()) ||
      (p.utr_reference || "").toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesType && matchesSearch;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "rejected":
        return "text-red-400 bg-red-500/10 border-red-500/20";
      case "pending":
      default:
        return "text-amber-400 bg-amber-500/10 border-amber-500/20";
    }
  };

  const getTypeIcon = (type: string) => {
    return type === "subscription" ? (
      <Sparkles className="size-3.5 text-gold" />
    ) : type === "boost" ? (
      <Rocket className="size-3.5 text-purple-400" />
    ) : (
      <ShoppingBag className="size-3.5 text-blue-400" />
    );
  };

  // ── Stats ──
  const pendingCount = proofs.filter((p) => p.status === "pending").length;
  const approvedCount = proofs.filter((p) => p.status === "approved").length;
  const rejectedCount = proofs.filter((p) => p.status === "rejected").length;
  const listingCount = proofs.filter((p) => p.payment_type === "listing").length;
  const subscriptionCount = proofs.filter((p) => p.payment_type === "subscription").length;
  const boostCount = proofs.filter((p) => p.payment_type === "boost").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CreditCard className="size-6 text-gold" /> Payment Verifications
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Unified review queue — Marketplace purchases and subscription upgrades.
          </p>
        </div>
        <button
          onClick={fetchProofs}
          disabled={loading}
          className="h-10 px-4 rounded-xl border border-border bg-surface/30 hover:bg-surface inline-flex items-center gap-1.5 transition-all text-sm shrink-0"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
        <button
          onClick={async () => {
            if (!supabase || !user) return;
            try {
              const syntheticUtr = "UTR" + Date.now().toString().slice(-8);
              const { error } = await supabase.from("payment_verifications").insert({
                user_id: user.id,
                amount: 25000,
                payment_type: "listing",
                payment_reference: "SYNTH-HIGH-RISK-" + Date.now().toString().slice(-6),
                utr_reference: syntheticUtr,
                screenshot_url: "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?w=800",
                status: "pending",
                ai_risk_label: "HIGH_RISK",
                ai_score: 92,
                ai_reason: "Synthetic test proof: High transaction value (₹25,000). High risk override mandatory.",
              });

              if (error) throw error;
              toast.success("Synthetic high-risk pending proof created for QA testing!");
              fetchProofs();
            } catch (err: any) {
              toast.error(err.message || "Failed to create test proof");
            }
          }}
          className="h-10 px-4 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 inline-flex items-center gap-1.5 transition-all text-xs font-bold uppercase tracking-wider shrink-0 cursor-pointer"
        >
          <Sparkles size={14} /> + Test High-Risk Pending Proof
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        {[
          { label: "Total", value: proofs.length, color: "text-foreground" },
          { label: "Pending", value: pendingCount, color: "text-amber-400" },
          { label: "Approved", value: approvedCount, color: "text-emerald-400" },
          { label: "Listings", value: listingCount, color: "text-blue-400" },
          { label: "Subscriptions", value: subscriptionCount, color: "text-gold" },
          { label: "Boosts", value: boostCount, color: "text-purple-400" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-border bg-surface/20 p-4 text-center"
          >
            <div className={`text-2xl font-display font-extrabold ${s.color}`}>{s.value}</div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1 font-semibold">
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-surface/20 border border-border p-4 rounded-2xl">
        <div className="flex gap-2 flex-wrap">
          {(["pending", "approved", "rejected", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all border ${
                filter === f
                  ? "bg-gold text-black border-gold"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f}
            </button>
          ))}
          <div className="w-px bg-border/60 mx-1 hidden sm:block" />
          {(["all", "listing", "subscription", "badge", "boost"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setTypeFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all border ${
                typeFilter === f
                  ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f === "all" ? "All Types" : f}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search buyer, listing, reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-xl border border-border bg-surface/60 text-xs focus:outline-none focus:border-gold/50"
          />
        </div>
      </div>

      {/* Main List */}
      <div className="rounded-2xl border border-border bg-surface/40 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
            <Loader2 className="size-6 animate-spin text-gold" /> Loading payment proofs...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-border border-dashed p-12 text-center bg-surface/10">
            <Clock className="mx-auto size-12 text-muted-foreground/60 mb-4" />
            <h3 className="font-semibold text-lg">No matching payment proofs</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {filter === "pending"
                ? "All payment proofs have been reviewed."
                : "No records match your filter and search criteria."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground border-b border-border bg-surface/20">
                  <th className="text-left font-medium py-3 px-4">Buyer</th>
                  <th className="text-left font-medium px-4">Type</th>
                  <th className="text-left font-medium px-4">Item / Plan</th>
                  <th className="text-right font-medium px-4">Amount</th>
                  <th className="text-left font-medium px-4">Status</th>
                  <th className="text-left font-medium px-4">Submitted</th>
                  <th className="text-right font-medium pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  if (!p?.id) return null;
                  return (
                  <tr
                    key={p.id}
                    className="border-b border-border/50 hover:bg-surface/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">
                        {p.profiles?.display_name ?? p.profiles?.username ?? "Unknown"}
                      </div>
                      <div className="text-xs text-muted-foreground">{p.profiles?.email ?? ""}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase">
                        {getTypeIcon(p.payment_type ?? "listing")}
                        {p.payment_type ?? "listing"}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-[200px] truncate">
                      {p.payment_type === "listing"
                        ? p.listings?.title || "Listing"
                        : p.payment_reference?.replace("subscription:", "").toUpperCase() ||
                          "Subscription"}
                    </td>
                    <td className="py-3 px-4 text-right font-bold">
                      ₹{Number(p.amount ?? 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusColor(
                          p.status ?? "pending",
                        )}`}
                      >
                        {p.status ?? "pending"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                      {p.created_at ? new Date(p.created_at).toLocaleString() : "—"}
                    </td>
                    <td className="py-3 text-right pr-4">
                      <button
                        onClick={() => setActiveProof(p)}
                        className="h-8 px-3 rounded-lg bg-surface hover:bg-gold/10 text-muted-foreground hover:text-gold border border-border flex items-center justify-center gap-1.5 text-xs ml-auto transition-colors"
                      >
                        <Eye size={12} /> Inspect
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ─── DETAIL INSPECTION MODAL ─── */}
      {activeProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setActiveProof(null)}
          />
          <div className="relative w-full max-w-5xl rounded-3xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-gold to-transparent" />

            {/* ─── MODAL HEADER (Fixed) ─── */}
            <div className="p-6 pb-4 flex items-center justify-between shrink-0 border-b border-border/50">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                {getTypeIcon(activeProof.payment_type ?? "listing")}
                Inspect {activeProof.payment_type === "listing" ? "Order" : "Subscription"} Proof
              </h2>
              <button
                onClick={() => setActiveProof(null)}
                className="size-8 rounded-full border border-border flex items-center justify-center hover:border-gold/40 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* ─── MODAL BODY (Scrollable) ─── */}
            <div className="p-6 overflow-y-auto flex-1">
              <div className="flex flex-col md:flex-row gap-6">
                {/* ─── LEFT COLUMN: Screenshot Preview ─── */}
                <div className="flex-1 space-y-4">
                  {/* Grid details condensed */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-surface/20 p-4 border border-border rounded-2xl">
                    <div>
                      <div className="text-muted-foreground">Buyer</div>
                      <div className="font-bold text-foreground mt-0.5">
                        {activeProof.profiles?.display_name ?? activeProof.profiles?.username ?? "Unknown"}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Amount Paid</div>
                      <div className="font-bold text-gold mt-0.5">
                        ₹{Number(activeProof.amount ?? 0).toFixed(2)}
                      </div>
                    </div>
                    {activeProof.order_data && (activeProof.order_data.urgent_delivery_fee > 0 || activeProof.order_data.is_urgent_delivery_fee > 0) ? (
                      <div>
                        <div className="text-muted-foreground">Urgent Delivery Fee</div>
                        <div className="font-bold text-emerald-400 mt-0.5">
                          + ₹{Number(activeProof.order_data.urgent_delivery_fee || activeProof.order_data.is_urgent_delivery_fee || 0).toFixed(2)}
                        </div>
                      </div>
                    ) : null}
                    <div>
                      <div className="text-muted-foreground">Status</div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-semibold border mt-1 ${getStatusColor(
                          activeProof.status ?? "pending",
                        )}`}
                      >
                        {activeProof.status ?? "pending"}
                      </span>
                    </div>
                  </div>

                  {/* Screenshot */}
                  <div className="rounded-2xl overflow-hidden border border-border/80 bg-black h-[400px] md:h-[500px] flex items-center justify-center relative group">
                    {activeProof.screenshot_url ? (
                      <>
                        <img
                          src={signedScreenshotUrl}
                          alt="Payment Screenshot"
                          className="max-w-full max-h-full object-contain"
                        />
                        <a
                          href={signedScreenshotUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-2 font-semibold"
                        >
                          Open Full Size <ExternalLink size={16} />
                        </a>
                      </>
                    ) : (
                      <div className="text-muted-foreground text-sm">No screenshot available</div>
                    )}
                  </div>
                </div>

                {/* ─── RIGHT COLUMN: OCR Extracted Details ─── */}
                <div className="w-full md:w-[420px] shrink-0">
                  <div className="h-full rounded-2xl border border-border/80 bg-surface/30 relative overflow-hidden flex flex-col">
                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-gold/20 via-gold to-gold/20" />
                    
                    <div className="p-4 border-b border-border/50 shrink-0">
                      <h4 className="font-display text-xs font-extrabold text-gold uppercase tracking-widest flex items-center gap-1.5">
                        <Sparkles className="size-4 text-gold" /> Extracted OCR Details
                      </h4>
                      <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                        Powered by Slip Miner
                      </p>
                    </div>

                    {/* ── Fraud Score Banner (shows when OCR is ready) ── */}
                    {paymentScore && !ocrLoading && (
                      <div className={`mx-4 mt-4 rounded-2xl border p-4 ${
                        paymentScore.score >= 80
                          ? "bg-emerald-500/8 border-emerald-500/25"
                          : paymentScore.score >= 50
                          ? "bg-amber-500/8 border-amber-500/25"
                          : "bg-red-500/8 border-red-500/25"
                      }`}>
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Fraud Confidence Score</span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                            paymentScore.score >= 80
                              ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/25"
                              : paymentScore.score >= 50
                              ? "text-amber-400 bg-amber-500/10 border-amber-500/25"
                              : "text-red-400 bg-red-500/10 border-red-500/25"
                          }`}>{paymentScore.risk_level}</span>
                        </div>

                        {/* Score Gauge */}
                        <div className="flex items-end gap-3 mb-3">
                          <span className={`text-4xl font-display font-extrabold leading-none ${
                            paymentScore.score >= 80 ? "text-emerald-400" : paymentScore.score >= 50 ? "text-amber-400" : "text-red-400"
                          }`}>{paymentScore.score}</span>
                          <span className="text-muted-foreground text-sm mb-1">/100</span>
                          <div className="flex-1 mb-2">
                            <div className="h-2 rounded-full bg-border/40 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${
                                  paymentScore.score >= 80 ? "bg-emerald-400" : paymentScore.score >= 50 ? "bg-amber-400" : "bg-red-400"
                                }`}
                                style={{ width: `${paymentScore.score}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Recommendation Badge */}
                        <div className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${
                          paymentScore.score >= 80 ? "text-emerald-400" : paymentScore.score >= 50 ? "text-amber-400" : "text-red-400"
                        }`}>
                          {paymentScore.score >= 80 ? <Check size={12} /> : <AlertTriangle size={12} />}
                          {paymentScore.recommendation}
                        </div>

                        {/* Reason summary */}
                        <p className="text-[10px] text-muted-foreground mt-2 leading-relaxed font-mono">
                          {paymentScore.reason}
                        </p>
                      </div>
                    )}

                    <div className="p-4 flex-1 overflow-y-auto">
                      {ocrLoading ? (
                        <div className="h-full flex flex-col items-center justify-center gap-3 py-12">
                          <Loader2 className="size-6 animate-spin text-gold" />
                          <span className="text-sm text-muted-foreground font-medium animate-pulse font-mono">
                            Extracting payment details...
                          </span>
                        </div>
                      ) : ocrError ? (
                        <div className="h-full flex flex-col items-center justify-center gap-3 py-12 text-center px-4">
                          <div className="size-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 mb-2">
                            <AlertTriangle className="size-5 text-red-400" />
                          </div>
                          <h5 className="font-semibold text-sm text-foreground">
                            Unable to extract payment details
                          </h5>
                          <p className="text-xs text-muted-foreground font-mono leading-relaxed">
                            {ocrError}
                          </p>
                        </div>
                      ) : (() => {
                        // ── Hard null guard: if ocrData is null/undefined, show invalid immediately ──
                        if (!ocrData) {
                          return (
                            <div className="h-full flex flex-col items-center justify-center gap-4 py-10 px-6 text-center">
                              <div className="size-12 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20 mb-2 shadow-lg shadow-orange-500/5">
                                <AlertTriangle className="size-6 text-orange-400" />
                              </div>
                              <div>
                                <h5 className="font-display font-bold text-base text-foreground">
                                  OCR Could Not Verify Payment Receipt
                                </h5>
                                <p className="text-xs text-muted-foreground mt-2 leading-relaxed max-w-xs mx-auto">
                                  This image does not appear to be a valid payment receipt. Manual review required.
                                </p>
                              </div>
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400 font-bold text-[11px] uppercase tracking-wider mt-2">
                                <AlertTriangle size={12} /> Manual Review Required
                              </div>
                            </div>
                          );
                        }

                        // ocrData is now guaranteed non-null — safe to read fields
                        // Field names confirmed from Lovable OCR API response:
                        // { amount, currency, date, time, transaction_id, payment_status, sender_name, receiver_name, payment_app }
                        const amountField = ocrData.amount ?? null;
                        const dateField = ocrData.date ?? null;
                        const statusField = ocrData.payment_status ?? null;

                        // Only flag as invalid if BOTH amount AND transaction_id are missing.
                        // If either exists, the receipt is real enough to display.
                        const isInvalid = !amountField && !ocrData.transaction_id;

                        if (isInvalid) {
                          return (
                            <div className="h-full flex flex-col items-center justify-center gap-4 py-10 px-6 text-center">
                              <div className="size-12 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20 mb-2 shadow-lg shadow-orange-500/5">
                                <AlertTriangle className="size-6 text-orange-400" />
                              </div>
                              <div>
                                <h5 className="font-display font-bold text-base text-foreground">
                                  OCR Could Not Verify Payment Receipt
                                </h5>
                                <p className="text-xs text-muted-foreground mt-2 leading-relaxed max-w-xs mx-auto">
                                  This image does not appear to be a valid payment receipt. Manual review required.
                                </p>
                              </div>
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400 font-bold text-[11px] uppercase tracking-wider mt-2">
                                <AlertTriangle size={12} /> Manual Review Required
                              </div>
                            </div>
                          );
                        }

                        // Valid OCR data — render the details table
                        return (
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">Amount</span>
                              <span className="text-xs text-right font-extrabold text-foreground">
                                {ocrData.currency === "INR" ? "₹" : (ocrData.currency ? `${ocrData.currency} ` : "₹")}{amountField ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">Date</span>
                              <span className="text-xs text-right font-bold text-foreground">
                                {dateField ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">Time</span>
                              <span className="text-xs text-right font-bold text-foreground">
                                {ocrData.time ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">UTR / Transaction ID</span>
                              <span className="text-xs text-right font-mono font-extrabold text-gold tracking-wider select-all break-all">
                                {ocrData.transaction_id ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">Sender</span>
                              <span className="text-xs text-right font-bold text-foreground">
                                {ocrData.sender_name ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">Receiver</span>
                              <span className="text-xs text-right font-bold text-foreground">
                                {ocrData.receiver_name ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2 border-b border-border/30">
                              <span className="text-xs text-muted-foreground font-medium">Payment App</span>
                              <span className="text-xs text-right font-bold text-foreground">
                                {ocrData.payment_app ?? "N/A"}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 py-2">
                              <span className="text-xs text-muted-foreground font-medium">OCR Status</span>
                              <span className="text-xs text-right flex justify-end">
                                <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  statusField?.toLowerCase() === 'success' || statusField?.toLowerCase() === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                                  statusField?.toLowerCase() === 'failed' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                                  'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                                }`}>
                                  {statusField ?? "Unknown"}
                                </span>
                              </span>
                            </div>
                          {/* ── Score Breakdown Table (after OCR fields) ── */}
                          {paymentScore && (
                            <div className="mt-4 pt-4 border-t border-border/30">
                              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Score Breakdown</div>
                              <div className="space-y-2">
                                {paymentScore.breakdown.map((item) => (
                                  <div key={item.label} className="flex items-center gap-2">
                                    <span className={`size-4 shrink-0 rounded-full flex items-center justify-center ${
                                      item.passed ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                                    }`}>
                                      {item.passed ? <Check size={9} /> : <X size={9} />}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground flex-1 truncate" title={item.detail}>{item.label}</span>
                                    <span className={`text-[11px] font-bold tabular-nums shrink-0 ${
                                      item.passed ? "text-emerald-400" : "text-muted-foreground/50"
                                    }`}>+{item.points}<span className="text-muted-foreground/40">/{item.max}</span></span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ─── MODAL FOOTER ACTIONS (Fixed) ─── */}
            {activeProof.status === "pending" && (
              <div className="p-6 pt-4 border-t border-border/50 bg-background shrink-0 flex gap-3">
                <button
                  onClick={() => setShowRejectModal(true)}
                  disabled={actioning}
                  className="flex-1 h-12 rounded-xl border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-500/10 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X size={14} /> Reject
                </button>
                <button
                  onClick={() => setShowReuploadModal(true)}
                  disabled={actioning}
                  className="flex-1 h-12 rounded-xl border border-amber-500/30 text-amber-400 text-xs font-bold hover:bg-amber-500/10 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw size={14} /> Request Re-upload
                </button>
                <button
                  onClick={() => setShowApproveModal(true)}
                  disabled={actioning}
                  className="flex-1 h-12 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/15 transition-all disabled:opacity-50 cursor-pointer border-none"
                >
                  <Check size={14} /> Approve
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── CONFIRM APPROVAL MODAL ─── */}
      {showApproveModal && activeProof && (() => {
        const isHighRisk =
          paymentScore?.risk_level === "High Risk" ||
          (paymentScore && paymentScore.score < 50) ||
          activeProof.ocr_risk_level === "High Risk" ||
          activeProof.ocr_risk_level === "HIGH RISK" ||
          activeProof.ai_risk_label === "High Risk" ||
          activeProof.ai_risk_label === "HIGH RISK";

        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="relative w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-2xl">
              <h3 className="font-display text-base font-bold mb-3 flex items-center gap-1.5 text-gold">
                <CheckCircle size={18} className="text-gold" /> Confirm Payment Approval
              </h3>
              <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                Are you sure you want to approve this payment? This will confirm buyer payment and initiate order escrow/processing.
              </p>

              {isHighRisk && (
                <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-left space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>HIGH RISK PAYMENT DETECTED</span>
                  </div>
                  <p className="text-[11px] text-red-300/80 leading-normal">
                    This proof was flagged as high risk by automated checks. You must provide an explicit override reason for the audit trail before approving.
                  </p>
                  <textarea
                    value={approveOverrideReason}
                    onChange={(e) => setApproveOverrideReason(e.target.value)}
                    placeholder="Enter audit reason for approving this high-risk proof (required)..."
                    rows={3}
                    className="w-full text-xs p-2.5 rounded-lg bg-surface border border-red-500/40 text-foreground placeholder:text-muted-foreground outline-none focus:border-red-400"
                  />
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowApproveModal(false);
                    setApproveOverrideReason("");
                  }}
                  disabled={actioning}
                  className="flex-1 h-10 rounded-xl border border-border text-xs hover:bg-surface transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={executeApprove}
                  disabled={actioning || (isHighRisk && !approveOverrideReason.trim())}
                  className="flex-1 h-10 rounded-xl bg-gold text-black hover:brightness-110 text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1 cursor-pointer border-none"
                >
                  {actioning ? (
                    <>
                      <Loader2 className="size-3 animate-spin" /> Processing...
                    </>
                  ) : (
                    "Confirm Approval"
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ─── REJECTION REASON MODAL ─── */}
      {showRejectModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold mb-3 flex items-center gap-1.5 text-red-400">
              <AlertCircle size={18} /> Reject Payment
            </h3>
            <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
              Are you sure you want to reject this payment? The buyer will see this rejection reason in their dashboard and notifications.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Reason for rejection (optional)..."
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface/60 text-xs focus:outline-none focus:border-red-500/50 resize-none mb-5 text-foreground placeholder:text-muted-foreground"
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason("");
                }}
                disabled={actioning}
                className="flex-1 h-10 rounded-xl border border-border text-xs hover:bg-surface transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectSubmit}
                disabled={actioning}
                className="flex-1 h-10 rounded-xl bg-red-500 hover:brightness-110 text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer border-none"
              >
                {actioning ? "Rejecting..." : "Reject Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── RE-UPLOAD REQUEST MODAL ─── */}
      {showReuploadModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm rounded-2xl border border-border bg-background p-6 shadow-2xl">
            <h3 className="font-display text-base font-bold mb-3 flex items-center gap-1.5 text-amber-400">
              <RefreshCw size={18} className="animate-spin-slow" /> Request Re-upload
            </h3>
            <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
              Request the buyer to re-upload their payment proof. Please specify exactly what is wrong (e.g. cropped image, wrong amount, incorrect UPI ID).
            </p>
            <div className="flex flex-wrap gap-1 mb-3">
              {[
                "Screenshot is blurry",
                "UTR missing",
                "Amount not visible",
                "Wrong payment",
                "QR cropped",
                "Bank reference missing"
              ].map(reason => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setReuploadReason(reason)}
                  className="px-2 py-1 rounded bg-surface border border-border/40 text-[9px] text-muted-foreground hover:border-gold hover:text-foreground transition-all cursor-pointer"
                >
                  {reason}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reuploadReason}
              onChange={(e) => setReuploadReason(e.target.value)}
              placeholder="Specify the issue with the current proof..."
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface/60 text-xs focus:outline-none focus:border-amber-500/50 resize-none mb-5 text-foreground placeholder:text-muted-foreground"
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowReuploadModal(false);
                  setReuploadReason("");
                }}
                disabled={actioning}
                className="flex-1 h-10 rounded-xl border border-border text-xs hover:bg-surface transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleReuploadSubmit}
                disabled={actioning || !reuploadReason.trim()}
                className="flex-1 h-10 rounded-xl bg-amber-500 hover:brightness-110 text-black text-xs font-bold transition-all disabled:opacity-50 cursor-pointer border-none"
              >
                {actioning ? "Sending Request..." : "Request Re-upload"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
