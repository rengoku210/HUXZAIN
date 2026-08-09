import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase-client";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ListingCard } from "@/components/site/ListingCard";
import { primaryCategories, getDbSlugFromUiSlug } from "@/lib/marketplace-data";
import { Search as SearchIcon, ChevronRight } from "lucide-react";
import type { ListingLike } from "@/lib/marketplace/listing-adapter";

export const Route = createFileRoute("/search")({
  head: () => ({ meta: [{ title: "Search Marketplace — HUXZAIN" }] }),
  validateSearch: (s: Record<string, unknown>): { q?: string; category?: string; seller?: string } => ({
    q: typeof s.q === "string" ? s.q : (typeof s.seller === "string" ? s.seller : undefined),
    category: typeof s.category === "string" ? s.category : undefined,
    seller: typeof s.seller === "string" ? s.seller : undefined,
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "", category = "", seller = "" } = Route.useSearch();
  const navigate = useNavigate();
  const searchTerm = q || seller || "";
  const [queryText, setQueryText] = useState(searchTerm);
  const [selectedCatSlug, setSelectedCatSlug] = useState(category || "all");
  const [listings, setListings] = useState<ListingLike[]>([]);
  const [matchedProfiles, setMatchedProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQueryText(searchTerm);
    setSelectedCatSlug(category || "all");
  }, [q, category, seller]);

  useEffect(() => {
    let active = true;
    const executeSearch = async () => {
      const supabase = getSupabase();
      if (!supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);

      try {
        const cleanQ = (queryText || "").trim();
        const safeQ = cleanQ.replace(/[,()]/g, "");
        let sellerIds: string[] = [];

        if (safeQ) {
          const { data: pData } = await supabase
            .from("profiles")
            .select("id, display_name, username, avatar_url, is_verified, rating_avg")
            .or(`username.ilike.%${safeQ}%,display_name.ilike.%${safeQ}%`);
          
          if (pData && active) {
            setMatchedProfiles(pData);
            sellerIds = pData.map((p) => p.id);
          }
        } else {
          if (active) setMatchedProfiles([]);
        }

        let matchedCatIds: string[] = [];
        if (safeQ) {
          const { data: catData } = await supabase.from("categories").select("id, name, slug");
          if (catData) {
            const matches = catData.filter(
              (c) =>
                (c.name || "").toLowerCase().includes(safeQ.toLowerCase()) ||
                (c.slug || "").toLowerCase().includes(safeQ.toLowerCase())
            );
            matchedCatIds = matches.map((c) => c.id);
          }
        }

        let strictSellerId: string | null = null;
        if (seller) {
          const { data: sProfile } = await supabase
            .from("profiles")
            .select("id")
            .eq("username", seller)
            .maybeSingle();
          if (sProfile) {
            strictSellerId = sProfile.id;
          }
        }

        let filterCatId: string | null = null;
        if (selectedCatSlug && selectedCatSlug !== "all") {
          const dbSlug = getDbSlugFromUiSlug(selectedCatSlug);
          const { data: catRow } = await supabase.from("categories").select("id").eq("slug", dbSlug).maybeSingle();
          if (catRow) filterCatId = catRow.id;
        }

        let query = supabase
          .from("listings")
          .select("*, profiles(id, display_name, username, subscription_tier, is_verified), categories:category_id(id, name, slug)")
          .eq("status", "active")
          .order("created_at", { ascending: false });

        if (filterCatId) {
          query = query.eq("category_id", filterCatId);
        }

        if (strictSellerId) {
          query = query.eq("seller_id", strictSellerId);
        }

        if (safeQ) {
          let orFilter = `title.ilike.%${safeQ}%,description.ilike.%${safeQ}%`;
          if (matchedCatIds.length > 0 && !filterCatId) {
            orFilter += `,category_id.in.(${matchedCatIds.join(",")})`;
          }
          if (sellerIds.length > 0 && !seller) {
            orFilter += `,seller_id.in.(${sellerIds.join(",")})`;
          }
          query = query.or(orFilter);
        }

        const { data: listData, error: listErr } = await query;
        if (listErr) {
          console.warn("[Search] Filtered query error, falling back to all active listings:", listErr.message);
          const { data: fallbackData } = await supabase
            .from("listings")
            .select("*, profiles(id, display_name, username, subscription_tier, is_verified), categories:category_id(id, name, slug)")
            .eq("status", "active")
            .limit(20);
          if (active) setListings((fallbackData ?? []) as ListingLike[]);
        } else {
          if (active) setListings((listData ?? []) as ListingLike[]);
        }
      } catch (err) {
        console.error("Search execution error:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void executeSearch();
    return () => {
      active = false;
    };
  }, [q, seller, selectedCatSlug, queryText]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Header />
      <main className="flex-1 container-page py-8 space-y-6">
        <div className="space-y-4 text-left">
          <h1 className="text-2xl font-bold font-display flex items-center gap-2">
            <SearchIcon className="size-6 text-gold" />
            Marketplace Search
          </h1>
          <div className="flex flex-col sm:flex-row gap-3 mobile-form-compact">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search listings..."
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    navigate({
                      search: {
                        q: queryText,
                        category: selectedCatSlug === "all" ? undefined : selectedCatSlug,
                      } as any,
                    });
                  }
                }}
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface border border-border text-sm outline-none"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            </div>
            <select
              value={selectedCatSlug}
              onChange={(e) => setSelectedCatSlug(e.target.value)}
              className="h-11 px-4 rounded-xl bg-surface border border-border text-xs font-semibold outline-none"
            >
              <option value="all">All Categories</option>
              {primaryCategories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {matchedProfiles.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-display font-bold mb-4">Sellers</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {matchedProfiles.map((p) => {
                const displayName = p?.display_name || p?.username || "Seller";
                const usernameHandle = p?.username ? `@${p.username}` : "";
                const initialChar = (p?.username || p?.display_name || "S").charAt(0).toUpperCase();
                const targetQuery = p?.username || p?.display_name || "";

                return (
                  <Link
                    key={p.id}
                    to="/search"
                    search={{ q: targetQuery } as any}
                    className="flex items-center gap-4 p-4 rounded-xl border border-border bg-surface/30 hover:bg-surface/50 transition-colors"
                  >
                    <div className="size-12 rounded-full overflow-hidden bg-surface flex-shrink-0 flex items-center justify-center font-bold text-xl text-muted-foreground">
                      {p?.avatar_url ? (
                        <img src={p.avatar_url} alt={displayName} className="w-full h-full object-cover" />
                      ) : (
                        initialChar
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold truncate text-white">{displayName}</h3>
                        {p?.is_verified && <div className="size-4 bg-gold rounded-full" />}
                      </div>
                      {usernameHandle && <p className="text-sm text-muted-foreground truncate">{usernameHandle}</p>}
                    </div>
                    <ChevronRight className="size-5 text-muted-foreground" />
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <div className="space-y-4">
          <h2 className="section-heading text-lg font-bold font-display">Listings Results {listings.length > 0 && <span className="text-muted-foreground text-sm font-normal">({listings.length})</span>}</h2>
          {loading ? (
            <div className="listing-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="rounded-2xl border border-border bg-surface/40 h-64 animate-pulse" />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-border bg-surface/30 space-y-3">
              <SearchIcon className="size-10 text-muted-foreground mx-auto" />
              <div className="font-bold text-base">No listings found</div>
            </div>
          ) : (
            <div className="listing-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((l) => (
                <ListingCard key={l.id} l={l} />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
