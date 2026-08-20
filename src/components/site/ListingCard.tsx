import { Link } from "@tanstack/react-router";
import { Star, Heart, BadgeCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { wishlistStore } from "@/lib/wishlist/wishlist-store";
import { SellerBadge } from "@/components/site/SellerBadge";
import {
  listingImage,
  listingPrice,
  formatPrice,
  listingRating,
  listingReviewCount,
  listingSellerName,
  type ListingLike,
} from "@/lib/marketplace/listing-adapter";

const coverGradients: Record<string, string> = {
  wordpress: "from-indigo-900 via-purple-900 to-indigo-950",
  shopify: "from-emerald-900 via-teal-900 to-slate-900",
  seo: "from-sky-900 via-blue-900 to-slate-950",
  logo: "from-slate-800 via-zinc-900 to-black",
  app: "from-violet-900 via-fuchsia-900 to-slate-950",
  icons: "from-amber-900/70 via-orange-900/60 to-slate-950",
  instagram: "from-pink-800 via-rose-900 to-purple-950",
  ai: "from-emerald-800 via-teal-900 to-slate-950",
};

const coverLabels: Record<string, string> = {
  wordpress: "WORDPRESS\nTHEME",
  shopify: "SHOPIFY\nSTORE",
  seo: "SEO\nOPTIMIZATION",
  logo: "LOGO\nDESIGN",
  app: "APP\nDEVELOPMENT",
  icons: "ICONS\nPACK",
  instagram: "INSTAGRAM\nTEMPLATES",
  ai: "AI PROMPT\nPACK",
};

export function ListingCard({ l }: { l: ListingLike }) {
  const price = listingPrice(l);
  const rating = listingRating(l);
  const reviews = listingReviewCount(l);
  const image = listingImage(l);
  const seller = listingSellerName(l);
  const coverKey = l.cover ?? "app";
  const gradient = coverGradients[coverKey] ?? "from-slate-800 to-slate-950";

  const [isWishlisted, setIsWishlisted] = useState(wishlistStore.isWishlisted(l.id));

  useEffect(() => {
    const handleWishlistUpdate = () => {
      setIsWishlisted(wishlistStore.isWishlisted(l.id));
    };
    window.addEventListener("wishlist-updated", handleWishlistUpdate);
    return () => window.removeEventListener("wishlist-updated", handleWishlistUpdate);
  }, [l.id]);

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = wishlistStore.toggle(l.id);
    if (res === "added") {
      toast.success("Added to wishlist");
    } else {
      toast.success("Removed from wishlist");
    }
  };

  const subscriptionTier = l.profiles?.subscription_tier;
  const isVerified = l.profiles?.is_verified;

  const tierBadge = <SellerBadge subscriptionTier={subscriptionTier} isVerified={isVerified} className="ml-1.5" />;

  const glowStyle = (() => {
    if (!l.has_glow) return null;
    const color = ((l as any).glow_color || "gold").toLowerCase();
    switch (color) {
      case "blue":
        return "border-sky-500/80 ring-2 ring-sky-500/50 shadow-[0_0_20px_rgba(56,189,248,0.45)]";
      case "purple":
        return "border-purple-500/80 ring-2 ring-purple-500/50 shadow-[0_0_20px_rgba(168,85,247,0.45)]";
      case "green":
        return "border-emerald-500/80 ring-2 ring-emerald-500/50 shadow-[0_0_20px_rgba(52,211,153,0.45)]";
      case "red":
        return "border-rose-500/80 ring-2 ring-rose-500/50 shadow-[0_0_20px_rgba(244,63,94,0.45)]";
      case "gold":
      default:
        return "border-gold/80 ring-2 ring-gold/50 shadow-[0_0_20px_rgba(212,180,106,0.45)]";
    }
  })();

  const isFeatured = l.is_featured || l.is_homepage_featured;

  return (
    <Link
      to="/product/$id"
      params={{ id: l.id }}
      className={`listing-card group relative rounded-2xl border bg-surface/60 overflow-hidden hover:-translate-y-0.5 transition-all ${
        l.stock === 0 ? "opacity-60 grayscale-[25%]" : ""
      } ${
        glowStyle
          ? glowStyle
          : isFeatured
          ? "border-gold ring-1 ring-gold/40 shadow-[0_0_16px_rgba(212,180,106,0.3)] bg-gradient-to-b from-gold/5 via-surface/60 to-surface/80"
          : "border-border hover:border-gold/40"
      }`}
    >
      <div className={`listing-card-image aspect-[5/3] relative bg-gradient-to-br ${gradient}`}>
        {image ? (
          <img src={image} alt={l.title} className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="font-display font-bold text-white text-xl md:text-2xl tracking-wider text-center whitespace-pre-line drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
              {coverLabels[coverKey] ?? l.title}
            </div>
          </div>
        )}
        <button
          onClick={handleToggleWishlist}
          className={`listing-card-wishlist absolute top-3 right-3 size-9 rounded-full border border-border flex items-center justify-center transition-all ${isWishlisted ? 'bg-gold text-primary-foreground border-gold' : 'bg-background/70 backdrop-blur text-muted-foreground hover:text-gold'}`}
          aria-label="Save"
        >
          <Heart className={`size-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
        {isFeatured && (
          <span className="listing-card-featured-badge absolute top-3 left-3 inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-500 to-yellow-400 text-black px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shadow-md z-10">
            <Star className="size-2.5 fill-black" /> Featured
          </span>
        )}
        {l.is_urgent && (
          <span className={`listing-card-stock-badge absolute ${isFeatured ? 'top-8' : 'top-3'} left-3 inline-flex items-center rounded-md bg-rose-600 text-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider shadow-md animate-pulse z-10`}>
            Urgent Sale
          </span>
        )}
        {l.stock === 0 ? (
          <span className="listing-card-stock-badge absolute bottom-3 left-3 inline-flex items-center rounded-md bg-zinc-700 border border-zinc-500/20 text-zinc-300 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider shadow-md z-10">
            Out of Stock
          </span>
        ) : l.stock === 1 ? (
          <span className="listing-card-stock-badge absolute bottom-3 left-3 inline-flex items-center rounded-md bg-amber-600/90 border border-amber-500/20 text-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider shadow-md z-10 animate-pulse">
            Only 1 Left
          </span>
        ) : l.stock !== null && l.stock !== undefined && l.stock > 0 && l.stock <= 10 ? (
          <span className="listing-card-stock-badge absolute bottom-3 left-3 inline-flex items-center rounded-md bg-amber-600/80 border border-amber-500/10 text-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider shadow-md z-10">
            Only {l.stock} Left
          </span>
        ) : null}
        {l.badge && (
          <span className="absolute bottom-3 left-3 inline-flex items-center rounded-md bg-gold text-primary-foreground px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            {l.badge}
          </span>
        )}
      </div>
      <div className="listing-card-body p-4">
        <h3 className="listing-card-title font-medium leading-snug line-clamp-2 min-h-[2.6em] group-hover:text-gold transition-colors">
          {l.title}
        </h3>
        {l.attributes && Object.keys(l.attributes).length > 0 && (
          <div className="listing-card-attrs mt-2 flex flex-wrap gap-1.5">
            {l.attributes.rank && <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20">{l.attributes.rank}</span>}
            {l.attributes.region && <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">{l.attributes.region}</span>}
            {l.attributes.level && <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Lvl {l.attributes.level}</span>}
            {l.attributes.platform && <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface text-muted-foreground border border-border">{l.attributes.platform}</span>}
          </div>
        )}
        <div className="listing-card-seller mt-2 text-xs text-muted-foreground flex items-center flex-wrap">
          by {seller} {tierBadge}
        </div>
        <div className="listing-card-badge mt-1.5 inline-flex items-center gap-1 text-[11px] text-gold">
          <BadgeCheck className="size-3" /> {subscriptionTier ? `${subscriptionTier.toUpperCase()} Seller` : isVerified ? "Verified Seller" : "Verified Seller"}
        </div>
        <div className="listing-card-rating mt-3 flex items-center gap-1 text-xs">
          <Star className="size-3.5 fill-gold text-gold" />
          <span className="font-medium text-foreground">{rating ? rating.toFixed(1) : "New"}</span>
          <span className="text-muted-foreground">({reviews})</span>
        </div>
        <div className="listing-card-price mt-2 font-display text-xl font-bold text-foreground">
          {formatPrice(price)}
        </div>
      </div>
    </Link>
  );
}
