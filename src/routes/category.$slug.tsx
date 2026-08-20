import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import { getSupabase } from "@/lib/supabase-client";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ListingCard } from "@/components/site/ListingCard";
import { primaryCategories, getDbSlugFromUiSlug, getUiSlugFromDbSlug } from "@/lib/marketplace-data";
import { 
  ChevronRight, 
  PackageOpen, 
  ShoppingBag,
  Search,
  ShieldCheck,
  BadgeCheck,
  Lock,
  Headphones,
  X,
  LayoutGrid,
  ArrowRight,
  TrendingUp,
  Gamepad2,
  Coins,
  Rocket,
  Users2,
  GraduationCap,
  Trophy,
  ChevronsUp,
  UserCheck
} from "lucide-react";
import type { Category } from "@/lib/marketplace/categoryService";
import type { ListingLike } from "@/lib/marketplace/listing-adapter";
import { CategoryHeroBanner } from "@/components/category/CategoryHeroBanner";
import { CategoryFilters, applyListingFilters } from "@/components/category/CategoryFilters";
import { CategoryEmptyState } from "@/components/category/CategoryEmptyState";

export const Route = createFileRoute("/category/$slug")({
  head: ({ params }: { params: { slug: string } }) => {
    const slug = params?.slug ?? "";
    const title = slug
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      meta: [
        { title: `${title} — HUXZAIN Marketplace` },
        {
          name: "description",
          content: `Browse ${title} listings on HUXZAIN — India's secure digital marketplace with verified sellers and escrow protection.`,
        },
        { property: "og:title", content: `${title} — HUXZAIN` },
        {
          property: "og:description",
          content: `Find the best ${title} deals on HUXZAIN with buyer protection and verified sellers.`,
        },
        { property: "og:image", content: "https://huxzain.shop/og-image.png" },
      ],
    };
  },
  component: CategoryPage,
});

function Breadcrumb({ paths }: { paths: { name: string; slug: string }[] }) {
  return (
    <nav
      className="flex items-center gap-1.5 text-xs text-muted-foreground mb-6"
      aria-label="breadcrumb"
    >
      <Link to="/" className="hover:text-foreground">
        Home
      </Link>
      {paths.map((p) => (
        <span key={p.slug} className="flex items-center gap-1.5">
          <ChevronRight className="size-3" />
          <Link
            to="/category/$slug"
            params={{ slug: p.slug }}
            className="hover:text-gold transition-colors"
          >
            {p.name}
          </Link>
        </span>
      ))}
    </nav>
  );
}

const getCategoryViewAllLabel = (catSlug?: string, totalCount = 0) => {
  const countText = totalCount > 0 ? ` (${totalCount}+)` : "";
  switch (catSlug) {
    case "gaming-accounts":
      return `View All Games${countText}`;
    case "software-tools":
      return `View All Software${countText}`;
    case "gift-cards":
      return `View All Gift Cards${countText}`;
    case "in-game-currency":
      return `View All Currencies${countText}`;
    case "subscriptions":
      return `View All Subscriptions${countText}`;
    case "coaching-services":
      return `View All Coaching${countText}`;
    case "boosting-services":
      return `View All Boosting${countText}`;
    case "game-buddies":
      return `View All Buddies${countText}`;
    case "freelance-services":
      return `View All Services${countText}`;
    case "editing-design":
      return `View All Design${countText}`;
    case "advertising-services":
      return `View All Advertising${countText}`;
    case "digital-marketplace":
      return `View All Digital Categories${countText}`;
    default:
      return `View All Categories${countText}`;
  }
};

