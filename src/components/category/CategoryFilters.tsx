import { useState, useCallback } from "react";
import { ChevronDown, Filter, X } from "lucide-react";

interface CategoryFiltersProps {
  categorySlug: string;
  onFilterChange?: (filters: Record<string, string>) => void;
}

const filterSchemas: Record<string, string[]> = {
  "generic": ["Sort By", "Price"],
  "game-buddies": ["Game", "Region", "Rank", "Language", "Price"],
  "coaching-services": ["Game", "Coaching Type", "Rank", "Role", "Price"],
  "boosting-services": ["Game", "Boost Type", "Platform", "Region", "Estimated Completion", "Price"],
  "gift-cards": ["Brand", "Region", "Amount", "Platform"],
  "gaming-accounts": ["Game", "Platform", "Rank", "Level", "Region"],
  "in-game-currency": ["Game", "Currency Type", "Delivery Time"],
  "subscriptions": ["Platform", "Duration", "Region"],
  "software-tools": ["Software Type", "Platform", "License Type"],
  "editing-design": ["Service Type", "Delivery Time", "Price"],
  "freelance-services": ["Category", "Experience Level", "Budget"],
  "advertising-services": ["Platform", "Audience Size", "Budget"],
  "hosting-services": ["Service Type", "Hosting Type", "Duration", "Price"],
  "business-services": ["Service Type", "Industry", "Budget"],
  "digital-products": ["Product Type", "Format", "Price"]
};

