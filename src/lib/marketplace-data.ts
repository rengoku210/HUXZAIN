import {
  Search,
  Gamepad2,
  Coins,
  Gem,
  Gift,
  Laptop,
  Rocket,
  GraduationCap,
  Crown,
  Users2,
  Briefcase,
  Store,
  Palette,
  Megaphone,
  Sparkles,
  Headphones,
  ShieldCheck,
  BadgeCheck,
  Scale,
  Lock,
  Shield,
  Zap,
  Truck,
  HelpCircle,
  Users,
  ChevronsUp,
} from "lucide-react";

import defaultAvatar from "@/assets/default-avatar.png";

export const primaryCategories = [
  {
    slug: "gaming-accounts",
    title: "Gaming Accounts",
    desc: "Competitive, Battle Royale, Mobile, RPG & Platform accounts",
    icon: Gamepad2,
    count: "Gaming Accounts",
  },
  {
    slug: "in-game-currency",
    title: "In-Game Credits / Top-Ups",
    desc: "VP, UC, Diamonds, Robux, Gems, Minecoins & Wallet codes",
    icon: Gem,
    count: "Credits & Top-Ups",
  },
  {
    slug: "gift-cards",
    title: "Gift Cards",
    desc: "Gaming, Shopping, App Stores & Entertainment cards",
    icon: Gift,
    count: "Gift Cards",
  },
  {
    slug: "software-tools",
    title: "Software & Digital Tools",
    desc: "OS, Productivity, Creative Cloud, Security, VPN, AI & Dev Tools",
    icon: Laptop,
    count: "Software & Tools",
  },
  {
    slug: "coaching-services",
    title: "Coaching Services",
    desc: "Pro skill coaching for Valorant, CS2, LoL, BGMI & more",
    icon: GraduationCap,
    count: "Coaching Services",
  },
  {
    slug: "boosting-services",
    title: "Boosting Services",
    desc: "Rank Boost, Placement Matches, Win Boost & Custom Boosting",
    icon: ChevronsUp,
    count: "Boosting Services",
  },
  {
    slug: "game-buddies",
    title: "Game Buddy Services",
    desc: "Ranked Duo, Team Partners, Voice Companion & Carry Services",
    icon: Users2,
    count: "Game Buddies",
  },
  {
    slug: "freelance-services",
    title: "Freelance Services",
    desc: "Design, Video Editing, Streaming, Dev, Community & Marketing",
    icon: Briefcase,
    count: "Freelance Services",
  },
  {
    slug: "digital-products",
    title: "Digital Products",
    desc: "Templates, Graphic Resources, Presets, Assets & Guides",
    icon: Store,
    count: "Digital Products",
  },
  {
    slug: "subscriptions",
    title: "Subscriptions",
    desc: "Entertainment, Music, AI Tools, Productivity & Education",
    icon: Crown,
    count: "Subscriptions",
  },
  {
    slug: "hosting-services",
    title: "Hosting & Web Services",
    desc: "Web Hosting, VPS, Dedicated, Domains, Email & Maintenance",
    icon: Rocket,
    count: "Hosting & Web",
  },
  {
    slug: "business-services",
    title: "Business Services",
    desc: "Marketing, Branding, Consultation, Lead Gen & Business Setup",
    icon: Sparkles,
    count: "Business Services",
  },
  {
    slug: "advertising-services",
    title: "Advertising & Promotion Services",
    desc: "Social Media, Creator, Gaming & Marketplace Promotion",
    icon: Megaphone,
    count: "Advertising Services",
  },
];

export const gamingCategories = [
  { slug: "accounts", title: "Gaming Accounts", icon: Gamepad2 },
  { slug: "currency", title: "In-Game Currency", icon: Coins },
  { slug: "gift-cards", title: "Gift Cards", icon: Gift },
  { slug: "boosting", title: "Boosting", icon: Rocket },
  { slug: "coaching", title: "Coaching", icon: GraduationCap },
  { slug: "subscriptions", title: "Subscriptions", icon: Crown },
];