const getCategoryTrustBadges = (catSlug?: string) => {
  const defaultBadges = [
    { title: "Escrow Protected", desc: "Funds held safely", icon: ShieldCheck, color: "text-emerald-400" },
    { title: "Verified Sellers", desc: "Strict verification", icon: BadgeCheck, color: "text-gold" },
    { title: "License Protection", desc: "Genuine keys & items", icon: Lock, color: "text-blue-400" },
    { title: "Dedicated Support", desc: "24/7 assistance team", icon: Headphones, color: "text-rose-400" }
  ];

  if (!catSlug) return defaultBadges;

  switch (catSlug) {
    case "gaming-accounts":
      return [
        { title: "Escrow Protected", desc: "Funds held safely", icon: ShieldCheck, color: "text-emerald-400" },
        { title: "Verified Sellers", desc: "Strict verification", icon: BadgeCheck, color: "text-gold" },
        { title: "Buyer Protection", desc: "Full coverage guarantee", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Secure Transactions", desc: "Inspected & protected", icon: Lock, color: "text-rose-400" }
      ];
    case "in-game-currency":
      return [
        { title: "Fast Delivery", desc: "Average delivery <1hr", icon: ShoppingBag, color: "text-amber-400" },
        { title: "Escrow Protected", desc: "Payment held secure", icon: Lock, color: "text-emerald-400" },
        { title: "Safe Sourced", desc: "No bot/exploit gold", icon: BadgeCheck, color: "text-gold" },
        { title: "24/7 Support", desc: "Here to assist you", icon: Headphones, color: "text-rose-400" }
      ];
    case "gift-cards":
      return [
        { title: "Instant Delivery", desc: "Codes sent instantly", icon: Lock, color: "text-emerald-400" },
        { title: "Genuine Cards", desc: "100% valid codes", icon: BadgeCheck, color: "text-gold" },
        { title: "Escrow Protected", desc: "Safe redemption hold", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Zero Expiry", desc: "Use whenever you want", icon: ShieldCheck, color: "text-rose-400" }
      ];
    case "software-tools":
      return defaultBadges;
    case "subscriptions":
      return [
        { title: "Full Duration", desc: "No early expiration", icon: BadgeCheck, color: "text-gold" },
        { title: "Safe Login", desc: "Secure details sharing", icon: Lock, color: "text-emerald-400" },
        { title: "Escrow Hold", desc: "Payment safe in escrow", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Renew Support", desc: "Easy extension help", icon: Headphones, color: "text-rose-400" }
      ];
    case "coaching-services":
      return [
        { title: "Pro Coaches", desc: "Verified skill rank", icon: BadgeCheck, color: "text-gold" },
        { title: "Session Escrow", desc: "Pay only after class", icon: Lock, color: "text-emerald-400" },
        { title: "Custom Schedule", desc: "Learn at your own pace", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Rank Up", desc: "Guaranteed improvement", icon: TrendingUp, color: "text-rose-400" }
      ];
    case "boosting-services":
      return [
        { title: "Safe Play", desc: "VPN protection used", icon: ShieldCheck, color: "text-emerald-400" },
        { title: "Escrow Locked", desc: "Released on rank match", icon: Lock, color: "text-blue-400" },
        { title: "Verified Boosters", desc: "Top tier players only", icon: BadgeCheck, color: "text-gold" },
        { title: "Progress Reports", desc: "Track status live", icon: TrendingUp, color: "text-rose-400" }
      ];
    case "game-buddies":
      return [
        { title: "Fun Play", desc: "Friendly teammates", icon: BadgeCheck, color: "text-gold" },
        { title: "Escrow Safe", desc: "Hourly release safety", icon: Lock, color: "text-emerald-400" },
        { title: "Safe Chat", desc: "Verified profiles", icon: ShieldCheck, color: "text-blue-400" },
        { title: "24/7 Matching", desc: "Find buddies anytime", icon: Headphones, color: "text-rose-400" }
      ];
    case "freelance-services":
      return [
        { title: "Verified Talent", desc: "Background checked", icon: BadgeCheck, color: "text-gold" },
        { title: "Escrow Milestones", desc: "Release on approval", icon: Lock, color: "text-emerald-400" },
        { title: "Original Work", desc: "No plagiarism/AI spam", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Revision Support", desc: "Satisfaction guarantee", icon: Headphones, color: "text-rose-400" }
      ];
    case "editing-design":
      return [
        { title: "Custom Designs", desc: "Tailored to your brief", icon: BadgeCheck, color: "text-gold" },
        { title: "File Verification", desc: "Source files provided", icon: Lock, color: "text-emerald-400" },
        { title: "Escrow Secured", desc: "Approved before payout", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Quick Turnaround", desc: "Meet all deadlines", icon: Headphones, color: "text-rose-400" }
      ];
    case "advertising-services":
      return [
        { title: "Verified Reach", desc: "Real audience match", icon: BadgeCheck, color: "text-gold" },
        { title: "Escrow Protection", desc: "Verification of post", icon: Lock, color: "text-emerald-400" },
        { title: "Analytics Proof", desc: "Full traffic logs", icon: TrendingUp, color: "text-blue-400" },
        { title: "Ad Compliance", desc: "Legal & clean content", icon: Headphones, color: "text-rose-400" }
      ];
    case "digital-marketplace":
      return [
        { title: "Buyer Security", desc: "Full escrow hold", icon: Lock, color: "text-emerald-400" },
        { title: "Instant Access", desc: "Auto-deliver files", icon: BadgeCheck, color: "text-gold" },
        { title: "Verified Assets", desc: "Malware free checks", icon: ShieldCheck, color: "text-blue-400" },
        { title: "Admin Support", desc: "Dispute resolution help", icon: Headphones, color: "text-rose-400" }
      ];
    default:
      return defaultBadges;
  }
};

function CategoryPage() {
  const navigate = useNavigate();
  const { slug } = Route.useParams();
  const staticMeta = primaryCategories.find((c) => c.slug === slug);
  const [category, setCategory] = useState<Category | null>(
    staticMeta ? { id: slug, name: staticMeta.title, slug } : null,
  );
  const [children, setChildren] = useState<Category[]>([]);
  const [listings, setListings] = useState<ListingLike[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [allCategories, setAllCategories] = useState<Category[]>([]);

  // Filter state for wired CategoryFilters
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const handleFilterChange = useCallback((filters: Record<string, string>) => {
    setActiveFilters(filters);
  }, []);
  const filteredListings = useMemo(() => applyListingFilters(listings, activeFilters), [listings, activeFilters]);

  // Dynamically resolve filter slug by traversing parent category chain.
  // This allows leaf subcategories to inherit parent-level filters (e.g. Valorant accounts inherits gaming-accounts filters).
  const filterSlug = useMemo(() => {
    if (!category) return slug;
    
    let cur: Category | undefined = category;
    const knownSlugs = [
      "gaming-accounts", "accounts",
      "in-game-currency", "currency",
      "gift-cards",
      "software-tools",
      "subscriptions",
      "coaching-services", "coaching",
      "boosting-services", "boosting",
      "game-buddies",
      "freelance-services",
      "editing-design",
      "advertising-services",
      "digital-marketplace"
    ];
    
    while (cur) {
      if (knownSlugs.includes(cur.slug)) {
        return getUiSlugFromDbSlug(cur.slug);
      }
      cur = allCategories.find((c) => c.id === cur?.parent_id);
    }
    return slug;
  }, [category, allCategories, slug]);

  // Subcategory pathway states
  const [subSearchQuery, setSubSearchQuery] = useState("");
  const [showAllSubs, setShowAllSubs] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      setLoading(true);
      setNotFound(false);
      const supabase = getSupabase();

      if (!supabase) {
        if (!staticMeta) setNotFound(true);
        setListings([]);
        setLoading(false);
        return;
      }

      const { data: allCats } = await supabase
        .from("categories")
        .select("*")
        .order("sort_order")
        .order("name");
      const categories = (allCats ?? []) as Category[];
      const dbSlug = getDbSlugFromUiSlug(slug);
      const dbCat = categories.find((c) => c.slug === dbSlug) ?? null;
      const resolved = dbCat ? { ...dbCat } : (staticMeta ? { id: slug, name: staticMeta.title, slug } : null);
      if (resolved && resolved.slug === "gaming-entertainment") {
        resolved.name = "Gaming Marketplace";
      }

      if (!active) return;
      if (!resolved) {
        setNotFound(true);
        setCategory(null);
        setChildren([]);
        setListings([]);
        setAllCategories(categories);
        setLoading(false);
        return;
      }

      setCategory(resolved);
      setAllCategories(categories);
      const childCats = dbCat ? categories.filter((c) => c.parent_id === dbCat.id) : [];
      setChildren(childCats);

      const isGamingPortal = slug === "gaming-entertainment";

      // Build listing query targeting parent, subcategories, and grandchildren
      let targetIds = [resolved.id];
      if (isGamingPortal) {
        const gamingDbSlugs = ["accounts", "currency", "boosting", "coaching", "more"];
        const gamingCats = categories.filter((c) => 
          gamingDbSlugs.includes(c.slug) || 
          gamingDbSlugs.includes(getDbSlugFromUiSlug(c.slug)) ||
          gamingDbSlugs.includes(getUiSlugFromDbSlug(c.slug))
        );
        const gamingCatIds = gamingCats.map(c => c.id);
        const grandIds = categories.filter((c) => c.parent_id && gamingCatIds.includes(c.parent_id)).map(c => c.id);
        targetIds = [resolved.id, ...gamingCatIds, ...grandIds];
      } else if (dbCat) {
        const subIds = childCats.map(c => c.id);
        targetIds = [...targetIds, ...subIds];
        const grandIds = categories.filter((c) => subIds.includes(c.parent_id ?? "")).map(c => c.id);
        targetIds = [...targetIds, ...grandIds];
      }

      let query = supabase
        .from("listings")
        .select("*, profiles(id, display_name, username, subscription_tier, is_verified)")
        .eq("status", "active")
        .or("expiry_date.is.null,expiry_date.gt." + new Date().toISOString())
        .in("category_id", targetIds)
        .order("boost_score", { ascending: false })
        .order("created_at", { ascending: false });

      const { data: listData } = await query;
      if (!active) return;

      let fetchedListings = (listData ?? []) as ListingLike[];
      try {
        const { data: pushBoosts } = await supabase
          .from("listing_boosts")
          .select("listing_id")
          .eq("boost_type", "push_to_top")
          .eq("status", "active")
          .gt("ends_at", new Date().toISOString());

        const boostedIds = pushBoosts ? pushBoosts.map((b: any) => b.listing_id) : [];
        if (boostedIds.length > 0) {
          fetchedListings = fetchedListings.map(l => {
            if (boostedIds.includes(l.id)) {
              return { ...l, badge: "Sponsored" };
            }
            return l;
          });
        }

        // Sort out-of-stock listings to the bottom, and sponsored first
        fetchedListings.sort((a, b) => {
          const aStock = a.stock ?? 1;
          const bStock = b.stock ?? 1;
          if (aStock === 0 && bStock !== 0) return 1;
          if (aStock !== 0 && bStock === 0) return -1;

          const aBoosted = boostedIds.includes(a.id);
          const bBoosted = boostedIds.includes(b.id);
          if (aBoosted && !bBoosted) return -1;
          if (!aBoosted && bBoosted) return 1;
          return 0;
        });
      } catch (err) {
        console.error("Failed to apply category listing boosts:", err);
        // Fallback stock sorting if boosts check fails
        fetchedListings.sort((a, b) => {
          const aStock = a.stock ?? 1;
          const bStock = b.stock ?? 1;
          if (aStock === 0 && bStock !== 0) return 1;
          if (aStock !== 0 && bStock === 0) return -1;
          return 0;
        });
      }

      setListings(fetchedListings);
      setLoading(false);
    };

    void fetchData();
    return () => {
      active = false;
    };
  }, [slug, staticMeta]);

  const breadcrumb: { name: string; slug: string }[] = [];
  if (category && allCategories.length) {
    let cur: Category | undefined = allCategories.find((c) => c.id === category.id) ?? category;
    while (cur) {
      const displayName = cur.slug === "gaming-entertainment" || cur.name === "Gaming & Entertainment" ? "Gaming Marketplace" : cur.name;
      breadcrumb.unshift({ name: displayName, slug: cur.slug });
      cur = allCategories.find((c) => c.id === cur?.parent_id);
    }
  } else if (category) {
    const displayName = category.slug === "gaming-entertainment" || category.name === "Gaming & Entertainment" ? "Gaming Marketplace" : category.name;
    breadcrumb.push({ name: displayName, slug: category.slug });
  }

  if (!loading && notFound) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 container-page py-20 flex flex-col items-center justify-center gap-6">
          <div className="size-20 rounded-2xl border border-border bg-surface/40 flex items-center justify-center">
            <PackageOpen className="size-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold">Category not found</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Choose one of the active marketplace categories below.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-2xl">
            {primaryCategories.map((c) => (
              <Link
                key={c.slug}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className="flex items-center gap-2 p-3 rounded-xl border border-border hover:border-gold/40 bg-surface/40"
              >
                <c.icon className="size-4 text-gold" />
                <span className="text-sm">{c.title}</span>
              </Link>
            ))}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const isParentPage = children.length > 0;

  // Helper getters for children layout cards
  const getSubtags = (c: Category) => {
    const subChildren = allCategories.filter(x => x.parent_id === c.id);
    if (subChildren.length > 0) {
      return subChildren.slice(0, 3).map(x => x.name).join(" • ");
    }
    return `Explore ${c.name} assets`;
  };

  const getListingCountVal = (c: Category) => {
    const subChildren = allCategories.filter(x => x.parent_id === c.id);
    const ids = [c.id, ...subChildren.map(x => x.id)];
    return listings.filter(l => ids.includes((l as any).category_id)).length;
  };

  const getSubcategoryIcon = (slugName: string) => {
    const map: Record<string, any> = {
      "ai-tools": ShieldCheck,
      "microsoft": LayoutGrid,
      "adobe": BadgeCheck,
      "canva-design": LayoutGrid,
      "jetbrains": Lock,
      "developer-tools": Lock,
      "operating-systems": ShieldCheck,
      "antivirus-security": ShieldCheck,
      "vpn-services": Lock,
      "cloud-storage": Headphones,
      "video-editing": BadgeCheck,
      "business-software": Lock,
      "audio-production": Headphones,
      "remote-access": Lock,
      "utilities-others": LayoutGrid,
    };
    return map[slugName] || ShieldCheck;
  };

  const filteredChildren = children.filter((c) =>
    c.name.toLowerCase().includes(subSearchQuery.toLowerCase())
  );

  const { desktopSubcards, mobileSubcards } = useMemo(() => {
    const sorted = [...children].sort((a, b) => {
      const aCount = getListingCountVal(a);
      const bCount = getListingCountVal(b);
      if (aCount !== bCount) return bCount - aCount;
      return a.name.localeCompare(b.name);
    });

    // Ensure the total number of grid cards (items + 1) is a multiple of 5,
    // so the "View All" card is always placed exactly in the bottom-right corner.
    // We display a max of 29 items (which makes 30 total cards in the grid).
    let targetNumItems = 19;
    if (sorted.length < 5) {
      targetNumItems = sorted.length;
    } else {
      const k = Math.min(6, Math.floor((sorted.length + 1) / 5));
      targetNumItems = Math.max(4, k * 5 - 1);
    }

    const desktopItems = sorted.slice(0, targetNumItems);
    const dCards = desktopItems.map(c => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      count: getListingCountVal(c)
    }));

    dCards.push({
      id: "view-all-card",
      name: category?.slug === "gaming-accounts" ? "View All Games" : `View All Categories`,
      slug: "view-all",
      count: children.length
    });

    const mobileItems = sorted.slice(0, 10);
    const mCards = mobileItems.map(c => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      count: getListingCountVal(c)
    }));

    return { desktopSubcards: dCards, mobileSubcards: mCards };
  }, [children, category, listings, allCategories]);

  const isGamingPortal = slug === "gaming-entertainment";

  if (isGamingPortal && category) {
    const gamingPortalCategories = [
      {
        title: "Gaming Accounts",
        desc: "Buy and sell verified gaming accounts & profiles.",
        slug: "gaming-accounts",
        icon: UserCheck,
      },
      {
        title: "In-Game Credits",
        desc: "Top up your favorite games with in-game currency.",
        slug: "in-game-currency",
        icon: Coins,
      },
      {
        title: "Boosting Services",
        desc: "Rank up, complete missions and achieve more.",
        slug: "boosting-services",
        icon: ChevronsUp,
      },
      {
        title: "Game Buddy",
        desc: "Find skilled players to play and enjoy together.",
        slug: "game-buddies",
        icon: Users2,
      },
      {
        title: "Coaching Services",
        desc: "Learn from pro players and improve your gameplay.",
        slug: "coaching-services",
        icon: GraduationCap,
      },
    ];

    const displayListings = listings.slice(0, 5);

    const portalTrustBadges = [
      { title: "Secure Payments", desc: "Your money is protected with escrow system.", icon: ShieldCheck },
      { title: "Verified & Trusted Sellers", desc: "Only verified sellers for a safe experience.", icon: BadgeCheck },
      { title: "Fast & Reliable Delivery", desc: "Get your digital items quickly and safely.", icon: ShoppingBag },
      { title: "Buyer Protection", desc: "Full protection and support for every order.", icon: ShieldCheck }
    ];

    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 container-page py-10 space-y-10">
          <Breadcrumb paths={breadcrumb} />

          {/* Hero Banner Section */}
          <div className="relative rounded-[2rem] overflow-hidden min-h-[320px] flex flex-col justify-end border border-white/5 shadow-2xl p-8 md:p-12 bg-[#0c0d10] text-left">
            <div className="absolute inset-0 bg-gradient-to-r from-[#0c0d10] via-[#0c0d10]/90 to-transparent z-0" />
            <div className="absolute inset-0 bg-radial-gradient z-0 opacity-20" style={{
              backgroundImage: 'radial-gradient(circle at right, rgba(232,197,58,0.15) 0%, transparent 60%)'
            }} />
            
            {/* Ambient Background Art styling */}
            <div className="absolute right-12 bottom-0 top-0 w-1/3 opacity-30 pointer-events-none hidden md:block" style={{
              backgroundImage: 'radial-gradient(ellipse at center, rgba(232,197,58,0.08), transparent 70%)'
            }} />

            <div className="relative z-10 max-w-3xl space-y-4">
              <h1 className="font-display text-4xl md:text-5xl font-extrabold text-white">
                Gaming Marketplace
              </h1>
              <p className="text-[14px] md:text-[16px] text-[#8e93a3] max-w-xl leading-relaxed font-semibold">
                Buy, sell and access trusted gaming services through HUXZAIN's secure marketplace.
              </p>

              {/* Banner TrustBadges Strip */}
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-[11px] font-bold text-muted-foreground uppercase tracking-[0.1em]">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-gold" />
                  <span>Secure Escrow</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <BadgeCheck className="size-4 text-gold" />
                  <span>Verified Sellers</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-gold" />
                  <span>Buyer Protection</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShoppingBag className="size-4 text-gold" />
                  <span>Fast & Reliable Delivery</span>
                </div>
              </div>
            </div>
          </div>

          {/* Subcategories Grid */}
          <div className="flex md:grid overflow-x-auto md:overflow-x-visible snap-x md:snap-none md:grid-cols-5 gap-4 pb-4 md:pb-0 scrollbar-none no-scrollbar w-full">
            {gamingPortalCategories.map((c, idx) => {
              const Icon = c.icon;
              return (
                <div
                  key={idx}
                  onClick={() => navigate({ to: "/category/$slug", params: { slug: c.slug } })}
                  className="group bg-[#0a0b0e] border border-white/5 p-5 rounded-2xl hover:border-gold/30 hover:bg-gold/[0.01] transition-all flex flex-col md:flex-row items-center justify-between md:justify-start gap-4 cursor-pointer text-center md:text-left shadow-lg active:scale-[0.98] w-[150px] md:w-full shrink-0 snap-start min-h-[220px] md:min-h-0"
                >
                  <div className="size-11 rounded-xl bg-gold/5 border border-gold/15 flex items-center justify-center text-gold group-hover:bg-gold/10 transition-all shrink-0">
                    <Icon className="size-5.5 text-gold" />
                  </div>
                  
                  {/* Mobile Details Layout */}
                  <div className="flex flex-col justify-between flex-1 md:hidden w-full h-full min-h-0">
                    <div>
                      <h4 className="font-bold text-xs text-white group-hover:text-gold transition-colors leading-snug">
                        {c.title}
                      </h4>
                      <p className="text-[9.5px] text-[#8e93a3] mt-2 font-medium leading-relaxed">
                        {c.desc}
                      </p>
                    </div>
                    <div className="text-gold font-bold self-end mt-2">→</div>
                  </div>

                  {/* Desktop Details Layout */}
                  <div className="hidden md:block min-w-0">
                    <h4 className="font-bold text-sm text-white group-hover:text-gold transition-colors leading-tight">
                      {c.title}
                    </h4>
                    <p className="text-[11px] text-[#8e93a3] mt-1.5 font-medium leading-relaxed">
                      {c.desc} <span className="text-gold font-bold ml-0.5 group-hover:translate-x-1 inline-block transition-transform">→</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trending Marketplace Listings Section */}
          <div className="space-y-6 pt-4 text-left">
            <div className="flex items-center justify-between">
              <h3 className="section-heading font-display font-bold text-lg text-white flex items-center gap-2">
                <TrendingUp className="size-4.5 text-gold" />
                Trending Listings
              </h3>
              <Link 
                to="/search" 
                search={{ category: "gaming-entertainment" }} 
                className="text-xs text-gold font-bold hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="flex md:grid overflow-x-auto md:overflow-x-visible gap-4 pb-4 md:pb-0 md:grid-cols-5 w-full">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="rounded-2xl border border-white/5 bg-surface/40 h-64 animate-pulse w-[180px] md:w-auto shrink-0" />
                ))}
              </div>
            ) : displayListings.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-3 border border-dashed border-white/5 rounded-2xl bg-[#0a0b0d]/30">
                <PackageOpen className="size-10 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No active gaming listings found.</p>
              </div>
            ) : (
              <>
                {/* Mobile: horizontal scrollable listings */}
                <div className="flex md:hidden overflow-x-auto snap-x snap-mandatory gap-3.5 pb-4 scrollbar-none no-scrollbar w-full">
                  {displayListings.slice(0, 4).map((l) => (
                    <div key={l.id} className="w-[180px] shrink-0 snap-start">
                      <ListingCard l={l} />
                    </div>
                  ))}
                </div>
                {/* Desktop: 5 listings grid */}
                <div className="listing-grid hidden md:grid grid-cols-5 gap-4">
                  {displayListings.map((l) => (
                    <ListingCard key={l.id} l={l} />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Trust Badges Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 p-5 rounded-2xl bg-[#0a0b0e] border border-white/5 lg:divide-x divide-white/5 shadow-inner">
            {portalTrustBadges.map((badge, idx) => (
              <div key={idx} className={`flex items-center gap-4 text-left py-2.5 lg:py-0 lg:px-6 ${idx === 0 ? "lg:pl-0" : ""}`}>
                <badge.icon className="size-8 text-gold shrink-0" />
                <div>
                  <div className="font-bold text-xs text-white leading-normal uppercase">{badge.title}</div>
                  <div className="text-[10px] text-muted-foreground mt-1 leading-relaxed font-semibold">{badge.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Become a Seller CTA Banner */}
          <div className="relative rounded-2xl border border-gold/15 bg-gradient-to-r from-[#0c0d10] via-gold/[0.02] to-[#0c0d10] p-6 flex flex-col sm:flex-row items-center justify-between gap-6 overflow-hidden shadow-xl text-left">
            <div className="absolute -left-12 -bottom-12 size-40 bg-gold/5 rounded-full blur-3xl pointer-events-none" />
            <div className="flex items-center gap-4 relative z-10">
              <div className="size-14 rounded-xl flex items-center justify-center bg-gold/10 border border-gold/20 shrink-0 text-gold shadow-md">
                <Trophy className="size-7" />
              </div>
              <div>
                <h4 className="font-display font-bold text-white text-base">Become a Seller on HUXZAIN</h4>
                <p className="text-xs text-[#8e93a3] mt-1 font-medium">Start selling your gaming services and reach thousands of buyers.</p>
              </div>
            </div>
            <button 
              onClick={() => navigate({ to: "/seller/verification" as any })}
              className="px-6 h-11 rounded-xl bg-gold text-[#0a0b0d] font-bold text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-1.5 shrink-0 shadow-lg cursor-pointer"
            >
              Start Selling
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container-page py-10">
        <Breadcrumb paths={breadcrumb} />

        {category && (
          isParentPage ? (
            <div className="relative rounded-[2rem] overflow-hidden min-h-[260px] flex flex-col justify-end border border-white/5 shadow-2xl p-6 md:p-10 bg-[#0c0d10] text-left mb-8">
              <div className="absolute inset-0 bg-gradient-to-r from-[#0c0d10] via-[#0c0d10]/95 to-transparent z-0" />
              <div className="absolute inset-0 bg-radial-gradient z-0 opacity-20" style={{
                backgroundImage: 'radial-gradient(circle at right, rgba(232,197,58,0.15) 0%, transparent 60%)'
              }} />
              
              {/* Right side pedestal H logo artwork mockup */}
              <div className="absolute right-10 bottom-0 top-0 w-1/3 opacity-40 pointer-events-none hidden md:flex items-center justify-center z-10">
                <div className="relative size-40 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border border-gold/10 animate-pulse" />
                  <div className="absolute size-32 rounded-full border border-gold/20" />
                  <div className="absolute size-24 rounded-full bg-gradient-to-t from-gold/20 to-transparent blur-md bottom-2" />
                  <div className="absolute bottom-4 w-28 h-4 bg-gradient-to-r from-gold/30 via-gold/50 to-gold/30 rounded-full border border-gold/40 shadow-[0_0_20px_rgba(255,215,0,0.3)] flex items-center justify-center">
                    <div className="w-20 h-2 bg-[#0c0d10] rounded-full opacity-60" />
                  </div>
                  <div className="font-display font-extrabold text-4xl text-transparent bg-clip-text bg-gradient-to-b from-white via-gold to-gold-dark drop-shadow-[0_0_15px_rgba(255,215,0,0.4)] z-10 select-none pb-4 animate-bounce duration-[3000ms]">
                    H
                  </div>
                </div>
              </div>

              <div className="relative z-10 max-w-2xl space-y-3.5">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center text-gold shadow-md">
                    <Gamepad2 className="size-5.5" />
                  </div>
                  <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white">
                    {category.name}
                  </h1>
                </div>
                <p className="text-xs md:text-sm text-[#8e93a3] max-w-xl leading-relaxed font-semibold">
                  {category.slug === "gaming-accounts"
                    ? "Browse verified gaming account listings across the world's most popular titles."
                    : category.slug === "in-game-currency"
                    ? "Top up your favorite games with in-game currency safely and instantly."
                    : category.slug === "software-tools"
                    ? "Acquire licensed software, utilities, templates & professional development tools."
                    : `Browse verified listings and services under ${category.name}.`}
                </p>

                {/* Trust badges check strip */}
                <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="size-4.5 text-gold" />
                    <span>Escrow Protected</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="size-4.5 text-gold" />
                    <span>Verified Sellers</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="size-4.5 text-gold" />
                    <span>Buyer Protection</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Lock className="size-4.5 text-gold" />
                    <span>Secure Transactions</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <CategoryHeroBanner category={category} staticMeta={staticMeta} />
          )
        )}

        {isParentPage ? (
          <div className="space-y-10">
            {/* Subcategories Selector Grid */}
            <section className="text-left space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-white">
                  {category?.slug === "gaming-accounts" ? "All Games" : `All ${category?.name} Categories`}
                  <span className="text-xs text-muted-foreground font-normal ml-2">
                    ({children.length} total)
                  </span>
                </h3>

                {/* Search Bar inside All Games section on the right side */}
                <div className="relative w-64 hidden md:block">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={subSearchQuery}
                    onChange={(e) => setSubSearchQuery(e.target.value)}
                    placeholder={
                      category?.slug === "gaming-accounts"
                        ? "Search a game..."
                        : category?.slug === "software-tools"
                        ? "Search a software or tool..."
                        : `Search category...`
                    }
                    className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#0a0b0e] border border-white/5 focus:border-gold/30 outline-none text-xs text-white placeholder-muted-foreground/60 transition-colors"
                  />
                </div>
              </div>

              {/* Mobile Search input */}
              <div className="relative w-full md:hidden">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input
                  type="text"
                  value={subSearchQuery}
                  onChange={(e) => setSubSearchQuery(e.target.value)}
                  placeholder={
                    category?.slug === "gaming-accounts"
                      ? "Search a game..."
                      : category?.slug === "software-tools"
                      ? "Search a software or tool..."
                      : `Search category...`
                  }
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#0a0b0e] border border-white/5 focus:border-gold/30 outline-none text-xs text-white placeholder-muted-foreground/60 transition-colors"
                />
              </div>

              {/* Mobile View: 2-column horizontal list cards */}
              <div className="grid grid-cols-2 gap-3 md:hidden">
                {mobileSubcards
                  .filter(c => c.name.toLowerCase().includes(subSearchQuery.toLowerCase()))
                  .map((c) => (
                    <div
                      key={c.id}
                      onClick={() => navigate({ to: "/category/$slug", params: { slug: getUiSlugFromDbSlug(c.slug) } })}
                      className="group flex items-center justify-between p-3.5 rounded-xl border border-white/5 bg-[#0a0b0d] hover:border-gold/30 transition-all cursor-pointer min-h-[64px]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-white group-hover:text-gold transition-colors truncate">
                          {c.name}
                        </div>
                        <div className="text-[9px] text-[#8e93a3] mt-1 font-semibold flex items-center gap-1">
                          <span className="text-gold">•</span>
                          {c.count.toLocaleString()} {c.count === 1 ? "Listing" : "Listings"}
                        </div>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground/60 group-hover:text-gold group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                  ))}
              </div>

              {/* Desktop View: 5-column grid */}
              <div className="hidden md:grid grid-cols-5 gap-3.5">
                {desktopSubcards
                  .filter(c => c.slug === "view-all" || c.name.toLowerCase().includes(subSearchQuery.toLowerCase()))
                  .map((c) => {
                    const isViewAll = c.slug === "view-all";
                    if (isViewAll) {
                      return (
                        <div
                          key={c.id}
                          onClick={() => setShowAllSubs(true)}
                          className="bg-[#0a0b0e]/90 border border-gold/20 p-4 rounded-xl hover:border-gold/40 hover:bg-gold/[0.02] transition-all flex flex-col justify-center items-center text-center min-h-[84px] cursor-pointer shadow-lg active:scale-[0.98] group"
                        >
                          <div className="font-bold text-sm text-gold group-hover:text-gold/90 transition-colors">
                            {c.name}
                          </div>
                          <div className="text-[10px] text-gold/60 mt-1 font-semibold">
                            {c.count}+ {category?.slug === "gaming-accounts" ? "Games" : "Categories"}
                          </div>
                        </div>
                      );
                    }

                    // Centered layout for Gaming Accounts page
                    if (category?.slug === "gaming-accounts") {
                      return (
                        <div
                          key={c.id}
                          onClick={() => navigate({ to: "/category/$slug", params: { slug: getUiSlugFromDbSlug(c.slug) } })}
                          className="bg-[#0a0b0e] border border-white/5 p-4 rounded-xl hover:border-gold/30 hover:bg-gold/[0.01] transition-all flex flex-col justify-center items-center text-center min-h-[84px] cursor-pointer shadow-md active:scale-[0.98] group"
                        >
                          <div className="font-bold text-sm text-white group-hover:text-gold transition-colors truncate w-full px-1">
                            {c.name}
                          </div>
                          <div className="text-[10px] text-[#8e93a3] mt-1 font-medium">
                            {c.count.toLocaleString()} Listings
                          </div>
                        </div>
                      );
                    }

                    // Left-Icon, Right-Chevron list style card layout for other parent categories (e.g. Software & Tools)
                    const IconComponent = getSubcategoryIcon(c.slug);
                    return (
                      <div
                        key={c.id}
                        onClick={() => navigate({ to: "/category/$slug", params: { slug: getUiSlugFromDbSlug(c.slug) } })}
                        className="group bg-[#0a0b0e] border border-white/5 p-4.5 rounded-xl hover:border-gold/30 hover:bg-gold/[0.01] transition-all flex items-center justify-between cursor-pointer text-left shadow-md active:scale-[0.98] w-full min-h-[84px]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="size-10 rounded-lg bg-gold/5 border border-gold/15 flex items-center justify-center text-gold group-hover:bg-gold/10 transition-all shrink-0">
                            <IconComponent className="size-5 text-gold" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-xs text-white group-hover:text-gold transition-colors truncate">
                              {c.name}
                            </h4>
                            <p className="text-[9.5px] text-[#8e93a3] mt-1 font-medium">
                              {c.count.toLocaleString()} Listings
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-3.5 text-muted-foreground/50 group-hover:text-gold group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                    );
                  })}
              </div>

              {/* Mobile Full Width View All Button below grid */}
              {children.length > 10 && (
                <button
                  onClick={() => setShowAllSubs(true)}
                  className="w-full h-11 border border-white/5 bg-[#0a0b0d] hover:bg-white/5 text-gold text-xs font-bold uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer mt-4 md:hidden"
                >
                  <LayoutGrid className="size-4 text-gold animate-pulse" />
                  View All {children.length}+ {category?.slug === "gaming-accounts" ? "Games" : "Categories"}
                </button>
              )}
            </section>

            {/* Trending Listings Section */}
            {listings.length > 0 && (
              <section className="text-left space-y-6 pt-4 section-gap">
                <div className="flex items-center justify-between">
                  <h3 className="section-heading font-display font-bold text-lg text-white flex items-center gap-2">
                    <TrendingUp className="size-4.5 text-gold" />
                    Trending Listings
                  </h3>
                  <button
                    onClick={() => {
                      setChildren([]);
                    }}
                    className="text-xs text-gold font-bold hover:underline bg-transparent border-none cursor-pointer flex items-center gap-1"
                  >
                    View All Listings <ArrowRight className="size-3.5" />
                  </button>
                </div>

                {/* Mobile: horizontal scrollable listings */}
                <div className="flex md:hidden overflow-x-auto snap-x snap-mandatory gap-3.5 pb-4 scrollbar-none no-scrollbar w-full">
                  {listings.slice(0, 4).map((l) => (
                    <div key={l.id} className="w-[180px] shrink-0 snap-start">
                      <ListingCard l={l} />
                    </div>
                  ))}
                </div>

                {/* Desktop: 5 listings grid */}
                <div className="listing-grid hidden md:grid grid-cols-5 gap-4">
                  {listings.slice(0, 5).map((l) => (
                    <ListingCard key={l.id} l={l} />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <section>
            <div className="flex items-center justify-between mb-2 text-left">
              <h2 className="text-lg font-semibold">Listings</h2>
            </div>
            <CategoryFilters categorySlug={filterSlug} onFilterChange={handleFilterChange} />
            
            {loading ? (
              <div className="listing-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-border bg-surface/40 h-64 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredListings.length === 0 ? (
              <CategoryEmptyState category={category} />
            ) : (
              <div className="listing-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredListings.map((l) => (
                  <ListingCard key={l.id} l={l} />
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />

      {/* View All Categories / Games alphabetized modal list */}
      {showAllSubs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-in fade-in duration-200 text-left">
          <div className="bg-surface border border-border/80 w-full max-w-2xl rounded-3xl p-6 relative shadow-2xl flex flex-col gap-4 max-h-[85vh]">
            <button
              onClick={() => setShowAllSubs(false)}
              className="absolute top-4 right-4 size-8 rounded-full hover:bg-surface-elevated text-muted-foreground hover:text-foreground flex items-center justify-center transition-all border-none bg-transparent cursor-pointer"
            >
              <X className="size-4" />
            </button>

            <div>
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <LayoutGrid className="text-gold size-5" />
                Browse All {category?.slug === "gaming-accounts" ? "Games" : "Categories"} ({children.length})
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Click any of the options below to view its specific active listings.
              </p>
            </div>

            {/* Quick Filter in Modal */}
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                type="text"
                value={subSearchQuery}
                onChange={(e) => setSubSearchQuery(e.target.value)}
                placeholder="Type to filter full catalogue..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-surface-elevated border border-border focus:border-gold/50 outline-none text-xs text-white"
              />
            </div>

            {/* Alphabetical list content */}
            <div className="flex-1 overflow-y-auto pr-2 space-y-4 min-h-0 scrollbar-thin">
              {Object.entries(
                filteredChildren.reduce<Record<string, Category[]>>((groups, c) => {
                  const firstLetter = c.name.charAt(0).toUpperCase();
                  if (!groups[firstLetter]) groups[firstLetter] = [];
                  groups[firstLetter].push(c);
                  return groups;
                }, {})
              )
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([letter, groupCats]) => (
                  <div key={letter} className="space-y-1.5">
                    <div className="text-xs font-bold text-gold border-b border-white/5 pb-1 font-mono">
                      {letter}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {groupCats
                        .sort((x, y) => x.name.localeCompare(y.name))
                        .map((c) => {
                          const listCount = getListingCountVal(c);
                          return (
                            <div
                              key={c.id}
                              onClick={() => {
                                setShowAllSubs(false);
                                navigate({ to: "/category/$slug", params: { slug: getUiSlugFromDbSlug(c.slug) } });
                              }}
                              className="p-3.5 min-h-[44px] rounded-xl border border-white/5 bg-[#0a0b0d]/50 hover:bg-surface-elevated hover:border-gold/20 transition-all text-xs font-medium text-white hover:text-gold cursor-pointer truncate flex items-center justify-between"
                            >
                              <span className="truncate">{c.name}</span>
                              <span className="text-[8px] font-mono text-muted-foreground/60 shrink-0 ml-1">
                                ({listCount})
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))}
              
              {filteredChildren.length === 0 && (
                <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                  <PackageOpen className="size-10 text-muted-foreground/40" />
                  <p className="text-xs text-muted-foreground">No matches found for your search query.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