const filterOptions: Record<string, Record<string, string[]>> = {
  "gift-cards": {
    "Brand": ["Amazon", "Steam", "PlayStation Network (PSN)", "Xbox Live", "Google Play", "Apple Gift Card", "Riot Games (VP/LoL)", "Netflix Gift Card", "Roblox Gift Card", "Nintendo eShop"],
    "Region": ["Global", "India (INR)", "United States (USD)", "Europe (EUR)", "United Kingdom (GBP)", "Asia-Pacific", "Middle East"],
    "Amount": ["Under ₹500", "₹500 - ₹1,500", "₹1,500 - ₹3,000", "₹3,000 - ₹5,000", "₹5,000+", "$10", "$25", "$50", "$100"],
    "Platform": ["PC", "PlayStation", "Xbox", "Nintendo Switch", "Android", "iOS", "Mobile"]
  },
  "gaming-accounts": {
    "Game": ["Valorant", "BGMI", "CS2", "Fortnite", "Free Fire", "GTA V Online", "League of Legends", "Apex Legends", "Clash of Clans", "Mobile Legends"],
    "Platform": ["PC", "PlayStation", "Xbox", "Mobile"],
    "Rank": ["Unranked", "Valorant: Radiant", "Valorant: Immortal", "Valorant: Diamond/Ascendant", "BGMI: Conqueror", "BGMI: Ace/Ace Master", "CS2: Global Elite", "CS2: Premiere 20k+", "Fortnite: Unreal", "CoC: Town Hall 16"],
    "Level": ["Level 10+", "Level 30+", "Level 50+", "Level 100+", "Level 200+"],
    "Region": ["India/APAC", "North America (NA)", "Europe (EU)", "LATAM", "Brazil", "Korea/Japan", "Middle East"]
  },
  "in-game-currency": {
    "Game": ["Valorant (VP)", "BGMI (UC)", "Roblox (Robux)", "Fortnite (V-Bucks)", "Free Fire (Diamonds)", "Apex Legends (Coins)", "Genshin Impact (Genesis Crystals)", "League of Legends (RP)"],
    "Currency Type": ["UC (BGMI)", "V-Bucks (Fortnite)", "Diamonds (Free Fire)", "VP (Valorant)", "Robux (Roblox)", "Genesis Crystals", "Gold", "Coins"],
    "Delivery Time": ["Instant", "Under 15 mins", "Under 1 Hour", "Under 24 Hours", "24-48 Hours"]
  },
  "coaching-services": {
    "Game": ["Valorant", "BGMI", "CS2", "League of Legends", "Dota 2", "Apex Legends", "Fortnite"],
    "Coaching Type": ["Aim & Mechanics", "Game Sense & Decision Making", "Live Game Backseating", "VOD Review & Analysis", "Role/Agent Mastery", "Team/IGL Coaching"],
    "Rank": ["Beginner / Low Elo", "Intermediate / Mid Elo", "Advanced / High Elo", "Pro Player / Radiant Coaching"],
    "Role": ["Duelist / Entry Fragger", "Initiator / Support", "Controller / IGL", "Sentinel / Anchor", "Roamer / Jungler"],
    "Price": ["Under ₹500/hr", "₹500 - ₹1,000/hr", "₹1,000 - ₹2,000/hr", "₹2,000+/hr"]
  },
  "boosting-services": {
    "Game": ["Valorant", "Counter-Strike 2", "League of Legends", "Dota 2", "Marvel Rivals", "Rainbow Six Siege", "Overwatch 2", "Rocket League", "Apex Legends", "PUBG PC", "BGMI", "Call of Duty: Warzone", "Fortnite", "Free Fire", "World of Warcraft", "Diablo IV", "Lost Ark", "Mobile Legends", "Clash of Clans", "Brawl Stars", "Destiny 2", "Path of Exile", "EA Sports FC", "GTA Online", "Other Games"],
    "Boost Type": ["Rank Boost", "Placement Matches", "Win Boost", "Division Boost", "Level Boost", "Dungeon / Raid Carry", "Battle Pass Completion", "Custom Boost"],
    "Platform": ["PC", "PlayStation 5", "Xbox Series X/S", "Mobile", "Cross-Platform"],
    "Region": ["India / APAC", "Europe (EU)", "North America (NA)", "South America (SA)", "Global"],
    "Estimated Completion": ["Under 24 Hours", "1-3 Days", "3-7 Days", "1-2 Weeks"],
    "Price": ["Under ₹1,000", "₹1,000 - ₹3,000", "₹3,000 - ₹7,000", "₹7,000+"]
  },
  "subscriptions": {
    "Platform": ["Netflix Premium", "Spotify Premium", "ChatGPT Plus / OpenAI", "YouTube Premium", "Discord Nitro", "Xbox Game Pass Ultimate", "PlayStation Plus Extra/Deluxe", "Adobe Creative Cloud", "Midjourney Pro", "Prime Video"],
    "Duration": ["1 Month", "3 Months", "6 Months", "1 Year / Annual", "Lifetime Account"],
    "Region": ["India (INR Only)", "Global / Region Free", "US Region", "EU Region"]
  },
  "software-tools": {
    "Software Type": ["Antivirus & Security", "VPN & Privacy", "OS Activation Keys (Win 11)", "Office Suite Keys", "Video & Audio Editing", "Graphic Design Tools", "Developer Tools", "Data Recovery"],
    "Platform": ["Windows", "macOS", "Linux", "Android", "iOS / iPadOS"],
    "License Type": ["Lifetime Retail Key", "1-Year Subscription", "Monthly Subscription", "Single Device Key", "Multi-Device Key (5 PCs)"]
  },
  "editing-design": {
    "Service Type": ["YouTube Thumbnail Design", "Gaming Logo & Brand", "Stream Overlay & Alerts", "Video Editing (Shorts/YT)", "UI/UX Layout Design", "3D Model / Avatar", "Vector Art / Illustration"],
    "Delivery Time": ["Express (Under 24 Hours)", "2-3 Days", "5-7 Days", "1-2 Weeks"],
    "Price": ["Under ₹500", "₹500 - ₹1,500", "₹1,500 - ₹4,000", "₹4,000+"]
  },
  "freelance-services": {
    "Category": ["Web & App Development", "Discord Server Setup", "Game Server Setup (Minecraft/Rust)", "Graphic Design & Art", "Content Writing & SEO", "Social Media Management", "Database & Scripting"],
    "Experience Level": ["Junior Developer/Designer", "Mid-Level Specialist", "Senior Architect/Creative", "Verified Agency"],
    "Budget": ["Under ₹2,000", "₹2,000 - ₹8,000", "₹8,000 - ₹20,000", "₹20,000+"]
  },
  "advertising-services": {
    "Platform": ["YouTube Sponsor / Shoutout", "Twitch Live Hosting", "Instagram Post / Story", "Discord Server Promotion", "Telegram Channel Broadcast", "Website Ad Banner Placement"],
    "Audience Size": ["Micro (1k - 5k Followers)", "Mid-Tier (5k - 20k Followers)", "Mega (20k - 100k Followers)", "Enterprise (100k+ Followers)"],
    "Budget": ["Under ₹1,000", "₹1,000 - ₹5,000", "₹5,000 - ₹15,000", "₹15,000+"]
  },
  "game-buddies": {
    "Game": ["Valorant", "BGMI", "CS2", "League of Legends", "Dota 2", "Fortnite", "Apex Legends", "Minecraft", "GTA V"],
    "Region": ["India", "APAC / SE Asia", "North America", "Europe", "Middle East"],
    "Rank": ["Any Rank", "Iron - Silver", "Gold - Diamond", "Ascendant - Radiant / Ace - Conqueror"],
    "Language": ["English", "Hindi", "Tamil", "Telugu", "Bengali", "Malayalam", "Kannada"],
    "Price": ["Free / Fun", "Paid Coach/Buddy"]
  },
  "generic": {
    "Sort By": ["Popular", "Newest", "Price: Low to High", "Price: High to Low"],
    "Price": ["Under ₹500", "₹500 - ₹2,000", "₹2,000 - ₹5,000", "₹5,000 - ₹10,000", "₹10,000+"]
  },
  "hosting-services": {
    "Service Type": ["Web Hosting", "VPS / Dedicated Server", "Domain Services", "Email Hosting", "Website Services"],
    "Hosting Type": ["Shared Hosting", "WordPress Hosting", "Cloud Hosting", "Reseller Hosting", "VPS Hosting", "Dedicated Server"],
    "Duration": ["1 Month", "3 Months", "6 Months", "1 Year", "2 Years"],
    "Price": ["Under ₹500/mo", "₹500 - ₹2,000/mo", "₹2,000 - ₹5,000/mo", "₹5,000+/mo"]
  },
  "business-services": {
    "Service Type": ["Digital Marketing", "Branding & Identity", "Business Consultation", "Lead Generation", "Business Setup & Documentation"],
    "Industry": ["E-Commerce", "Gaming", "Technology", "Education", "Healthcare", "Finance", "General"],
    "Budget": ["Under ₹5,000", "₹5,000 - ₹15,000", "₹15,000 - ₹50,000", "₹50,000+"]
  },
  "digital-products": {
    "Product Type": ["Templates", "Graphic Resources", "Presets & LUTs", "Educational Resources", "Creative Assets", "Business Resources"],
    "Format": ["PSD / Photoshop", "Canva Template", "PDF / Document", "Video / Motion", "Font / Typography", "UI Kit / Wireframe"],
    "Price": ["Under ₹200", "₹200 - ₹1,000", "₹1,000 - ₹3,000", "₹3,000+"]
  }
};