export const trustFeatures = [
  {
    icon: Lock,
    title: "Secure Escrow",
    desc: "Your payment is held safely until delivery is confirmed",
  },
  {
    icon: BadgeCheck,
    title: "Verified Sellers",
    desc: "All sellers go through strict verification before listing",
  },
  {
    icon: Scale,
    title: "Dispute Resolution",
    desc: "Fair and transparent dispute handling with dedicated team",
  },
  {
    icon: Shield,
    title: "Privacy First",
    desc: "Your data is encrypted and never shared with third parties",
  },
  { icon: Zap, title: "Fast Delivery", desc: "Orders delivered on time with seller accountability" },
  {
    icon: ShieldCheck,
    title: "Buyer Protection",
    desc: "Full refund guarantee if order not delivered as described",
  },
  { icon: Users, title: "Trusted Community", desc: "Join thousands of verified buyers and sellers" },
  { icon: Headphones, title: "24/7 Support", desc: "Our team is always here to resolve your issues" },
];

// featuredListings removed — Featured listings are paid-only and served from the DB.
// See listing_boosts table (boost_type = 'homepage_featured' | 'category_featured').
// No hardcoded or dummy featured data is allowed per platform spec.

export const heroStats = [
  { v: "50,000+", l: "Active Users" },
  { v: "10,000+", l: "Verified Sellers" },
  { v: "100,000+", l: "Orders Completed" },
  { v: "99.8%", l: "Positive Feedback" },
];

export const bigStats = [
  { v: "150K+", l: "Products & Services" },
  { v: "25K+", l: "Active Sellers" },
  { v: "120K+", l: "Happy Customers" },
  { v: "99.8%", l: "Positive Reviews" },
];

export const howSteps = [
  { n: 1, title: "Find", desc: "Explore digital products or services you need", icon: Search },
  { n: 2, title: "Order", desc: "Place your order and make secure payment", icon: Sparkles },
  { n: 3, title: "Receive", desc: "Seller delivers and you review the work", icon: Headphones },
  { n: 4, title: "Complete", desc: "Approve the order and release payment", icon: ShieldCheck },
];

export const protectionPillars = [
  { title: "Buyer Protection", desc: "Get full protection on every order" },
  { title: "Money Back Guarantee", desc: "Easy refunds when eligible" },
  { title: "Quality Services", desc: "Only the best sellers" },
  { title: "Dispute Resolution", desc: "Fair and transparent process" },
];

export function getDbSlugFromUiSlug(uiSlug: string): string {
  const map: Record<string, string> = {
    "gaming-accounts": "accounts",
    "in-game-currency": "currency",
    "in-game-credits": "currency",
    "boosting-services": "boosting",
    "coaching-services": "coaching",
    "gift-cards": "gift-cards",
    "subscriptions": "subscriptions",
    "software-tools": "digital-products",
    "software-digital-tools": "digital-products",
    "digital-marketplace": "digital-products",
    "freelance-services": "services",
    "editing-design": "design",
    "advertising-services": "marketing",
    "advertising-promotion-services": "marketing",
    "game-buddies": "more",
    "game-buddy-services": "more",
    "hosting-services": "hosting",
    "hosting-web-services": "hosting",
    "business-services": "business",
  };
  return map[uiSlug] ?? uiSlug;
}

export function getUiSlugFromDbSlug(dbSlug: string): string {
  const map: Record<string, string> = {
    "accounts": "gaming-accounts",
    "currency": "in-game-currency",
    "boosting": "boosting-services",
    "coaching": "coaching-services",
    "gift-cards": "gift-cards",
    "subscriptions": "subscriptions",
    "digital-products": "software-tools",
    "services": "freelance-services",
    "design": "editing-design",
    "marketing": "advertising-services",
    "more": "game-buddies",
    "hosting": "hosting-services",
    "business": "business-services",
  };
  return map[dbSlug] ?? dbSlug;
}

export const DEFAULT_AVATAR_URL = defaultAvatar;

export function getUserAvatar(
  input:
    | string
    | { avatar_url?: string | null }
    | null
    | undefined
): string {
  const avatar =
    typeof input === "string"
      ? input
      : input?.avatar_url;

  if (!avatar?.trim()) {
    return DEFAULT_AVATAR_URL;
  }

  return avatar;
}


