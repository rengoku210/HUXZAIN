"use server";

import { createServerFn } from "@tanstack/react-start";
import { getAdminClient } from "@/server/supabase-admin";

/**
 * Fetch paginated admin orders with buyer/seller/listing info.
 */
export const getAdminOrders = createServerFn({ method: "POST" })
  .inputValidator((d: {
    status_filter?: string;
    search?: string;
    page?: number;
    per_page?: number;
  }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { status_filter, search, page = 1, per_page = 20 } = data;
    const offset = (page - 1) * per_page;

    let query = supabase
      .from("orders")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + per_page - 1);

    if (status_filter && status_filter !== "all") {
      query = query.eq("status", status_filter);
    }

    if (search && search.trim()) {
      const cleanSearch = search.trim();
      // Check if valid UUID (36 chars)
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSearch)) {
        query = query.eq("id", cleanSearch);
      } else {
        query = query.or(`listing_title.ilike.%${cleanSearch}%,payment_method.ilike.%${cleanSearch}%,status.ilike.%${cleanSearch}%`);
      }
    }

    const { data: rawOrders, error, count } = await query;

    if (error) {
      console.error("[Orders] Fetch admin orders error:", error.message);
      throw new Error("Failed to fetch orders.");
    }

    if (!rawOrders || rawOrders.length === 0) {
      return {
        orders: [],
        total: count || 0,
        page,
        per_page,
        total_pages: 0,
      };
    }

    // Hydrate buyer, seller, and listing details safely
    const buyerIds = Array.from(new Set(rawOrders.map((o) => o.buyer_id).filter(Boolean)));
    const sellerIds = Array.from(new Set(rawOrders.map((o) => o.seller_id).filter(Boolean)));
    const listingIds = Array.from(new Set(rawOrders.map((o) => o.listing_id).filter(Boolean)));
    const allUserIds = Array.from(new Set([...buyerIds, ...sellerIds]));

    const [profilesRes, listingsRes] = await Promise.all([
      supabase.from("profiles").select("id, display_name, username, email").in("id", allUserIds),
      supabase.from("listings").select("id, title, cover_image_url").in("id", listingIds),
    ]);

    const profilesMap = new Map((profilesRes.data || []).map((p) => [p.id, p]));
    const listingsMap = new Map((listingsRes.data || []).map((l) => [l.id, l]));

    const enrichedOrders = rawOrders.map((order) => {
      const buyerProf = profilesMap.get(order.buyer_id);
      const sellerProf = profilesMap.get(order.seller_id);
      const listingData = listingsMap.get(order.listing_id);

      return {
        ...order,
        buyer: buyerProf ? { display_name: buyerProf.display_name || buyerProf.username || "Buyer", email: buyerProf.email || "" } : { display_name: "Buyer", email: "" },
        seller: sellerProf ? { display_name: sellerProf.display_name || sellerProf.username || "Seller", email: sellerProf.email || "" } : { display_name: "Seller", email: "" },
        listing: listingData ? { title: listingData.title || order.listing_title || "Marketplace Listing" } : { title: order.listing_title || "Marketplace Listing" },
      };
    });

    return {
      orders: enrichedOrders,
      total: count || rawOrders.length,
      page,
      per_page,
      total_pages: Math.ceil((count || rawOrders.length) / per_page),
    };
  });

/**
 * Get detailed order information including buyer/seller stats, payment proofs, timeline, and dispute.
 */
export const getAdminOrderDetails = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    // 1. Fetch the order directly
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", data.order_id)
      .single();

    if (orderErr || !order) {
      console.error("[Orders] Fetch detail error:", orderErr?.message);
      throw new Error("Order not found.");
    }

    // Hydrate relations safely
    const [buyerRes, sellerRes, listingRes, proofsRes, timelineRes, disputeRes] = await Promise.all([
      supabase.from("profiles").select("id, display_name, email, username, is_verified, created_at").eq("id", order.buyer_id).maybeSingle(),
      supabase.from("profiles").select("id, display_name, email, username, is_verified, subscription_tier, is_seller").eq("id", order.seller_id).maybeSingle(),
      supabase.from("listings").select("id, title, category_id, price_inr, cover_image_url").eq("id", order.listing_id).maybeSingle(),
      supabase.from("payment_proofs").select("*").eq("order_id", data.order_id),
      supabase.from("order_timelines").select("*").eq("order_id", data.order_id).order("created_at", { ascending: true }),
      supabase.from("disputes").select("*").eq("order_id", data.order_id).maybeSingle(),
    ]);

    const enrichedOrder = {
      ...order,
      buyer: buyerRes.data || { display_name: "Buyer", username: "buyer", email: "" },
      seller: sellerRes.data || { display_name: "Seller", username: "seller", email: "" },
      listing: listingRes.data || { title: order.listing_title || "Marketplace Listing" },
    };

    return {
      order: enrichedOrder,
      proofs: proofsRes.data || [],
      timeline: timelineRes.data || [],
      dispute: disputeRes.data || null,
    };
  });

/**
 * Update/append custom admin timeline stage to an order.
 */
export const updateOrderTimeline = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string; stage: string; note?: string }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { error } = await supabase.from("order_timelines").insert({
      order_id: data.order_id,
      stage: data.stage,
      notes: data.note || null,
      created_at: new Date().toISOString(),
    });

    if (error) throw new Error(error.message);
    return { success: true };
  });

/**
 * Add private staff investigation note.
 */
export const addOrderInvestigationNote = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string; note: string }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { error } = await supabase.from("order_investigation_notes").insert({
      order_id: data.order_id,
      note: data.note,
      created_at: new Date().toISOString(),
    });

    if (error) throw new Error(error.message);
    return { success: true };
  });

/**
 * Admin force complete an order.
 */
export const adminForceCompleteOrder = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { error } = await supabase
      .from("orders")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", data.order_id);

    if (error) throw new Error(error.message);
    return { success: true };
  });

/**
 * Admin force cancel an order.
 */
export const adminForceCancelOrder = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { error } = await supabase
      .from("orders")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", data.order_id);

    if (error) throw new Error(error.message);
    return { success: true };
  });

/**
 * Admin restart delivery.
 */
export const adminRestartOrderDelivery = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { error } = await supabase
      .from("orders")
      .update({ status: "order_active", updated_at: new Date().toISOString() })
      .eq("id", data.order_id);

    if (error) throw new Error(error.message);
    return { success: true };
  });

/**
 * Admin extend inspection window.
 */
export const adminExtendInspection = createServerFn({ method: "POST" })
  .inputValidator((d: { order_id: string; extra_hours: number }) => d)
  .handler(async ({ data }) => {
    const supabase = getAdminClient();
    if (!supabase) throw new Error("Database service is offline.");

    const { data: order } = await supabase.from("orders").select("inspection_ends_at").eq("id", data.order_id).single();
    const currentEnd = order?.inspection_ends_at ? new Date(order.inspection_ends_at) : new Date();
    const newEnd = new Date(currentEnd.getTime() + data.extra_hours * 3600 * 1000);

    const { error } = await supabase
      .from("orders")
      .update({ inspection_ends_at: newEnd.toISOString(), updated_at: new Date().toISOString() })
      .eq("id", data.order_id);

    if (error) throw new Error(error.message);
    return { success: true };
  });
