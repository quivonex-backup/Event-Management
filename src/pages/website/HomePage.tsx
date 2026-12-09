import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import heroCateringImg from "../../assets/hero-catering.jpg";
import heroDecorImg from "../../assets/hero-decor.jpg";
import heroVenueImg from "../../assets/hero-venue.jpg";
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

function StepIcon({ kind }: { kind: "search" | "clipboard" | "quotes" | "handshake" }) {
  if (kind === "search") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    );
  }
  if (kind === "clipboard") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        <path d="M9 12h6" />
        <path d="M9 16h4" />
      </svg>
    );
  }
  if (kind === "quotes") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="9" y1="15" x2="15" y2="15" />
        <line x1="9" y1="11" x2="12" y2="11" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function CategoryGlyph({ name }: { name: string }): ReactNode {
  const n = name.toLowerCase();
  if (n.includes("venue") || n.includes("hall")) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21h18" />
        <path d="M5 21V7l7-4 7 4v14" />
        <path d="M9 21v-6h6v6" />
      </svg>
    );
  }
  if (n.includes("cater") || n.includes("food")) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 14h18" />
        <path d="M5 14a7 7 0 0 1 14 0" />
        <path d="M12 7V5" />
        <path d="M4 18h16" />
      </svg>
    );
  }
  if (n.includes("photo") || n.includes("cam")) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  }
  if (n.includes("decor")) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2l2.4 5.4L20 8l-4.2 3.8L17 17.5 12 14.6 7 17.5l1.2-5.7L4 8l5.6-.6L12 2z" />
      </svg>
    );
  }
  if (n.includes("dj") || n.includes("music") || n.includes("entertain")) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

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
  {
    title: "Verified Vendors Only",
    copy: "Every supplier business submits KYC & portfolio documents before going live.",
    color: "var(--primary)",
  },
  {
    title: "One Unified Request",
    copy: "Stop messaging dozens of vendors separately — send one curated event brief.",
    color: "var(--plum)",
  },
  {
    title: "Clear Quote Comparison",
    copy: "Compare starting prices, line-item inclusions, and ratings side by side.",
    color: "#0284c7",
  },
  {
    title: "Real-Time Tracking",
    copy: "Track every inquiry from Submitted to Matched, Quoted, and Connected.",
    color: "#059669",
  },
];

const ESTIMATOR_TIERS = [
  { key: "classic", label: "Classic", multiplier: 1, tag: "Intimate & smart" },
  { key: "signature", label: "Signature", multiplier: 1.55, tag: "Most popular" },
  { key: "luxury", label: "Grand Luxury", multiplier: 2.35, tag: "Palace scale" },
] as const;

