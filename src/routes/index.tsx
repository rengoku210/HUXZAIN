import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import * as LucideIcons from "lucide-react";
import {
  Search,
  ShieldCheck,
  BadgeCheck,
  Headphones,
  Scale,
  ArrowRight,
  ShoppingCart,
  Shield,
  Truck,
  Lock,
  Users,
  Package,
  FileCheck,
  Crown,
  CreditCard,
  Code,
  PenTool,
  Check,
  Gamepad2,
  Coins,
  GraduationCap,
  Rocket,
  Users2,
  Briefcase,
  Megaphone,
  Store,
  MessageSquare,
  LayoutGrid,
  Flame,
  ChevronDown,
  Server,
  ChevronRight,
  Gift,
  X,
} from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ListingCard } from "@/components/site/ListingCard";
import { useAuth } from "@/lib/auth/auth-context";
import HeroLogo from "@/components/HeroLogo";
import { getSupabase } from "@/lib/supabase-client";
import heroArtwork from "@/assets/hero-artwork.png";
import type { ListingLike } from "@/lib/marketplace/listing-adapter";
import {
  primaryCategories,
  trustFeatures,
  howSteps,
  protectionPillars,
  getUiSlugFromDbSlug,
  getUserAvatar,
  DEFAULT_AVATAR_URL,
} from "@/lib/marketplace-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HUXZAIN — Secure Digital Marketplace for Products & Services" },
      {
        name: "description",
        content:
          "Buy, sell and grow safely with HUXZAIN — the premium digital marketplace for products, services, hosting, design, programming and more. Verified sellers, escrow protection.",
      },
      { property: "og:title", content: "HUXZAIN — Secure Digital Marketplace" },
      {
        property: "og:description",
        content:
          "Premium, moderated marketplace for digital products and services with escrow protection and verified sellers.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { roles } = useAuth();
  const isSeller = roles.includes("seller");
  const navigate = useNavigate();

  const [counts, setCounts] = useState({
    listings: 0,
    users: 0,
    orders: 0,
    categoryCounts: {} as Record<string, number>
  });

  const [activeSearch, setActiveSearch] = useState("");
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    async function fetchStats() {
      const sb = getSupabase();
      if (!sb) return;
      try {
        const [listingsRes, profilesRes, ordersRes, catsRes] = await Promise.all([
          sb.from("listings").select("category_id", { count: "exact" }).eq("status", "active"),
          sb.from("profiles").select("id", { count: "exact" }),
          sb.from("orders").select("id", { count: "exact" }),
          sb.from("categories").select("id, name, slug, parent_id, icon")
        ]);

        const allListings = listingsRes.data ?? [];
        const catMap = (catsRes.data ?? []) as any[];
        setCategories(catMap);
        
        const categoryCounts: Record<string, number> = {};
        primaryCategories.forEach(c => {
          categoryCounts[c.slug] = 0;
        });

        allListings.forEach((item: any) => {
          const cat = catMap.find(c => c.id === item.category_id);
          if (cat) {
            const uiSlug = getUiSlugFromDbSlug(cat.slug);
            categoryCounts[uiSlug] = (categoryCounts[uiSlug] ?? 0) + 1;

            if (cat.parent_id) {
              const parentCat = catMap.find(p => p.id === cat.parent_id);
              if (parentCat) {
                const parentUiSlug = getUiSlugFromDbSlug(parentCat.slug);
                categoryCounts[parentUiSlug] = (categoryCounts[parentUiSlug] ?? 0) + 1;
              }
            }
          }
        });

        setCounts({
          listings: listingsRes.count ?? 0,
          users: profilesRes.count ?? 0,
          orders: ordersRes.count ?? 0,
          categoryCounts
        });
      } catch (e) {
        console.error("Error fetching homepage live stats:", e);
      }
    }

    void fetchStats();
  }, []);

  const primaryCats = categories.length > 0
    ? categories.filter(c => c.parent_id === null)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#060709]">
      <Header transparent={true} />
      <main className="flex-1">
        <Hero counts={counts} onSearch={(q) => setActiveSearch(q)} primaryCats={primaryCats} />
        <PopularCategories counts={counts} categories={categories} primaryCats={primaryCats} />
        <FeaturedSection activeSearch={activeSearch} onClearSearch={() => setActiveSearch("")} />
        {!activeSearch && <TrendingListings />}
        {!activeSearch && <TopRatedSellers />}
        {!activeSearch && <PromotionBanners />}
        <HowItWorks />
        <ReadyCTA />
        {!activeSearch && <CommunitySection />}
      </main>
      <Footer />
    </div>
  );
}