function resolveSlug(categorySlug: string): string {
  const slug = categorySlug.toLowerCase();
  
  if (slug.includes("gift-card")) return "gift-cards";
  if (slug.includes("account")) return "gaming-accounts";
  if (slug.includes("currency") || slug.includes("coin") || slug.includes("top-up") || slug.includes("topup")) return "in-game-currency";
  if (slug.includes("coaching")) return "coaching-services";
  if (slug.includes("boosting")) return "boosting-services";
  if (slug.includes("subscription")) return "subscriptions";
  if (slug.includes("software") || slug.includes("tool")) return "software-tools";
  if (slug.includes("design") || slug.includes("edit")) return "editing-design";
  if (slug.includes("freelance")) return "freelance-services";
  if (slug.includes("advertise") || slug.includes("promo")) return "advertising-services";
  if (slug.includes("buddy") || slug.includes("buddies")) return "game-buddies";
  if (slug.includes("hosting") || slug.includes("domain") || slug.includes("vps")) return "hosting-services";
  if (slug.includes("business") || slug.includes("consult") || slug.includes("lead")) return "business-services";
  if (slug.includes("digital-product") || slug.includes("template") || slug.includes("preset")) return "digital-products";
  
  for (const key of Object.keys(filterSchemas)) {
    if (slug === key) return key;
  }
  return "generic";
}

