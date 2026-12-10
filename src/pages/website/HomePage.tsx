import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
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

function StepIcon({
  kind,
}: {
  kind: "search" | "clipboard" | "quotes" | "handshake";
}) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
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

function CategoryGlyph({
  name,
  size = 22,
}: {
  name: string;
  size?: number;
}): ReactNode {
  const n = name.toLowerCase();
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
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

const FALLBACK_CATEGORY_PHOTOS = [
  heroVenueImg,
  heroCateringImg,
  heroDecorImg,
  heroImg,
];

const WORKFLOW_STEPS: Array<{
  kind: "search" | "clipboard" | "quotes" | "handshake";
  num: string;
  title: string;
  short: string;
  highlight: string;
  copy: string;
  ctaLabel: string;
  ctaTo: string;
}> = [
  {
    kind: "search",
    num: "01",
    title: "Choose Services",
    short: "Explore verified vendors",
    highlight: "KYC-checked suppliers across India",
    copy: "Filter venues, caterers, photographers, makeup artists, and decorators by city, event date, and budget in seconds.",
    ctaLabel: "Find Services",
    ctaTo: "/services",
  },
  {
    kind: "clipboard",
    num: "02",
    title: "Build Your Package",
    short: "Bundle & set budget",
    highlight: "One request replaces 10 phone calls",
    copy: "Add your favorite services to a single custom event package, specify guest count and venue preferences, and submit once.",
    ctaLabel: "Open Package Builder",
    ctaTo: "/package-builder",
  },
  {
    kind: "quotes",
    num: "03",
    title: "Compare Quotes",
    short: "Transparent pricing",
    highlight: "Side-by-side proposals in 24–48h",
    copy: "Matched verified suppliers review your brief and send itemized quotes directly to your Requests Dashboard.",
    ctaLabel: "My Requests",
    ctaTo: "/customer/dashboard",
  },
  {
    kind: "handshake",
    num: "04",
    title: "Connect & Celebrate",
    short: "Book with confidence",
    highlight: "Direct phone & email unlock",
    copy: "Confirm the proposal that fits your celebration best to unlock direct vendor contact details and track milestones.",
    ctaLabel: "Start Planning",
    ctaTo: "/package-builder",
  },
];

const VALUE_PILLARS = [
  {
    icon: "🛡",
    title: "100% KYC Verified",
    copy: "Every supplier submits business ID & portfolio docs before going live.",
  },
  {
    icon: "⚡",
    title: "Fast Quotes in 24–48h",
    copy: "Send one brief and compare real pricing from matched vendors.",
  },
  {
    icon: "📦",
    title: "All-in-One Packages",
    copy: "Bundle venue, decor, food & photography in one place.",
  },
  {
    icon: "₹",
    title: "Zero Booking Fee",
    copy: "Building packages and requesting supplier quotes is free for hosts.",
  },
];

const HOME_FAQS = [
  {
    q: "How does the Event Package Builder work?",
    a: "Pick your celebration type, city, date, and guest count, select services across categories, set your target budget, and submit one unified request.",
  },
  {
    q: "Do I have to pay online when submitting an event request?",
    a: "No. Creating an event package and receiving customized supplier quotes is completely free for customers with zero upfront charges.",
  },
  {
    q: "How quickly will I receive supplier quotes?",
    a: "Matched verified suppliers review your requirements and typically reply with custom quotes within 24 to 48 hours.",
  },
  {
    q: "Are suppliers on Event Karya verified?",
    a: "Yes. Every supplier goes through admin KYC and listing review before their services appear in search.",
  },
  {
    q: "How can event vendors list their services?",
    a: "Register an account, open Supplier Profile to submit business & KYC details, pick a subscription plan, and publish your listings.",
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const { user, location } = useAuth();
  const {
    items: packageItems,
    addItem,
    shortlistIds,
    toggleShortlist,
    updateDetails,
  } = usePackage();

  const [heroCategoryId, setHeroCategoryId] = useState("");
  const [cityId, setCityId] = useState(
    location.city_id ? String(location.city_id) : "",
  );
  const [eventDate, setEventDate] = useState("");
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  const [activeOccasionIdx, setActiveOccasionIdx] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [stepsAutoPlay, setStepsAutoPlay] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [saveNotice, setSaveNotice] = useState("");

  // Interactive Featured Filters (category, quick city override, budget, sort)
  const [featuredCatId, setFeaturedCatId] = useState("");
  const [featuredCityOverride, setFeaturedCityOverride] = useState("");
  const [featuredMaxPrice, setFeaturedMaxPrice] = useState("");
  const [featuredSort, setFeaturedSort] = useState<
    "newest" | "price_low" | "price_high"
  >("newest");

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

  useEffect(() => {
    if (!saveNotice) return;
    const t = window.setTimeout(() => setSaveNotice(""), 2600);
    return () => window.clearTimeout(t);
  }, [saveNotice]);

  // Scroll-reveal animation observer
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.setAttribute("data-visible", "true"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-visible", "true");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" },
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [loadingInitial, categories.length, featuredListings.length]);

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
      setCatalogError("Unable to load live categories right now.");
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

  const effectiveCityId = featuredCityOverride
    ? Number(featuredCityOverride)
    : location.city_id;

  useEffect(() => {
    let active = true;
    setLoadingFeatured(true);
    searchBrowseListings({
      ...(location.state_id && !featuredCityOverride
        ? { state_id: location.state_id }
        : {}),
      ...(effectiveCityId ? { city_id: effectiveCityId } : {}),
      ...(featuredCatId ? { category_id: Number(featuredCatId) } : {}),
      ...(featuredMaxPrice ? { max_price: featuredMaxPrice } : {}),
      sort: featuredSort,
      page: 1,
      page_size: 6,
    })
      .then((res) => {
        if (active) setFeaturedListings(res.results ?? []);
      })
      .catch((err) => {
        if (active) {
          setFeaturedListings([]);
          setCatalogError(
            err instanceof Error ? err.message : "Could not load listings.",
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
    effectiveCityId,
    featuredCityOverride,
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

  function handleToggleSave(listingId: number, businessName: string) {
    const alreadySaved = shortlistIds.includes(listingId);
    toggleShortlist(listingId, businessName);
    setSaveNotice(
      alreadySaved
        ? `Removed ${businessName} from saved shortlist`
        : `Saved ${businessName} ♥`,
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
    setSaveNotice(`Added "${item.title}" to your Event Package ✓`);
  }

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
        label: "Royal Palace Mandaps & Floral Stages",
        tag: "Decor & Mandap",
        shortLabel: "Mandaps",
        alt: "Illuminated floral wedding mandap in heritage courtyard",
        pos: "70% center",
        to: "/services",
      },
      {
        src: heroDecorImg,
        label: "Signature Lighting & Stage Architecture",
        tag: "Event Decor",
        shortLabel: "Decor",
        alt: "Curated stage floral decor with warm celebration lights",
        pos: "center",
        to: "/services",
      },
      {
        src: heroCateringImg,
        label: "Artisanal Catering & Royal Banquets",
        tag: "Catering & Dining",
        shortLabel: "Catering",
        alt: "Luxury buffet banquet presentation",
        pos: "center",
        to: "/services",
      },
      {
        src: heroVenueImg,
        label: "Curated Lawns, Resorts & Grand Venues",
        tag: "Venues",
        shortLabel: "Venues",
        alt: "Evening celebration venue illuminated with warm lights",
        pos: "center",
        to: "/services",
      },
      ...livePhotos,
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

  // Subtle workflow step rotation until the user interacts
  useEffect(() => {
    if (!stepsAutoPlay) return;
    const id = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % WORKFLOW_STEPS.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [stepsAutoPlay]);

  const activeWorkflowStep = WORKFLOW_STEPS[activeStep] ?? WORKFLOW_STEPS[0];
  const selectedOccasion = eventTypes[activeOccasionIdx] ?? eventTypes[0] ?? null;
  const activeCityObj = cities.find((c) => String(c.id) === featuredCityOverride);
  const placeHeading =
    activeCityObj?.name || location.city_name || location.state_name || "India";

  return (
    <div ref={rootRef} className="ek-home">
      <style>{`
        .ek-home {
          display: grid;
          gap: clamp(2.5rem, 4.5vw, 4rem);
          padding-bottom: clamp(2.5rem, 4vw, 3.75rem);
        }

        /* Animations & Reveals */
        @keyframes ekHeroIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes ekKenBurns {
          0% { transform: scale(1); }
          100% { transform: scale(1.06); }
        }
        @keyframes ekSwapFade {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes ekPulseRing {
          0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary) 35%, transparent); }
          70% { box-shadow: 0 0 0 10px transparent; }
          100% { box-shadow: 0 0 0 0 transparent; }
        }

        [data-reveal] {
          opacity: 0;
          transform: translateY(18px);
          transition: opacity 520ms cubic-bezier(0.22, 1, 0.36, 1),
                      transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        [data-reveal][data-visible="true"] {
          opacity: 1;
          transform: translateY(0);
        }

        /* 1. HERO */
        .ek-hero {
          position: relative;
          background:
            radial-gradient(60rem 26rem at 92% 0%, color-mix(in srgb, var(--soft-gold) 58%, transparent), transparent 60%),
            radial-gradient(50rem 24rem at 10% 100%, color-mix(in srgb, var(--soft) 65%, transparent), transparent 65%),
            linear-gradient(180deg, var(--surface) 0%, var(--page) 100%);
          border-bottom: 1px solid var(--border);
          overflow: hidden;
        }
        .ek-hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
          gap: clamp(1.5rem, 3.5vw, 3rem);
          align-items: center;
          padding-block: clamp(1.75rem, 4vw, 3.25rem);
        }
        .ek-hero-copy {
          display: grid;
          gap: 1.05rem;
          min-width: 0;
          animation: ekHeroIn 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .ek-hero-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          width: fit-content;
          padding: 0.3rem 0.8rem;
          border-radius: 999px;
          background: var(--soft-gold);
          color: var(--plum-dark);
          font-size: 0.78rem;
          font-weight: 700;
          border: 1px solid color-mix(in srgb, var(--plum) 22%, transparent);
        }
        .ek-hero-title {
          margin: 0;
          font-size: clamp(1.95rem, 3.8vw, 3.05rem);
          line-height: 1.1;
          letter-spacing: -0.025em;
          color: var(--text);
        }
        .ek-hero-title span {
          background: linear-gradient(120deg, var(--primary) 0%, var(--plum) 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .ek-hero-sub {
          margin: 0;
          font-size: clamp(0.95rem, 1.25vw, 1.06rem);
          color: var(--muted);
          max-width: 52ch;
          line-height: 1.6;
        }

        /* Interactive Search Box */
        .ek-search-card {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
          gap: 0.65rem;
          align-items: end;
          padding: 0.9rem;
          border-radius: 16px;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          transition: box-shadow 220ms ease, border-color 220ms ease, transform 220ms ease;
        }
        .ek-search-card:focus-within,
        .ek-search-card:hover {
          border-color: color-mix(in srgb, var(--primary) 45%, var(--border));
          box-shadow: var(--shadow-hover);
        }
        .ek-search-field { display: grid; gap: 0.25rem; min-width: 0; }
        .ek-search-field span {
          font-size: 0.72rem;
          font-weight: 700;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .ek-search-field select,
        .ek-search-field input {
          min-height: 2.55rem;
          font-size: 0.88rem;
        }
        .ek-search-btn {
          min-height: 2.55rem;
          padding-inline: 1.3rem;
          white-space: nowrap;
          transition: transform 160ms ease, box-shadow 160ms ease;
        }
        .ek-search-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 18px color-mix(in srgb, var(--primary) 28%, transparent);
        }

        .ek-popular-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.82rem;
          color: var(--muted);
        }
        .ek-popular-row a {
          padding: 0.28rem 0.75rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-weight: 600;
          text-decoration: none;
          transition: transform 160ms ease, border-color 160ms ease, color 160ms ease, background 160ms ease;
        }
        .ek-popular-row a:hover {
          transform: translateY(-2px);
          border-color: var(--plum);
          color: var(--plum-dark);
          background: var(--soft-gold);
        }

        /* Hero Showcase Carousel */
        .ek-showcase {
          display: grid;
          gap: 0.7rem;
          min-width: 0;
          animation: ekHeroIn 680ms cubic-bezier(0.22, 1, 0.36, 1) 80ms both;
        }
        .ek-showcase-frame {
          position: relative;
          aspect-ratio: 16 / 11;
          border-radius: 20px;
          overflow: hidden;
          border: 1px solid var(--border);
          box-shadow: var(--shadow-hover);
          background: var(--soft);
        }
        .ek-showcase-slide {
          position: absolute;
          inset: 0;
          opacity: 0;
          pointer-events: none;
          transition: opacity 650ms ease;
          text-decoration: none;
        }
        .ek-showcase-slide[data-active="true"] {
          opacity: 1;
          pointer-events: auto;
        }
        .ek-showcase-slide img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .ek-showcase-slide[data-active="true"] img {
          animation: ekKenBurns 6.5s ease-out forwards;
        }
        .ek-showcase-caption {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          padding: 2.5rem 1.15rem 1rem;
          background: linear-gradient(180deg, transparent, rgba(15, 23, 42, 0.84));
          color: #fff;
          display: flex;
          justify-content: space-between;
          align-items: end;
          gap: 0.75rem;
        }
        .ek-showcase-caption span { font-size: 0.72rem; font-weight: 700; opacity: 0.9; display: block; }
        .ek-showcase-caption strong { font-size: 0.98rem; }
        .ek-showcase-arrow {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          z-index: 4;
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.35);
          background: rgba(15, 23, 42, 0.48);
          backdrop-filter: blur(6px);
          color: #fff;
          cursor: pointer;
          display: grid;
          place-items: center;
          font-size: 1rem;
          opacity: 0;
          transition: opacity 180ms ease, background 180ms ease, transform 180ms ease;
        }
        .ek-showcase-frame:hover .ek-showcase-arrow,
        .ek-showcase-frame:focus-within .ek-showcase-arrow {
          opacity: 1;
        }
        .ek-showcase-arrow:hover {
          background: var(--plum);
          transform: translateY(-50%) scale(1.06);
        }
        .ek-showcase-prev { left: 0.75rem; }
        .ek-showcase-next { right: 0.75rem; }

        .ek-showcase-dots {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
        }
        .ek-dot-btn {
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--muted);
          padding: 0.32rem 0.78rem;
          border-radius: 999px;
          font-size: 0.76rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 160ms ease;
        }
        .ek-dot-btn:hover {
          border-color: var(--primary);
          color: var(--primary);
        }
        .ek-dot-btn[data-active="true"] {
          background: var(--primary);
          border-color: var(--primary);
          color: #fff;
          box-shadow: 0 4px 12px color-mix(in srgb, var(--primary) 26%, transparent);
        }

        /* 2. VALUE PILLARS STRIP */
        .ek-pillars-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.9rem;
        }
        .ek-pillar {
          padding: 1rem 1.1rem;
          border-radius: 14px;
          background: var(--surface);
          border: 1px solid var(--border);
          display: flex;
          align-items: flex-start;
          gap: 0.8rem;
          transition: transform 200ms ease, border-color 200ms ease, box-shadow 200ms ease;
        }
        .ek-pillar:hover {
          transform: translateY(-3px);
          border-color: var(--primary);
          box-shadow: var(--shadow);
        }
        .ek-pillar-icon {
          width: 2.35rem;
          height: 2.35rem;
          border-radius: 11px;
          background: var(--soft);
          color: var(--primary);
          display: grid;
          place-items: center;
          font-weight: 800;
          font-size: 1.05rem;
          flex-shrink: 0;
          transition: transform 200ms ease, background 200ms ease, color 200ms ease;
        }
        .ek-pillar:hover .ek-pillar-icon {
          transform: scale(1.08) rotate(-4deg);
          background: var(--primary);
          color: #fff;
        }
        .ek-pillar h3 { margin: 0; font-size: 0.94rem; }
        .ek-pillar p { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--muted); line-height: 1.45; }

        /* Section headers */
        .ek-sec-head {
          display: flex;
          justify-content: space-between;
          align-items: end;
          flex-wrap: wrap;
          gap: 0.75rem 1.25rem;
          margin-bottom: 1.15rem;
        }
        .ek-sec-head h2 { margin: 0; }
        .ek-sec-head p { margin: 0.25rem 0 0; color: var(--muted); font-size: 0.92rem; }
        .ek-sec-link {
          font-weight: 700;
          font-size: 0.88rem;
          text-decoration: none;
          white-space: nowrap;
          transition: transform 160ms ease;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
        }
        .ek-sec-link:hover { transform: translateX(3px); }

        /* 3. CATEGORIES GRID */
        .ek-cat-grid {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 0.9rem;
        }
        .ek-cat-card {
          display: grid;
          border-radius: 16px;
          overflow: hidden;
          background: var(--surface);
          border: 1px solid var(--border);
          text-decoration: none;
          color: var(--text);
          transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 220ms ease;
        }
        .ek-cat-card:hover {
          transform: translateY(-5px);
          border-color: var(--plum);
          box-shadow: var(--shadow-hover);
        }
        .ek-cat-media {
          position: relative;
          height: 6.25rem;
          background: linear-gradient(145deg, var(--soft), var(--soft-gold));
          display: grid;
          place-items: center;
          color: var(--primary);
          overflow: hidden;
        }
        .ek-cat-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-cat-card:hover .ek-cat-media img {
          transform: scale(1.1);
        }
        .ek-cat-badge {
          position: absolute;
          bottom: 0.45rem;
          right: 0.45rem;
          width: 1.9rem;
          height: 1.9rem;
          border-radius: 9px;
          background: rgba(255, 255, 255, 0.92);
          color: var(--primary);
          display: grid;
          place-items: center;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.14);
          transition: transform 220ms ease, background 220ms ease, color 220ms ease;
        }
        .ek-cat-card:hover .ek-cat-badge {
          transform: scale(1.08);
          background: var(--plum);
          color: #fff;
        }
        .ek-cat-meta {
          padding: 0.7rem 0.8rem;
          display: grid;
          gap: 0.12rem;
        }
        .ek-cat-meta strong { font-size: 0.88rem; line-height: 1.3; }
        .ek-cat-meta span { font-size: 0.76rem; color: var(--muted); }

        .ek-city-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.45rem;
          margin-top: 1.1rem;
        }
        .ek-city-pill {
          padding: 0.32rem 0.85rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 160ms ease;
        }
        .ek-city-pill:hover {
          transform: translateY(-1px);
          border-color: var(--primary);
          color: var(--primary);
        }
        .ek-city-pill[data-active="true"] {
          border-color: var(--primary);
          background: var(--primary);
          color: #fff;
        }

        /* 4. INTERACTIVE OCCASION SPOTLIGHT BAR */
        .ek-occasion-box {
          padding: clamp(1.2rem, 3vw, 1.85rem);
          border-radius: 18px;
          border: 1px solid var(--border);
          background: linear-gradient(140deg, var(--surface) 0%, var(--soft) 55%, var(--soft-gold) 100%);
          display: grid;
          gap: 1.1rem;
          box-shadow: var(--shadow);
        }
        .ek-occasion-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .ek-occasion-tab {
          padding: 0.42rem 0.95rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 0.84rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 160ms ease;
        }
        .ek-occasion-tab:hover {
          border-color: var(--plum);
          transform: translateY(-1px);
        }
        .ek-occasion-tab[data-active="true"] {
          background: var(--plum);
          border-color: var(--plum);
          color: #fff;
          box-shadow: 0 6px 14px color-mix(in srgb, var(--plum) 28%, transparent);
        }
        .ek-occasion-panel {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
          animation: ekSwapFade 260ms ease;
        }
        .ek-occasion-panel h3 { margin: 0; font-size: 1.18rem; }
        .ek-occasion-panel p { margin: 0.25rem 0 0; color: var(--muted); font-size: 0.9rem; max-width: 58ch; }

        /* 5. FEATURED SERVICES GRID */
        .ek-featured-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .ek-featured-controls select {
          width: auto;
          min-width: 8.75rem;
          min-height: 2.35rem;
          font-size: 0.84rem;
        }
        .ek-vendor-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.2rem;
        }
        .ek-vendor-card {
          display: grid;
          grid-template-rows: auto 1fr;
          border-radius: 16px;
          overflow: hidden;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 220ms ease;
        }
        .ek-vendor-card:hover {
          transform: translateY(-5px);
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-vendor-media {
          position: relative;
          height: 12.5rem;
          background: var(--soft);
          display: grid;
          place-items: center;
          color: var(--primary);
          overflow: hidden;
        }
        .ek-vendor-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-vendor-card:hover .ek-vendor-media img {
          transform: scale(1.06);
        }
        .ek-verified {
          position: absolute;
          top: 0.65rem;
          left: 0.65rem;
          padding: 0.22rem 0.6rem;
          border-radius: 999px;
          background: rgba(15, 38, 35, 0.8);
          backdrop-filter: blur(4px);
          color: #fff;
          font-size: 0.72rem;
          font-weight: 700;
        }
        .ek-heart {
          position: absolute;
          top: 0.6rem;
          right: 0.6rem;
          width: 2.15rem;
          height: 2.15rem;
          border-radius: 999px;
          border: 0;
          background: rgba(255, 255, 255, 0.94);
          color: var(--plum);
          cursor: pointer;
          font-size: 1.05rem;
          display: grid;
          place-items: center;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
          transition: transform 180ms ease, background 180ms ease;
        }
        .ek-heart:hover { transform: scale(1.14); }
        .ek-heart[aria-pressed="true"] {
          background: var(--plum);
          color: #fff;
        }
        .ek-vendor-body {
          padding: 1rem;
          display: grid;
          gap: 0.55rem;
          align-content: space-between;
        }
        .ek-vendor-top {
          display: flex;
          justify-content: space-between;
          align-items: start;
          gap: 0.5rem;
        }
        .ek-vendor-title { margin: 0; font-size: 1rem; line-height: 1.3; }
        .ek-rating-pill {
          flex-shrink: 0;
          padding: 0.2rem 0.55rem;
          border-radius: 999px;
          background: var(--soft-gold);
          color: var(--plum-dark);
          font-size: 0.75rem;
          font-weight: 700;
        }
        .ek-vendor-sub {
          margin: 0;
          font-size: 0.86rem;
          color: var(--muted);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .ek-vendor-foot {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
          padding-top: 0.6rem;
          border-top: 1px solid var(--border);
        }

        /* 6. INTERACTIVE WORKFLOW TIMELINE */
        .ek-flow-wrap {
          padding: clamp(1.35rem, 3vw, 2rem);
          border-radius: 20px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
          display: grid;
          gap: 1.35rem;
        }
        .ek-flow-track-box {
          position: relative;
        }
        .ek-flow-rail {
          position: absolute;
          top: 1.55rem;
          left: 12.5%;
          right: 12.5%;
          height: 3px;
          background: var(--border);
          border-radius: 999px;
          overflow: hidden;
        }
        .ek-flow-rail-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--primary) 0%, var(--plum) 100%);
          transition: width 380ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-steps-grid {
          position: relative;
          z-index: 2;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.85rem;
        }
        .ek-step-card {
          text-align: center;
          padding: 0.45rem 0.65rem 0.9rem;
          border-radius: 14px;
          border: 1px solid transparent;
          background: transparent;
          cursor: pointer;
          display: grid;
          justify-items: center;
          gap: 0.45rem;
          transition: transform 200ms ease, background 200ms ease, border-color 200ms ease;
        }
        .ek-step-card:hover {
          transform: translateY(-3px);
          background: var(--page);
          border-color: var(--border);
        }
        .ek-step-card[data-active="true"] {
          background: linear-gradient(180deg, var(--soft) 0%, var(--surface) 100%);
          border-color: var(--primary);
        }
        .ek-step-circle {
          width: 3rem;
          height: 3rem;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: var(--surface);
          color: var(--primary);
          border: 2px solid var(--border);
          transition: transform 220ms ease, background 220ms ease, color 220ms ease, border-color 220ms ease;
        }
        .ek-step-card[data-active="true"] .ek-step-circle {
          background: var(--primary);
          color: #fff;
          border-color: var(--primary);
          transform: scale(1.1);
          animation: ekPulseRing 2s infinite;
        }
        .ek-step-card[data-done="true"] .ek-step-circle {
          background: var(--soft);
          border-color: var(--primary);
          color: var(--primary);
        }
        .ek-step-num {
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: var(--plum);
        }
        .ek-step-detail {
          padding: 1.1rem 1.25rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: linear-gradient(125deg, var(--soft) 0%, var(--page) 100%);
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
          animation: ekSwapFade 260ms ease;
        }
        .ek-step-detail h3 { margin: 0; font-size: 1.05rem; }
        .ek-step-detail p { margin: 0.25rem 0 0; font-size: 0.9rem; color: var(--muted); max-width: 62ch; }

        /* 7. FAQ + CTA */
        .ek-faq-split {
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.85fr);
          gap: 1.25rem;
          align-items: start;
        }
        .ek-faq-list { display: grid; gap: 0.55rem; }
        .ek-faq-item {
          border: 1px solid var(--border);
          border-radius: 12px;
          background: var(--surface);
          overflow: hidden;
          transition: border-color 180ms ease, box-shadow 180ms ease;
        }
        .ek-faq-item[data-open="true"] {
          border-color: var(--primary);
          box-shadow: var(--shadow);
        }
        .ek-faq-btn {
          width: 100%;
          text-align: left;
          padding: 0.9rem 1.05rem;
          border: 0;
          background: transparent;
          color: var(--text);
          font-weight: 600;
          font-size: 0.92rem;
          cursor: pointer;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.75rem;
        }
        .ek-faq-chevron {
          transition: transform 220ms ease;
          font-weight: 800;
          color: var(--primary);
        }
        .ek-faq-item[data-open="true"] .ek-faq-chevron {
          transform: rotate(45deg);
        }
        .ek-faq-answer {
          padding: 0 1.05rem 0.95rem;
          font-size: 0.88rem;
          color: var(--muted);
          line-height: 1.58;
          animation: ekSwapFade 200ms ease;
        }
        .ek-concierge {
          padding: 1.45rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: linear-gradient(155deg, var(--soft) 0%, var(--soft-gold) 100%);
          display: grid;
          gap: 0.85rem;
          box-shadow: var(--shadow);
        }

        /* 8. SUPPLIER BANNER */
        .ek-supplier-banner {
          position: relative;
          overflow: hidden;
          padding: clamp(1.5rem, 3.2vw, 2.25rem);
          border-radius: 20px;
          background: linear-gradient(125deg, var(--primary-dark) 0%, var(--plum-dark) 100%);
          color: #fff;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1.15rem;
          box-shadow: var(--shadow-hover);
        }
        .ek-supplier-banner::after {
          content: "";
          position: absolute;
          top: -40%;
          right: -12%;
          width: 24rem;
          height: 24rem;
          border-radius: 999px;
          background: radial-gradient(circle, rgba(255,255,255,0.16) 0%, transparent 65%);
          pointer-events: none;
        }
        .ek-supplier-banner h2 { color: #fff; margin: 0; }
        .ek-supplier-banner p { margin: 0.25rem 0 0; opacity: 0.92; max-width: 56ch; }

        .ek-save-toast {
          position: fixed;
          right: 1rem;
          bottom: 4.75rem;
          z-index: 60;
          padding: 0.72rem 1.05rem;
          border-radius: 10px;
          background: var(--toast-bg);
          color: var(--toast-fg);
          font-size: 0.86rem;
          font-weight: 600;
          box-shadow: var(--shadow-hover);
          animation: ekSwapFade 200ms ease;
        }

        @media (max-width: 68rem) {
          .ek-hero-grid { grid-template-columns: 1fr; }
          .ek-pillars-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-cat-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .ek-vendor-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-steps-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-flow-rail { display: none; }
          .ek-faq-split { grid-template-columns: 1fr; }
        }

        @media (max-width: 44rem) {
          .ek-search-card { grid-template-columns: 1fr; }
          .ek-search-btn { width: 100%; }
          .ek-pillars-grid { grid-template-columns: 1fr; }
          .ek-cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-vendor-grid { grid-template-columns: 1fr; }
          .ek-steps-grid { grid-template-columns: 1fr; }
          .ek-step-card { text-align: left; justify-items: start; border-color: var(--border); background: var(--page); }
          .ek-featured-controls { width: 100%; }
          .ek-featured-controls select { flex: 1 1 8rem; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ek-home * {
            animation: none !important;
            transition-duration: 0.01ms !important;
          }
          [data-reveal] {
            opacity: 1 !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* 1. HERO SECTION */}
      <section className="ek-hero">
        <div className="container ek-hero-grid">
          <div className="ek-hero-copy">
            <span className="ek-hero-eyebrow">
              <span>✨</span>
              <span>India&apos;s Curated Event Marketplace</span>
            </span>

            <h1 className="ek-hero-title">
              Every celebration <span>starts here</span>
            </h1>

            <p className="ek-hero-sub">
              Discover KYC-verified venues, caterers, photographers, and decorators — compare transparent quotes and bundle everything into one package.
            </p>

            <form
              className="ek-search-card"
              onSubmit={handleSearch}
              aria-label="Find event vendors"
            >
              <label className="ek-search-field">
                <span>Service Category</span>
                <select
                  value={heroCategoryId}
                  onChange={(e) => setHeroCategoryId(e.target.value)}
                >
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
                <span>Event Date</span>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </label>

              <button type="submit" className="btn btn-primary ek-search-btn">
                Find Services →
              </button>
            </form>

            {popularChips.length > 0 && (
              <div className="ek-popular-row">
                <span style={{ fontWeight: 700 }}>Popular:</span>
                {popularChips.map((chip) => (
                  <Link key={chip.to} to={chip.to}>
                    {chip.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div
            className="ek-showcase"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
          >
            <div className="ek-showcase-frame">
              {heroGalleryTiles.map((tile, idx) => (
                <Link
                  key={`${idx}-${tile.label}`}
                  to={tile.to}
                  className="ek-showcase-slide"
                  data-active={idx === safeSlideIdx}
                  aria-hidden={idx !== safeSlideIdx}
                  tabIndex={idx === safeSlideIdx ? 0 : -1}
                >
                  <img
                    src={tile.src}
                    alt={tile.alt}
                    style={{ objectPosition: tile.pos }}
                  />
                  <div className="ek-showcase-caption">
                    <div>
                      <span>{tile.tag}</span>
                      <strong>{tile.label}</strong>
                    </div>
                    <span className="badge badge-gold" style={{ flexShrink: 0 }}>
                      Explore →
                    </span>
                  </div>
                </Link>
              ))}

              <button
                type="button"
                className="ek-showcase-arrow ek-showcase-prev"
                aria-label="Previous highlight"
                onClick={() =>
                  setHeroSlideIdx(
                    (prev) =>
                      (prev - 1 + heroGalleryTiles.length) %
                      heroGalleryTiles.length,
                  )
                }
              >
                ‹
              </button>
              <button
                type="button"
                className="ek-showcase-arrow ek-showcase-next"
                aria-label="Next highlight"
                onClick={() =>
                  setHeroSlideIdx((prev) => (prev + 1) % heroGalleryTiles.length)
                }
              >
                ›
              </button>
            </div>

            <div className="ek-showcase-dots" role="tablist" aria-label="Switch highlight">
              {heroGalleryTiles.map((tile, idx) => (
                <button
                  key={`${idx}-${tile.shortLabel}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeSlideIdx}
                  data-active={idx === safeSlideIdx}
                  className="ek-dot-btn"
                  onClick={() => setHeroSlideIdx(idx)}
                >
                  {tile.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {catalogError && (
        <div className="container">
          <div
            className="alert alert-error"
            role="alert"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.75rem",
              flexWrap: "wrap",
            }}
          >
            <span>{catalogError}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadCatalog()}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* 2. VALUE PILLARS */}
      <section className="container" data-reveal>
        <div className="ek-pillars-grid">
          {VALUE_PILLARS.map((p) => (
            <div key={p.title} className="ek-pillar">
              <span className="ek-pillar-icon" aria-hidden="true">
                {p.icon}
              </span>
              <div>
                <h3>{p.title}</h3>
                <p>{p.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. CATEGORIES & LIVE CITIES EXPLORER */}
      <section className="container" data-reveal>
        <div className="ek-sec-head">
          <div>
            <h2>Browse by Service Category</h2>
            <p>Hover or pick any category to discover verified specialists.</p>
          </div>
          <Link to="/services" className="ek-sec-link">
            View all services →
          </Link>
        </div>

        {loadingInitial && categories.length === 0 ? (
          <SkeletonCardGrid count={3} />
        ) : categories.length === 0 ? (
          <div className="card text-muted" style={{ textAlign: "center" }}>
            No active categories yet.
          </div>
        ) : (
          <div className="ek-cat-grid">
            {categories.slice(0, 6).map((cat, idx) => {
              const photo =
                categoryPhotoMap.get(cat.id) ??
                FALLBACK_CATEGORY_PHOTOS[idx % FALLBACK_CATEGORY_PHOTOS.length];
              const count = cat.listing_count ?? 0;
              return (
                <Link
                  key={cat.id}
                  to={`/services?category=${cat.id}`}
                  className="ek-cat-card"
                >
                  <div className="ek-cat-media">
                    <img src={photo} alt="" loading="lazy" />
                    <span className="ek-cat-badge" aria-hidden="true">
                      <CategoryGlyph name={cat.icon || cat.name} size={15} />
                    </span>
                  </div>
                  <div className="ek-cat-meta">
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
          <div className="ek-city-bar">
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--muted)" }}>
              Filter Featured by City:
            </span>
            <button
              type="button"
              className="ek-city-pill"
              data-active={featuredCityOverride === ""}
              onClick={() => setFeaturedCityOverride("")}
            >
              {location.city_name || "All India"}
            </button>
            {cities.slice(0, 7).map((c) => (
              <button
                key={c.id}
                type="button"
                className="ek-city-pill"
                data-active={featuredCityOverride === String(c.id)}
                onClick={() =>
                  setFeaturedCityOverride((curr) =>
                    curr === String(c.id) ? "" : String(c.id),
                  )
                }
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 4. FEATURED SERVICES */}
      <section className="container" data-reveal>
        <div className="ek-sec-head">
          <div>
            <h2>Featured Services in {placeHeading}</h2>
            <p>Compare verified listings, save favorites, or add directly to your package.</p>
          </div>

          <div className="ek-featured-controls">
            <select
              aria-label="Filter by category"
              value={featuredCatId}
              onChange={(e) => setFeaturedCatId(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by budget"
              value={featuredMaxPrice}
              onChange={(e) => setFeaturedMaxPrice(e.target.value)}
            >
              <option value="">Any budget</option>
              <option value="25000">Under ₹25,000</option>
              <option value="75000">Under ₹75,000</option>
              <option value="200000">Under ₹2 Lakh</option>
            </select>
            <select
              aria-label="Sort services"
              value={featuredSort}
              onChange={(e) =>
                setFeaturedSort(e.target.value as typeof featuredSort)
              }
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {loadingFeatured ? (
          <SkeletonCardGrid count={3} />
        ) : featuredListings.length === 0 ? (
          <div
            className="card"
            style={{
              textAlign: "center",
              padding: "2.25rem 1rem",
              display: "grid",
              gap: "0.7rem",
              justifyItems: "center",
            }}
          >
            <strong>No services matched in {placeHeading}</strong>
            <p className="text-muted ek-small" style={{ margin: 0 }}>
              Clear filters or choose another city pill to inspect live suppliers.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setFeaturedCatId("");
                setFeaturedMaxPrice("");
                setFeaturedCityOverride("");
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="ek-vendor-grid">
            {featuredListings.map((item) => {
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
                      aria-label={saved ? "Remove from saved" : "Save service"}
                      aria-pressed={saved}
                      onClick={() => handleToggleSave(item.id, item.business_name)}
                    >
                      {saved ? "♥" : "♡"}
                    </button>
                  </div>

                  <div className="ek-vendor-body">
                    <div>
                      <div className="ek-vendor-top">
                        <div>
                          <h3 className="ek-vendor-title">{item.business_name}</h3>
                          <span className="ek-caption text-muted">
                            {item.category.name} · {item.supplier_city || "India"}
                          </span>
                        </div>
                        {item.rating_average != null && (
                          <span className="ek-rating-pill">
                            ★ {Number(item.rating_average).toFixed(1)} ({item.rating_count ?? 0})
                          </span>
                        )}
                      </div>
                      <p className="ek-vendor-sub" style={{ marginTop: "0.35rem" }}>
                        {item.title}
                      </p>
                    </div>

                    <div className="ek-vendor-foot">
                      <div>
                        <strong style={{ color: "var(--primary)", fontSize: "0.96rem" }}>
                          {formatINR(item.price)}
                        </strong>{" "}
                        <span className="ek-caption text-muted">
                          {formatPriceUnit(item.price_unit)}
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <Link className="btn btn-secondary btn-sm" to={`/services/${item.id}`}>
                          Details
                        </Link>
                        <button
                          type="button"
                          className={`btn btn-sm ${inPackage ? "btn-accent" : "btn-primary"}`}
                          onClick={() => handleQuickAddToPackage(item)}
                        >
                          {inPackage ? "Added ✓" : "+ Package"}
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

      {/* 5. INTERACTIVE PLAN BY OCCASION */}
      {eventTypes.length > 0 && (
        <section className="container" data-reveal>
          <div className="ek-occasion-box">
            <div className="ek-sec-head" style={{ marginBottom: 0 }}>
              <div>
                <h2>Plan by Occasion</h2>
                <p>Select your event type to pre-fill your custom Package Builder.</p>
              </div>
              <Link to="/package-builder" className="ek-sec-link">
                Custom Package Builder →
              </Link>
            </div>

            <div className="ek-occasion-tabs" role="tablist" aria-label="Event occasions">
              {eventTypes.slice(0, 8).map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeOccasionIdx}
                  data-active={idx === activeOccasionIdx}
                  className="ek-occasion-tab"
                  onClick={() => setActiveOccasionIdx(idx)}
                >
                  {ev.name}
                </button>
              ))}
            </div>

            {selectedOccasion && (
              <div key={selectedOccasion.id} className="ek-occasion-panel">
                <div>
                  <h3>
                    Planning a {selectedOccasion.name} in {placeHeading}?
                  </h3>
                  <p>
                    Shortlist matching venues, caterers, and decorators for your{" "}
                    {selectedOccasion.name} and compare quotes side by side.
                  </p>
                </div>
                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                  <Link
                    to={`/services?event_type_id=${selectedOccasion.id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    Browse Vendors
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
          </div>
        </section>
      )}

      {/* 6. INTERACTIVE HOW IT WORKS TIMELINE */}
      <section id="how-it-works" className="container" data-reveal>
        <div className="ek-flow-wrap">
          <div className="ek-sec-head" style={{ marginBottom: 0 }}>
            <div>
              <h2>How Event Karya Works</h2>
              <p>Click or hover any step to preview the full booking flow.</p>
            </div>
            <span className="badge badge-gold">
              Step {activeStep + 1} of {WORKFLOW_STEPS.length}
            </span>
          </div>

          <div
            className="ek-flow-track-box"
            onMouseEnter={() => setStepsAutoPlay(false)}
          >
            <div className="ek-flow-rail" aria-hidden="true">
              <div
                className="ek-flow-rail-fill"
                style={{
                  width: `${(activeStep / (WORKFLOW_STEPS.length - 1)) * 100}%`,
                }}
              />
            </div>

            <div className="ek-steps-grid">
              {WORKFLOW_STEPS.map((st, idx) => (
                <button
                  key={st.title}
                  type="button"
                  className="ek-step-card"
                  data-active={activeStep === idx}
                  data-done={idx < activeStep}
                  aria-pressed={activeStep === idx}
                  onMouseEnter={() => {
                    setStepsAutoPlay(false);
                    setActiveStep(idx);
                  }}
                  onClick={() => {
                    setStepsAutoPlay(false);
                    setActiveStep(idx);
                  }}
                >
                  <span className="ek-step-circle" aria-hidden="true">
                    <StepIcon kind={st.kind} />
                  </span>
                  <span className="ek-step-num">STEP {st.num}</span>
                  <strong style={{ color: "var(--text)", fontSize: "0.96rem" }}>
                    {st.title}
                  </strong>
                  <span className="ek-caption text-muted">{st.short}</span>
                </button>
              ))}
            </div>
          </div>

          <div key={activeWorkflowStep.num} className="ek-step-detail">
            <div>
              <span className="ek-caption" style={{ color: "var(--plum)", fontWeight: 700 }}>
                {activeWorkflowStep.highlight}
              </span>
              <h3>{activeWorkflowStep.num}. {activeWorkflowStep.title}</h3>
              <p>{activeWorkflowStep.copy}</p>
            </div>
            <Link to={activeWorkflowStep.ctaTo} className="btn btn-primary btn-sm">
              {activeWorkflowStep.ctaLabel} →
            </Link>
          </div>
        </div>
      </section>

      {/* 7. FAQ + QUICK BRIEF CTA */}
      <section className="container" data-reveal>
        <div className="ek-sec-head">
          <div>
            <h2>Frequently Asked Questions</h2>
            <p>Quick answers about packages, quotes, and supplier verification.</p>
          </div>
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
                    <span className="ek-faq-chevron" aria-hidden="true">+</span>
                  </button>
                  {isOpen && <div className="ek-faq-answer">{item.a}</div>}
                </div>
              );
            })}
          </div>

          <aside className="ek-concierge">
            <span className="badge badge-gold" style={{ width: "fit-content" }}>
              2-Minute Brief
            </span>
            <h3 style={{ margin: 0 }}>Ready to plan your event?</h3>
            <p className="text-muted ek-small" style={{ margin: 0 }}>
              Combine venue, catering, decor, and photography into one custom package and receive transparent vendor quotes.
            </p>
            <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}>
              <Link to="/package-builder" className="btn btn-primary btn-sm">
                Launch Package Builder
              </Link>
              <Link to="/services" className="btn btn-secondary btn-sm">
                Browse Vendors
              </Link>
            </div>
            <span className="ek-caption text-muted">
              Free for customers · KYC-verified partners only
            </span>
          </aside>
        </div>
      </section>

      {/* 8. SUPPLIER BANNER */}
      <section className="container" data-reveal>
        <div className="ek-supplier-banner">
          <div>
            <h2>Bring your business to the celebration</h2>
            <p>
              Register as a verified vendor, publish service packages, and connect directly with customers planning events near you.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap", position: "relative", zIndex: 1 }}>
            <Link
              className="btn btn-accent"
              to={user ? "/supplier/profile" : "/register"}
            >
              {user ? "Open Supplier Hub →" : "Register Your Business →"}
            </Link>
            <Link
              className="btn btn-secondary"
              style={{
                background: "rgba(255,255,255,0.14)",
                color: "#fff",
                borderColor: "rgba(255,255,255,0.35)",
              }}
              to="/subscription-plans"
            >
              View Plans
            </Link>
          </div>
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