function Hero({ counts, onSearch, primaryCats }: { counts: any; onSearch: (q: string) => void; primaryCats: any[] }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({
      to: "/search",
      search: {
        q: searchQuery || undefined,
        category: selectedCategory === "all" ? undefined : selectedCategory,
      },
    });
  };

  const trustFeatures = [
    {
      icon: ShieldCheck,
      title: "Secure Escrow",
      desc: "Funds held safely until successful delivery.",
    },
    {
      icon: BadgeCheck,
      title: "Verified Sellers",
      desc: "Every seller is verified for your confidence.",
    },
    {
      icon: Shield,
      title: "Buyer Protection",
      desc: "Your purchase is protected with our policy.",
    },
    {
      icon: Headphones,
      title: "24/7 Support",
      desc: "We're here anytime you need us.",
    },
    {
      icon: Scale,
      title: "Fair Dispute",
      desc: "Transparent resolution for both buyers and sellers.",
    },
    {
      icon: Package,
      title: "Secure Delivery",
      desc: "Timely and reliable delivery, always.",
    },
    {
      icon: FileCheck,
      title: "Delivery Records",
      desc: "Complete delivery tracking and history.",
    },
  ];

  // Mobile-specific trust cards matching the design mockup
  const mobileTrustCards = [
    {
      icon: Shield,
      title: "Protected Transactions",
      desc: "Funds stay protected until delivery conditions are met.",
    },
    {
      icon: BadgeCheck,
      title: "Verified Sellers",
      desc: "Identity-verified sellers for greater buyer confidence.",
    },
    {
      icon: Scale,
      title: "Fair Dispute Resolution",
      desc: "Evidence-based moderation for fair and transparent outcomes.",
    },
    {
      icon: Package,
      title: "Secure Delivery Records",
      desc: "Every delivery is monitored and recorded for your complete security.",
    },
  ];

  return (
    <>
      <section
        className="relative overflow-hidden w-full flex flex-col justify-center min-h-[380px] sm:min-h-[620px] md:min-h-[780px] bg-black bg-no-repeat bg-cover bg-[position:right_-180px_center] md:bg-[position:center_right]"
        style={{
          backgroundImage: `url('${heroArtwork}')`,
        }}
      >
        {/* Mobile Dark Overlay: Stronger 80% solid fade for max readability */}
        <div
          className="absolute inset-0 z-0 pointer-events-none block md:hidden bg-[#050505]/80"
        />

        {/* Desktop Dark Overlay */}
        <div
          className="absolute inset-0 z-0 pointer-events-none hidden md:block"
          style={{
            background: "linear-gradient(90deg, rgba(5,5,5,0.92) 0%, rgba(5,5,5,0.75) 35%, rgba(5,5,5,0.35) 60%, rgba(5,5,5,0.10) 100%)",
          }}
        />

        {/* Ambient particles / stars field */}
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none z-0"
          style={{
            backgroundImage:
              `radial-gradient(1.2px 1.2px at 12% 14%, rgba(212,175,55,0.22) 0%, transparent 100%),
               radial-gradient(1.4px 1.4px at 28% 38%, rgba(255,255,255,0.15) 0%, transparent 100%),
               radial-gradient(1.6px 1.6px at 48% 22%, rgba(212,175,55,0.18) 0%, transparent 100%),
               radial-gradient(1.2px 1.2px at 62% 48%, rgba(255,255,255,0.1) 0%, transparent 100%),
               radial-gradient(2px 2px at 82% 18%, rgba(212,175,55,0.25) 0%, transparent 100%),
               radial-gradient(1.2px 1.2px at 92% 52%, rgba(255,255,255,0.12) 0%, transparent 100%),
               radial-gradient(1.6px 1.6px at 17% 72%, rgba(212,175,55,0.15) 0%, transparent 100%),
               radial-gradient(1.4px 1.4px at 40% 88%, rgba(255,255,255,0.1) 0%, transparent 100%),
               radial-gradient(1.2px 1.2px at 72% 78%, rgba(212,175,55,0.2) 0%, transparent 100%),
               radial-gradient(1.6px 1.6px at 90% 82%, rgba(255,255,255,0.12) 0%, transparent 100%)`,
          }}
        />

        {/* Hero Content Container */}
        <div className="container-page relative z-10 pt-20 sm:pt-28 lg:pt-36 pb-8 sm:pb-12 flex flex-col justify-center">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center w-full">
            
            {/* Left Side: Floating Text Content */}
            <div className="space-y-6 text-left max-w-[580px] lg:max-w-none">
              {/* WELCOME TO HUXZAIN Label */}
              <div className="inline-flex items-center">
                <span className="font-display text-[10px] md:text-[11px] font-bold uppercase tracking-[0.24em] text-gold">
                  WELCOME TO HUXZAIN
                </span>
              </div>

              {/* Headline */}
              <div className="space-y-1.5 md:space-y-2">
                <h1
                  className="font-display font-extrabold tracking-tight leading-[1.08] text-white"
                  style={{ fontSize: "clamp(1.8rem, 5.5vw, 4.2rem)" }}
                >
                  India's Modern
                </h1>
                <h1
                  className="font-display font-extrabold tracking-tight leading-[1.08]"
                  style={{
                    fontSize: "clamp(1.8rem, 5.5vw, 4.2rem)",
                    background: "linear-gradient(135deg, #ffd700 0%, #e8c53a 50%, #b8860b 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  Digital Marketplace
                </h1>
              </div>

              {/* Description */}
              <p className="text-[#8e93a3] text-[13px] md:text-[16px] leading-relaxed max-w-[520px] font-medium mt-3">
                Your one-stop destination for digital products, services and opportunities, designed to deliver a secure, seamless and premium marketplace experience.
              </p>
            </div>

            {/* Right Side: Empty spacer so background wallpaper remains visible */}
            <div className="hidden lg:block h-[420px] pointer-events-none select-none z-0" />
            
          </div>
        </div>
      </section>

      {/* Mobile Trust Cards - matching mockup design */}
      <div className="w-full bg-[#050505] py-5 border-b border-white/[0.02] z-10 relative md:hidden">
        <div className="container-page">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-2xl border border-gold/15 bg-[#0c0d10]/60 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.45)] w-full">
            {mobileTrustCards.map((card, idx) => {
              const CardIcon = card.icon;
              return (
                <div key={idx} className="flex flex-col items-center text-center py-3 px-1">
                  <div className="size-10 rounded-xl flex items-center justify-center bg-gold/10 border border-gold/25 mb-2.5">
                    <CardIcon className="size-5 text-gold" />
                  </div>
                  <div className="font-bold text-[9px] text-white leading-tight mb-1.5">
                    {card.title}
                  </div>
                  <div className="w-5 h-px bg-gold/30 mb-1.5" />
                  <div className="text-[8px] text-[#6b7080] leading-snug font-medium">
                    {card.desc}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop Benefits/Feature Strip with Flowing Gold Border */}
      <div className="w-full bg-[#050505] py-6 border-b border-white/[0.02] z-10 relative hidden md:block">
        <div className="container-page">
          <div
            className="grid grid-cols-7 divide-x divide-white/10 p-5 rounded-2xl trust-panel-flow w-full"
          >
            {trustFeatures.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={idx} className={`flex items-start gap-2 py-1 px-1.5 ${idx > 0 ? "pl-3.5" : "pl-1"} pr-1`}>
                  <Icon className="size-5 text-gold shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-bold text-[10px] text-gold tracking-wide leading-tight truncate">
                      {item.title}
                    </div>
                    <div className="text-[8.5px] text-[#5c6170] mt-0.5 leading-snug font-medium">
                      {item.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

function PromotionBanners() {
  return (
    <section className="container-page py-12 section-gap">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
        
        {/* GAME BUDDIES CARD */}
        <div 
          className="promo-card relative overflow-hidden rounded-3xl border border-purple-500/10 bg-gradient-to-br from-[#12081c] via-[#09040e] to-black p-5 sm:p-8 md:p-10 flex flex-col justify-between min-h-[360px] shadow-[0_0_30px_rgba(157,78,221,0.05)] hover:border-purple-500/25 hover:shadow-[0_0_40px_rgba(157,78,221,0.1)] transition-all duration-500 group"
          style={{
            backgroundImage: "linear-gradient(to right, rgba(9, 4, 14, 0.96) 35%, rgba(9, 4, 14, 0) 80%), url('/images/category-banners/Game Buddy.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "35% center",
            backgroundRepeat: "no-repeat"
          }}
        >
          {/* Neon Pink Ambient Glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-[#ff007f]/10 blur-[80px] rounded-full pointer-events-none group-hover:bg-[#ff007f]/15 transition-all duration-500" />
          
          <div className="relative z-10 max-w-[280px] sm:max-w-[360px] space-y-4">
            <div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-[#ff007f]/15 text-[#ff007f] border border-[#ff007f]/30 uppercase tracking-widest mb-3">
                Partner Up
              </span>
              <h3 className="font-display text-3xl font-extrabold text-white tracking-wide uppercase">
                Game Buddies
              </h3>
              <p className="text-xs text-purple-200/80 mt-1 font-medium leading-relaxed">
                Partner up. Play together. Win together.
              </p>
            </div>

            <ul className="hidden sm:block space-y-2.5 pt-2">
              {[
                "Find verified gamers & teammates",
                "Duo, Squad or Clan - your choice",
                "Play anytime, anywhere",
                "Build friendships & rank up"
              ].map((bullet, idx) => (
                <li key={idx} className="flex items-center gap-2.5 text-xs text-muted-foreground">
                  <span className="size-4 rounded-full bg-[#ff007f]/10 border border-[#ff007f]/30 flex items-center justify-center shrink-0">
                    <Check className="size-2.5 text-[#ff007f]" />
                  </span>
                  <span className="text-foreground/90 font-medium">{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 mt-8 flex items-center gap-4 flex-wrap">
            <Link
              to="/game-buddies"
              className="h-11 px-6 rounded-xl bg-[#ff007f] hover:bg-[#ff007f]/90 text-white text-xs font-bold hover:brightness-110 active:scale-95 transition-all shadow-[0_4px_20px_rgba(255,0,127,0.35)] inline-flex items-center justify-center gap-1.5"
            >
              Find Game Buddies <ArrowRight className="size-3.5" />
            </Link>

            <div className="flex items-center gap-3">
              <div className="flex -space-x-2.5 overflow-hidden">
                {[
                  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=50&h=50&fit=crop",
                  "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=50&h=50&fit=crop",
                  "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=50&h=50&fit=crop"
                ].map((img, i) => (
                  <img
                    key={i}
                    className="inline-block size-7 rounded-full ring-2 ring-[#09040e] object-cover"
                    src={img}
                    alt="avatar"
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold text-white/90">Verified Gaming Community</span>
            </div>
          </div>
        </div>

        {/* COACH & EARN CARD */}
        <div 
          className="promo-card relative overflow-hidden rounded-3xl border border-gold/10 bg-gradient-to-br from-[#1c1408] via-[#0e0a04] to-black p-5 sm:p-8 md:p-10 flex flex-col justify-between min-h-[360px] shadow-[0_0_30px_rgba(212,160,23,0.05)] hover:border-gold/25 hover:shadow-[0_0_40px_rgba(212,160,23,0.1)] transition-all duration-500 group"
          style={{
            backgroundImage: "linear-gradient(to right, rgba(14, 10, 4, 0.96) 35%, rgba(14, 10, 4, 0) 80%), url('/images/category-banners/Coach.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat"
          }}
        >
          {/* Amber Ambient Glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-gold/10 blur-[80px] rounded-full pointer-events-none group-hover:bg-gold/15 transition-all duration-500" />
          
          <div className="relative z-10 max-w-[280px] sm:max-w-[360px] space-y-4">
            <div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-gold/15 text-gold border border-gold/30 uppercase tracking-widest mb-3">
                Share Your Skills
              </span>
              <h3 className="font-display text-3xl font-extrabold text-white tracking-wide uppercase">
                Coach & Earn
              </h3>
              <p className="text-xs text-amber-200/80 mt-1 font-medium leading-relaxed">
                Share your skills. Inspire. Earn.
              </p>
            </div>

            <ul className="hidden sm:block space-y-2.5 pt-2">
              {[
                "1-on-1 Coaching Sessions",
                "Help players improve & rank up",
                "Flexible schedule",
                "Earn securely. Get paid for your skills"
              ].map((bullet, idx) => (
                <li key={idx} className="flex items-center gap-2.5 text-xs text-muted-foreground">
                  <span className="size-4 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center shrink-0">
                    <Check className="size-2.5 text-gold" />
                  </span>
                  <span className="text-foreground/90 font-medium">{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 mt-8 flex items-center gap-4 flex-wrap">
            <Link
              to="/become-coach"
              className="h-11 px-6 rounded-xl bg-gold text-primary-foreground text-xs font-bold hover:brightness-115 active:scale-95 transition-all shadow-[0_4px_20px_rgba(212,160,23,0.35)] inline-flex items-center justify-center gap-1.5"
            >
              Become a Coach <ArrowRight className="size-3.5" />
            </Link>

            <div className="flex items-center gap-3">
              <div className="flex -space-x-2.5 overflow-hidden">
                {[
                  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=50&h=50&fit=crop",
                  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=50&h=50&fit=crop",
                  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=50&h=50&fit=crop"
                ].map((img, i) => (
                  <img
                    key={i}
                    className="inline-block size-7 rounded-full ring-2 ring-[#0e0a04] object-cover"
                    src={img}
                    alt="avatar"
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold text-gold">500+ Verified Coaches</span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}

function PopularCategories({ counts, categories, primaryCats }: { counts: any; categories: any[]; primaryCats: any[] }) {
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const mobileFeaturedCats = [
    {
      title: "Professional Services",
      tag: "FREELANCE",
      desc: "Design, development, marketing, editing & more professional services.",
      slug: "freelance-services",
      icon: Briefcase,
      borderClass: "border-[#e9c46a]/20 hover:border-[#e9c46a]/40",
      glowClass: "shadow-[0_0_20px_rgba(233,196,106,0.05)]",
      iconBg: "bg-[#e9c46a]/10 text-[#e9c46a]",
      glowColor: "group-hover:bg-[#e9c46a]/15",
      linkText: "Explore Now",
      arrowColor: "text-[#e9c46a]"
    },
    {
      title: "Digital Products",
      tag: "",
      desc: "Templates, digital assets, presets, e-books, tools & more digital products.",
      slug: "digital-marketplace",
      icon: Package,
      borderClass: "border-[#9d4edd]/20 hover:border-[#9d4edd]/40",
      glowClass: "shadow-[0_0_20px_rgba(157,78,221,0.05)]",
      iconBg: "bg-[#9d4edd]/10 text-[#9d4edd]",
      glowColor: "group-hover:bg-[#9d4edd]/15",
      linkText: "Explore Now",
      arrowColor: "text-[#9d4edd]"
    },
    {
      title: "Gaming Marketplace",
      tag: "",
      desc: "Accounts, in-game credits, boosting services & more gaming items.",
      slug: "gaming-entertainment",
      icon: Gamepad2,
      borderClass: "border-[#00b4d8]/20 hover:border-[#00b4d8]/40",
      glowClass: "shadow-[0_0_20px_rgba(0,180,216,0.05)]",
      iconBg: "bg-[#00b4d8]/10 text-[#00b4d8]",
      glowColor: "group-hover:bg-[#00b4d8]/15",
      linkText: "Explore Now",
      arrowColor: "text-[#00b4d8]"
    },
    {
      title: "Gift Cards",
      tag: "",
      desc: "Digital gift cards for multiple platforms, games, apps & more.",
      slug: "gift-cards",
      icon: Gift,
      borderClass: "border-[#06d6a0]/20 hover:border-[#06d6a0]/40",
      glowClass: "shadow-[0_0_20px_rgba(6,214,160,0.05)]",
      iconBg: "bg-[#06d6a0]/10 text-[#06d6a0]",
      glowColor: "group-hover:bg-[#06d6a0]/15",
      linkText: "Explore Now",
      arrowColor: "text-[#06d6a0]"
    }
  ];

  const mobileMoreCats = [
    {
      title: "In-Game Credits",
      slug: "in-game-currency",
      icon: Coins,
      color: "text-[#ffb703]"
    },
    {
      title: "Software & Tools",
      slug: "software-tools",
      icon: Code,
      color: "text-[#06d6a0]"
    },
    {
      title: "Subscriptions",
      slug: "subscriptions",
      icon: Crown,
      color: "text-[#f77f00]"
    },
    {
      title: "Hosting & Web Services",
      slug: "hosting",
      icon: Server,
      color: "text-[#4ea8de]"
    },
    {
      title: "Business Services",
      slug: "business",
      icon: Briefcase,
      color: "text-[#e9c46a]"
    },
    {
      title: "Advertising & Promotion",
      slug: "advertising-services",
      icon: Megaphone,
      color: "text-[#ff9f1c]"
    }
  ];
  function getCategoryDesign(slug: string, index: number) {
    const designs: Record<string, { color: string; glow: string; border: string; bgHover: string; subtitle: string; icon: any }> = {
      "gaming-entertainment": {
        color: "text-[#00b4d8]",
        glow: "shadow-[0_0_15px_rgba(0,180,216,0.06)] hover:shadow-[0_0_25px_rgba(0,180,216,0.22)]",
        border: "border-border/80 hover:border-[#00b4d8]/50",
        bgHover: "hover:bg-[#00b4d8]/5",
        subtitle: "Gaming Marketplace",
        icon: Gamepad2,
      },
      "gaming-accounts": {
        color: "text-[#9d4edd]",
        glow: "shadow-[0_0_15px_rgba(157,78,221,0.06)] hover:shadow-[0_0_25px_rgba(157,78,221,0.22)]",
        border: "border-border/80 hover:border-[#9d4edd]/50",
        bgHover: "hover:bg-[#9d4edd]/5",
        subtitle: "Accounts & Profiles",
        icon: Gamepad2,
      },
      "in-game-currency": {
        color: "text-[#ffb703]",
        glow: "shadow-[0_0_15px_rgba(255,183,3,0.06)] hover:shadow-[0_0_25px_rgba(255,183,3,0.22)]",
        border: "border-border/80 hover:border-[#ffb703]/50",
        bgHover: "hover:bg-[#ffb703]/5",
        subtitle: "Top-up & Currency",
        icon: Coins,
      },
      "gift-cards": {
        color: "text-[#4ea8de]",
        glow: "shadow-[0_0_15px_rgba(78,168,222,0.06)] hover:shadow-[0_0_25px_rgba(78,168,222,0.22)]",
        border: "border-border/80 hover:border-[#4ea8de]/50",
        bgHover: "hover:bg-[#4ea8de]/5",
        subtitle: "Redeem & Save",
        icon: CreditCard,
      },
      "software-tools": {
        color: "text-[#06d6a0]",
        glow: "shadow-[0_0_15px_rgba(6,214,160,0.06)] hover:shadow-[0_0_25px_rgba(6,214,160,0.22)]",
        border: "border-border/80 hover:border-[#06d6a0]/50",
        bgHover: "hover:bg-[#06d6a0]/5",
        subtitle: "Tools & Applications",
        icon: Code,
      },
      "subscriptions": {
        color: "text-[#f77f00]",
        glow: "shadow-[0_0_15px_rgba(247,127,0,0.06)] hover:shadow-[0_0_25px_rgba(247,127,0,0.22)]",
        border: "border-border/80 hover:border-[#f77f00]/50",
        bgHover: "hover:bg-[#f77f00]/5",
        subtitle: "Premium Access",
        icon: Crown,
      },
      "coaching-services": {
        color: "text-[#2a9d8f]",
        glow: "shadow-[0_0_15px_rgba(42,157,143,0.06)] hover:shadow-[0_0_25px_rgba(42,157,143,0.22)]",
        border: "border-border/80 hover:border-[#2a9d8f]/50",
        bgHover: "hover:bg-[#2a9d8f]/5",
        subtitle: "Learn & Improve",
        icon: GraduationCap,
      },
      "boosting-services": {
        color: "text-[#00b4d8]",
        glow: "shadow-[0_0_15px_rgba(0,180,216,0.06)] hover:shadow-[0_0_25px_rgba(0,180,216,0.22)]",
        border: "border-border/80 hover:border-[#00b4d8]/50",
        bgHover: "hover:bg-[#00b4d8]/5",
        subtitle: "Rank Up Fast",
        icon: Rocket,
      },
      "game-buddies": {
        color: "text-[#ff007f]",
        glow: "shadow-[0_0_15px_rgba(255,0,127,0.06)] hover:shadow-[0_0_25px_rgba(255,0,127,0.22)]",
        border: "border-border/80 hover:border-[#ff007f]/50",
        bgHover: "hover:bg-[#ff007f]/5",
        subtitle: "Play Together",
        icon: Users2,
      },
      "freelance-services": {
        color: "text-[#48cae4]",
        glow: "shadow-[0_0_15px_rgba(72,202,228,0.06)] hover:shadow-[0_0_25px_rgba(72,202,228,0.22)]",
        border: "border-border/80 hover:border-[#48cae4]/50",
        bgHover: "hover:bg-[#48cae4]/5",
        subtitle: "Hire Experts",
        icon: Briefcase,
      },
      "editing-design": {
        color: "text-[#ff9f1c]",
        glow: "shadow-[0_0_15px_rgba(255,159,28,0.06)] hover:shadow-[0_0_25px_rgba(255,159,28,0.22)]",
        border: "border-border/80 hover:border-[#ff9f1c]/50",
        bgHover: "hover:bg-[#ff9f1c]/5",
        subtitle: "Creative Services",
        icon: PenTool,
      },
      "advertising-services": {
        color: "text-[#e9c46a]",
        glow: "shadow-[0_0_15px_rgba(233,196,106,0.06)] hover:shadow-[0_0_25px_rgba(233,196,106,0.22)]",
        border: "border-border/80 hover:border-[#e9c46a]/50",
        bgHover: "hover:bg-[#e9c46a]/5",
        subtitle: "Promote & Grow",
        icon: Megaphone,
      },
      "digital-marketplace": {
        color: "text-[#e76f51]",
        glow: "shadow-[0_0_15px_rgba(231,111,81,0.06)] hover:shadow-[0_0_25px_rgba(231,111,81,0.22)]",
        border: "border-border/80 hover:border-[#e76f51]/50",
        bgHover: "hover:bg-[#e76f51]/5",
        subtitle: "All Digital Listings",
        icon: Store,
      },
    };

    const defaultColors = [
      { color: "text-[#9d4edd]", glow: "shadow-[0_0_15px_rgba(157,78,221,0.06)] hover:shadow-[0_0_25px_rgba(157,78,221,0.22)]", border: "border-border/80 hover:border-[#9d4edd]/50", bgHover: "hover:bg-[#9d4edd]/5" },
      { color: "text-[#ffb703]", glow: "shadow-[0_0_15px_rgba(255,183,3,0.06)] hover:shadow-[0_0_25px_rgba(255,183,3,0.22)]", border: "border-border/80 hover:border-[#ffb703]/50", bgHover: "hover:bg-[#ffb703]/5" },
      { color: "text-[#4ea8de]", glow: "shadow-[0_0_15px_rgba(78,168,222,0.06)] hover:shadow-[0_0_25px_rgba(78,168,222,0.22)]", border: "border-border/80 hover:border-[#4ea8de]/50", bgHover: "hover:bg-[#4ea8de]/5" },
      { color: "text-[#06d6a0]", glow: "shadow-[0_0_15px_rgba(6,214,160,0.06)] hover:shadow-[0_0_25px_rgba(6,214,160,0.22)]", border: "border-border/80 hover:border-[#06d6a0]/50", bgHover: "hover:bg-[#06d6a0]/5" },
      { color: "text-[#f77f00]", glow: "shadow-[0_0_15px_rgba(247,127,0,0.06)] hover:shadow-[0_0_25px_rgba(247,127,0,0.22)]", border: "border-border/80 hover:border-[#f77f00]/50", bgHover: "hover:bg-[#f77f00]/5" },
      { color: "text-[#2a9d8f]", glow: "shadow-[0_0_15px_rgba(42,157,143,0.06)] hover:shadow-[0_0_25px_rgba(42,157,143,0.22)]", border: "border-border/80 hover:border-[#2a9d8f]/50", bgHover: "hover:bg-[#2a9d8f]/5" },
      { color: "text-[#00b4d8]", glow: "shadow-[0_0_15px_rgba(0,180,216,0.06)] hover:shadow-[0_0_25px_rgba(0,180,216,0.22)]", border: "border-border/80 hover:border-[#00b4d8]/50", bgHover: "hover:bg-[#00b4d8]/5" },
      { color: "text-[#ff007f]", glow: "shadow-[0_0_15px_rgba(255,0,127,0.06)] hover:shadow-[0_0_25px_rgba(255,0,127,0.22)]", border: "border-border/80 hover:border-[#ff007f]/50", bgHover: "hover:bg-[#ff007f]/5" },
    ];

    const uiSlug = getUiSlugFromDbSlug(slug);
    const matched = designs[uiSlug];
    if (matched) return matched;

    const colorSet = defaultColors[index % defaultColors.length];
    return {
      ...colorSet,
      subtitle: "Digital Marketplace",
      icon: LucideIcons.Layers,
    };
  }

  const customCategories = [
    {
      slug: "gaming-accounts",
      title: "Gaming Marketplace",
      subtitle: "Accounts & Profiles",
      icon: Gamepad2,
      color: "text-[#9d4edd]",
      glow: "shadow-[0_0_15px_rgba(157,78,221,0.06)] hover:shadow-[0_0_25px_rgba(157,78,221,0.22)]",
      border: "border-border/80 hover:border-[#9d4edd]/50",
      bgHover: "hover:bg-[#9d4edd]/5",
    },
    {
      slug: "in-game-currency",
      title: "In-Game Currency",
      subtitle: "Top-up & Currency",
      icon: Coins,
      color: "text-[#ffb703]",
      glow: "shadow-[0_0_15px_rgba(255,183,3,0.06)] hover:shadow-[0_0_25px_rgba(255,183,3,0.22)]",
      border: "border-border/80 hover:border-[#ffb703]/50",
      bgHover: "hover:bg-[#ffb703]/5",
    },
    {
      slug: "gift-cards",
      title: "Gift Cards",
      subtitle: "Redeem & Save",
      icon: CreditCard,
      color: "text-[#4ea8de]",
      glow: "shadow-[0_0_15px_rgba(78,168,222,0.06)] hover:shadow-[0_0_25px_rgba(78,168,222,0.22)]",
      border: "border-border/80 hover:border-[#4ea8de]/50",
      bgHover: "hover:bg-[#4ea8de]/5",
    },
    {
      slug: "software-tools",
      title: "Software & Tools",
      subtitle: "Tools & Applications",
      icon: Code,
      color: "text-[#06d6a0]",
      glow: "shadow-[0_0_15px_rgba(6,214,160,0.06)] hover:shadow-[0_0_25px_rgba(6,214,160,0.22)]",
      border: "border-border/80 hover:border-[#06d6a0]/50",
      bgHover: "hover:bg-[#06d6a0]/5",
    },
    {
      slug: "subscriptions",
      title: "Subscriptions",
      subtitle: "Premium Access",
      icon: Crown,
      color: "text-[#f77f00]",
      glow: "shadow-[0_0_15px_rgba(247,127,0,0.06)] hover:shadow-[0_0_25px_rgba(247,127,0,0.22)]",
      border: "border-border/80 hover:border-[#f77f00]/50",
      bgHover: "hover:bg-[#f77f00]/5",
    },
    {
      slug: "coaching-services",
      title: "Coaching Services",
      subtitle: "Learn & Improve",
      icon: GraduationCap,
      color: "text-[#2a9d8f]",
      glow: "shadow-[0_0_15px_rgba(42,157,143,0.06)] hover:shadow-[0_0_25px_rgba(42,157,143,0.22)]",
      border: "border-border/80 hover:border-[#2a9d8f]/50",
      bgHover: "hover:bg-[#2a9d8f]/5",
    },
    {
      slug: "boosting-services",
      title: "Boosting Services",
      subtitle: "Rank Up Fast",
      icon: Rocket,
      color: "text-[#00b4d8]",
      glow: "shadow-[0_0_15px_rgba(0,180,216,0.06)] hover:shadow-[0_0_25px_rgba(0,180,216,0.22)]",
      border: "border-border/80 hover:border-[#00b4d8]/50",
      bgHover: "hover:bg-[#00b4d8]/5",
    },
    {
      slug: "game-buddies",
      title: "Game Buddies",
      subtitle: "Play Together",
      icon: Users2,
      color: "text-[#ff007f]",
      glow: "shadow-[0_0_15px_rgba(255,0,127,0.06)] hover:shadow-[0_0_25px_rgba(255,0,127,0.22)]",
      border: "border-border/80 hover:border-[#ff007f]/50",
      bgHover: "hover:bg-[#ff007f]/5",
    },
    {
      slug: "freelance-services",
      title: "Freelance Services",
      subtitle: "Hire Experts",
      icon: Briefcase,
      color: "text-[#48cae4]",
      glow: "shadow-[0_0_15px_rgba(72,202,228,0.06)] hover:shadow-[0_0_25px_rgba(72,202,228,0.22)]",
      border: "border-border/80 hover:border-[#48cae4]/50",
      bgHover: "hover:bg-[#48cae4]/5",
    },
    {
      slug: "editing-design",
      title: "Editing & Design",
      subtitle: "Creative Services",
      icon: PenTool,
      color: "text-[#ff9f1c]",
      glow: "shadow-[0_0_15px_rgba(255,159,28,0.06)] hover:shadow-[0_0_25px_rgba(255,159,28,0.22)]",
      border: "border-border/80 hover:border-[#ff9f1c]/50",
      bgHover: "hover:bg-[#ff9f1c]/5",
    },
    {
      slug: "advertising-services",
      title: "Advertising Services",
      subtitle: "Promote & Grow",
      icon: Megaphone,
      color: "text-[#e9c46a]",
      glow: "shadow-[0_0_15px_rgba(233,196,106,0.06)] hover:shadow-[0_0_25px_rgba(233,196,106,0.22)]",
      border: "border-border/80 hover:border-[#e9c46a]/50",
      bgHover: "hover:bg-[#e9c46a]/5",
    },
    {
      slug: "digital-marketplace",
      title: "Digital Marketplace",
      subtitle: "All Digital Listings",
      icon: Store,
      color: "text-[#e76f51]",
      glow: "shadow-[0_0_15px_rgba(231,111,81,0.06)] hover:shadow-[0_0_25px_rgba(231,111,81,0.22)]",
      border: "border-border/80 hover:border-[#e76f51]/50",
      bgHover: "hover:bg-[#e76f51]/5",
    },
  ];

  const displayCats = primaryCats && primaryCats.length > 0
    ? primaryCats.map((c, idx) => {
        const design = getCategoryDesign(c.slug, idx);
        const IconComponent = (c.icon && (LucideIcons as any)[c.icon]) || design.icon || LucideIcons.Package;
        return {
          id: c.id,
          name: c.name,
          slug: c.slug,
          subtitle: design.subtitle,
          color: design.color,
          glow: design.glow,
          border: design.border,
          bgHover: design.bgHover,
          icon: IconComponent
        };
      })
    : customCategories;

  return (
    <section className="container-page py-12">
      {/* Desktop Header */}
      <div className="hidden md:flex items-end justify-between mb-8">
        <div>
          <h2 className="font-display text-3xl font-bold text-foreground">Explore Our Categories</h2>
        </div>
        <Link to="/categories" className="text-sm font-bold text-gold inline-flex items-center gap-1.5 hover:underline">
          View All Categories <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* Mobile Header */}
      <div className="flex flex-col items-center text-center mb-8 md:hidden">
        <h2 className="font-display text-2xl font-bold text-white">
          Explore Our <span className="text-gold">Categories</span>
        </h2>
        <p className="text-[11px] text-[#8e93a3] mt-2 max-w-[320px] leading-relaxed font-semibold">
          Everything you need from digital products to professional services, all in one secure marketplace.
        </p>
      </div>

      {/* Mobile Grid Layout (2x2 Featured + 2x3 More Categories) */}
      <div className="block md:hidden w-full">
        {/* Featured 4 Grid */}
        <div className="grid grid-cols-2 gap-4">
          {mobileFeaturedCats.map((c, idx) => {
            const Icon = c.icon;
            return (
              <Link
                key={idx}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className={`group relative overflow-hidden rounded-2xl border ${c.borderClass} bg-[#0c0d10] p-4 flex flex-col justify-between min-h-[190px] ${c.glowClass} transition-all duration-300 active:scale-[0.98] text-left`}
              >
                <div className="space-y-2 relative z-10">
                  <div className={`size-9 rounded-xl flex items-center justify-center ${c.iconBg} border border-white/5`}>
                    <Icon className="size-4.5" />
                  </div>
                  <div>
                    <h4 className="font-display text-xs md:text-sm font-bold text-white leading-tight">
                      {c.title}
                    </h4>
                    {c.tag && (
                      <span className="inline-block text-[8px] font-bold text-gold border border-gold/30 bg-gold/5 px-1.5 py-0.5 rounded mt-1 uppercase tracking-wider">
                        {c.tag}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#8e93a3] leading-relaxed font-medium">
                    {c.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider mt-3 relative z-10">
                  <span className={c.arrowColor}>{c.linkText}</span>
                  <ArrowRight className={`size-3 ${c.arrowColor} transition-transform group-hover:translate-x-1`} />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Divider */}
        <div className="flex items-center justify-center gap-3 my-7">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/25" />
          <span className="text-[9px] font-bold text-gold uppercase tracking-[0.24em] flex items-center gap-1 shrink-0">
            <span className="size-1 rounded-full bg-gold" />
            More Categories
            <span className="size-1 rounded-full bg-gold" />
          </span>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/25" />
        </div>

        {/* More Categories Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {mobileMoreCats.map((c, idx) => {
            const Icon = c.icon;
            return (
              <Link
                key={idx}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className="flex items-center justify-between p-3 rounded-xl border border-white/5 bg-[#0b0c0f] hover:border-gold/20 active:scale-[0.98] transition-all text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className={`size-4 shrink-0 ${c.color}`} />
                  <span className="text-[10.5px] font-bold text-white truncate leading-none font-semibold">
                    {c.title}
                  </span>
                </div>
                <ChevronRight className="size-3.5 text-[#5c6170] shrink-0" />
              </Link>
            );
          })}
        </div>

        {/* Explore All Button */}
        <Link
          to="/categories"
          className="w-full h-11 flex items-center justify-center gap-2 rounded-xl border border-gold/30 bg-[#0c0d10]/40 text-gold text-[10.5px] font-bold uppercase tracking-wider hover:bg-gold/5 active:scale-[0.98] transition-all mt-5"
        >
          <LayoutGrid className="size-3.5" />
          <span>Explore All Categories</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* Desktop: Full card grid with subcategory pills */}
      <div className="hidden md:grid grid-cols-3 lg:grid-cols-6 gap-4">
        {displayCats.map((c) => {
          const Icon = c.icon;
          const uiSlug = getUiSlugFromDbSlug(c.slug);
          const count = counts.categoryCounts[uiSlug];
          const catId = (c as any).id || categories?.find((x: any) => x.slug === c.slug)?.id;
          const subCats = categories && catId ? categories.filter((sub: any) => sub.parent_id === catId) : [];

          return (
            <div
              key={c.slug}
              className={`group rounded-2xl border bg-[#101114] p-5 text-center transition-all duration-300 ${c.border} ${c.glow} ${c.bgHover} hover:scale-[1.02] flex flex-col justify-between`}
            >
              <Link to="/category/$slug" params={{ slug: c.slug }} className="block">
                <div className={`size-12 mx-auto rounded-full border border-border bg-[#0B0C10] flex items-center justify-center mb-3 group-hover:scale-105 transition-all shadow-inner`}>
                  <Icon className={`size-5 transition-colors duration-300 ${c.color}`} />
                </div>
                <div className="text-xs font-bold text-foreground truncate">{(c as any).name || (c as any).title}</div>
                <div className="text-[10px] text-gold mt-1 truncate leading-snug font-semibold">
                  {count !== undefined 
                    ? `${count.toLocaleString()} ${count === 1 ? 'Listing' : 'Listings'}`
                    : c.subtitle}
                </div>
              </Link>

              {/* Subcategories / Games Mini Badges */}
              {subCats.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1 mt-3 pt-2.5 border-t border-white/5">
                  {subCats.slice(0, 3).map((sub: any) => (
                    <Link
                      key={sub.id}
                      to="/category/$slug"
                      params={{ slug: getUiSlugFromDbSlug(sub.slug) }}
                      className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-white/5 hover:bg-gold/20 text-muted-foreground hover:text-gold transition-colors truncate max-w-[90px]"
                    >
                      {sub.name}
                    </Link>
                  ))}
                  {subCats.length > 3 && (
                    <span className="text-[9px] text-gold/70 font-bold py-0.5">
                      +{subCats.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Dynamic Subcategories & Games Directory Section */}
      {(() => {
        const allSubcategories = categories ? categories.filter((c: any) => c.parent_id !== null && c.parent_id !== undefined) : [];
        if (allSubcategories.length === 0) return null;

        return (
          <div className="mt-10 pt-8 border-t border-white/5 text-left">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Gamepad2 className="size-5 text-gold" />
                <h3 className="font-display text-xl font-bold text-foreground">
                  Trending Games &amp; Dynamic Subcategories
                </h3>
                <span className="text-xs text-muted-foreground border border-white/10 rounded-full px-2.5 py-0.5 font-sans font-semibold">
                  {allSubcategories.length} Active
                </span>
              </div>
              {categoriesExpanded ? (
                <button
                  onClick={() => setCategoriesExpanded(false)}
                  className="text-xs font-bold text-red-400 hover:underline flex items-center gap-1 bg-transparent border-none cursor-pointer font-sans"
                >
                  Close <X className="size-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => setCategoriesExpanded(true)}
                  className="text-xs font-bold text-gold hover:underline flex items-center gap-1 bg-transparent border-none cursor-pointer font-sans"
                >
                  View All &rarr;
                </button>
              )}
            </div>

            {/* Scrollable container with bottom fade and toggle controls */}
            <div className="relative border border-white/5 rounded-2xl bg-[#090a0f]/60 p-4.5 overflow-hidden transition-all duration-500 ease-in-out">
              <div 
                className="overflow-y-auto no-scrollbar pb-12 pr-1"
                style={{ 
                  maxHeight: categoriesExpanded ? "450px" : "150px", 
                  transition: "max-height 0.5s cubic-bezier(0.4, 0, 0.2, 1)" 
                }}
              >
                <div className="flex flex-wrap gap-2">
                  {allSubcategories.map((sub: any) => {
                    const parent = categories.find((p: any) => p.id === sub.parent_id);
                    const parentName = parent?.name || "Marketplace";
                    return (
                      <Link
                        key={sub.id}
                        to="/category/$slug"
                        params={{ slug: getUiSlugFromDbSlug(sub.slug) }}
                        className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/10 bg-[#101114] hover:bg-surface-elevated hover:border-gold/40 transition-all text-xs cursor-pointer shadow-sm font-sans"
                      >
                        <span className="font-bold text-foreground group-hover:text-gold transition-colors">
                          {sub.name}
                        </span>
                        <span className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded-md group-hover:bg-gold/10 group-hover:text-gold transition-colors">
                          {parentName}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Fade Gradient (visible when collapsed) */}
              {!categoriesExpanded && (
                <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/90 to-transparent pointer-events-none z-10 transition-opacity duration-300" />
              )}

              {/* Floating button overlay at the bottom */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
                {!categoriesExpanded ? (
                  <button
                    onClick={() => setCategoriesExpanded(true)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-gold/30 bg-[#0c0d10] hover:bg-gold/10 text-[11px] font-bold text-gold shadow-[0_4px_20px_rgba(232,197,58,0.25)] hover:shadow-[0_4px_25px_rgba(232,197,58,0.5)] transition-all cursor-pointer transform hover:scale-105 active:scale-95 duration-200 font-sans"
                  >
                    View All Categories <ChevronDown className="size-3.5 animate-bounce" />
                  </button>
                ) : (
                  <button
                    onClick={() => setCategoriesExpanded(false)}
                    className="flex items-center justify-center size-9 rounded-full border border-red-500/30 bg-[#0c0d10] hover:bg-red-500/10 text-red-400 shadow-xl transition-all cursor-pointer transform hover:scale-110 hover:border-red-400 active:scale-90 duration-200"
                    title="Close & Retract"
                  >
                    <X className="size-5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}

interface SellerProfile {
  name: string;
  avatar: string;
  rating: number;
  reviews: number;
  orders: string;
  successRate: string;
  onTimeRate?: string;
  tier: "Top Seller" | "Rising Star" | "Elite Trader";
  colorRing: string;
}

const mockTrendingSellers: SellerProfile[] = [
  {
    name: "HUXZAIN_A",
    avatar: "https://images.unsplash.com/photo-1566492031773-4f4e44671857?w=150&h=150&fit=crop",
    rating: 5.0,
    reviews: 245,
    orders: "1.8k+",
    successRate: "100%",
    tier: "Top Seller",
    colorRing: "ring-gold",
  },
  {
    name: "KRONOS_FPS",
    avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&h=150&fit=crop",
    rating: 4.9,
    reviews: 189,
    orders: "1.2k+",
    successRate: "99.4%",
    tier: "Rising Star",
    colorRing: "ring-blue-500",
  },
  {
    name: "CAPTAIN_DB",
    avatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&h=150&fit=crop",
    rating: 5.0,
    reviews: 312,
    orders: "2.4k+",
    successRate: "99.8%",
    tier: "Top Seller",
    colorRing: "ring-emerald-500",
  },
  {
    name: "AVERAGEJOE",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop",
    rating: 4.8,
    reviews: 95,
    orders: "600+",
    successRate: "98.5%",
    tier: "Rising Star",
    colorRing: "ring-purple-500",
  },
  {
    name: "KINGSLEEV",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop",
    rating: 4.9,
    reviews: 154,
    orders: "950+",
    successRate: "99.1%",
    tier: "Top Seller",
    colorRing: "ring-amber-500",
  },
  {
    name: "SELLER_PRO",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop",
    rating: 5.0,
    reviews: 420,
    orders: "3.1k+",
    successRate: "100%",
    tier: "Elite Trader",
    colorRing: "ring-rose-500",
  },
  {
    name: "GAMER_HQ",
    avatar: "https://images.unsplash.com/photo-1628157582853-a796fa650a6a?w=150&h=150&fit=crop",
    rating: 4.9,
    reviews: 210,
    orders: "1.5k+",
    successRate: "99.2%",
    tier: "Top Seller",
    colorRing: "ring-cyan-500",
  },
  {
    name: "VORTEX_VAL",
    avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&h=150&fit=crop",
    rating: 4.7,
    reviews: 80,
    orders: "450+",
    successRate: "97.8%",
    tier: "Rising Star",
    colorRing: "ring-fuchsia-500",
  }
];


const mockTopRatedSellers: SellerProfile[] = [
  {
    name: "u49839498",
    avatar: "",
    rating: 5.0,
    reviews: 189,
    orders: "172+",
    successRate: "98.4%",
    onTimeRate: "99%",
    tier: "Top Seller",
    colorRing: "border-gold",
  },
  {
    name: "Testing 123",
    avatar: "",
    rating: 5.0,
    reviews: 30,
    orders: "329+",
    successRate: "100%",
    onTimeRate: "100%",
    tier: "Rising Star",
    colorRing: "border-blue-500",
  },
  {
    name: "ProGamer",
    avatar: "",
    rating: 5.0,
    reviews: 156,
    orders: "245+",
    successRate: "97.6%",
    onTimeRate: "98%",
    tier: "Top Seller",
    colorRing: "border-amber-500",
  },
  {
    name: "BoostMaster",
    avatar: "",
    rating: 5.0,
    reviews: 82,
    orders: "189+",
    successRate: "96.9%",
    onTimeRate: "97%",
    tier: "Rising Star",
    colorRing: "border-[#9333ea]",
  }
];

function TopRatedSellers() {
  const [sellers, setSellers] = useState<SellerProfile[]>([]);

  useEffect(() => {
    async function loadSellers() {
      const supabase = getSupabase();
      if (!supabase) {
        setSellers(mockTopRatedSellers);
        return;
      }
      try {
        const { data: profiles, error } = await supabase
          .from("profiles")
          .select("id, username, display_name, avatar_url, rating_avg, rating_count, is_seller")
          .eq("is_seller", true)
          .order("rating_avg", { ascending: false }) // Sort by rating_avg desc
          .limit(4);

        if (error || !profiles || profiles.length === 0) {
          setSellers([]);
          return;
        }

        const sellerIds = profiles.map(p => p.id);
        const { data: ordersData } = await supabase
          .from("orders")
          .select("seller_id")
          .in("seller_id", sellerIds)
          .eq("status", "completed");
        
        const orderCounts: Record<string, number> = {};
        if (ordersData) {
          ordersData.forEach(o => {
            orderCounts[o.seller_id] = (orderCounts[o.seller_id] || 0) + 1;
          });
        }

        const mapped: SellerProfile[] = profiles.map((p, idx) => {
          return {
            name: p.display_name || p.username || `Seller_${p.id.slice(0, 4)}`,
            avatar: getUserAvatar(p.avatar_url),
            rating: p.rating_avg || 5.0,
            reviews: p.rating_count || 0,
            orders: (orderCounts[p.id] || 0).toString() + (orderCounts[p.id] > 0 ? "+" : ""),
            successRate: "—",
            onTimeRate: "—",
            tier: idx === 0 ? "Top Seller" : idx < 3 ? "Rising Star" : "Elite Trader",
            colorRing: idx === 0 ? "border-gold" : idx < 3 ? "border-blue-500" : "border-emerald-500"
          };
        });

        setSellers(mapped);
      } catch (e) {
        console.error("Error loading sellers:", e);
        setSellers([]);
      }
    }
    void loadSellers();
  }, []);

  if (sellers.length === 0) return null;

  return (
    <section className="container-page py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="section-heading font-display text-2xl sm:text-3xl font-bold text-foreground">
            Top Rated Sellers <Crown className="size-6 text-gold fill-gold/20 animate-pulse" />
          </h2>
          <p className="section-subheading text-xs font-bold tracking-wider text-muted-foreground mt-1 uppercase">
            Trusted sellers with top quality service and ratings
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/search" className="text-sm font-bold text-gold hover:underline flex items-center gap-1">
            Browse Marketplace <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="relative">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 py-2">
          {sellers.map((s, idx) => (
            <div 
              key={idx}
              className="seller-card relative bg-[#101114] border border-white/5 rounded-2xl p-6 pt-8 flex flex-col items-center justify-between text-center transition-all hover:border-gold/40 hover:shadow-[0_0_20px_rgba(212,175,55,0.05)] min-h-[350px] overflow-hidden"
            >
              {/* Corner Ribbon */}
              <div className={`absolute top-0 left-0 px-3 py-1 text-[9px] font-bold uppercase tracking-wider rounded-br-xl flex items-center gap-1 ${
                s.tier === "Top Seller" 
                  ? "bg-gradient-to-r from-amber-600 to-gold text-black font-display font-extrabold" 
                  : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-display font-extrabold"
              }`}>
                {s.tier === "Top Seller" ? "TOP SELLER" : "RISING STAR"}
              </div>

              {/* Avatar Double-Rings */}
              <div className="relative mb-5 flex items-center justify-center">
                <div className={`relative flex items-center justify-center size-24 rounded-full border-2 ${s.tier === "Top Seller" ? "border-gold" : "border-blue-500"} p-1 bg-black/60 shadow-[0_0_15px_rgba(212,175,55,0.15)]`}>
                  <div className={`relative size-20 rounded-full border border-[#2b2f3a] bg-[#0c0d10] flex items-center justify-center overflow-hidden`}>
                    {s.avatar ? (
                      <img src={s.avatar} alt={s.name} className="size-full object-cover" />
                    ) : (
                      <div className="font-display font-black text-2xl text-gold">H</div>
                    )}
                  </div>
                  {/* Status Indicator */}
                  <span className="absolute bottom-1.5 right-1.5 size-4 bg-emerald-500 rounded-full border-2 border-background flex items-center justify-center shadow-lg" title="Online">
                    <span className="size-1.5 bg-white rounded-full animate-pulse" />
                  </span>
                </div>
              </div>

              {/* Display Name + Check */}
              <div className="flex items-center gap-1 mb-1 justify-center w-full">
                <span className="text-xs font-bold text-white truncate max-w-[120px]">{s.name}</span>
                <BadgeCheck className="size-4 text-blue-400 fill-blue-500/10 shrink-0" />
              </div>

              {/* Stars & Reviews */}
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-4 justify-center">
                <span className="text-gold font-bold">★</span>
                <span className="text-white font-bold">{s.rating.toFixed(1)}</span>
                <span>({s.reviews})</span>
              </div>

              <div className="w-full border-t border-white/5 my-2" />

              {/* Metrics columns */}
              <div className="flex justify-center w-full text-[9px] text-[#8a8f9d] mb-5">
                <div className="text-center px-4">
                  <div className="font-bold text-white text-[10.5px]">{s.orders}</div>
                  <div className="mt-0.5">Completed Orders</div>
                </div>
              </div>

              {/* Bottom Badge Button */}
              <span className={`inline-flex items-center gap-1 px-4 py-1.5 rounded-xl text-[9px] font-bold tracking-wider font-display uppercase ${
                s.tier === "Top Seller" 
                  ? "bg-gold/10 text-gold border border-gold/25" 
                  : "bg-blue-500/10 text-blue-400 border border-blue-500/25"
              }`}>
                ★ {s.tier === "Top Seller" ? "Top Seller" : "Rising Star"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedSection({ activeSearch, onClearSearch }: { activeSearch: string; onClearSearch: () => void }) {
  const { isAuthenticated, roles } = useAuth();
  const isSeller = roles.includes("seller");
  const [liveListings, setLiveListings] = useState<ListingLike[] | null>(null);
  const [spotlightListings, setSpotlightListings] = useState<ListingLike[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoadingListings(false);
      return;
    }

    async function loadListings() {
      try {
        setLoadingListings(true);

        // 1. Fetch active homepage spotlights (strictly 5 active slots limit)
        const { data: spotlightBoosts } = await supabase!
          .from("listing_boosts")
          .select("listing_id")
          .eq("boost_type", "homepage_spotlight")
          .eq("status", "active")
          .gt("ends_at", new Date().toISOString())
          .limit(5);

        const spotlightIds = spotlightBoosts ? spotlightBoosts.map((b: any) => b.listing_id) : [];
        let fetchedSpotlights: ListingLike[] = [];
        
        if (spotlightIds.length > 0) {
          const { data: spotData } = await supabase!
            .from("listings")
            .select("*")
            .in("id", spotlightIds)
            .eq("status", "active")
            .or("expiry_date.is.null,expiry_date.gt." + new Date().toISOString());
          if (spotData) {
            fetchedSpotlights = spotData.map(l => ({ ...l, badge: "Spotlight" })) as ListingLike[];
          }
        }
        setSpotlightListings(fetchedSpotlights);

        // 2. Fetch push_to_top boosts
        const { data: pushBoosts } = await supabase!
          .from("listing_boosts")
          .select("listing_id")
          .eq("boost_type", "push_to_top")
          .eq("status", "active")
          .gt("ends_at", new Date().toISOString());
        const pushedIds = pushBoosts ? pushBoosts.map((b: any) => b.listing_id) : [];

        // 3. Query listings matching the search filter (if any) or generic featured limit 8
        let query = supabase!
          .from("listings")
          .select("*, profiles(id, display_name, username, subscription_tier, is_verified)")
          .eq("status", "active")
          .or("expiry_date.is.null,expiry_date.gt." + new Date().toISOString());

        if (activeSearch) {
          query = query.ilike("title", `%${activeSearch}%`).order("boost_score", { ascending: false }).order("created_at", { ascending: false });
        } else {
          query = query.eq("is_homepage_featured", true).order("boost_score", { ascending: false }).order("created_at", { ascending: false }).limit(8);
        }

        const { data, error } = await query;

        if (error) {
          console.error("Error loading featured listings:", error);
          setLiveListings([]);
        } else {
          let listings = (data as ListingLike[]) ?? [];

          // Tag boosted ones
          listings = listings.map(l => {
            if (pushedIds.includes(l.id)) {
              return { ...l, badge: "Sponsored" };
            }
            return l;
          });

          // Sort out-of-stock last, then sponsored first
          listings.sort((a, b) => {
            const aStock = a.stock ?? 1;
            const bStock = b.stock ?? 1;
            if (aStock === 0 && bStock !== 0) return 1;
            if (aStock !== 0 && bStock === 0) return -1;

            if (activeSearch) {
              const aBoosted = pushedIds.includes(a.id);
              const bBoosted = pushedIds.includes(b.id);
              if (aBoosted && !bBoosted) return -1;
              if (!aBoosted && bBoosted) return 1;
            }
            return 0;
          });

          setLiveListings(listings);
        }
      } catch (e) {
        console.error("Error loading featured listings:", e);
        setLiveListings([]);
      } finally {
        setLoadingListings(false);
      }
    }

    void loadListings();
  }, [activeSearch]);

  if (!activeSearch && (!liveListings || liveListings.length === 0) && spotlightListings.length === 0 && !loadingListings) {
    return null;
  }

  return (
    <section className="container-page py-14 section-gap">
      <div className="flex items-end justify-between mb-8">
        <h2 className="font-display text-2xl sm:text-3xl font-bold">
          {activeSearch ? `Search Results for "${activeSearch}"` : "Featured Listings"}
        </h2>
        {activeSearch ? (
          <button
            onClick={onClearSearch}
            className="text-xs font-bold text-rose-400 border border-rose-500/20 bg-rose-500/10 px-3 py-1.5 rounded-lg hover:bg-rose-500/20 transition-all cursor-pointer"
          >
            Clear Search
          </button>
        ) : (
          <Link
            to="/categories"
            className="text-sm text-gold inline-flex items-center gap-1.5 hover:underline"
          >
            View All <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>

      {spotlightListings.length > 0 && !activeSearch && (
        <div className="mb-10 rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/5 via-surface/30 to-background p-6 shadow-lg shadow-gold/[0.02]">
          <div className="flex items-center gap-2 mb-4">
            <span className="flex h-2 w-2 rounded-full bg-gold animate-pulse" />
            <h3 className="font-display text-xs sm:text-sm font-bold text-gold uppercase tracking-widest">
              🔥 Premium Spotlight Showcases
            </h3>
            <span className="text-[10px] text-muted-foreground border border-border/80 rounded-full px-2 py-0.5 ml-auto font-medium">
              {spotlightListings.length} / 5 slots filled
            </span>
          </div>
          <div className="listing-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {spotlightListings.map((l) => (
              <ListingCard key={l.id} l={l} />
            ))}
          </div>
        </div>
      )}

      {loadingListings ? (
        <div className="listing-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border bg-surface/30 animate-pulse overflow-hidden"
            >
              <div className="h-32 bg-surface" />
              <div className="p-3 space-y-2">
                <div className="h-3 rounded bg-surface w-3/4" />
                <div className="h-3 rounded bg-surface w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : !liveListings || liveListings.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface/40 py-16 text-center">
          <ShoppingCart className="size-10 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">
            {activeSearch ? "No matching products found" : "No listings yet"}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {activeSearch ? "Try adjusting your keywords or browse popular tags." : "Be the first to list a product on HUXZAIN"}
          </p>
          {activeSearch ? (
            <button
              onClick={onClearSearch}
              className="mt-5 inline-flex h-10 px-5 rounded-xl bg-gold text-primary-foreground text-sm font-semibold hover:brightness-110 items-center cursor-pointer"
            >
              Back to Catalog
            </button>
          ) : (
            <Link
              to={isAuthenticated ? (isSeller ? "/seller" : "/account") : "/signup"}
              search={!isAuthenticated || !isSeller ? { intent: "seller" } : undefined}
              className="mt-5 inline-flex h-10 px-5 rounded-xl bg-gold text-primary-foreground text-sm font-semibold hover:brightness-110"
            >
              Start Selling
            </Link>
          )}
        </div>
      ) : (
        <div className="listing-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {liveListings.map((l) => (
              <ListingCard key={l.id} l={l} />
            ))}
        </div>
      )}
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      n: 1,
      title: "Discover",
      desc: "Browse digital products, services and opportunities across multiple categories.",
      icon: Search,
    },
    {
      n: 2,
      title: "Connect",
      desc: "Chat directly with sellers or service providers and finalize the details.",
      icon: MessageSquare,
    },
    {
      n: 3,
      title: "Secure Transaction",
      desc: "Make safe payments through our secure system. Your money is always protected.",
      icon: Lock,
    },
    {
      n: 4,
      title: "Complete & Review",
      desc: "Get your service or product and leave a review. Build your reputation in the community.",
      icon: Check,
    },
  ];

  return (
    <section className="container-page py-16 text-center">
      <div>
        <h2 className="font-display text-3xl font-bold flex items-center justify-center gap-2">
          How <span className="text-gold">HUXZAIN</span> Works
        </h2>
        <p className="text-xs font-bold tracking-wider text-muted-foreground mt-1 uppercase">
          Simple, secure and seamless experience for everyone.
        </p>
      </div>

      <div className="step-grid mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.n} className="flex flex-col items-center relative w-full">
              {/* Step Card */}
              <div className="step-card w-full rounded-2xl p-6 flex flex-col items-center justify-between transition-all bg-[#101114] min-h-[220px] border border-border/80 hover:border-gold/30 hover:scale-[1.01] hover:shadow-[0_0_15px_rgba(212,160,23,0.05)]">
                {/* Step Circle */}
                <div className="size-16 rounded-full border border-gold/30 bg-gold/5 flex items-center justify-center mb-4 relative transition-colors">
                  <Icon className="size-6 text-gold" />
                  <span className="absolute -bottom-1 -right-1 size-6 rounded-full bg-gold text-primary-foreground text-xs font-bold flex items-center justify-center shadow-md">
                    {s.n}
                  </span>
                </div>
                <div className="font-semibold text-sm mb-2 text-foreground">{s.title}</div>
                <p className="text-xs text-muted-foreground max-w-[190px] leading-relaxed">
                  {s.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Safety / Trust Pillars Box (Why Choose HUXZAIN) */}
      <div className="mt-16 rounded-2xl border border-border/80 bg-[#101114]/50 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start gap-3 text-left">
            <div className="size-10 rounded-lg border border-gold/25 bg-gold/10 flex items-center justify-center shrink-0">
              <Lock className="size-5 text-gold" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">Escrow Protection</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Your funds are safe until delivery is confirmed.
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 text-left">
            <div className="size-10 rounded-lg border border-gold/25 bg-gold/10 flex items-center justify-center shrink-0">
              <BadgeCheck className="size-5 text-gold" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">Verified Sellers</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                All sellers are vetted and monitored for quality.
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 text-left">
            <div className="size-10 rounded-lg border border-gold/25 bg-gold/10 flex items-center justify-center shrink-0">
              <Shield className="size-5 text-gold" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">Buyer Protection</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Get support and resolution for every transaction.
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 text-left">
            <div className="size-10 rounded-lg border border-gold/25 bg-gold/10 flex items-center justify-center shrink-0">
              <Headphones className="size-5 text-gold" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">24/7 Support</div>
              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">
                We're here to help you via ticket and email.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TrendingListings() {
  const [listings, setListings] = useState<ListingLike[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    async function loadTrending() {
      try {
        const { data, error } = await supabase!
          .from("listings")
          .select("*, profiles(id, display_name, username, subscription_tier, is_verified)")
          .eq("status", "active")
          .or("expiry_date.is.null,expiry_date.gt." + new Date().toISOString())
          .gt("trending_score", 0)
          .order("trending_score", { ascending: false })
          .limit(5);
        if (error) throw error;
        
        // Sort out-of-stock last
        const sortedData = (data as ListingLike[] ?? []).sort((a, b) => {
          const aStock = a.stock ?? 1;
          const bStock = b.stock ?? 1;
          if (aStock === 0 && bStock !== 0) return 1;
          if (aStock !== 0 && bStock === 0) return -1;
          return 0;
        });
        setListings(sortedData);
      } catch (e) {
        console.error("Error loading trending listings:", e);
        setListings([]);
      } finally {
        setLoading(false);
      }
    }
    void loadTrending();
  }, []);

  if (loading) {
    return (
      <section className="container-page py-10">
        <h2 className="font-display text-2xl sm:text-3xl font-bold mb-8">Trending Listings</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="rounded-2xl border border-border bg-surface/30 h-48 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (!listings || listings.length === 0) return null;

  return (
    <section className="container-page py-10 section-gap">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="section-heading font-display text-2xl sm:text-3xl font-bold flex items-center gap-2">
            Trending Listings <Flame className="size-6 text-orange-500 fill-orange-500/20 animate-pulse" />
          </h2>
          <p className="section-subheading text-xs font-bold tracking-wider text-muted-foreground mt-1 uppercase">
            The most viewed and popular listings right now
          </p>
        </div>
      </div>
      <div className="listing-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {listings.map((l) => (
          <ListingCard key={l.id} l={l} />
        ))}
      </div>
    </section>
  );
}

function ReadyCTA() {
  const { isAuthenticated, roles } = useAuth();
  const isSeller = roles.includes("seller");

  return (
    <section className="container-page py-12">
      <div className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-r from-[#101114] via-[#16171d] to-[#101114] p-8 md:p-12 shadow-[0_0_30px_rgba(212,160,23,0.05)] flex flex-col md:flex-row items-center justify-between gap-8">
        {/* Left glowing crystals overlay */}
        <div className="absolute left-0 top-0 bottom-0 w-32 bg-gradient-to-r from-gold/10 to-transparent pointer-events-none blur-xl opacity-50" />
        {/* Right glowing crystals overlay */}
        <div className="absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-gold/10 to-transparent pointer-events-none blur-xl opacity-50" />

        <div className="relative z-10 flex-1 space-y-3 text-center md:text-left">
          <h2 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-white">
            Build. <span className="text-gold">Sell.</span> Grow.
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl leading-relaxed">
            Join India's modern digital marketplace and connect with buyers, sellers and professionals.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap gap-4 shrink-0 justify-center">
          <Link
            to="/categories"
            className="h-11 px-6 rounded-xl bg-gold text-primary-foreground text-sm font-bold hover:brightness-110 active:scale-95 transition-all shadow-[0_4px_15px_rgba(212,160,23,0.3)] inline-flex items-center gap-2"
          >
            Start Exploring <ArrowRight className="size-4" />
          </Link>
          <Link
            to={isAuthenticated ? (isSeller ? "/seller" : "/account") : "/signup"}
            search={!isAuthenticated || !isSeller ? { intent: "seller" } : undefined}
            className="h-11 px-6 rounded-xl border border-gold/40 text-gold text-sm font-bold hover:bg-gold/5 active:scale-95 transition-all inline-flex items-center justify-center"
          >
            Become a Seller
          </Link>
        </div>
      </div>
    </section>
  );
}

function CommunitySection() {
  return (
    <section className="container-page py-8">
      <div className="rounded-3xl border border-border/80 bg-[#101114]/60 backdrop-blur-md p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
        <div className="space-y-1.5 text-center md:text-left">
          <h3 className="font-display text-2xl font-bold text-white">
            Join The <span className="text-gold">HUXZAIN</span> Community
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Stay connected with updates, offers and everything happening on HUXZAIN.
          </p>
        </div>
        
        <div className="flex flex-wrap gap-4 items-center justify-center">
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#f09433] via-[#e6683c] via-[#dc2743] via-[#cc2366] to-[#bc1888] text-white text-sm font-bold flex items-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-[0_4px_12px_rgba(220,39,67,0.25)]"
          >
            <svg className="size-4 fill-current" viewBox="0 0 24 24">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
            </svg>
            Instagram
          </a>
          <a
            href="https://facebook.com"
            target="_blank"
            rel="noopener noreferrer"
            className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#1877f2] to-[#0d62d4] text-white text-sm font-bold flex items-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-[0_4px_12px_rgba(24,119,242,0.25)]"
          >
            <svg className="size-4 fill-current" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            Facebook
          </a>
          <a
            href="https://whatsapp.com"
            target="_blank"
            rel="noopener noreferrer"
            className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#25d366] to-[#1cbd55] text-white text-sm font-bold flex items-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-[0_4px_12px_rgba(37,211,102,0.25)]"
          >
            <svg className="size-4 fill-current" viewBox="0 0 24 24">
              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.457L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.859-4.407 9.862-9.86.002-2.64-1.023-5.123-2.887-6.99A9.807 9.807 0 0012.008 1.74c-5.44 0-9.865 4.41-9.867 9.864-.001 1.73.457 3.419 1.32 4.93L2.43 21.32l5.093-1.334z" />
            </svg>
            WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
