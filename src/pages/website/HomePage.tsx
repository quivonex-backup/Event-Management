import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import heroCateringImg from "../../assets/hero-catering.jpg";
import heroImg from "../../assets/hero.jpg";
import {
  fetchBrowseCategories,
  fetchCities,
  fetchEventTypes,
  formatINR,
  formatPriceUnit,
  searchBrowseListings,
  type CategoryItem,
  type CityItem,
  type EventTypeItem,
  type PublicListingCard,
} from "../../api/platform";
import { SkeletonCardGrid } from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

/* ------------------------------------------------------------------ */
/* Small icon helpers                                                  */
/* ------------------------------------------------------------------ */
function StepIcon({ kind }: { kind: "search" | "clipboard" | "quotes" | "handshake" }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "search") {
    return (
      <svg {...common}>
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    );
  }
  if (kind === "clipboard") {
    return (
      <svg {...common}>
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        <path d="M9 12h6" />
        <path d="M9 16h4" />
      </svg>
    );
  }
  if (kind === "quotes") {
    return (
      <svg {...common}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="9" y1="15" x2="15" y2="15" />
        <line x1="9" y1="11" x2="12" y2="11" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function CategoryGlyph({ name, size = 20 }: { name: string; size?: number }): ReactNode {
  const n = name.toLowerCase();
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (n.includes("venue") || n.includes("hall")) {
    return (
      <svg {...common}>
        <path d="M3 21h18" />
        <path d="M5 21V7l7-4 7 4v14" />
        <path d="M9 21v-6h6v6" />
      </svg>
    );
  }
  if (n.includes("cater") || n.includes("food")) {
    return (
      <svg {...common}>
        <path d="M3 14h18" />
        <path d="M5 14a7 7 0 0 1 14 0" />
        <path d="M12 7V5" />
        <path d="M4 18h16" />
      </svg>
    );
  }
  if (n.includes("photo") || n.includes("cam")) {
    return (
      <svg {...common}>
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  }
  if (n.includes("decor") || n.includes("mandap") || n.includes("stage")) {
    return (
      <svg {...common}>
        <path d="M12 2l2.4 5.4L20 8l-4.2 3.8L17 17.5 12 14.6 7 17.5l1.2-5.7L4 8l5.6-.6L12 2z" />
      </svg>
    );
  }
  if (n.includes("dj") || n.includes("music") || n.includes("entertain")) {
    return (
      <svg {...common}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Static content                                                      */
/* ------------------------------------------------------------------ */

// Replace with your real contact details.
const CONTACT = {
  vendorEmail: "vendors@eventkarya.com",
  userEmail: "support@eventkarya.com",
  phone: "+91 00000 00000",
};

const VENUE_TYPES: Array<{ label: string; q: string; img?: string }> = [
  { label: "Banquet Halls", q: "banquet", img: heroCateringImg },
  { label: "Marriage Gardens / Lawns", q: "lawn", img: heroImg },
  { label: "Hotels & Resorts", q: "resort" },
];

const INHOUSE_SERVICES = [
  {
    tag: "Guided Wizard",
    title: "Custom Package Builder",
    copy: "Bundle venues, catering, photography and decor into one coordinated event request.",
    cta: "Start building",
    to: "/package-builder",
  },
  {
    tag: "Instant Planner",
    title: "Live Budget Estimator",
    copy: "Adjust guests and celebration tier to plan category allocations before asking for quotes.",
    cta: "Estimate budget",
    to: "#budget-estimator",
  },
  {
    tag: "Transparent Quotes",
    title: "Track & Compare Responses",
    copy: "Follow every inquiry from Submitted to Matched and accept the best supplier quote.",
    cta: "My requests",
    to: "/customer/dashboard",
  },
];

const PLANNER_PERKS = [
  { title: "Save Event Ideas", copy: "Collect decor, venue and styling inspiration in one place." },
  { title: "Shortlist Vendors", copy: "Heart your favourites and add them to a package in a tap." },
  { title: "Free Event Checklist", copy: "Stay on track from first idea to the last guest." },
];

const GALLERY_TOPICS = [
  { label: "Mandap Decor", slug: "mandap-decor" },
  { label: "Stage & Backdrops", slug: "stage-decor" },
  { label: "Bridal Looks", slug: "bridal-looks" },
  { label: "Mehndi Designs", slug: "mehndi-designs" },
  { label: "Invitations", slug: "invitations" },
  { label: "Banquet Setups", slug: "banquet-setups" },
];

// Placeholder editorial content: replace with API/CMS data when ready.
const REAL_STORIES = [
  {
    title: "A Palace Courtyard Wedding With Marigolds Everywhere",
    meta: "Jaipur · Wedding",
    to: "/real-events",
  },
  {
    title: "How A Family Turned Their Farmhouse Into A Mehndi Evening To Remember",
    meta: "Pune · Mehndi",
    to: "/real-events",
  },
  {
    title: "A Corporate Gala That Felt Like A Celebration, Not A Conference",
    meta: "Mumbai · Corporate",
    to: "/real-events",
  },
];

const BLOG_POSTS = [
  {
    title: "How To Split Your Event Budget Across Venue, Food & Decor",
    meta: "Budget Guide",
    to: "/blog",
  },
  {
    title: "Questions To Ask A Caterer Before You Pay The Advance",
    meta: "Vendor Tips",
    to: "/blog",
  },
  {
    title: "Pop-Up Food Counters: The Menu Trend Guests Keep Talking About",
    meta: "Trends",
    to: "/blog",
  },
];

const WORKFLOW_STEPS: Array<{
  kind: "search" | "clipboard" | "quotes" | "handshake";
  title: string;
  short: string;
  copy: string;
  ctaLabel: string;
  ctaTo: string;
}> = [
  {
    kind: "search",
    title: "1. Browse & shortlist",
    short: "Pick verified services",
    copy: "Explore KYC-verified venues, decorators, caterers, and artists filtered by your city, event date, and budget.",
    ctaLabel: "Explore services",
    ctaTo: "/services",
  },
  {
    kind: "clipboard",
    title: "2. Build package",
    short: "Bundle & set budget",
    copy: "Use the guided Package Builder to combine multiple services, split category budgets, and submit one unified request.",
    ctaLabel: "Open Package Builder",
    ctaTo: "/package-builder",
  },
  {
    kind: "quotes",
    title: "3. Compare quotes",
    short: "Review clear pricing",
    copy: "Matched suppliers send itemized proposals within 24 to 48 hours so you can compare inclusions side by side.",
    ctaLabel: "View My Requests",
    ctaTo: "/customer/dashboard",
  },
  {
    kind: "handshake",
    title: "4. Connect & celebrate",
    short: "Book with confidence",
    copy: "Accept your preferred proposal to unlock direct supplier call and WhatsApp contact details with live status updates.",
    ctaLabel: "Get Started",
    ctaTo: "/package-builder",
  },
];

const BENEFIT_CARDS = [
  { title: "Verified Vendors Only", copy: "Every supplier submits KYC & portfolio documents before going live.", color: "var(--primary)" },
  { title: "One Unified Request", copy: "Stop messaging dozens of vendors. Send one curated event brief.", color: "var(--plum)" },
  { title: "Clear Quote Comparison", copy: "Compare starting prices, inclusions and ratings side by side.", color: "#0284c7" },
  { title: "Real-Time Tracking", copy: "Track every inquiry from Submitted to Matched, Quoted and Connected.", color: "#1e6b52" },
];

const ESTIMATOR_TIERS = [
  { key: "classic", label: "Classic", multiplier: 1, tag: "Intimate & smart" },
  { key: "signature", label: "Signature", multiplier: 1.55, tag: "Most popular" },
  { key: "luxury", label: "Grand Luxury", multiplier: 2.35, tag: "Palace scale" },
] as const;

const ESTIMATOR_SERVICES = [
  { key: "venue", label: "Venue", fixedBase: 65000, perGuest: 0, color: "var(--primary)" },
  { key: "catering", label: "Catering", fixedBase: 0, perGuest: 950, color: "var(--plum)" },
  { key: "decor", label: "Decor & Florals", fixedBase: 40000, perGuest: 0, color: "#d97706" },
  { key: "photo", label: "Photography", fixedBase: 35000, perGuest: 0, color: "#0284c7" },
  { key: "music", label: "DJ & Lighting", fixedBase: 22000, perGuest: 0, color: "#7e22ce" },
] as const;

const HOME_FAQS = [
  {
    q: "How does the Event Package Builder work?",
    a: "Choose your celebration type, city, date, and guest count, pick services across venues, catering, photography, or decor, allocate your target budget, and submit one package request to matched suppliers.",
  },
  {
    q: "Do I have to pay online when submitting an event request?",
    a: "No. Building your event package and receiving customized supplier quotes is completely free for customers with no upfront payment.",
  },
  {
    q: "How quickly will I receive supplier quotes?",
    a: "Once you submit your request, matched verified suppliers review your event details and typically send tailored quotes within 24 to 48 hours.",
  },
  {
    q: "Are suppliers on Event Karya verified?",
    a: "Yes. Every supplier completes onboarding with business details, identity documents, and portfolio listings reviewed by our admin verification team.",
  },
  {
    q: "How can decorators, caterers, or venues list their services?",
    a: "Create a free account or click Register your business, complete supplier KYC verification, activate a subscription plan, and publish service listings directly from the Supplier Panel.",
  },
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export function HomePage() {
  const navigate = useNavigate();
  const { user, location } = useAuth();
  const {
    items: packageItems,
    addItem,
    shortlistIds,
    toggleShortlist,
    updateDetails,
  } = usePackage();

  // Hero search & interactive states
  const [heroCategoryId, setHeroCategoryId] = useState("");
  const [cityId, setCityId] = useState(location.city_id ? String(location.city_id) : "");
  const [eventDate, setEventDate] = useState("");
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activeOccasionIdx, setActiveOccasionIdx] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [saveNotice, setSaveNotice] = useState("");

  // Budget estimator
  const [estGuests, setEstGuests] = useState(200);
  const [estTierKey, setEstTierKey] = useState<(typeof ESTIMATOR_TIERS)[number]["key"]>("signature");
  const [estIncluded, setEstIncluded] = useState<string[]>(["venue", "catering", "decor", "photo"]);

  function handleToggleSave(listingId: number, businessName: string) {
    const alreadySaved = shortlistIds.includes(listingId);
    toggleShortlist(listingId, businessName);
    setSaveNotice(
      alreadySaved
        ? `Removed ${businessName} from saved services`
        : `Saved ${businessName} to shortlist`,
    );
  }

  function handleQuickAddToPackage(item: PublicListingCard) {
    addItem({
      listingId: item.id,
      categoryId: item.category.id,
      categoryName: item.category.name,
      title: item.title,
      supplierName: item.business_name,
      city: item.supplier_city || "India",
      price: Number(item.price) || 0,
      priceUnit: item.price_unit,
      imageUrl: item.cover?.file_url ?? null,
    });
    setSaveNotice(`Added "${item.title}" to your Event Package`);
  }

  function toggleEstimatorService(key: string) {
    setEstIncluded((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  }

  useEffect(() => {
    if (!saveNotice) return;
    const t = window.setTimeout(() => setSaveNotice(""), 2600);
    return () => window.clearTimeout(t);
  }, [saveNotice]);

  // Featured filters
  const [featuredCatId, setFeaturedCatId] = useState("");
  const [featuredMaxPrice, setFeaturedMaxPrice] = useState("");
  const [featuredSort, setFeaturedSort] = useState<"newest" | "price_low" | "price_high">("newest");

  // Live API states
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [featuredListings, setFeaturedListings] = useState<PublicListingCard[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingFeatured, setLoadingFeatured] = useState(false);
  const [catalogError, setCatalogError] = useState("");

  useEffect(() => {
    setCityId(location.city_id ? String(location.city_id) : "");
  }, [location.city_id]);

  async function loadCatalog(signal?: { cancelled: boolean }) {
    setLoadingInitial(true);
    setCatalogError("");
    const [evRes, cityRes, catRes] = await Promise.allSettled([
      fetchEventTypes(),
      fetchCities(),
      fetchBrowseCategories({
        state_id: location.state_id,
        city_id: location.city_id,
      }),
    ]);

    if (signal?.cancelled) return;
    if (evRes.status === "fulfilled" && Array.isArray(evRes.value)) setEventTypes(evRes.value);
    if (cityRes.status === "fulfilled" && Array.isArray(cityRes.value)) setCities(cityRes.value);
    if (catRes.status === "fulfilled" && Array.isArray(catRes.value)) setCategories(catRes.value);
    if (evRes.status === "rejected" && catRes.status === "rejected") {
      setCatalogError("Unable to load catalog categories from Event Karya API.");
    }
    setLoadingInitial(false);
  }

  useEffect(() => {
    const token = { cancelled: false };
    void loadCatalog(token);
    return () => {
      token.cancelled = true;
    };
  }, [location.state_id, location.city_id]);

  useEffect(() => {
    let active = true;
    setLoadingFeatured(true);
    searchBrowseListings({
      ...(location.state_id ? { state_id: location.state_id } : {}),
      ...(location.city_id ? { city_id: location.city_id } : {}),
      ...(featuredCatId ? { category_id: Number(featuredCatId) } : {}),
      ...(featuredMaxPrice ? { max_price: featuredMaxPrice } : {}),
      sort: featuredSort,
      page: 1,
      page_size: 9,
    })
      .then((res) => {
        if (active) setFeaturedListings(res.results ?? []);
      })
      .catch((err) => {
        if (active) {
          setFeaturedListings([]);
          setCatalogError(err instanceof Error ? err.message : "Could not load supplier listings.");
        }
      })
      .finally(() => {
        if (active) setLoadingFeatured(false);
      });
    return () => {
      active = false;
    };
  }, [location.state_id, location.city_id, featuredCatId, featuredMaxPrice, featuredSort]);

  const categoryPhotoMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of featuredListings) {
      if (item.cover?.file_url && !map.has(item.category.id)) {
        map.set(item.category.id, item.cover.file_url);
      }
    }
    return map;
  }, [featuredListings]);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const chosenCity = cities.find((c) => String(c.id) === cityId);

    updateDetails({
      ...(chosenCity
        ? {
            cityId: chosenCity.id,
            cityName: chosenCity.name,
            stateId: chosenCity.state_id,
          }
        : {}),
      ...(eventDate ? { eventDate } : {}),
    });

    const params = new URLSearchParams();
    if (heroCategoryId) params.set("category", heroCategoryId);
    if (cityId) params.set("city_id", cityId);
    navigate(`/services${params.toString() ? `?${params.toString()}` : ""}`);
  }

  // "Popular Searches" chips (WedMeGood-style)
  const popularChips = useMemo(() => {
    const catChips = categories.slice(0, 4).map((cat) => ({
      label: cat.name,
      to: `/services?category=${cat.id}`,
    }));
    const evChips = eventTypes.slice(0, 2).map((ev) => ({
      label: ev.name,
      to: `/services?event_type_id=${ev.id}`,
    }));
    return [...catChips, ...evChips].slice(0, 6);
  }, [eventTypes, categories]);

  // Venue discovery helpers
  const venueCat = useMemo(
    () => categories.find((c) => /venue|hall/i.test(c.name)),
    [categories],
  );
  const venuePhoto = venueCat ? categoryPhotoMap.get(venueCat.id) : undefined;
  const venueLink = (q: string, cityFilter?: number) => {
    const p = new URLSearchParams();
    if (venueCat) p.set("category", String(venueCat.id));
    p.set("q", q);
    if (cityFilter) p.set("city_id", String(cityFilter));
    return `/services?${p.toString()}`;
  };

  // HERO gallery: unchanged logic
  const heroGalleryTiles = useMemo(() => {
    const livePhotos = featuredListings
      .map((item) => ({
        src: item.cover?.file_url ?? "",
        label: item.business_name,
        tag: item.category?.name || "Featured Vendor",
        shortLabel: item.category?.name || "Featured",
        alt: `${item.business_name} — ${item.title}`,
        pos: "center",
        to: `/services/${item.id}`,
      }))
      .filter((x) => Boolean(x.src))
      .slice(0, 2);

    return [
      {
        src: heroImg,
        label: "Royal Palace Mandaps & Venue Decor",
        tag: "Decor & Mandap",
        shortLabel: "Mandap",
        alt: "Illuminated floral wedding mandap in heritage palace courtyard",
        pos: "72% center",
        to: "/services",
      },
      {
        src: heroCateringImg,
        label: "Luxury Banquet & Culinary Experiences",
        tag: "Catering & Dining",
        shortLabel: "Catering",
        alt: "Luxury hammered copper and emerald buffet banquet setup",
        pos: "center",
        to: "/services",
      },
      ...livePhotos,
    ];
  }, [featuredListings]);

  const safeSlideIdx = heroGalleryTiles.length > 0 ? heroSlideIdx % heroGalleryTiles.length : 0;

  useEffect(() => {
    if (heroPaused || heroGalleryTiles.length <= 1) return;
    const id = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroGalleryTiles.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [heroPaused, heroGalleryTiles.length]);

  const estTier = ESTIMATOR_TIERS.find((t) => t.key === estTierKey) ?? ESTIMATOR_TIERS[1];

  const estimatorBreakdown = useMemo(() => {
    const rows = ESTIMATOR_SERVICES.filter((s) => estIncluded.includes(s.key)).map((s) => {
      const raw = (s.fixedBase + s.perGuest * estGuests) * estTier.multiplier;
      const amount = Math.round(raw / 500) * 500;
      return { ...s, amount };
    });
    const total = rows.reduce((acc, r) => acc + r.amount, 0);
    return { rows, total };
  }, [estGuests, estTier.multiplier, estIncluded]);

  const selectedOccasion = eventTypes[activeOccasionIdx] ?? eventTypes[0] ?? null;
  const activeWorkflowStep = WORKFLOW_STEPS[activeStep] ?? WORKFLOW_STEPS[0];
  const placeHeading = location.city_name || location.state_name || "India";
  const activeTile = heroGalleryTiles[safeSlideIdx];

  return (
    <div className="ek-home-shell">
      <style>{`
        @import url("https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap");

        /* =========================================================
           EVENT KARYA HOME: WedMeGood-inspired editorial marketplace
           Fonts: Playfair Display (headings) + Plus Jakarta Sans (UI)
           ========================================================= */
        .ek-home-shell {
          --ek-font-display: "Playfair Display", Georgia, "Times New Roman", serif;
          --ek-font-body: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
          --ek-gap-section: clamp(2.75rem, 5vw, 4.25rem);
          --ek-ease: cubic-bezier(0.22, 1, 0.36, 1);
          display: grid;
          gap: var(--ek-gap-section);
          padding-bottom: clamp(2.5rem, 5vw, 4rem);
          font-family: var(--ek-font-body);
        }

        .ek-home-shell button,
        .ek-home-shell input,
        .ek-home-shell select { font-family: inherit; }

        @keyframes ekFadeInUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .ek-display {
          font-family: var(--ek-font-display);
          font-weight: 700;
          letter-spacing: -0.01em;
          line-height: 1.18;
          color: var(--text);
          margin: 0;
        }

        .ek-section-title { font-size: clamp(1.35rem, 2.4vw, 1.75rem); }

        .ek-lede {
          margin: 0.4rem 0 0;
          max-width: 56ch;
          font-size: 0.92rem;
          line-height: 1.6;
          color: var(--muted);
        }

        .ek-section-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          flex-wrap: wrap;
          gap: 1rem 1.5rem;
          margin-bottom: 1.35rem;
        }

        .ek-link {
          color: var(--plum);
          font-weight: 600;
          font-size: 0.86rem;
          text-decoration: underline;
          text-decoration-color: color-mix(in srgb, var(--plum) 42%, transparent);
          text-underline-offset: 0.3em;
          text-decoration-thickness: 1.5px;
          transition: text-decoration-color 180ms ease-out, color 180ms ease-out;
        }
        .ek-link:hover { color: var(--primary); text-decoration-color: var(--primary); }

        /* ---------- 1. HERO (UNCHANGED DESIGN) ---------- */
        .ek-hero-band {
          position: relative;
          overflow: hidden;
          background:
            radial-gradient(55% 75% at 8% 0%, color-mix(in srgb, var(--primary) 9%, transparent), transparent 70%),
            radial-gradient(48% 72% at 96% 12%, color-mix(in srgb, var(--plum) 9%, transparent), transparent 72%),
            var(--page);
          border-bottom: 1px solid var(--border);
        }

        .ek-hero-grid {
          padding-block: clamp(1.75rem, 3.8vw, 2.75rem);
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.04fr);
          gap: clamp(1.5rem, 3.2vw, 2.75rem);
          align-items: center;
        }

        .ek-hero-copy {
          display: grid;
          gap: 1.05rem;
          min-width: 0;
          animation: ekFadeInUp 480ms var(--ek-ease) both;
        }

        .ek-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          width: fit-content;
          padding: 0.28rem 0.78rem;
          border-radius: 999px;
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 0.74rem;
          font-weight: 700;
          color: var(--primary);
          box-shadow: var(--shadow);
        }

        .ek-hero-title {
          font-size: clamp(1.7rem, 3.1vw, 2.45rem);
          max-width: 16ch;
          color: var(--text);
        }
        .ek-hero-title span { color: var(--plum); }

        .ek-hero-sub {
          margin: 0;
          max-width: 44ch;
          font-size: 0.94rem;
          line-height: 1.6;
          color: var(--muted);
        }

        .ek-wmg-search {
          width: min(100%, 38rem);
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.5rem;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 0.65rem;
          box-shadow: var(--shadow-hover);
        }

        .ek-search-field {
          display: grid;
          gap: 0.1rem;
          padding: 0.4rem 0.75rem;
          border-radius: 10px;
          background: var(--page);
          border: 1px solid var(--border);
          min-width: 0;
          transition: border-color 160ms ease-out, background 160ms ease-out;
        }
        .ek-search-field:focus-within { background: var(--surface); border-color: var(--primary); }

        .ek-search-field > span {
          font-size: 0.7rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--muted);
        }

        .ek-wmg-search .ek-search-field select,
        .ek-wmg-search .ek-search-field input[type="date"],
        .ek-wmg-search .ek-search-field input {
          width: 100%;
          min-height: 1.5rem;
          padding: 0;
          border: 0;
          border-radius: 0;
          background: transparent;
          box-shadow: none;
          font-size: 0.86rem;
          font-weight: 600;
          color: var(--text);
          outline: none;
        }

        .ek-search-btn {
          min-height: 2.75rem;
          border-radius: 10px;
          font-size: 0.88rem;
          gap: 0.45rem;
          font-weight: 700;
          width: 100%;
        }

        .ek-hero-meta-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.45rem 1.25rem;
          font-size: 0.82rem;
          color: var(--muted);
        }
        .ek-hero-meta-row strong { color: var(--text); }

        .ek-popular-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.78rem;
          color: var(--muted);
        }

        .ek-popular-row a {
          padding: 0.22rem 0.68rem;
          border-radius: 999px;
          background: var(--surface);
          border: 1px solid var(--border);
          color: var(--text);
          font-weight: 500;
          text-decoration: none;
          transition: border-color 160ms ease-out, color 160ms ease-out, background 160ms ease-out;
        }
        .ek-popular-row a:hover { border-color: var(--plum); color: var(--plum); background: var(--soft-gold); }

        .ek-hero-showcase {
          display: grid;
          gap: 0.75rem;
          min-width: 0;
          animation: ekFadeInUp 560ms var(--ek-ease) 60ms both;
        }

        .ek-showcase-card {
          position: relative;
          aspect-ratio: 16 / 10;
          border-radius: 20px;
          overflow: hidden;
          border: 1px solid var(--border);
          background: var(--soft);
          box-shadow: 0 22px 48px -20px rgba(15, 23, 42, 0.28);
        }

        .ek-showcase-slide {
          position: absolute;
          inset: 0;
          opacity: 0;
          pointer-events: none;
          transition: opacity 520ms var(--ek-ease);
          display: block;
          text-decoration: none;
        }
        .ek-showcase-slide[data-active="true"] { opacity: 1; pointer-events: auto; z-index: 1; }

        .ek-showcase-slide img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          filter: saturate(1.04) contrast(1.02);
        }

        .ek-showcase-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          flex-wrap: wrap;
          padding: 0.55rem 0.75rem;
          border-radius: 14px;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
        }

        .ek-showcase-thumbs { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }

        .ek-thumb-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.25rem 0.65rem 0.25rem 0.28rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--page);
          color: var(--muted);
          font-size: 0.76rem;
          font-weight: 600;
          cursor: pointer;
          transition: border-color 160ms ease-out, background 160ms ease-out, color 160ms ease-out;
        }
        .ek-thumb-pill[data-active="true"],
        .ek-thumb-pill:hover { border-color: var(--plum); background: var(--soft-gold); color: var(--plum-dark); }
        .ek-thumb-pill img { width: 1.55rem; height: 1.55rem; border-radius: 999px; object-fit: cover; }

        /* ---------- 2. POPULAR VENUE SEARCHES ---------- */
        .ek-venue-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.15rem; }

        .ek-venue-card {
          display: grid;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 18px;
          overflow: hidden;
          box-shadow: var(--shadow);
          transition: transform 220ms var(--ek-ease), box-shadow 220ms ease-out, border-color 200ms ease-out;
        }
        .ek-venue-card:hover { transform: translateY(-3px); box-shadow: var(--shadow-hover); border-color: var(--plum); }

        .ek-venue-media {
          position: relative;
          aspect-ratio: 16 / 9;
          overflow: hidden;
          background: linear-gradient(145deg, var(--soft) 0%, var(--soft-gold) 100%);
          display: grid;
          place-items: center;
          color: var(--plum);
        }
        .ek-venue-media img { width: 100%; height: 100%; object-fit: cover; transition: transform 480ms var(--ek-ease); }
        .ek-venue-card:hover .ek-venue-media img { transform: scale(1.05); }

        .ek-venue-body { padding: 0.95rem 1.05rem 1.05rem; display: grid; gap: 0.55rem; }
        .ek-venue-body h3 { margin: 0; font-family: var(--ek-font-display); font-size: 1.08rem; font-weight: 700; }
        .ek-venue-body h3 a { color: var(--text); text-decoration: none; }
        .ek-venue-cities { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.55rem; font-size: 0.82rem; }
        .ek-venue-cities a { color: var(--muted); text-decoration: none; font-weight: 500; }
        .ek-venue-cities a:hover { color: var(--plum); }
        .ek-venue-cities i { color: var(--border); font-style: normal; }

        /* ---------- 3. IN-HOUSE SERVICES ---------- */
        .ek-svc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.15rem; }

        .ek-svc-card {
          position: relative;
          display: grid;
          gap: 0.65rem;
          align-content: space-between;
          min-height: 12.5rem;
          padding: 1.35rem;
          border-radius: 18px;
          border: 1px solid var(--border);
          background:
            radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--plum) 14%, transparent), transparent 62%),
            linear-gradient(155deg, var(--surface) 0%, var(--soft) 100%);
          transition: border-color 180ms ease-out, transform 180ms ease-out;
        }
        .ek-svc-card:hover { border-color: var(--plum); transform: translateY(-2px); }
        .ek-svc-card h3 { margin: 0.25rem 0 0; font-family: var(--ek-font-display); font-size: 1.15rem; }
        .ek-svc-card p { margin: 0; font-size: 0.86rem; line-height: 1.55; color: var(--muted); }

        /* ---------- 4. POPULAR SEARCHES + CATEGORIES ---------- */
        .ek-search-chips { display: flex; flex-wrap: wrap; gap: 0.55rem; }
        .ek-search-chips a {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.5rem 1rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 0.86rem;
          font-weight: 600;
          text-decoration: none;
          box-shadow: var(--shadow);
          transition: border-color 160ms ease-out, color 160ms ease-out, background 160ms ease-out;
        }
        .ek-search-chips a:hover { border-color: var(--plum); color: var(--plum); background: var(--soft-gold); }
        .ek-search-chips svg { color: var(--plum); }

        .ek-city-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
          padding: 0.85rem 1rem;
          border-radius: 14px;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
        }

        .ek-city-pill {
          padding: 0.3rem 0.8rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--page);
          color: var(--text);
          font-size: 0.8rem;
          font-weight: 600;
          text-decoration: none;
          transition: border-color 160ms ease-out, background 160ms ease-out, color 160ms ease-out;
        }
        .ek-city-pill:hover,
        .ek-city-pill[data-active="true"] { border-color: var(--plum); background: var(--soft-gold); color: var(--plum-dark); }

        .ek-cat-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.9rem; }

        .ek-cat-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          overflow: hidden;
          text-decoration: none;
          color: var(--text);
          box-shadow: var(--shadow);
          display: grid;
          transition: transform 200ms var(--ek-ease), border-color 180ms ease-out, box-shadow 200ms ease-out;
        }
        .ek-cat-card:hover { transform: translateY(-3px); border-color: var(--plum); box-shadow: var(--shadow-hover); }

        .ek-cat-photo {
          position: relative;
          height: 6.5rem;
          background: linear-gradient(145deg, var(--soft) 0%, var(--soft-gold) 100%);
          display: grid;
          place-items: center;
          overflow: hidden;
          color: var(--primary);
        }

        .ek-cat-icon-badge {
          width: 2.85rem;
          height: 2.85rem;
          border-radius: 999px;
          background: var(--surface);
          border: 1px solid var(--border);
          display: grid;
          place-items: center;
          color: var(--plum);
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
        }

        .ek-cat-photo img { width: 100%; height: 100%; object-fit: cover; transition: transform 420ms var(--ek-ease); }
        .ek-cat-card:hover .ek-cat-photo img { transform: scale(1.06); }

        .ek-cat-caption { padding: 0.7rem 0.55rem; text-align: center; display: grid; gap: 0.12rem; }
        .ek-cat-caption strong { font-size: 0.86rem; font-weight: 700; color: var(--text); }
        .ek-cat-caption span { font-size: 0.72rem; color: var(--muted); }

        /* ---------- 5. PLANNER BANNER ---------- */
        .ek-planner {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
          gap: clamp(1.25rem, 3vw, 2.5rem);
          align-items: center;
          padding: clamp(1.5rem, 3.5vw, 2.5rem);
          border-radius: 22px;
          background: linear-gradient(125deg, var(--plum-dark) 0%, var(--plum) 100%);
          color: #fff;
        }
        .ek-planner h2 { color: #fff; font-size: clamp(1.35rem, 2.4vw, 1.8rem); }
        .ek-planner > div > p { margin: 0.5rem 0 0; max-width: 46ch; font-size: 0.92rem; line-height: 1.6; color: rgba(255,255,255,0.88); }
        .ek-planner-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 1.1rem; }
        .ek-planner-btn { background: #fff; color: var(--plum-dark); font-weight: 700; border-radius: 12px; min-height: 2.75rem; padding-inline: 1.3rem; }
        .ek-planner-btn-ghost { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,0.55); font-weight: 600; border-radius: 12px; min-height: 2.75rem; padding-inline: 1.3rem; }
        .ek-perks { display: grid; gap: 0.7rem; }
        .ek-perk {
          display: grid;
          gap: 0.15rem;
          padding: 0.8rem 1rem;
          border-radius: 14px;
          background: rgba(255,255,255,0.12);
          border: 1px solid rgba(255,255,255,0.2);
        }
        .ek-perk strong { font-size: 0.94rem; }
        .ek-perk span { font-size: 0.82rem; color: rgba(255,255,255,0.84); }

        /* ---------- 6. FEATURED VENDORS ---------- */
        .ek-featured-controls { display: flex; flex-wrap: wrap; gap: 0.55rem; }
        .ek-featured-controls select {
          width: auto;
          min-height: 2.3rem;
          padding: 0.25rem 0.85rem;
          font-size: 0.82rem;
          border-radius: 999px;
          cursor: pointer;
        }

        .ek-featured-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.35rem; }

        .ek-vendor-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: var(--shadow);
          display: grid;
          align-content: space-between;
          transition: transform 220ms var(--ek-ease), box-shadow 220ms ease-out, border-color 200ms ease-out;
        }
        .ek-vendor-card:hover {
          transform: translateY(-3px);
          box-shadow: var(--shadow-hover);
          border-color: color-mix(in srgb, var(--plum) 55%, var(--border));
        }

        .ek-vendor-media {
          position: relative;
          aspect-ratio: 16 / 10;
          max-height: 12.75rem;
          background: var(--soft);
          display: grid;
          place-items: center;
          overflow: hidden;
          color: var(--primary);
        }
        .ek-vendor-media img { width: 100%; height: 100%; object-fit: cover; transition: transform 480ms var(--ek-ease); }
        .ek-vendor-card:hover .ek-vendor-media img { transform: scale(1.05); }

        .ek-verified {
          position: absolute;
          left: 0.7rem;
          bottom: 0.7rem;
          padding: 0.22rem 0.6rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.94);
          color: var(--text);
          font-size: 0.7rem;
          font-weight: 700;
        }

        .ek-heart {
          position: absolute;
          top: 0.65rem;
          right: 0.65rem;
          width: 2.15rem;
          height: 2.15rem;
          display: grid;
          place-items: center;
          padding: 0;
          border: 0;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.94);
          color: var(--plum);
          font-size: 1rem;
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.14);
        }

        .ek-vendor-body { padding: 1rem 1.05rem; display: grid; gap: 0.5rem; }
        .ek-vendor-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; }
        .ek-vendor-title { margin: 0; font-family: var(--ek-font-display); font-size: 1.02rem; font-weight: 700; color: var(--text); }

        .ek-rating-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          padding: 0.15rem 0.45rem;
          border-radius: 6px;
          background: var(--success-bg);
          color: var(--success-fg);
          font-size: 0.76rem;
          font-weight: 700;
          white-space: nowrap;
        }

        .ek-vendor-sub {
          margin: 0;
          font-size: 0.84rem;
          color: var(--muted);
          line-height: 1.45;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .ek-vendor-foot {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.6rem;
          padding-top: 0.7rem;
          margin-top: 0.25rem;
          border-top: 1px solid var(--border);
          flex-wrap: wrap;
        }

        /* ---------- 7. GALLERY / STORIES / BLOG ---------- */
        .ek-gallery-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.85rem; }

        .ek-gallery-tile {
          display: grid;
          place-items: center;
          gap: 0.55rem;
          aspect-ratio: 1 / 1.05;
          padding: 0.75rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background:
            radial-gradient(90% 80% at 80% 10%, color-mix(in srgb, var(--plum) 16%, transparent), transparent 70%),
            linear-gradient(160deg, var(--surface) 0%, var(--soft-gold) 100%);
          color: var(--plum);
          text-align: center;
          text-decoration: none;
          transition: transform 200ms var(--ek-ease), border-color 180ms ease-out;
        }
        .ek-gallery-tile:hover { transform: translateY(-3px); border-color: var(--plum); }
        .ek-gallery-tile span { font-size: 0.84rem; font-weight: 700; color: var(--text); }

        .ek-story-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.15rem; }

        .ek-story-card {
          display: grid;
          align-content: space-between;
          gap: 1.5rem;
          min-height: 11rem;
          padding: 1.2rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
          text-decoration: none;
          color: var(--text);
          transition: transform 200ms var(--ek-ease), border-color 180ms ease-out;
        }
        .ek-story-card:hover { transform: translateY(-3px); border-color: var(--plum); }
        .ek-story-card h3 { margin: 0; font-family: var(--ek-font-display); font-size: 1.05rem; line-height: 1.35; }
        .ek-story-meta { font-size: 0.76rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--plum); }
        .ek-story-card em { font-style: normal; font-size: 0.84rem; font-weight: 600; color: var(--muted); }

        /* ---------- 8. OCCASIONS ---------- */
        .ek-occasion-tabs { display: flex; flex-wrap: wrap; gap: 0.35rem 1.5rem; border-bottom: 1px solid var(--border); }

        .ek-occasion-tab {
          position: relative;
          padding: 0.65rem 0;
          border: 0;
          background: transparent;
          color: var(--muted);
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          transition: color 160ms ease-out;
        }
        .ek-occasion-tab::after {
          content: "";
          position: absolute;
          left: 0; right: 0; bottom: -1px;
          height: 2px;
          background: var(--plum);
          transform: scaleX(0);
          transform-origin: left;
          transition: transform 240ms var(--ek-ease);
        }
        .ek-occasion-tab[data-active="true"] { color: var(--text); }
        .ek-occasion-tab[data-active="true"]::after { transform: scaleX(1); }

        .ek-occasion-panel {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem 2rem;
          padding-top: 1.15rem;
        }
        .ek-occasion-panel h3 { margin: 0; font-size: clamp(1.08rem, 1.7vw, 1.3rem); }
        .ek-occasion-panel p { margin: 0.3rem 0 0; max-width: 52ch; font-size: 0.88rem; color: var(--muted); line-height: 1.55; }

        /* ---------- 9. BUDGET ESTIMATOR ---------- */
        .ek-estimator {
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
          border-radius: 18px;
          overflow: hidden;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
        }
        .ek-est-controls { display: grid; gap: 1.35rem; padding: clamp(1.25rem, 3vw, 2rem); align-content: start; }
        .ek-est-label { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; font-weight: 600; font-size: 0.9rem; color: var(--text); }
        .ek-est-label output { font-family: var(--ek-font-display); font-size: 1.1rem; font-weight: 700; color: var(--plum); }
        .ek-est-scale { display: flex; justify-content: space-between; font-size: 0.74rem; color: var(--muted); margin-top: 0.3rem; }
        .ek-est-tiers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.55rem; margin-top: 0.6rem; }

        .ek-est-tier {
          display: grid;
          gap: 0.1rem;
          padding: 0.65rem 0.75rem;
          text-align: left;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: transparent;
          color: var(--text);
          cursor: pointer;
          transition: border-color 180ms ease-out, background 180ms ease-out;
        }
        .ek-est-tier:hover { border-color: var(--plum); }
        .ek-est-tier[data-active="true"] { border-color: var(--plum); background: var(--soft-gold); }
        .ek-est-tier strong { font-size: 0.88rem; }
        .ek-est-tier span { font-size: 0.74rem; color: var(--muted); }

        .ek-est-chips { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.6rem; }
        .ek-est-chip {
          min-height: 2.2rem;
          padding: 0.3rem 0.85rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: transparent;
          color: var(--muted);
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: background 160ms ease-out, color 160ms ease-out, border-color 160ms ease-out;
        }
        .ek-est-chip[data-active="true"] { background: var(--text); border-color: var(--text); color: var(--surface); }

        .ek-est-summary {
          display: grid;
          gap: 1.15rem;
          align-content: center;
          padding: clamp(1.25rem, 3vw, 2rem);
          background: linear-gradient(160deg, var(--soft) 0%, var(--soft-gold) 100%);
          border-left: 1px solid var(--border);
        }
        .ek-est-total { font-family: var(--ek-font-display); font-size: clamp(1.6rem, 2.6vw, 2.05rem); font-weight: 700; line-height: 1.1; color: var(--text); margin-top: 0.25rem; }
        .ek-est-bar { display: flex; gap: 3px; height: 0.45rem; border-radius: 999px; overflow: hidden; }
        .ek-est-rows { display: grid; gap: 0.15rem; margin: 0; padding: 0; list-style: none; }
        .ek-est-rows li {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          padding: 0.48rem 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 80%, transparent);
          font-size: 0.86rem;
        }
        .ek-est-rows li:last-child { border-bottom: 0; }
        .ek-est-rows .ek-dot { width: 0.5rem; height: 0.5rem; border-radius: 999px; display: inline-block; margin-right: 0.55rem; }

        /* ---------- 10. HOW IT WORKS ---------- */
        .ek-steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.15rem; }

        .ek-step {
          display: grid;
          gap: 0.75rem;
          align-content: start;
          justify-items: start;
          padding: 1rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--surface);
          text-align: left;
          cursor: pointer;
          color: var(--text);
          transition: border-color 180ms ease-out, box-shadow 180ms ease-out, transform 180ms ease-out;
        }
        .ek-step[data-active="true"],
        .ek-step:hover { border-color: var(--plum); box-shadow: var(--shadow); transform: translateY(-2px); }

        .ek-step-circle {
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: var(--soft);
          color: var(--primary);
          transition: background 200ms var(--ek-ease), color 200ms var(--ek-ease);
        }
        .ek-step[data-active="true"] .ek-step-circle,
        .ek-step:hover .ek-step-circle { background: var(--plum); color: #fff; }

        .ek-step strong { display: block; font-family: var(--ek-font-display); font-size: 1rem; font-weight: 700; }
        .ek-step span.ek-step-short { display: block; margin-top: 0.15rem; font-size: 0.82rem; color: var(--muted); }

        .ek-step-rail { height: 3px; margin-top: 1.15rem; border-radius: 999px; background: var(--border); overflow: hidden; }
        .ek-step-rail > div { height: 100%; background: linear-gradient(90deg, var(--primary) 0%, var(--plum) 100%); transition: width 320ms var(--ek-ease); }

        .ek-step-detail {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 1rem 2rem;
          margin-top: 1.1rem;
          padding: 1rem 1.15rem;
          border-radius: 12px;
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .ek-step-detail p { margin: 0; max-width: 62ch; font-size: 0.9rem; line-height: 1.55; color: var(--muted); }

        /* ---------- 11. ABOUT + CONTACT ---------- */
        .ek-about { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr); gap: clamp(1.5rem, 3.5vw, 3rem); align-items: start; }
        .ek-about p { margin: 0.6rem 0 0; font-size: 0.92rem; line-height: 1.7; color: var(--muted); }

        .ek-benefits { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; margin-top: 1.25rem; }
        .ek-benefit {
          display: grid;
          gap: 0.35rem;
          align-content: start;
          padding: 0.95rem;
          border-radius: 14px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-top: 3px solid var(--benefit-color, var(--plum));
        }
        .ek-benefit h3 { margin: 0; font-family: var(--ek-font-display); font-size: 0.98rem; font-weight: 700; color: var(--text); }
        .ek-benefit p { margin: 0; line-height: 1.55; font-size: 0.83rem; color: var(--muted); }

        .ek-contact {
          display: grid;
          gap: 1rem;
          padding: clamp(1.25rem, 2.5vw, 1.75rem);
          border-radius: 18px;
          background: linear-gradient(160deg, var(--soft) 0%, var(--soft-gold) 100%);
          border: 1px solid var(--border);
        }
        .ek-contact h3 { margin: 0; font-size: 1.15rem; }
        .ek-contact dl { margin: 0; display: grid; gap: 0.8rem; }
        .ek-contact dt { font-size: 0.72rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
        .ek-contact dd { margin: 0.1rem 0 0; font-size: 0.9rem; font-weight: 600; color: var(--text); }
        .ek-contact a { color: var(--plum); text-decoration: none; }

        /* ---------- 12. FAQ + SUPPLIER ---------- */
        .ek-faq-split { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.85fr); gap: clamp(1.5rem, 3.5vw, 3rem); align-items: start; }
        .ek-faq-item { border-bottom: 1px solid var(--border); }
        .ek-faq-item:first-child { border-top: 1px solid var(--border); }

        .ek-faq-btn {
          width: 100%;
          padding: 1rem 0;
          border: 0;
          background: transparent;
          color: var(--text);
          font-size: 0.95rem;
          font-weight: 600;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1.25rem;
          text-align: left;
          cursor: pointer;
        }
        .ek-faq-btn:hover { color: var(--plum); }

        .ek-faq-icon { position: relative; width: 0.85rem; height: 0.85rem; flex-shrink: 0; }
        .ek-faq-icon::before,
        .ek-faq-icon::after { content: ""; position: absolute; background: currentColor; transition: transform 240ms var(--ek-ease); }
        .ek-faq-icon::before { left: 0; right: 0; top: 50%; height: 1.5px; transform: translateY(-50%); }
        .ek-faq-icon::after { top: 0; bottom: 0; left: 50%; width: 1.5px; transform: translateX(-50%); }
        .ek-faq-item[data-open="true"] .ek-faq-icon::after { transform: translateX(-50%) scaleY(0); }

        .ek-faq-answer { padding: 0 2rem 1.1rem 0; font-size: 0.88rem; line-height: 1.65; color: var(--muted); }

        .ek-concierge {
          position: sticky;
          top: 8rem;
          display: grid;
          gap: 0.9rem;
          padding: clamp(1.25rem, 2.5vw, 1.75rem);
          border-radius: 18px;
          background: linear-gradient(160deg, var(--soft) 0%, var(--soft-gold) 100%);
          border: 1px solid var(--border);
        }
        .ek-concierge h3 { margin: 0; font-size: clamp(1.1rem, 1.7vw, 1.3rem); }
        .ek-concierge p { margin: 0; font-size: 0.88rem; line-height: 1.55; color: var(--muted); }
        .ek-concierge-note { padding-top: 0.75rem; border-top: 1px solid var(--border); font-size: 0.82rem; color: var(--muted); }

        .ek-supplier {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1.25rem 2rem;
          padding: clamp(1.5rem, 3.5vw, 2.5rem);
          border-radius: 20px;
          background: linear-gradient(120deg, var(--plum-dark) 0%, var(--plum) 100%);
          color: #fff;
        }
        .ek-supplier h2 { color: #fff; font-size: clamp(1.3rem, 2.3vw, 1.7rem); }
        .ek-supplier p { margin: 0.4rem 0 0; max-width: 46ch; font-size: 0.9rem; line-height: 1.55; color: rgba(255, 255, 255, 0.88); }
        .ek-supplier-btn { background: #fff; color: var(--plum-dark); font-weight: 700; border-radius: 12px; min-height: 2.75rem; padding-inline: 1.4rem; }

        .ek-save-toast {
          position: fixed;
          right: 1.25rem;
          bottom: 1.25rem;
          z-index: 60;
          padding: 0.72rem 1.05rem;
          border-radius: 12px;
          background: var(--toast-bg);
          color: var(--toast-fg);
          font-size: 0.86rem;
          font-weight: 600;
          box-shadow: var(--shadow-hover);
          animation: ekFadeInUp 220ms ease-out both;
        }

        .ek-home-shell button:focus-visible,
        .ek-home-shell a:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

        @media (max-width: 64rem) {
          .ek-hero-grid { grid-template-columns: 1fr; }
          .ek-wmg-search { width: 100%; }
          .ek-venue-grid,
          .ek-svc-grid,
          .ek-story-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-cat-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .ek-gallery-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .ek-featured-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-planner { grid-template-columns: 1fr; }
          .ek-estimator { grid-template-columns: 1fr; }
          .ek-est-summary { border-left: 0; border-top: 1px solid var(--border); }
          .ek-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-step-rail { display: none; }
          .ek-about,
          .ek-faq-split { grid-template-columns: 1fr; }
          .ek-concierge { position: static; }
        }

        @media (max-width: 48rem) {
          .ek-save-toast { left: 1rem; right: 1rem; bottom: 5.2rem; text-align: center; }
        }

        @media (max-width: 40rem) {
          .ek-home-shell { --ek-gap-section: 2.25rem; }
          .ek-hero-grid { padding-block: 1.25rem 1.75rem; gap: 1.25rem; }
          .ek-hero-title { font-size: clamp(1.5rem, 6vw, 1.85rem); max-width: 100%; }
          .ek-hero-sub { font-size: 0.88rem; }
          .ek-wmg-search { grid-template-columns: 1fr; padding: 0.5rem; gap: 0.45rem; }
          .ek-showcase-card { border-radius: 16px; }
          .ek-venue-grid,
          .ek-svc-grid,
          .ek-story-grid,
          .ek-featured-grid,
          .ek-steps,
          .ek-benefits { grid-template-columns: 1fr; }
          .ek-cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
          .ek-cat-photo { height: 5rem; }
          .ek-gallery-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-featured-controls { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
          .ek-featured-controls select { width: 100%; }
          .ek-featured-controls select:last-child { grid-column: 1 / -1; }
          .ek-occasion-tabs { flex-wrap: nowrap; overflow-x: auto; gap: 1.25rem; scrollbar-width: none; }
          .ek-occasion-tab { flex-shrink: 0; }
          .ek-planner,
          .ek-supplier { border-radius: 16px; padding: 1.35rem; }
          .ek-supplier-btn { width: 100%; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ek-hero-copy,
          .ek-hero-showcase,
          .ek-save-toast { animation: none !important; }
          .ek-home-shell * { transition-duration: 0.01ms !important; }
        }
      `}</style>

      {/* 1. HERO (design unchanged) */}
      <section className="ek-hero-band">
        <div className="container ek-hero-grid">
          <div className="ek-hero-copy">
            <span className="ek-hero-badge">Curated Wedding &amp; Event Marketplace</span>

            <h1 className="ek-display ek-hero-title">
              Your Celebration, <span>Planned Perfectly</span>
            </h1>

            <p className="ek-hero-sub">
              Discover KYC-verified venues, caterers, photographers &amp; decorators across India — compare quotes and bundle everything in one custom package.
            </p>

            <form className="ek-wmg-search" onSubmit={handleSearch} aria-label="Find event vendors">
              <label className="ek-search-field">
                <span>Vendor category</span>
                <select value={heroCategoryId} onChange={(e) => setHeroCategoryId(e.target.value)}>
                  <option value="">All services</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ek-search-field">
                <span>City</span>
                <select value={cityId} onChange={(e) => setCityId(e.target.value)}>
                  <option value="">All India</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ek-search-field">
                <span>Event date</span>
                <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              </label>

              <button type="submit" className="btn btn-primary ek-search-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span>Get Started</span>
              </button>
            </form>

            <div className="ek-hero-meta-row">
              <span>
                <strong>{categories.length || 6}+</strong> categories
              </span>
              <span>
                <strong>{featuredListings.length}+</strong> active services
              </span>
              <span>
                Quotes in <strong>24–48h</strong>
              </span>
            </div>

            {popularChips.length > 0 && (
              <div className="ek-popular-row">
                <span style={{ fontWeight: 600 }}>Popular:</span>
                {popularChips.map((chip) => (
                  <Link key={chip.to} to={chip.to}>
                    {chip.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div
            className="ek-hero-showcase"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            onFocus={() => setHeroPaused(true)}
            onBlur={() => setHeroPaused(false)}
          >
            <div className="ek-showcase-card" role="region" aria-roledescription="carousel" aria-label="Featured celebration showcase">
              {heroGalleryTiles.map((tile, idx) => (
                <Link
                  key={`${idx}-${tile.label}`}
                  to={tile.to}
                  className="ek-showcase-slide"
                  data-active={idx === safeSlideIdx}
                  aria-hidden={idx !== safeSlideIdx}
                  tabIndex={idx === safeSlideIdx ? 0 : -1}
                >
                  <img src={tile.src} alt={tile.alt} style={{ objectPosition: tile.pos }} />
                </Link>
              ))}
            </div>

            <div className="ek-showcase-footer">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--plum)" }}>{activeTile?.tag}</div>
                <strong style={{ fontSize: "0.88rem", color: "var(--text)" }}>{activeTile?.label}</strong>
              </div>

              <div className="ek-showcase-thumbs" role="tablist" aria-label="Switch showcase highlight">
                {heroGalleryTiles.map((tile, idx) => (
                  <button
                    key={`${idx}-${tile.shortLabel}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeSlideIdx}
                    className="ek-thumb-pill"
                    data-active={idx === safeSlideIdx}
                    onClick={() => setHeroSlideIdx(idx)}
                  >
                    <img src={tile.src} alt="" style={{ objectPosition: tile.pos }} />
                    <span>{tile.shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {catalogError && (
        <div className="container">
          <div className="alert alert-error" role="alert" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <span>{catalogError}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadCatalog()}>
              Retry
            </button>
          </div>
        </div>
      )}

      {/* 2. POPULAR VENUE SEARCHES */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Popular Venue Searches</h2>
            <p className="ek-lede">Find the right space for your guest count, style and city.</p>
          </div>
          <Link to={venueCat ? `/services?category=${venueCat.id}` : "/services"} className="ek-link">
            View all venues →
          </Link>
        </div>

        <div className="ek-venue-grid">
          {VENUE_TYPES.map((v) => {
            const img = v.img ?? venuePhoto;
            return (
              <article key={v.q} className="ek-venue-card">
                <Link to={venueLink(v.q)} className="ek-venue-media" aria-label={v.label}>
                  {img ? <img src={img} alt="" loading="lazy" /> : <CategoryGlyph name="venue" size={40} />}
                </Link>
                <div className="ek-venue-body">
                  <h3>
                    <Link to={venueLink(v.q)}>{v.label}</Link>
                  </h3>
                  <div className="ek-venue-cities">
                    {cities.slice(0, 3).map((c, i) => (
                      <span key={c.id} style={{ display: "inline-flex", gap: "0.55rem" }}>
                        <Link to={venueLink(v.q, c.id)}>{c.name}</Link>
                        {i < Math.min(cities.length, 3) - 1 && <i>|</i>}
                      </span>
                    ))}
                    <Link to={venueLink(v.q)} className="ek-link" style={{ marginLeft: "auto" }}>
                      More
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. EVENT KARYA IN-HOUSE SERVICES */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Event Karya Services</h2>
            <p className="ek-lede">Tools built in-house to estimate costs, bundle vendors and compare quotes.</p>
          </div>
        </div>

        <div className="ek-svc-grid">
          {INHOUSE_SERVICES.map((s) => (
            <div key={s.title} className="ek-svc-card">
              <div>
                <span className="badge badge-gold" style={{ width: "fit-content" }}>
                  {s.tag}
                </span>
                <h3>{s.title}</h3>
                <p style={{ marginTop: "0.4rem" }}>{s.copy}</p>
              </div>
              {s.to.startsWith("#") ? (
                <a href={s.to} className="btn btn-secondary btn-sm" style={{ width: "fit-content" }}>
                  {s.cta} →
                </a>
              ) : (
                <Link to={s.to} className="btn btn-secondary btn-sm" style={{ width: "fit-content" }}>
                  {s.cta} →
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. POPULAR SEARCHES + EVENT CATEGORIES */}
      <section className="container">
        {popularChips.length > 0 && (
          <div style={{ marginBottom: "2.25rem" }}>
            <div className="ek-section-head" style={{ marginBottom: "0.85rem" }}>
              <h2 className="ek-display ek-section-title">Popular Searches</h2>
            </div>
            <div className="ek-search-chips">
              {popularChips.map((chip) => (
                <Link key={chip.to} to={chip.to}>
                  <CategoryGlyph name={chip.label} size={16} />
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Event Categories</h2>
            <p className="ek-lede">Explore trusted specialists across decor, venues, catering and entertainment.</p>
          </div>
          <Link to="/services" className="ek-link">
            View all categories →
          </Link>
        </div>

        {loadingInitial && categories.length === 0 ? (
          <SkeletonCardGrid count={3} />
        ) : categories.length === 0 ? (
          <div className="card text-muted" style={{ textAlign: "center" }}>
            No active service categories yet.
          </div>
        ) : (
          <div className="ek-cat-grid">
            {categories.slice(0, 6).map((cat) => {
              const photo = categoryPhotoMap.get(cat.id);
              const count = cat.listing_count ?? 0;
              return (
                <Link key={cat.id} to={`/services?category=${cat.id}`} className="ek-cat-card">
                  <div className="ek-cat-photo">
                    {photo ? (
                      <img src={photo} alt="" loading="lazy" />
                    ) : (
                      <span className="ek-cat-icon-badge" aria-hidden="true">
                        <CategoryGlyph name={cat.icon || cat.name} size={22} />
                      </span>
                    )}
                  </div>
                  <div className="ek-cat-caption">
                    <strong>{cat.name}</strong>
                    <span>
                      {count} {count === 1 ? "vendor" : "vendors"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {cities.length > 0 && (
          <div className="ek-city-bar" style={{ marginTop: "1.15rem" }}>
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--muted)" }}>Popular Cities:</span>
            {cities.slice(0, 8).map((c) => (
              <Link key={c.id} to={`/services?city_id=${c.id}`} className="ek-city-pill" data-active={String(c.id) === cityId}>
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 5. PLANNER BANNER */}
      <section className="container">
        <div className="ek-planner">
          <div>
            <h2 className="ek-display">Plan your event the smart way</h2>
            <p>
              Save ideas, shortlist vendors and send one unified request. Every verified supplier replies with a clear quote.
            </p>
            <div className="ek-planner-actions">
              <Link to="/package-builder" className="btn ek-planner-btn">
                Launch Package Builder
              </Link>
              <Link to="/customer/dashboard" className="btn ek-planner-btn-ghost">
                My Requests
              </Link>
            </div>
          </div>
          <div className="ek-perks">
            {PLANNER_PERKS.map((p) => (
              <div key={p.title} className="ek-perk">
                <strong>{p.title}</strong>
                <span>{p.copy}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. FEATURED VENDORS */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Featured Vendors in {placeHeading}</h2>
            <p className="ek-lede">Shortlist top-rated vendors or add them directly into your custom Event Package.</p>
          </div>

          <div className="ek-featured-controls">
            <select aria-label="Filter featured by category" value={featuredCatId} onChange={(e) => setFeaturedCatId(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select aria-label="Filter featured by budget" value={featuredMaxPrice} onChange={(e) => setFeaturedMaxPrice(e.target.value)}>
              <option value="">Any budget</option>
              <option value="25000">Under ₹25,000</option>
              <option value="75000">Under ₹75,000</option>
              <option value="200000">Under ₹2 Lakh</option>
            </select>
            <select aria-label="Sort featured services" value={featuredSort} onChange={(e) => setFeaturedSort(e.target.value as typeof featuredSort)}>
              <option value="newest">Sort: Newest</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {loadingFeatured ? (
          <SkeletonCardGrid count={3} />
        ) : featuredListings.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "2.5rem 1.25rem", display: "grid", gap: "0.75rem", justifyItems: "center" }}>
            <strong style={{ fontSize: "1rem" }}>No live vendors in {placeHeading} yet</strong>
            <p className="text-muted ek-small" style={{ margin: 0, maxWidth: "46ch" }}>
              Clear the category or budget filters, or change your location in the header to explore more cities.
            </p>
            <Link className="btn btn-primary btn-sm" to="/services">
              Browse Full Directory
            </Link>
          </div>
        ) : (
          <div className="ek-featured-grid">
            {featuredListings.slice(0, 6).map((item) => {
              const saved = shortlistIds.includes(item.id);
              const inPackage = packageItems.some((p) => p.listingId === item.id);
              return (
                <article key={item.id} className="ek-vendor-card">
                  <div className="ek-vendor-media">
                    {item.cover?.file_url ? (
                      <img src={item.cover.file_url} alt={item.title} loading="lazy" />
                    ) : (
                      <CategoryGlyph name={item.category.name} size={36} />
                    )}
                    <span className="ek-verified">✓ Verified</span>
                    <button
                      type="button"
                      className="ek-heart"
                      aria-label={saved ? "Remove from saved services" : "Save service"}
                      aria-pressed={saved}
                      onClick={() => handleToggleSave(item.id, item.business_name)}
                    >
                      {saved ? "♥" : "♡"}
                    </button>
                  </div>

                  <div className="ek-vendor-body">
                    <div className="ek-vendor-top">
                      <div>
                        <h3 className="ek-vendor-title">{item.business_name}</h3>
                        <span className="ek-caption text-muted">
                          {item.category.name} · {item.supplier_city || "India"}
                        </span>
                      </div>
                      {item.rating_average != null && (
                        <span className="ek-rating-pill">
                          ★ {Number(item.rating_average).toFixed(1)}
                          <span style={{ opacity: 0.78 }}>({item.rating_count ?? 0})</span>
                        </span>
                      )}
                    </div>

                    <p className="ek-vendor-sub">{item.title}</p>

                    <div className="ek-vendor-foot">
                      <div>
                        <strong style={{ color: "var(--plum)", fontSize: "0.96rem" }}>{formatINR(item.price)}</strong>{" "}
                        <span className="ek-caption text-muted">{formatPriceUnit(item.price_unit)}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                        <Link className="ek-link" to={`/services/${item.id}`}>
                          Details
                        </Link>
                        <button
                          type="button"
                          className={`btn btn-sm ${inPackage ? "btn-gold" : "btn-primary"}`}
                          onClick={() => handleQuickAddToPackage(item)}
                        >
                          {inPackage ? "In Package ✓" : "+ Add"}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. GALLERY TO LOOK FOR */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Gallery To Look For</h2>
            <p className="ek-lede">Browse inspiration for every ceremony, from mandaps to mehndi.</p>
          </div>
          <Link to="/gallery" className="ek-link">
            Open full gallery →
          </Link>
        </div>
        <div className="ek-gallery-grid">
          {GALLERY_TOPICS.map((g) => (
            <Link key={g.slug} to={`/gallery?topic=${g.slug}`} className="ek-gallery-tile">
              <CategoryGlyph name={g.label} size={30} />
              <span>{g.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 8. REAL CELEBRATIONS */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Real Celebration Stories</h2>
            <p className="ek-lede">See how real families planned and styled their events.</p>
          </div>
          <Link to="/real-events" className="ek-link">
            All stories →
          </Link>
        </div>
        <div className="ek-story-grid">
          {REAL_STORIES.map((s) => (
            <Link key={s.title} to={s.to} className="ek-story-card">
              <div style={{ display: "grid", gap: "0.55rem" }}>
                <span className="ek-story-meta">{s.meta}</span>
                <h3>{s.title}</h3>
              </div>
              <em>Read story →</em>
            </Link>
          ))}
        </div>
      </section>

      {/* 9. PLAN BY OCCASION */}
      {eventTypes.length > 0 && (
        <section className="container">
          <div className="ek-section-head">
            <div>
              <h2 className="ek-display ek-section-title">Plan by occasion</h2>
              <p className="ek-lede">Pick a celebration type to preview matching vendors or open a pre-filled package.</p>
            </div>
            <Link to="/package-builder" className="ek-link">
              Build a custom package →
            </Link>
          </div>

          <div className="ek-occasion-tabs" role="tablist" aria-label="Event types">
            {eventTypes.slice(0, 8).map((ev, idx) => (
              <button
                key={ev.id}
                type="button"
                role="tab"
                aria-selected={idx === activeOccasionIdx}
                className="ek-occasion-tab"
                data-active={idx === activeOccasionIdx}
                onClick={() => setActiveOccasionIdx(idx)}
              >
                {ev.name}
              </button>
            ))}
          </div>

          {selectedOccasion && (
            <div className="ek-occasion-panel">
              <div>
                <h3 className="ek-display">
                  Planning a {selectedOccasion.name} in {placeHeading}?
                </h3>
                <p>
                  Shortlist venues, caterers, and decorators for your {selectedOccasion.name} and receive competitive quotes from verified vendors.
                </p>
              </div>
              <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
                <Link to={`/services?event_type_id=${selectedOccasion.id}`} className="btn btn-secondary btn-sm">
                  Browse vendors
                </Link>
                <Link
                  to="/package-builder"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    updateDetails({
                      eventTypeId: selectedOccasion.id,
                      eventTypeName: selectedOccasion.name,
                    })
                  }
                >
                  Start {selectedOccasion.name} Package →
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 10. BUDGET ESTIMATOR */}
      <section id="budget-estimator" className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Estimate your event budget</h2>
            <p className="ek-lede">Adjust guests, style, and services to see an indicative total before you customize.</p>
          </div>
        </div>

        <div className="ek-estimator">
          <div className="ek-est-controls">
            <div>
              <div className="ek-est-label">
                <label htmlFor="ek-est-guests">Expected guests</label>
                <output htmlFor="ek-est-guests">{estGuests}</output>
              </div>
              <input
                id="ek-est-guests"
                type="range"
                min={50}
                max={800}
                step={25}
                value={estGuests}
                onChange={(e) => setEstGuests(Number(e.target.value))}
                style={{ accentColor: "var(--plum)", width: "100%", cursor: "pointer", marginTop: "0.75rem" }}
              />
              <div className="ek-est-scale">
                <span>50 intimate</span>
                <span>350 mid-size</span>
                <span>800 grand</span>
              </div>
            </div>

            <div>
              <div className="ek-est-label">
                <span>Celebration style</span>
              </div>
              <div className="ek-est-tiers">
                {ESTIMATOR_TIERS.map((tier) => (
                  <button
                    key={tier.key}
                    type="button"
                    className="ek-est-tier"
                    data-active={estTierKey === tier.key}
                    aria-pressed={estTierKey === tier.key}
                    onClick={() => setEstTierKey(tier.key)}
                  >
                    <strong>{tier.label}</strong>
                    <span>{tier.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="ek-est-label">
                <span>Services included</span>
              </div>
              <div className="ek-est-chips">
                {ESTIMATOR_SERVICES.map((srv) => {
                  const active = estIncluded.includes(srv.key);
                  return (
                    <button
                      key={srv.key}
                      type="button"
                      className="ek-est-chip"
                      data-active={active}
                      aria-pressed={active}
                      onClick={() => toggleEstimatorService(srv.key)}
                    >
                      {srv.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="ek-est-summary">
            <div>
              <span className="text-muted" style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                Estimated total · {estTier.label}
              </span>
              <div className="ek-est-total">{formatINR(estimatorBreakdown.total)}</div>
            </div>

            <div className="ek-est-bar" aria-hidden="true">
              {estimatorBreakdown.rows.map((row) => {
                const pct = estimatorBreakdown.total > 0 ? Math.max(8, (row.amount / estimatorBreakdown.total) * 100) : 0;
                return <div key={row.key} style={{ width: `${pct}%`, background: row.color, transition: "width 240ms ease-out" }} />;
              })}
            </div>

            <ul className="ek-est-rows">
              {estimatorBreakdown.rows.map((row) => (
                <li key={row.key}>
                  <span style={{ display: "inline-flex", alignItems: "center", fontWeight: 600, color: "var(--text)" }}>
                    <span className="ek-dot" style={{ background: row.color }} />
                    {row.label}
                  </span>
                  <span style={{ fontWeight: 700 }}>{formatINR(row.amount)}</span>
                </li>
              ))}
            </ul>

            <Link
              to="/package-builder"
              className="btn btn-gold"
              style={{ width: "100%", minHeight: "2.85rem" }}
              onClick={() =>
                updateDetails({
                  guestCount: String(estGuests),
                  budget: String(estimatorBreakdown.total),
                })
              }
            >
              Build a package with this budget →
            </Link>
          </div>
        </div>
      </section>

      {/* 11. HOW IT WORKS */}
      <section id="how-it-works" className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">How Event Karya works</h2>
            <p className="ek-lede">From first idea to confirmed vendors, in four simple steps.</p>
          </div>
        </div>

        <div className="ek-steps">
          {WORKFLOW_STEPS.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              className="ek-step"
              data-active={activeStep === idx}
              aria-pressed={activeStep === idx}
              onMouseEnter={() => setActiveStep(idx)}
              onClick={() => setActiveStep(idx)}
            >
              <span className="ek-step-circle" aria-hidden="true">
                <StepIcon kind={st.kind} />
              </span>
              <span>
                <strong>{st.title}</strong>
                <span className="ek-step-short">{st.short}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="ek-step-rail" aria-hidden="true">
          <div style={{ width: `${((activeStep + 1) / WORKFLOW_STEPS.length) * 100}%` }} />
        </div>

        <div className="ek-step-detail">
          <p>{activeWorkflowStep.copy}</p>
          <Link to={activeWorkflowStep.ctaTo} className="btn btn-primary btn-sm">
            {activeWorkflowStep.ctaLabel}
          </Link>
        </div>
      </section>

      {/* 12. LATEST BLOGS */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Latest From The Blog</h2>
            <p className="ek-lede">Planning guides, vendor tips and trends from the Event Karya team.</p>
          </div>
          <Link to="/blog" className="ek-link">
            Read the blog →
          </Link>
        </div>
        <div className="ek-story-grid">
          {BLOG_POSTS.map((b) => (
            <Link key={b.title} to={b.to} className="ek-story-card">
              <div style={{ display: "grid", gap: "0.55rem" }}>
                <span className="ek-story-meta">{b.meta}</span>
                <h3>{b.title}</h3>
              </div>
              <em>Read more →</em>
            </Link>
          ))}
        </div>
      </section>

      {/* 13. ABOUT + CONTACT */}
      <section className="container">
        <div className="ek-about">
          <div>
            <h2 className="ek-display ek-section-title">Event Karya: Your Personal Event Planner</h2>
            <p>
              Event Karya is an event planning marketplace where you can find verified venues, caterers, photographers and decorators, compare transparent quotes and bundle everything into one request. Whether you are planning a wedding, an engagement or a corporate celebration, you no longer need to spend hours chasing vendors one by one.
            </p>
            <div className="ek-benefits">
              {BENEFIT_CARDS.map((b) => (
                <div key={b.title} className="ek-benefit" style={{ ["--benefit-color" as string]: b.color }}>
                  <h3>{b.title}</h3>
                  <p>{b.copy}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="ek-contact">
            <h3 className="ek-display">Contact us for the best deals</h3>
            <dl>
              <div>
                <dt>For Vendors</dt>
                <dd>
                  <a href={`mailto:${CONTACT.vendorEmail}`}>{CONTACT.vendorEmail}</a>
                </dd>
              </div>
              <div>
                <dt>For Customers</dt>
                <dd>
                  <a href={`mailto:${CONTACT.userEmail}`}>{CONTACT.userEmail}</a>
                </dd>
              </div>
              <div>
                <dt>Call us</dt>
                <dd>
                  <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>{CONTACT.phone}</a>
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      {/* 14. FAQ */}
      <section className="container">
        <div className="ek-section-head">
          <div>
            <h2 className="ek-display ek-section-title">Questions, answered</h2>
            <p className="ek-lede">Everything you need to know about building packages and comparing quotes.</p>
          </div>
          <Link to="/customer/support" className="ek-link">
            Visit the Help Center →
          </Link>
        </div>

        <div className="ek-faq-split">
          <div>
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="ek-faq-item" data-open={isOpen}>
                  <button type="button" className="ek-faq-btn" aria-expanded={isOpen} onClick={() => setOpenFaqIdx(isOpen ? null : idx)}>
                    <span>{item.q}</span>
                    <span className="ek-faq-icon" aria-hidden="true" />
                  </button>
                  {isOpen && <div className="ek-faq-answer">{item.a}</div>}
                </div>
              );
            })}
          </div>

          <aside className="ek-concierge">
            <h3 className="ek-display">Start your event brief in 2 minutes</h3>
            <p>Bundle your venue, catering, decor, and photography into one request and let verified vendors send custom quotes.</p>
            <div style={{ display: "grid", gap: "0.55rem" }}>
              <Link to="/package-builder" className="btn btn-primary btn-sm">
                Launch Package Builder
              </Link>
              <Link to="/services" className="btn btn-secondary btn-sm">
                Browse all suppliers
              </Link>
            </div>
            <div className="ek-concierge-note">No booking fee. KYC-verified partners only.</div>
          </aside>
        </div>
      </section>

      {/* 15. SUPPLIER CALLOUT */}
      <section className="container">
        <div className="ek-supplier">
          <div>
            <h2 className="ek-display">Bring your business to the celebration</h2>
            <p>Get discovered by event planners and customers across India.</p>
          </div>
          <Link className="btn ek-supplier-btn" to={user ? "/supplier/profile" : "/register"}>
            Register your business →
          </Link>
        </div>
      </section>

      {saveNotice && (
        <div className="ek-save-toast" role="status" aria-live="polite">
          {saveNotice}
        </div>
      )}
    </div>
  );
}

export default HomePage;