const ESTIMATOR_SERVICES = [
  { key: "venue", label: "Venue", fixedBase: 65000, perGuest: 0, color: "#0d9488" },
  { key: "catering", label: "Catering", fixedBase: 0, perGuest: 950, color: "#f43f5e" },
  { key: "decor", label: "Decor & Florals", fixedBase: 40000, perGuest: 0, color: "#f59e0b" },
  { key: "photo", label: "Photography", fixedBase: 35000, perGuest: 0, color: "#0284c7" },
  { key: "music", label: "DJ & Lighting", fixedBase: 22000, perGuest: 0, color: "#7c3aed" },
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
  const [eventTypeId, setEventTypeId] = useState("");
  const [cityId, setCityId] = useState(
    location.city_id ? String(location.city_id) : "",
  );
  const [eventDate, setEventDate] = useState("");
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activeOccasionIdx, setActiveOccasionIdx] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [saveNotice, setSaveNotice] = useState("");

  // Interactive Event Budget Estimator state
  const [estGuests, setEstGuests] = useState(200);
  const [estTierKey, setEstTierKey] = useState<(typeof ESTIMATOR_TIERS)[number]["key"]>("signature");
  const [estIncluded, setEstIncluded] = useState<string[]>([
    "venue",
    "catering",
    "decor",
    "photo",
  ]);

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

  // Inline Featured filters (live query)
  const [featuredCatId, setFeaturedCatId] = useState("");
  const [featuredMaxPrice, setFeaturedMaxPrice] = useState("");
  const [featuredSort, setFeaturedSort] = useState<
    "newest" | "price_low" | "price_high"
  >("newest");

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

  // Initial public catalog load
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
    if (evRes.status === "fulfilled" && Array.isArray(evRes.value)) {
      setEventTypes(evRes.value);
    }
    if (cityRes.status === "fulfilled" && Array.isArray(cityRes.value)) {
      setCities(cityRes.value);
    }
    if (catRes.status === "fulfilled" && Array.isArray(catRes.value)) {
      setCategories(catRes.value);
    }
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

  // Live Featured Services fetch reacting to inline filter bar + header location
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
          setCatalogError(
            err instanceof Error ? err.message : "Could not load supplier listings.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingFeatured(false);
      });
    return () => {
      active = false;
    };
  }, [
    location.state_id,
    location.city_id,
    featuredCatId,
    featuredMaxPrice,
    featuredSort,
  ]);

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
    const chosenEv = eventTypes.find((ev) => String(ev.id) === eventTypeId);
    const chosenCity = cities.find((c) => String(c.id) === cityId);

    updateDetails({
      ...(chosenEv ? { eventTypeId: chosenEv.id, eventTypeName: chosenEv.name } : {}),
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
    if (eventTypeId) params.set("event_type_id", eventTypeId);
    if (cityId) params.set("city_id", cityId);
    navigate(`/services${params.toString() ? `?${params.toString()}` : ""}`);
  }

  const popularChips = useMemo(() => {
    const evChips = eventTypes.slice(0, 3).map((ev) => ({
      label: ev.name,
      to: `/services?event_type_id=${ev.id}`,
    }));
    const catChips = categories.slice(0, 3).map((cat) => ({
      label: cat.name,
      to: `/services?category=${cat.id}`,
    }));
    return [...evChips, ...catChips].slice(0, 5);
  }, [eventTypes, categories]);

  const heroGalleryTiles = useMemo(() => {
    const livePhotos = featuredListings
      .map((item) => ({
        src: item.cover?.file_url ?? "",
        label: item.category?.name || item.business_name,
        shortLabel: item.category?.name || "Featured",
        alt: `${item.business_name} — ${item.title}`,
        pos: "center",
        to: `/services/${item.id}`,
      }))
      .filter((x) => Boolean(x.src));

    return [
      {
        src: heroImg,
        label: "Wedding Mandap",
        shortLabel: "Mandap",
        alt: "Illuminated floral wedding mandap in heritage palace courtyard",
        pos: "82% center",
        to: "/services",
      },
      {
        src: heroCateringImg,
        label: "Royal Catering",
        shortLabel: "Catering",
        alt: "Luxury hammered copper and emerald buffet banquet setup",
        pos: "42% center",
        to: "/services",
      },
      livePhotos[0] ?? {
        src: heroVenueImg,
        label: "Heritage Venues",
        shortLabel: "Venues",
        alt: "Candlelit sandstone heritage venue courtyard arches at twilight",
        pos: "center",
        to: "/services",
      },
      livePhotos[1] ?? {
        src: heroDecorImg,
        label: "Grand Decor",
        shortLabel: "Decor",
        alt: "Crystal chandelier hall with floral arch and banquet tables",
        pos: "center",
        to: "/services",
      },
    ];
  }, [featuredListings]);

  const safeSlideIdx =
    heroGalleryTiles.length > 0 ? heroSlideIdx % heroGalleryTiles.length : 0;

  useEffect(() => {
    if (heroPaused || heroGalleryTiles.length <= 1) return;
    const id = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroGalleryTiles.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [heroPaused, heroGalleryTiles.length]);

  const estTier =
    ESTIMATOR_TIERS.find((t) => t.key === estTierKey) ?? ESTIMATOR_TIERS[1];

  const estimatorBreakdown = useMemo(() => {
    const rows = ESTIMATOR_SERVICES.filter((s) => estIncluded.includes(s.key)).map(
      (s) => {
        const raw = (s.fixedBase + s.perGuest * estGuests) * estTier.multiplier;
        const amount = Math.round(raw / 500) * 500;
        return { ...s, amount };
      },
    );
    const total = rows.reduce((acc, r) => acc + r.amount, 0);
    return { rows, total };
  }, [estGuests, estTier.multiplier, estIncluded]);

  const selectedOccasion =
    eventTypes[activeOccasionIdx] ?? eventTypes[0] ?? null;
  const activeWorkflowStep = WORKFLOW_STEPS[activeStep] ?? WORKFLOW_STEPS[0];
  const placeHeading = location.city_name || location.state_name || "India";

  return (
    <div className="ek-home-shell">
      <style>{`
        .ek-home-shell {
          display: grid;
          gap: clamp(2.5rem, 5vw, 3.75rem);
          padding-bottom: 3rem;
        }

        @keyframes ekKenBurns {
          0% { transform: scale(1); }
          100% { transform: scale(1.06); }
        }

        @keyframes ekRevealSection {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes ekPulseDot {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.35); opacity: 0.65; }
        }

        .ek-reveal {
          animation: ekRevealSection 500ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .ek-reveal-d1 { animation-delay: 80ms; }
        .ek-reveal-d2 { animation-delay: 140ms; }
        .ek-reveal-d3 { animation-delay: 200ms; }

        /* 1. EDITORIAL HERO SECTION WITH AMBIENT WASH & VISUAL THUMBNAIL STRIP */
        .ek-hero-band {
          position: relative;
          overflow: hidden;
          background:
            radial-gradient(62% 85% at 12% 10%, color-mix(in srgb, var(--primary) 11%, transparent), transparent 70%),
            radial-gradient(52% 85% at 92% 15%, color-mix(in srgb, var(--plum) 11%, transparent), transparent 72%),
            var(--page);
          border-bottom: 1px solid var(--border);
        }

        .ek-hero-inner {
          position: relative;
          z-index: 1;
          padding-block: clamp(2rem, 4.4vw, 3.35rem);
          display: grid;
          grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.22fr);
          gap: clamp(1.75rem, 3.4vw, 2.85rem);
          align-items: center;
        }

        .ek-hero-left {
          display: grid;
          gap: 1.15rem;
          min-width: 0;
        }

        .ek-hero-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          width: fit-content;
          padding: 0.32rem 0.85rem;
          border-radius: 999px;
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 0.76rem;
          font-weight: 700;
          color: var(--primary);
          box-shadow: var(--shadow);
        }

        .ek-live-dot {
          width: 0.5rem;
          height: 0.5rem;
          border-radius: 999px;
          background: #16a34a;
          animation: ekPulseDot 1.8s ease-in-out infinite;
        }

        .ek-hero-title {
          margin: 0;
          max-width: 14ch;
          color: var(--text);
        }

        .ek-hero-title span {
          display: block;
          color: var(--plum);
        }

        .ek-hero-searchbar {
          width: min(100%, 30.5rem);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 0.9rem;
          box-shadow: var(--shadow-hover);
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.7rem;
          align-items: end;
          transition: box-shadow 220ms ease-out, border-color 220ms ease-out;
        }

        .ek-hero-searchbar:focus-within {
          border-color: color-mix(in srgb, var(--primary) 50%, var(--border));
          box-shadow: 0 16px 36px color-mix(in srgb, var(--primary) 16%, transparent);
        }

        .ek-hero-searchbar > * { min-width: 0; }

        .ek-trust-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem;
          align-items: center;
        }

        .ek-trust-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.38rem;
          padding: 0.32rem 0.75rem;
          border-radius: 10px;
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 0.78rem;
          font-weight: 600;
          color: var(--text);
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        }

        .ek-hero-stage {
          display: grid;
          gap: 0.85rem;
          min-width: 0;
          padding: 0.75rem;
          border-radius: 22px;
          background: color-mix(in srgb, var(--surface) 78%, transparent);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
        }

        .ek-stage-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          padding-inline: 0.25rem;
          flex-wrap: wrap;
        }

        .ek-hero-slider {
          position: relative;
          min-height: clamp(22.5rem, 31vw, 28.5rem);
          aspect-ratio: 16 / 10;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid var(--border);
          box-shadow: 0 16px 38px rgba(15, 23, 42, 0.13);
          background: var(--soft);
          min-width: 0;
        }

        .ek-hero-slide {
          position: absolute;
          inset: 0;
          opacity: 0;
          pointer-events: none;
          transition: opacity 520ms cubic-bezier(0.22, 1, 0.36, 1);
          display: block;
          text-decoration: none;
        }

        .ek-hero-slide[data-active="true"] {
          opacity: 1;
          pointer-events: auto;
          z-index: 1;
        }

        .ek-hero-slide img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transform: scale(1);
        }

        .ek-hero-slide[data-active="true"] img {
          animation: ekKenBurns 5s ease-out forwards;
        }

        .ek-hero-stage[data-paused="true"] .ek-hero-slide[data-active="true"] img {
          animation-play-state: paused;
        }

        .ek-hero-thumbs {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.6rem;
        }

        .ek-hero-thumb-card {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          min-height: 3.1rem;
          padding: 0.35rem 0.55rem 0.35rem 0.35rem;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 0.78rem;
          font-weight: 700;
          text-align: left;
          cursor: pointer;
          transition: border-color 180ms ease-out, background 180ms ease-out, transform 180ms ease-out, box-shadow 180ms ease-out;
        }

        .ek-hero-thumb-card:hover {
          border-color: var(--plum);
          transform: translateY(-2px);
        }

        .ek-hero-thumb-card[data-active="true"] {
          border-color: var(--plum);
          background: var(--soft-gold);
          color: var(--plum-dark);
          box-shadow: 0 6px 14px color-mix(in srgb, var(--plum) 18%, transparent);
        }

        .ek-hero-thumb-mini {
          width: 2.35rem;
          height: 2.35rem;
          border-radius: 8px;
          overflow: hidden;
          flex-shrink: 0;
          background: var(--soft);
        }

        .ek-hero-thumb-mini img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .ek-popular-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }

        .ek-popular-chip {
          padding: 0.32rem 0.82rem;
          border-radius: 999px;
          background: var(--surface);
          border: 1px solid var(--border);
          color: var(--muted);
          font-size: 0.78rem;
          font-weight: 500;
          text-decoration: none;
          transition: border-color 180ms ease-out, color 180ms ease-out, transform 180ms ease-out, background 180ms ease-out;
        }

        .ek-popular-chip:hover {
          border-color: var(--plum);
          color: var(--plum);
          background: var(--soft-gold);
          transform: translateY(-2px);
        }

        /* 2. SHARED SECTION HEADER + INTERACTIVE OCCASION EXPLORER */
        .ek-section-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
          margin-bottom: 1.25rem;
        }

        .ek-occasion-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.6rem;
        }

        .ek-occasion-pill {
          min-height: 2.6rem;
          padding: 0.45rem 1.05rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 0.88rem;
          font-weight: 600;
          cursor: pointer;
          transition: border-color 180ms ease-out, background 180ms ease-out, color 180ms ease-out, transform 180ms ease-out;
        }

        .ek-occasion-pill:hover {
          border-color: var(--primary);
          transform: translateY(-2px);
        }

        .ek-occasion-pill[data-active="true"] {
          background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
          border-color: var(--primary);
          color: var(--on-primary);
          box-shadow: var(--shadow);
        }

        .ek-occasion-card {
          margin-top: 1rem;
          padding: clamp(1.15rem, 2.5vw, 1.55rem);
          border-radius: var(--radius);
          background: linear-gradient(110deg, var(--surface) 0%, var(--surface-elevated) 100%);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }

        /* 3. INSTANT BUDGET ESTIMATOR CARD */
        .ek-estimator-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
          gap: clamp(1.25rem, 3vw, 2rem);
          padding: clamp(1.35rem, 3vw, 2rem);
          border-radius: var(--radius-lg);
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          align-items: center;
        }

        .ek-est-tier-row {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.6rem;
        }

        .ek-est-tier-btn {
          padding: 0.65rem 0.75rem;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--page);
          color: var(--text);
          text-align: left;
          cursor: pointer;
          display: grid;
          gap: 0.12rem;
          transition: border-color 180ms ease-out, background 180ms ease-out, transform 180ms ease-out;
        }

        .ek-est-tier-btn:hover {
          border-color: var(--primary);
          transform: translateY(-1px);
        }

        .ek-est-tier-btn[data-active="true"] {
          border-color: var(--primary);
          background: var(--soft);
          box-shadow: 0 4px 12px color-mix(in srgb, var(--primary) 16%, transparent);
        }

        .ek-est-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .ek-est-chip {
          min-height: 2.35rem;
          padding: 0.35rem 0.85rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--muted);
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 160ms ease-out;
        }

        .ek-est-chip[data-active="true"] {
          background: var(--text);
          border-color: var(--text);
          color: #ffffff;
        }

        .ek-est-summary-box {
          padding: 1.35rem;
          border-radius: 16px;
          background: linear-gradient(155deg, var(--surface-elevated) 0%, var(--soft-gold) 100%);
          border: 1px solid var(--border);
          display: grid;
          gap: 1rem;
        }

        .ek-stacked-bar {
          height: 0.75rem;
          border-radius: 999px;
          background: var(--border);
          overflow: hidden;
          display: flex;
          gap: 2px;
        }

        /* 4. CATEGORY STRIP */
        .ek-cat-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
          gap: 1.25rem;
        }

        .ek-cat-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          overflow: hidden;
          text-decoration: none;
          color: var(--text);
          box-shadow: var(--shadow);
          display: grid;
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease-out, box-shadow 240ms ease-out;
        }

        .ek-cat-card:hover {
          transform: translateY(-4px);
          border-color: var(--plum);
          box-shadow: var(--shadow-hover);
        }

        .ek-cat-thumb {
          position: relative;
          height: 7.25rem;
          background: linear-gradient(145deg, var(--soft) 0%, var(--soft-gold) 100%);
          display: grid;
          place-items: center;
          overflow: hidden;
          color: var(--plum);
        }

        .ek-cat-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .ek-cat-card:hover .ek-cat-thumb img {
          transform: scale(1.07);
        }

        .ek-cat-float-icon {
          position: absolute;
          left: 0.65rem;
          bottom: 0.65rem;
          width: 2.1rem;
          height: 2.1rem;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.94);
          color: var(--primary);
          border: 1px solid var(--border);
          display: grid;
          place-items: center;
          box-shadow: 0 4px 10px rgba(15, 23, 42, 0.12);
        }

        .ek-cat-label {
          padding: 0.9rem 0.75rem;
          display: grid;
          gap: 0.2rem;
          justify-items: center;
          text-align: center;
          color: var(--text);
        }

        /* 5. FEATURED SERVICES 3-COL GRID */
        .ek-featured-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 0.65rem;
          align-items: center;
        }

        .ek-featured-controls select {
          width: auto;
          min-height: 2.35rem;
          padding: 0.3rem 0.85rem;
          font-size: 0.84rem;
          border-radius: 999px;
          cursor: pointer;
        }

        .ek-featured-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.5rem;
        }

        .ek-service-thumb {
          position: relative;
          aspect-ratio: 16 / 10;
          border-radius: 12px;
          overflow: hidden;
          background: var(--soft);
          display: grid;
          place-items: center;
          color: var(--plum);
        }

        .ek-service-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .ek-service-card:hover .ek-service-thumb img {
          transform: scale(1.06);
        }

        .ek-verified-overlay {
          position: absolute;
          left: 0.6rem;
          bottom: 0.6rem;
          padding: 0.2rem 0.58rem;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.78);
          color: #ffffff;
          font-size: 0.72rem;
          font-weight: 700;
          backdrop-filter: blur(4px);
        }

        .ek-heart-btn {
          transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .ek-heart-btn:hover { transform: scale(1.1); }
        .ek-heart-btn:active { transform: scale(0.92); }

        .ek-arrow-link {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          transition: gap 180ms ease-out, color 160ms ease-out;
        }

        .ek-arrow-link:hover { gap: 0.6rem; }

        /* 6. INTERACTIVE 4 SIMPLE STEPS WITH ANIMATED TRACK */
        .ek-steps-band {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-lg);
          padding: clamp(1.5rem, 3.2vw, 2.25rem);
          box-shadow: var(--shadow);
          display: grid;
          gap: 1.25rem;
        }

        .ek-step-track {
          height: 5px;
          border-radius: 999px;
          background: var(--border);
          overflow: hidden;
        }

        .ek-step-track-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, var(--primary) 0%, var(--plum) 100%);
          transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .ek-steps-4 {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.85rem;
        }

        .ek-step-item {
          display: flex;
          flex-direction: column;
          gap: 0.7rem;
          align-items: flex-start;
          padding: 1rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--page);
          text-align: left;
          cursor: pointer;
          transition: background 200ms ease-out, border-color 200ms ease-out, transform 200ms ease-out, box-shadow 200ms ease-out;
        }

        .ek-step-item:hover,
        .ek-step-item[data-active="true"] {
          background: var(--surface);
          border-color: var(--plum);
          transform: translateY(-3px);
          box-shadow: var(--shadow);
        }

        .ek-step-circle {
          width: 2.85rem;
          height: 2.85rem;
          border-radius: 999px;
          border: 1px solid color-mix(in srgb, var(--plum) 26%, transparent);
          background: var(--soft-gold);
          color: var(--plum);
          display: grid;
          place-items: center;
          flex-shrink: 0;
          transition: background 200ms ease-out, color 200ms ease-out, transform 200ms ease-out;
        }

        .ek-step-item:hover .ek-step-circle,
        .ek-step-item[data-active="true"] .ek-step-circle {
          background: var(--plum);
          color: #ffffff;
          transform: scale(1.06);
        }

        .ek-step-detail-bar {
          padding: 1.05rem 1.25rem;
          border-radius: 14px;
          background: linear-gradient(90deg, var(--soft) 0%, var(--soft-gold) 100%);
          border: 1px solid var(--border);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }

        /* 7. BENEFITS + SPLIT FAQ LAYOUT */
        .ek-benefits-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1.15rem;
        }

        .ek-faq-split {
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.85fr);
          gap: 1.5rem;
          align-items: start;
        }

        .ek-faq-list {
          display: grid;
          gap: 0.75rem;
        }

        .ek-faq-item {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          overflow: hidden;
          transition: border-color 180ms ease-out;
        }

        .ek-faq-item[data-open="true"] {
          border-color: var(--plum);
          box-shadow: var(--shadow);
        }

        .ek-faq-btn {
          width: 100%;
          min-height: 3.1rem;
          padding: 0.9rem 1.15rem;
          border: none;
          background: transparent;
          color: var(--text);
          font-weight: 700;
          font-size: 0.95rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          text-align: left;
          cursor: pointer;
        }

        .ek-concierge-card {
          padding: 1.5rem;
          border-radius: var(--radius-lg);
          background: linear-gradient(155deg, var(--surface) 0%, var(--soft) 100%);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          display: grid;
          gap: 1rem;
        }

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
          animation: ekRevealSection 240ms ease-out both;
        }

        /* 8. SUPPLIER CALLOUT BANNER */
        .ek-supplier-banner {
          border-radius: var(--radius-lg);
          background: linear-gradient(115deg, var(--plum-dark) 0%, var(--plum) 100%);
          color: #ffffff;
          padding: clamp(1.75rem, 3.5vw, 2.5rem);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1.35rem;
          box-shadow: var(--shadow-hover);
        }

        @media (max-width: 64rem) {
          .ek-hero-inner { grid-template-columns: 1fr; gap: 1.75rem; }
          .ek-hero-searchbar { width: 100%; }
          .ek-hero-slider { min-height: 19rem; }
          .ek-estimator-grid { grid-template-columns: 1fr; }
          .ek-featured-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-steps-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-benefits-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-faq-split { grid-template-columns: 1fr; }
        }

        @media (max-width: 40rem) {
          .ek-hero-searchbar { grid-template-columns: 1fr; }
          .ek-hero-slider { min-height: 15.5rem; aspect-ratio: 4 / 3; }
          .ek-hero-thumbs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-est-tier-row { grid-template-columns: 1fr; }
          .ek-cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; }
          .ek-cat-thumb { height: 5.5rem; }
          .ek-cat-label { padding: 0.7rem 0.5rem; font-size: 0.8rem; }
          .ek-featured-grid { grid-template-columns: 1fr; }
          .ek-steps-4 { grid-template-columns: 1fr; }
          .ek-benefits-grid { grid-template-columns: 1fr; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ek-reveal,
          .ek-live-dot,
          .ek-hero-slide[data-active="true"] img,
          .ek-save-toast {
            animation: none !important;
          }
          * { transition-duration: 0.01ms !important; }
        }
      `}</style>

      {/* 1. HERO BANNER */}
      <section className="ek-hero-band">
        <div className="container ek-hero-inner">
          <div className="ek-hero-left ek-reveal">
            <span className="ek-hero-eyebrow">
              <span className="ek-live-dot" aria-hidden="true" />
              <span>Verified Event Marketplace</span>
            </span>

            <div>
              <h1 className="ek-hero-title">
                Every celebration
                <span>starts here</span>
              </h1>
              <p className="text-muted" style={{ margin: "0.65rem 0 0", maxWidth: "36ch", fontSize: "1rem", lineHeight: 1.55 }}>
                Compare KYC-verified venues, caterers, and decorators or bundle
                everything inside one custom event package.
              </p>
            </div>

            <form className="ek-hero-searchbar" onSubmit={handleSearch}>
              <label className="field">
                <span>Event type</span>
                <select value={eventTypeId} onChange={(e) => setEventTypeId(e.target.value)}>
                  <option value="">All Events</option>
                  {eventTypes.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Location</span>
                <select value={cityId} onChange={(e) => setCityId(e.target.value)}>
                  <option value="">All India</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Event date</span>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </label>

              <button type="submit" className="btn btn-primary" style={{ minHeight: "2.65rem", width: "100%", gap: "0.45rem" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span>Find services</span>
              </button>
            </form>

            <div className="ek-trust-row">
              <span className="ek-trust-pill">
                <strong style={{ color: "var(--plum)" }}>{categories.length || 6}+</strong> Service Categories
              </span>
              <span className="ek-trust-pill">
                <strong style={{ color: "var(--plum)" }}>{featuredListings.length}+</strong> Active Listings
              </span>
              <span className="ek-trust-pill">24–48h Quotes</span>
            </div>

            {popularChips.length > 0 && (
              <div className="ek-popular-row">
                <span className="ek-caption text-muted" style={{ fontWeight: 600 }}>
                  Popular:
                </span>
                {popularChips.map((chip) => (
                  <Link key={chip.to} to={chip.to} className="ek-popular-chip">
                    {chip.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div
            className="ek-hero-stage ek-reveal ek-reveal-d1"
            data-paused={heroPaused}
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            onFocus={() => setHeroPaused(true)}
            onBlur={() => setHeroPaused(false)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                setHeroSlideIdx(
                  (safeSlideIdx - 1 + heroGalleryTiles.length) %
                    heroGalleryTiles.length,
                );
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                setHeroSlideIdx((safeSlideIdx + 1) % heroGalleryTiles.length);
              }
            }}
          >
            <div className="ek-stage-topbar">
              <span className="badge badge-gold">
                {heroGalleryTiles[safeSlideIdx]?.label}
              </span>
              <Link
                to={heroGalleryTiles[safeSlideIdx]?.to || "/services"}
                className="ek-arrow-link ek-caption"
                style={{ fontWeight: 700, color: "var(--primary)", textDecoration: "none" }}
              >
                <span>Browse category</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div
              className="ek-hero-slider"
              role="region"
              aria-roledescription="carousel"
              aria-label="Featured celebration showcase"
            >
              {heroGalleryTiles.map((tile, idx) => (
                <Link
                  key={`${idx}-${tile.label}`}
                  to={tile.to}
                  className="ek-hero-slide"
                  data-active={idx === safeSlideIdx}
                  aria-hidden={idx !== safeSlideIdx}
                  tabIndex={idx === safeSlideIdx ? 0 : -1}
                >
                  <img
                    src={tile.src}
                    alt={tile.alt}
                    style={{ objectPosition: tile.pos }}
                  />
                </Link>
              ))}
            </div>

            {/* Tactile Mini-Thumbnail Preview Cards below the photo box */}
            <div className="ek-hero-thumbs" role="tablist" aria-label="Choose featured scene">
              {heroGalleryTiles.map((tile, idx) => (
                <button
                  key={`${idx}-${tile.shortLabel}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeSlideIdx}
                  className="ek-hero-thumb-card"
                  data-active={idx === safeSlideIdx}
                  onClick={() => setHeroSlideIdx(idx)}
                >
                  <span className="ek-hero-thumb-mini">
                    <img
                      src={tile.src}
                      alt=""
                      style={{ objectPosition: tile.pos }}
                    />
                  </span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {tile.shortLabel}
                  </span>
                </button>
              ))}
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

      {/* 2. INTERACTIVE OCCASION PLANNER STRIP (LIVE EVENT TYPES) */}
      {eventTypes.length > 0 && (
        <section className="container ek-reveal ek-reveal-d1">
          <div className="ek-section-head">
            <div>
              <h2 style={{ margin: 0 }}>Plan by occasion</h2>
              <p className="text-muted ek-small" style={{ margin: "0.25rem 0 0" }}>
                Pick an event type to preview tailored services or pre-fill your Event Package.
              </p>
            </div>
            <Link to="/package-builder" className="ek-arrow-link" style={{ color: "var(--plum)", fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}>
              <span>Build custom package</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="ek-occasion-tabs" role="tablist" aria-label="Event types">
            {eventTypes.slice(0, 8).map((ev, idx) => (
              <button
                key={ev.id}
                type="button"
                role="tab"
                aria-selected={idx === activeOccasionIdx}
                className="ek-occasion-pill"
                data-active={idx === activeOccasionIdx}
                onClick={() => setActiveOccasionIdx(idx)}
              >
                {ev.name}
              </button>
            ))}
          </div>

          {selectedOccasion && (
            <div className="ek-occasion-card">
              <div style={{ display: "grid", gap: "0.25rem" }}>
                <strong style={{ fontSize: "1.05rem", color: "var(--text)" }}>
                  Planning a {selectedOccasion.name} in {placeHeading}?
                </strong>
                <span className="text-muted ek-small">
                  Shortlist venues, caterers, and decorators for {selectedOccasion.name} and receive competitive vendor quotes.
                </span>
              </div>
              <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
                <Link
                  to={`/services?event_type_id=${selectedOccasion.id}`}
                  className="btn btn-secondary btn-sm"
                >
                  Browse {selectedOccasion.name} Vendors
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

      {/* 3. INTERACTIVE INSTANT EVENT BUDGET ESTIMATOR */}
      <section className="container ek-reveal ek-reveal-d1">
        <div className="ek-section-head">
          <div>
            <h2 style={{ margin: 0 }}>Estimate your event budget instantly</h2>
            <p className="text-muted ek-small" style={{ margin: "0.25rem 0 0" }}>
              Adjust guest count, style tier, and services to see an indicative budget before customizing.
            </p>
          </div>
          <span className="badge">Interactive Planner</span>
        </div>

        <div className="ek-estimator-grid">
          <div style={{ display: "grid", gap: "1.15rem" }}>
            <div style={{ display: "grid", gap: "0.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
                <label htmlFor="ek-est-guests" style={{ fontWeight: 700, fontSize: "0.92rem" }}>
                  Expected Guests
                </label>
                <strong style={{ color: "var(--primary)", fontSize: "1.05rem" }}>
                  {estGuests} guests
                </strong>
              </div>
              <input
                id="ek-est-guests"
                type="range"
                min={50}
                max={800}
                step={25}
                value={estGuests}
                onChange={(e) => setEstGuests(Number(e.target.value))}
                style={{ accentColor: "var(--primary)", width: "100%", cursor: "pointer" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.76rem" }} className="text-muted">
                <span>50 intimate</span>
                <span>350 mid-size</span>
                <span>800 grand</span>
              </div>
            </div>

            <div style={{ display: "grid", gap: "0.5rem" }}>
              <span style={{ fontWeight: 700, fontSize: "0.92rem" }}>Celebration Tier</span>
              <div className="ek-est-tier-row">
                {ESTIMATOR_TIERS.map((tier) => (
                  <button
                    key={tier.key}
                    type="button"
                    className="ek-est-tier-btn"
                    data-active={estTierKey === tier.key}
                    onClick={() => setEstTierKey(tier.key)}
                  >
                    <strong style={{ fontSize: "0.9rem" }}>{tier.label}</strong>
                    <span className="ek-caption text-muted">{tier.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gap: "0.5rem" }}>
              <span style={{ fontWeight: 700, fontSize: "0.92rem" }}>Services Included</span>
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
                      {active ? "✓ " : "+ "}
                      {srv.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="ek-est-summary-box">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
              <div>
                <span className="ek-caption text-muted" style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  Estimated Package Total
                </span>
                <div style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.65rem, 3vw, 2.15rem)", fontWeight: 800, color: "var(--text)", lineHeight: 1.15, marginTop: "0.2rem" }}>
                  {formatINR(estimatorBreakdown.total)}
                </div>
              </div>
              <span className="badge badge-gold">{estTier.label}</span>
            </div>

            <div className="ek-stacked-bar" aria-hidden="true">
              {estimatorBreakdown.rows.map((row) => {
                const pct =
                  estimatorBreakdown.total > 0
                    ? Math.max(8, (row.amount / estimatorBreakdown.total) * 100)
                    : 0;
                return (
                  <div
                    key={row.key}
                    style={{
                      width: `${pct}%`,
                      background: row.color,
                      transition: "width 240ms ease-out",
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "grid", gap: "0.45rem" }}>
              {estimatorBreakdown.rows.map((row) => (
                <div
                  key={row.key}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.86rem" }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", color: "var(--text)", fontWeight: 600 }}>
                    <span
                      style={{
                        width: "0.6rem",
                        height: "0.6rem",
                        borderRadius: "999px",
                        background: row.color,
                        display: "inline-block",
                      }}
                    />
                    {row.label}
                  </span>
                  <span style={{ fontWeight: 700 }}>{formatINR(row.amount)}</span>
                </div>
              ))}
            </div>

            <Link
              to="/package-builder"
              className="btn btn-gold"
              style={{ width: "100%" }}
              onClick={() =>
                updateDetails({
                  guestCount: String(estGuests),
                  budget: String(estimatorBreakdown.total),
                })
              }
            >
              Build Package With This Budget →
            </Link>
          </div>
        </div>
      </section>

      {/* 4. BROWSE BY SERVICE CATEGORY */}
      <section className="container ek-reveal ek-reveal-d1">
        <div className="ek-section-head">
          <h2 style={{ margin: 0 }}>Browse by service category</h2>
          <Link to="/services" className="ek-arrow-link" style={{ color: "var(--plum)", fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}>
            <span>View all services</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {loadingInitial && categories.length === 0 ? (
          <SkeletonCardGrid count={3} />
        ) : categories.length === 0 ? (
          <div className="card text-muted" style={{ textAlign: "center" }}>
            No active service categories returned yet.
          </div>
        ) : (
          <div className="ek-cat-grid">
            {categories.slice(0, 6).map((cat) => {
              const photo = categoryPhotoMap.get(cat.id);
              const count = cat.listing_count ?? 0;
              return (
                <Link
                  key={cat.id}
                  to={`/services?category=${cat.id}`}
                  className="ek-cat-card"
                  style={{ opacity: count === 0 ? 0.78 : 1 }}
                >
                  <div className="ek-cat-thumb">
                    {photo ? (
                      <img src={photo} alt={cat.name} loading="lazy" />
                    ) : (
                      <CategoryGlyph name={cat.icon || cat.name} />
                    )}
                    <span className="ek-cat-float-icon" aria-hidden="true">
                      <CategoryGlyph name={cat.icon || cat.name} />
                    </span>
                  </div>
                  <div className="ek-cat-label">
                    <strong style={{ fontSize: "0.94rem" }}>{cat.name}</strong>
                    <span className="ek-caption text-muted">
                      {count} {count === 1 ? "listing" : "listings"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. FEATURED SERVICES IN LOCATION */}
      <section className="container ek-reveal ek-reveal-d2">
        <div className="ek-section-head">
          <div>
            <h2 style={{ margin: 0 }}>Featured services in {placeHeading}</h2>
            <p className="text-muted ek-small" style={{ margin: "0.2rem 0 0" }}>
              Save favorites or add any listing directly to your custom Event Package.
            </p>
          </div>

          <div className="ek-featured-controls">
            <span className="ek-caption text-muted" style={{ fontWeight: 600 }}>Filter by:</span>
            <select
              aria-label="Filter featured by category"
              value={featuredCatId}
              onChange={(e) => setFeaturedCatId(e.target.value)}
            >
              <option value="">All services</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              aria-label="Filter featured by budget"
              value={featuredMaxPrice}
              onChange={(e) => setFeaturedMaxPrice(e.target.value)}
            >
              <option value="">Price range</option>
              <option value="25000">Under ₹25,000</option>
              <option value="75000">Under ₹75,000</option>
              <option value="200000">Under ₹2 Lakh</option>
            </select>
            <select
              aria-label="Sort featured services"
              value={featuredSort}
              onChange={(e) => setFeaturedSort(e.target.value as typeof featuredSort)}
            >
              <option value="newest">Sort by: Newest</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {loadingFeatured ? (
          <SkeletonCardGrid count={3} />
        ) : featuredListings.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "2.25rem 1.25rem", display: "grid", gap: "0.7rem", justifyItems: "center" }}>
            <strong>No live services found in {placeHeading}</strong>
            <p className="text-muted ek-small" style={{ margin: 0 }}>
              Reset the category/price filters or adjust your header location filter to explore more cities.
            </p>
            <Link className="btn btn-primary btn-sm" to="/services">
              Browse Full Directory →
            </Link>
          </div>
        ) : (
          <div className="ek-featured-grid">
            {featuredListings.slice(0, 6).map((item, idx) => {
              const saved = shortlistIds.includes(item.id);
              const inPackage = packageItems.some((p) => p.listingId === item.id);
              const highlightMid = idx === 1;
              return (
                <article
                  key={item.id}
                  className="card card-interactive ek-service-card"
                  style={{
                    padding: "1.15rem",
                    display: "grid",
                    gap: "0.85rem",
                    alignContent: "space-between",
                    border: highlightMid ? "1.5px solid var(--plum)" : undefined,
                  }}
                >
                  <div style={{ display: "grid", gap: "0.65rem" }}>
                    <div className="ek-service-thumb">
                      {item.cover?.file_url ? (
                        <img
                          src={item.cover.file_url}
                          alt={item.title}
                          loading="lazy"
                        />
                      ) : (
                        <CategoryGlyph name={item.category.name} />
                      )}
                      <span className="ek-verified-overlay">✓ Verified Vendor</span>
                      <button
                        type="button"
                        className="ek-heart-btn"
                        aria-label={saved ? "Unsave service" : "Save service"}
                        style={{ position: "absolute", top: "0.6rem", right: "0.6rem" }}
                        onClick={() => handleToggleSave(item.id, item.business_name)}
                      >
                        {saved ? "♥" : "♡"}
                      </button>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                      <strong style={{ fontSize: "1.02rem", color: "var(--text)" }}>
                        {item.business_name}
                      </strong>
                      {item.rating_average != null && (
                        <span className="badge" style={{ padding: "0.18rem 0.52rem", fontSize: "0.74rem", whiteSpace: "nowrap" }}>
                          <span style={{ color: "#f59e0b" }}>★</span>{" "}
                          {Number(item.rating_average).toFixed(1)}{" "}
                          <span className="text-muted">({item.rating_count ?? 0})</span>
                        </span>
                      )}
                    </div>

                    <div className="ek-caption text-muted" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <span>{item.supplier_city || "India"} · {item.category.name}</span>
                    </div>

                    <p className="ek-small text-muted" style={{ margin: 0, lineHeight: 1.5 }}>
                      {item.title}
                    </p>
                  </div>

                  <div style={{ display: "grid", gap: "0.65rem", paddingTop: "0.75rem", borderTop: "1px solid var(--border)" }}>
                    <div>
                      <strong style={{ color: "var(--plum)", fontSize: "1.02rem" }}>
                        {formatINR(item.price)}
                      </strong>{" "}
                      <span className="ek-caption text-muted">{formatPriceUnit(item.price_unit)}</span>
                    </div>

                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <Link
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1 }}
                        to={`/services/${item.id}`}
                      >
                        View details
                      </Link>
                      <button
                        type="button"
                        className={`btn btn-sm ${inPackage ? "btn-gold" : "btn-primary"}`}
                        style={{ flex: 1 }}
                        onClick={() => handleQuickAddToPackage(item)}
                      >
                        {inPackage ? "In Package ✓" : "+ Add Package"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 6. INTERACTIVE 4-STEP WORKFLOW WITH PROGRESS BAR */}
      <section id="how-it-works" className="container ek-reveal ek-reveal-d2">
        <div className="ek-steps-band">
          <div className="ek-section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 style={{ margin: 0 }}>How Event Karya works</h2>
              <p className="text-muted ek-small" style={{ margin: "0.25rem 0 0" }}>
                Click any step below to explore how customers and suppliers collaborate.
              </p>
            </div>
            <span className="badge badge-gold">Step {activeStep + 1} of 4</span>
          </div>

          <div className="ek-step-track" aria-hidden="true">
            <div
              className="ek-step-track-fill"
              style={{ width: `${((activeStep + 1) / WORKFLOW_STEPS.length) * 100}%` }}
            />
          </div>

          <div className="ek-steps-4">
            {WORKFLOW_STEPS.map((st, idx) => (
              <button
                key={st.title}
                type="button"
                className="ek-step-item"
                data-active={activeStep === idx}
                onMouseEnter={() => setActiveStep(idx)}
                onClick={() => setActiveStep(idx)}
              >
                <div className="ek-step-circle" aria-hidden="true">
                  <StepIcon kind={st.kind} />
                </div>
                <div style={{ display: "grid", gap: "0.2rem" }}>
                  <strong style={{ fontSize: "0.96rem", color: "var(--text)" }}>{st.title}</strong>
                  <span className="text-muted ek-small">{st.short}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="ek-step-detail-bar">
            <div style={{ display: "grid", gap: "0.2rem", maxWidth: "56ch" }}>
              <strong style={{ fontSize: "1rem", color: "var(--text)" }}>
                {activeWorkflowStep.title}
              </strong>
              <span className="text-muted ek-small" style={{ lineHeight: 1.55 }}>
                {activeWorkflowStep.copy}
              </span>
            </div>
            <Link to={activeWorkflowStep.ctaTo} className="btn btn-primary btn-sm">
              {activeWorkflowStep.ctaLabel} →
            </Link>
          </div>
        </div>
      </section>

      {/* 7. WHY CHOOSE US */}
      <section className="container ek-reveal ek-reveal-d2">
        <div className="ek-section-head">
          <h2 style={{ margin: 0 }}>Why customers trust Event Karya</h2>
        </div>
        <div className="ek-benefits-grid">
          {BENEFIT_CARDS.map((b, idx) => (
            <div
              key={b.title}
              className="card card-interactive"
              style={{
                display: "grid",
                gap: "0.6rem",
                alignContent: "start",
                borderTop: `3px solid ${b.color}`,
              }}
            >
              <span className="badge" style={{ width: "fit-content" }}>0{idx + 1}</span>
              <strong style={{ fontSize: "1rem", color: "var(--text)" }}>{b.title}</strong>
              <p className="text-muted ek-small" style={{ margin: 0, lineHeight: 1.55 }}>
                {b.copy}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. 2-COLUMN FAQ & CONCIERGE HELP */}
      <section className="container ek-reveal ek-reveal-d3">
        <div className="ek-section-head">
          <div>
            <h2 style={{ margin: 0 }}>Frequently asked questions</h2>
            <p className="text-muted ek-small" style={{ margin: "0.2rem 0 0" }}>
              Everything you need to know about building packages and comparing quotes.
            </p>
          </div>
          <Link to="/customer/support" className="ek-arrow-link" style={{ color: "var(--primary)", fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}>
            <span>Visit Help Center</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="ek-faq-split">
          <div className="ek-faq-list">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="ek-faq-item" data-open={isOpen}>
                  <button
                    type="button"
                    className="ek-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <span style={{ color: "var(--plum)", fontSize: "1.2rem", lineHeight: 1 }}>
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <div
                      className="text-muted ek-small"
                      style={{ padding: "0 1.15rem 1rem", lineHeight: 1.6 }}
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <aside className="ek-concierge-card">
            <span className="badge badge-gold" style={{ width: "fit-content" }}>
              Ready to plan?
            </span>
            <h3 style={{ margin: 0, fontSize: "1.25rem" }}>
              Start your celebration brief in 2 minutes
            </h3>
            <p className="text-muted ek-small" style={{ margin: 0, lineHeight: 1.55 }}>
              Bundle your venue, catering, decor, and photography into one package request and let verified vendors send custom quotes directly.
            </p>
            <div style={{ display: "grid", gap: "0.6rem" }}>
              <Link to="/package-builder" className="btn btn-primary">
                Launch Package Builder →
              </Link>
              <Link to="/services" className="btn btn-secondary">
                Browse All Suppliers
              </Link>
            </div>
            <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.85rem", display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }} className="text-muted">
              <span>Zero booking fee</span>
              <span>·</span>
              <span>KYC-verified partners</span>
            </div>
          </aside>
        </div>
      </section>

      {/* 9. SUPPLIER CALLOUT BANNER */}
      <section className="container ek-reveal ek-reveal-d3">
        <div className="ek-supplier-banner">
          <div style={{ display: "flex", alignItems: "center", gap: "1.15rem", flexWrap: "wrap" }}>
            <span
              aria-hidden="true"
              style={{
                width: "3.25rem",
                height: "3.25rem",
                borderRadius: "12px",
                background: "rgba(255, 255, 255, 0.14)",
                border: "1px solid rgba(255, 255, 255, 0.24)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </span>
            <div>
              <h2 style={{ margin: 0, color: "#ffffff", fontSize: "clamp(1.25rem, 2.2vw, 1.55rem)" }}>
                Bring your business to the celebration
              </h2>
              <p style={{ margin: "0.25rem 0 0", opacity: 0.92, fontSize: "0.94rem" }}>
                Get discovered by event planners and customers across India.
              </p>
            </div>
          </div>
          <Link
            className="btn ek-arrow-link"
            style={{ background: "#ffffff", color: "var(--plum-dark)", fontWeight: 700, borderRadius: "10px" }}
            to={user ? "/supplier/profile" : "/register"}
          >
            <span>Register your business</span>
            <span aria-hidden="true">→</span>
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