export function CategoryFilters({ categorySlug, onFilterChange }: CategoryFiltersProps) {
  const resolvedSlug = resolveSlug(categorySlug);
  let filters = filterSchemas[resolvedSlug] || filterSchemas["generic"];

  // If we are on a specific game/software subcategory (not the main parent category page),
  // hide the redundant parent-level selector filters (e.g. Game, Brand, Software Type, Platform, Category, Service Type).
  if (categorySlug !== resolvedSlug) {
    filters = filters.filter(f => 
      f !== "Game" && 
      f !== "Software Type" && 
      f !== "Brand" && 
      f !== "Platform" && 
      f !== "Service Type" && 
      f !== "Category"
    );
  }
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string>>({});

  const activeFilterCount = Object.keys(selectedFilters).length;

  const handleChange = useCallback((filterName: string, value: string) => {
    setSelectedFilters(prev => {
      const next = { ...prev };
      if (value === "" || value === "all") {
        delete next[filterName];
      } else {
        next[filterName] = value;
      }
      onFilterChange?.(next);
      return next;
    });
  }, [onFilterChange]);

  const clearAll = useCallback(() => {
    setSelectedFilters({});
    onFilterChange?.({});
  }, [onFilterChange]);

  return (
    <div className="flex flex-col md:flex-row gap-4 mb-6 mt-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground md:mr-4 shrink-0">
        <Filter className="size-4 text-gold" />
        Filters
        {activeFilterCount > 0 && (
          <button
            onClick={clearAll}
            className="ml-1 h-5 px-2 rounded-full bg-gold/20 text-gold text-[9px] font-bold hover:bg-gold/30 transition-colors flex items-center gap-1 border-none cursor-pointer"
          >
            <X className="size-2.5" />
            Clear ({activeFilterCount})
          </button>
        )}
      </div>
      
      <div className="flex flex-wrap gap-3">
        {filters.map((filterName) => {
          const options = filterOptions[resolvedSlug]?.[filterName] || ["Popular", "Newest"];
          return (
            <div key={filterName} className="relative">
              <select
                className={`appearance-none bg-surface/60 border text-xs text-foreground px-4 py-2.5 pr-10 rounded-xl outline-none focus:ring-1 focus:ring-gold/50 transition-all font-medium min-w-[120px] cursor-pointer ${
                  selectedFilters[filterName] 
                    ? "border-gold/60 bg-gold/5" 
                    : "border-border hover:border-gold/50"
                }`}
                value={selectedFilters[filterName] || ""}
                onChange={(e) => handleChange(filterName, e.target.value)}
              >
                <option value="" disabled hidden>{filterName}</option>
                <option value="all">All {filterName}s</option>
                {options.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Client-side filter helper: filters listings based on selected filter values.
 * Matches filter values against listing title, description, and other text fields.
 */
export function applyListingFilters(
  listings: any[],
  filters: Record<string, string>
): any[] {
  const entries = Object.entries(filters);
  if (entries.length === 0) return listings;

  // Handle sort-only filters
  let sorted = [...listings];
  const sortFilter = filters["Sort By"];
  if (sortFilter) {
    switch (sortFilter) {
      case "Price: Low to High":
        sorted.sort((a, b) => (a.price_inr ?? 0) - (b.price_inr ?? 0));
        break;
      case "Price: High to Low":
        sorted.sort((a, b) => (b.price_inr ?? 0) - (a.price_inr ?? 0));
        break;
      case "Newest":
        sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case "Popular":
        // Keep existing boost_score sort (default)
        break;
    }
  }

  // Apply text-based and price filters
  const textFilters = entries.filter(([key]) => key !== "Sort By");
  if (textFilters.length === 0) return sorted;

  return sorted.filter(listing => {
    const searchableText = [
      listing.title,
      listing.description,
      listing.short_description,
      listing.game_name,
      listing.platform,
      listing.region,
      listing.delivery_type,
      // Check listing attributes/tags if available
      ...(listing.tags ?? []),
      ...(listing.features ?? [])
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return textFilters.every(([filterKey, filterValue]) => {
      // Handle price range filters
      if (filterKey === "Price" || filterKey === "Amount" || filterKey === "Budget") {
        const price = listing.price_inr ?? 0;
        return matchPriceRange(price, filterValue);
      }

      // For all other filters, do fuzzy text match against listing content
      const searchTerms = filterValue
        .toLowerCase()
        .replace(/[()]/g, "")
        .split(/[\s/,&-]+/)
        .filter(t => t.length > 2); // Skip short prepositions
      
      return searchTerms.some(term => searchableText.includes(term));
    });
  });
}

function matchPriceRange(price: number, rangeStr: string): boolean {
  // Handle "Under ₹X" / "Under $X"
  const underMatch = rangeStr.match(/under\s*[₹$]?([\d,]+)/i);
  if (underMatch) {
    return price < parseInt(underMatch[1].replace(/,/g, ""));
  }

  // Handle "₹X+" / "$X+"
  const plusMatch = rangeStr.match(/[₹$]?([\d,]+)\+/);
  if (plusMatch) {
    return price >= parseInt(plusMatch[1].replace(/,/g, ""));
  }

  // Handle "₹X - ₹Y" / "$X - $Y"
  const rangeMatch = rangeStr.match(/[₹$]?([\d,]+)\s*[-–]\s*[₹$]?([\d,]+)/);
  if (rangeMatch) {
    const low = parseInt(rangeMatch[1].replace(/,/g, ""));
    const high = parseInt(rangeMatch[2].replace(/,/g, ""));
    return price >= low && price <= high;
  }

  // Handle exact dollar amounts like "$10", "$25"
  const exactMatch = rangeStr.match(/\$([\d]+)/);
  if (exactMatch) {
    // Approximate USD to INR conversion for matching
    const usdAmount = parseInt(exactMatch[1]);
    const inrEquiv = usdAmount * 85;
    return price >= inrEquiv - 500 && price <= inrEquiv + 500;
  }

  return true; // Don't filter if we can't parse the range
}
