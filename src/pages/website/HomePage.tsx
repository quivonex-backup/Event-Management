import dj from "../../assets/category-dj.jpg";
import SearchableSelect from "../../components/ui/SearchableSelect";
import mehndi from "../../assets/category-mehndi.jpg";
import { CompareToggle } from "../../components/website/ComparisonControls";
import { backgroundFor, type Design } from "./InvitationPage";
import mandap from "../../assets/mandap-backdrop-generated.png";
import marathiWedding from "../../assets/sky-marathi-wedding.jpg";
import birthday from "../../assets/sky-birthday.jpg";
import gulal from "../../assets/sky-gulal.jpg";
import palace from "../../assets/sky-palace.jpg";
import wedding from "../../assets/sky-wedding.jpg";
import mountains from "../../assets/sky-mountains.jpg";
import categoryPhotography from "../../assets/categories/category-photography.jpg";
import categoryVideography from "../../assets/categories/category-videography.jpg";
import categoryBand from "../../assets/categories/category-band.jpg";
import categoryDj from "../../assets/categories/category-dj.jpg";
import categoryDecoration from "../../assets/categories/category-decoration.jpg";
import categoryCatering from "../../assets/categories/category-catering.jpg";
import { VENUE_SEARCH_TYPES } from "../../lib/venue";
import { sampleImage } from "../../lib/serviceImage";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { MotionSection, TiltCard } from "../../components/ui/MotionPrimitives";
import { BusinessReelsSection } from "../../components/website/BusinessReelsSection";
import { Link, useNavigate } from "react-router-dom";

import heroCateringImg from "../../assets/hero-catering.jpg";
import heroDecorImg from "../../assets/hero-decor.jpg";
import heroVenueImg from "../../assets/hero-venue.jpg";
import packageWeddingImage from "../../assets/package-wedding-generated.png";
import packageBirthdayImage from "../../assets/package-birthday-generated.png";
import packageEngagementImage from "../../assets/package-engagement-generated.png";
import packageCorporateImage from "../../assets/package-corporate-generated.png";
import packageHaldiImage from "../../assets/package-haldi-generated.png";
import packageDestinationImage from "../../assets/package-destination-generated.png";
import packageSangeetImage from "../../assets/package-sangeet-generated.png";
import packageAnniversaryImage from "../../assets/package-anniversary-generated.png";
import heroImg from "../../assets/hero.jpg";
import reception from "../../assets/sky-reception.jpg";
import {
  fetchBrowseCategories,
  fetchCities,
  fetchEventTypes,
  fetchVenueTypes,
  formatINR,
  formatPriceUnit,
  searchBrowseListings,
  type CategoryItem,
  type CityItem,
  type EventTypeItem,
  type PublicListingCard,
  type VenueTypeItem,
} from "../../api/platform";
import { SkeletonCardGrid } from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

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
  if (n.includes("video")) {
    return <svg {...common}><rect x="2" y="5" width="13" height="14" rx="2" /><path d="m15 10 7-4v12l-7-4Z" /></svg>;
  }
  if (n.includes("dj") || n.includes("band") || n.includes("music") || n.includes("entertain")) {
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

const categoryPhotos: Record<string, string> = {
  photography: categoryPhotography,
  videography: categoryVideography,
  band: categoryBand,
  dj: categoryDj,
  decoration: categoryDecoration,
  catering: categoryCatering,
  venue: heroVenueImg,
  makeup: mandap,
};

const readyMadePackageImages = [
  packageWeddingImage,
  packageBirthdayImage,
  packageEngagementImage,
  packageCorporateImage,
  packageHaldiImage,
  packageDestinationImage,
  packageSangeetImage,
  packageAnniversaryImage,
];

const WORKFLOW_STEPS: Array<{
  num: string;
  title: string;
  short: string;
  highlight: string;
  copy: string;
  ctaLabel: string;
  ctaTo: string;
}> = [
  {
    num: "01",
    title: "Choose Services",
    short: "Explore verified vendors",
    highlight: "KYC-checked suppliers across India",
    copy: "Filter venues, caterers, photographers, makeup artists, and decorators by city, event date, and budget in seconds.",
    ctaLabel: "Find Services",
    ctaTo: "/services",
  },
  {
    num: "02",
    title: "Build Your Package",
    short: "Bundle & set budget",
    highlight: "One request replaces 10 phone calls",
    copy: "Add your favorite services to a single custom event package, specify guest count and venue preferences, and submit once.",
    ctaLabel: "Open Package Builder",
    ctaTo: "/package-builder",
  },
  {
    num: "03",
    title: "Compare Quotes",
    short: "Transparent pricing",
    highlight: "Side-by-side proposals in 24–48h",
    copy: "Suppliers review the brief and may quote. Follow updates and supplier connections in My Requests.",
    ctaLabel: "My Requests",
    ctaTo: "/customer/dashboard",
  },
  {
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
    a: "Our team reviews your request and contacts eligible suppliers. The timing of replies depends on the event and supplier availability.",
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

const heroGalleryTiles = [
  { src: marathiWedding, pos: "91% 35%" },
  { src: birthday, pos: "95% 63%" },
  { src: gulal, pos: "93% 5%" },
  { src: palace, pos: "55% 54%" },
  { src: wedding, pos: "78% 20%" },
  { src: mountains, pos: "70% 44%" },
];

export function HomePage() {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const { user, location, ownBusinessName } = useAuth();
  const {
    items: packageItems,
    addItem,
    shortlistIds,
    toggleShortlist,
    updateDetails,
  } = usePackage();

  const [heroEventTypeId, setHeroEventTypeId] = useState(() => localStorage.getItem("ek_hero_event_type_id") || "");
  const [heroBookingMode, setHeroBookingMode] = useState<"package" | "manual">(() =>
    localStorage.getItem("ek_hero_booking_mode") === "package" ? "package" : "manual",
  );
  const [heroLocation, setHeroLocation] = useState(() => localStorage.getItem("ek_hero_location") || "");
  const [eventDate, setEventDate] = useState(() => localStorage.getItem("ek_hero_event_date") || "");
  const [heroGuestCount, setHeroGuestCount] = useState(() => localStorage.getItem("ek_hero_guest_count") || "");
  const [heroBudget, setHeroBudget] = useState(() => localStorage.getItem("ek_hero_budget") || "");

  useEffect(() => {
    localStorage.setItem("ek_hero_guest_count", heroGuestCount);
  }, [heroGuestCount]);

  useEffect(() => {
    localStorage.setItem("ek_hero_budget", heroBudget);
  }, [heroBudget]);

  useEffect(() => {
    localStorage.setItem("ek_hero_event_type_id", heroEventTypeId);
  }, [heroEventTypeId]);

  useEffect(() => {
    localStorage.setItem("ek_hero_booking_mode", heroBookingMode);
  }, [heroBookingMode]);

  useEffect(() => {
    localStorage.setItem("ek_hero_location", heroLocation);
  }, [heroLocation]);

  useEffect(() => {
    localStorage.setItem("ek_hero_event_date", eventDate);
  }, [eventDate]);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const prefersReduced = useReducedMotion();
  const [heroCardFocused, setHeroCardFocused] = useState(false);

  // Subtle mouse-reactive 3D hero parallax & search-card depth
  const heroMouseX = useMotionValue(0);
  const heroMouseY = useMotionValue(0);
  const heroPhotoX = useSpring(heroMouseX, { stiffness: 90, damping: 20, mass: 0.5 });
  const heroPhotoY = useSpring(heroMouseY, { stiffness: 90, damping: 20, mass: 0.5 });
  const heroCardRx = useSpring(useMotionValue(0), { stiffness: 180, damping: 22 });
  const heroCardRy = useSpring(useMotionValue(0), { stiffness: 180, damping: 22 });

  function handleHeroPointerMove(e: React.MouseEvent<HTMLElement>) {
    if (prefersReduced || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    heroMouseX.set(Number((-nx * 18).toFixed(2)));
    heroMouseY.set(Number((-ny * 12).toFixed(2)));
    if (!heroCardFocused) {
      heroCardRx.set(Number((-ny * 3.2).toFixed(2)));
      heroCardRy.set(Number((nx * 3.2).toFixed(2)));
    }
  }

  function handleHeroPointerLeave() {
    heroMouseX.set(0);
    heroMouseY.set(0);
    heroCardRx.set(0);
    heroCardRy.set(0);
  }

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

  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>(() => {
    try {
      const cached = sessionStorage.getItem("ek_event_types_cache");
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [cities, setCities] = useState<CityItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [venueTypes, setVenueTypes] = useState<VenueTypeItem[]>([]);
  useEffect(() => {
    let active = true;
    fetchVenueTypes()
      .then((res) => { if (active && Array.isArray(res)) setVenueTypes(res); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  const [featuredListings, setFeaturedListings] = useState<PublicListingCard[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingFeatured, setLoadingFeatured] = useState(false);
  const [catalogError, setCatalogError] = useState("");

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
      { threshold: 0, rootMargin: "0px 0px -30px 0px" },
    );
    targets.filter((el) => !el.hasAttribute("data-visible")).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [loadingInitial, categories.length, featuredListings.length]);

  async function loadCatalog(signal?: { cancelled: boolean }) {
    setLoadingInitial(true);
    setCatalogError("");
    const categoryRequest = fetchBrowseCategories().then(
      (result) => {
        if (!signal?.cancelled && Array.isArray(result)) setCategories(result);
      },
      () => {
        if (!signal?.cancelled) setCatalogError("Unable to load live categories right now.");
      },
    ).finally(() => {
      if (!signal?.cancelled) setLoadingInitial(false);
    });

    fetchEventTypes()
      .then((evRes) => {
        if (signal?.cancelled) return;
        const evList = Array.isArray(evRes)
          ? evRes
          : ((evRes as { results?: EventTypeItem[] })?.results ?? []);
        setEventTypes(evList);
        try {
          sessionStorage.setItem("ek_event_types_cache", JSON.stringify(evList));
        } catch {}
      })
      .catch(() => {});

    const [cityRes] = await Promise.allSettled([
      fetchCities(),
    ]);

    if (signal?.cancelled) return;
    if (cityRes.status === "fulfilled" && Array.isArray(cityRes.value)) setCities(cityRes.value);
    await categoryRequest;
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

  const [readyMadePackages, setReadyMadePackages] = useState<PublicListingCard[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingPackages(true);
    const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
    searchBrowseListings({ is_package: true, sort: "newest", page: 1, page_size: 12 })
      .then((res) => {
        if (!active) return;
        const rows = (res.results ?? []).filter(
          (row) => !ownBiz || (row.business_name || "").trim().toLowerCase() !== ownBiz,
        );
        setReadyMadePackages(rows.slice(0, 8));
      })
      .catch(() => {
        if (active) setReadyMadePackages([]);
      })
      .finally(() => {
        if (active) setLoadingPackages(false);
      });
    return () => {
      active = false;
    };
  }, [ownBusinessName]);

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
        if (!active) return;
        const allRows = res.results ?? [];
        const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
        const filtered = allRows.filter(
          (row) => !ownBiz || (row.business_name || "").trim().toLowerCase() !== ownBiz,
        );
        setFeaturedListings(filtered);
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
      if (item.cover?.file_url && item.cover.media_type !== "VIDEO" && !map.has(item.category.id)) {
        map.set(item.category.id, item.cover.file_url);
      }
    }
    return map;
  }, [featuredListings]);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const todayIso = new Date().toISOString().split("T")[0];
    if (eventDate && eventDate < todayIso) {
      setSaveNotice("Please select today or a future event date.");
      return;
    }

    const chosenEvent = eventTypes.find((ev) => String(ev.id) === heroEventTypeId);

    updateDetails({
      ...(chosenEvent ? { eventTypeId: chosenEvent.id, eventTypeName: chosenEvent.name } : {}),
      ...(eventDate ? { eventDate } : {}),
      ...(heroGuestCount ? { guestCount: heroGuestCount } : {}),
      ...(heroBudget ? { budget: heroBudget } : {}),
    });

    if (heroBookingMode === "package") {
      const params = new URLSearchParams({ package: "1" });
      if (chosenEvent) params.set("event_name", chosenEvent.name);
      if (heroBudget) params.set("max_price", heroBudget);
      if (heroLocation.trim()) params.set("location", heroLocation.trim());
      navigate(`/services?${params.toString()}`);
      return;
    }

    const params = new URLSearchParams({ view: "all" });
    if (heroEventTypeId) params.set("event_type_id", heroEventTypeId);
    if (chosenEvent) params.set("event_name", chosenEvent.name);
    if (heroBudget) params.set("max_price", heroBudget);
    if (heroLocation.trim()) params.set("location", heroLocation.trim());
    navigate(`/services?${params.toString()}`);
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
      rating_average: item.rating_average,
      rating_count: item.rating_count,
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


  useEffect(() => {
    if (heroPaused || heroGalleryTiles.length <= 1) return;
    const id = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroGalleryTiles.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [heroPaused]);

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
          --home-tint: var(--soft);
          --home-cream: var(--surface-elevated);
          --home-display: Georgia, Cambria, serif;
          display: grid;
          gap: clamp(1.75rem, 3vw, 2.75rem);
          padding-bottom: clamp(2rem, 4vw, 3.25rem);
          background: var(--page);
        }

        @keyframes ekHeroIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes ekPhotoIn {
          from { transform: scale(1.045); }
          to { transform: scale(1); }
        }
        @keyframes ekSwapFade {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes ekGlowPulse {
          0%, 100% { box-shadow: 0 10px 28px color-mix(in srgb, var(--primary) 12%, transparent); }
          50% { box-shadow: 0 14px 36px color-mix(in srgb, var(--primary) 24%, transparent); }
        }
        @keyframes ekSheenSweep {
          from { transform: translateX(-140%) skewX(-18deg); }
          to { transform: translateX(240%) skewX(-18deg); }
        }
        @keyframes ekFloatSoft {
          0%, 100% { transform: rotate(5deg) translateY(0px); }
          50% { transform: rotate(5deg) translateY(-7px); }
        }
        @keyframes ekBadgeFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes ekCardCascade {
          from { opacity: 0; transform: translateY(18px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes ekSlideRight {
          from { opacity: 0; transform: translateX(46px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes ekSlideLeft {
          from { opacity: 0; transform: translateX(-46px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes ekScalePop {
          from { opacity: 0; transform: scale(0.93); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes ekLineDraw {
          from { transform: scaleX(0); transform-origin: left; }
          to { transform: scaleX(1); transform-origin: left; }
        }
        @keyframes ekBannerGlow {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.06); }
        }
        .ek-home { overflow-x: clip; }
        .ek-home [data-reveal]:not([data-visible="true"]) {
          opacity: 0;
        }
        .ek-home [data-reveal][data-visible="true"]:not(:focus-within) {
          animation: ekSlideLeft 620ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        .ek-home [data-reveal][data-visible="true"]:nth-of-type(even):not(:focus-within) {
          animation: ekSlideRight 620ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        /* Hero staggered left-to-right entrance */
        .ek-home .ek-hero-title { animation: ekSlideLeft 620ms cubic-bezier(.22, 1, .36, 1) backwards; }
        .ek-home .ek-hero-sub { animation: ekSlideLeft 640ms cubic-bezier(.22, 1, .36, 1) 120ms backwards; }
        .ek-home .ek-search-card { animation: ekSlideRight 640ms cubic-bezier(.22, 1, .36, 1) 180ms backwards, ekGlowPulse 4s ease-in-out 800ms infinite; }
        .ek-home .ek-popular-row { animation: ekHeroIn 560ms cubic-bezier(.22, 1, .36, 1) 260ms backwards; }
        /* Categories & Featured Cards: staggered fade-up */
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-invite-card, .ek-story-card) {
          animation: ekCardCascade 480ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        /* Search tiles: scale-in pop */
        .ek-home [data-reveal][data-visible="true"] .ek-search-tiles a {
          animation: ekScalePop 420ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        /* Value Pillars: alternating left & right slide */
        .ek-home [data-reveal][data-visible="true"] .ek-pillar:nth-child(odd) {
          animation: ekSlideLeft 480ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        .ek-home [data-reveal][data-visible="true"] .ek-pillar:nth-child(even) {
          animation: ekSlideRight 480ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        /* How It Works: left-to-right sequential reveal & timeline line draw */
        .ek-home #how-it-works[data-visible="true"] .ek-steps-grid::before {
          animation: ekLineDraw 750ms cubic-bezier(.22, 1, .36, 1) 120ms backwards;
        }
        .ek-home #how-it-works[data-visible="true"] .ek-step-card {
          animation: ekSlideLeft 440ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        .ek-home .ek-workflow-number {
          transition: transform 240ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-home .ek-step-card:is(:hover, [aria-pressed="true"]) .ek-workflow-number {
          transform: scale(1.1) rotate(-4deg);
        }
        /* FAQ Split: left & right entrance */
        .ek-home [data-reveal][data-visible="true"] .ek-faq-list {
          animation: ekSlideLeft 500ms cubic-bezier(.22, 1, .36, 1) backwards;
        }
        .ek-home [data-reveal][data-visible="true"] .ek-concierge {
          animation: ekSlideRight 500ms cubic-bezier(.22, 1, .36, 1) 100ms backwards;
        }
        /* Supplier CTA Banner */
        .ek-home [data-reveal][data-visible="true"] .ek-supplier-banner {
          animation: ekScalePop 520ms cubic-bezier(.22, 1, .36, 1) backwards, ekBannerGlow 6s ease-in-out infinite;
        }
        .ek-home .ek-cat-badge {
          transition: transform 240ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-home .ek-cat-card:hover .ek-cat-badge {
          transform: scale(1.1) rotate(6deg);
        }
        @media (max-width: 64rem) {
          .ek-home [data-reveal][data-visible="true"] * { animation-duration: 380ms; }
        }
        @media (max-width: 48rem) {
          .ek-home .ek-search-card { animation: ekHeroIn 400ms ease backwards; }
          .ek-home [data-reveal][data-visible="true"] .ek-supplier-banner { animation: ekHeroIn 400ms ease backwards; }
          .ek-home [data-reveal][data-visible="true"] :is(.ek-pillar, .ek-faq-list, .ek-concierge) {
            animation: ekHeroIn 380ms ease backwards;
          }
        }
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-pillar, .ek-invite-card, .ek-step-card, .ek-search-tiles a):nth-child(2) { animation-delay: 60ms; }
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-pillar, .ek-invite-card, .ek-step-card, .ek-search-tiles a):nth-child(3) { animation-delay: 120ms; }
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-pillar, .ek-invite-card, .ek-step-card, .ek-search-tiles a):nth-child(4) { animation-delay: 180ms; }
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-invite-card, .ek-search-tiles a):nth-child(5) { animation-delay: 240ms; }
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-invite-card, .ek-search-tiles a):nth-child(6) { animation-delay: 300ms; }
        .ek-home [data-reveal][data-visible="true"] :is(.ek-cat-card, .ek-vendor-card, .ek-invite-card, .ek-search-tiles a):nth-child(n+7) { animation-delay: 340ms; }
        .ek-home .ek-search-card {
          animation: ekGlowPulse 4s ease-in-out infinite;
          transition: transform 240ms cubic-bezier(.22, 1, .36, 1), box-shadow 240ms ease, border-color 240ms ease;
        }
        .ek-home .ek-search-card:focus-within {
          transform: translateY(-3px);
          border-color: color-mix(in srgb, var(--primary) 45%, var(--border));
          box-shadow: 0 18px 42px color-mix(in srgb, var(--primary) 16%, transparent);
        }
        .ek-home .ek-search-btn {
          position: relative;
          overflow: hidden;
        }
        .ek-home .ek-search-btn::after {
          content: "";
          position: absolute;
          inset: 0;
          width: 45%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
          transform: translateX(-140%) skewX(-18deg);
          pointer-events: none;
        }
        .ek-home .ek-search-btn:hover::after {
          animation: ekSheenSweep 700ms ease;
        }
        .ek-home .ek-popular-row a {
          transition: transform 180ms ease, background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
        }
        .ek-home .ek-popular-row a:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px color-mix(in srgb, var(--primary) 14%, transparent);
        }
        .ek-home :is(.ek-cat-card, .ek-occasion-card, .ek-vendor-card, .ek-step-card, .ek-benefit-card, .ek-pillar) {
          transition: transform 260ms cubic-bezier(.22, 1, .36, 1), box-shadow 260ms ease, border-color 260ms ease;
        }
        .ek-home :is(.ek-cat-card, .ek-occasion-card, .ek-vendor-card, .ek-step-card, .ek-benefit-card, .ek-pillar):hover {
          transform: translateY(-6px);
          border-color: color-mix(in srgb, var(--primary) 42%, var(--border));
          box-shadow: var(--shadow-hover);
        }
        .ek-home .ek-cat-card:hover .ek-cat-arrow {
          transform: translateX(4px);
        }
        .ek-home .ek-cat-arrow {
          transition: transform 220ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-home .ek-pillar-icon {
          transition: transform 260ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-home .ek-pillar:hover .ek-pillar-icon {
          transform: scale(1.12) rotate(-5deg);
        }
        .ek-home .ek-sec-link:hover {
          transform: translateX(4px);
        }
        .ek-home :is(.ek-cat-card, .ek-occasion-card, .ek-vendor-card) img {
          transition: transform 460ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-home :is(.ek-cat-card, .ek-occasion-card, .ek-vendor-card):hover img {
          transform: scale(1.07);
        }
        .ek-home .btn {
          transition: transform 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
        }
        .ek-home .btn:active {
          transform: scale(0.97);
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-home *, .ek-home *::before, .ek-home *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }

        .ek-hero {
          position: relative;
          overflow: hidden;
          padding-block: clamp(2.25rem, 5vw, 5.5rem);
          background:
            radial-gradient(60rem 30rem at 85% 15%, color-mix(in srgb, var(--primary) 10%, transparent), transparent 65%),
            radial-gradient(45rem 25rem at 10% 85%, color-mix(in srgb, var(--accent, #ba8a47) 12%, transparent), transparent 65%),
            linear-gradient(120deg, var(--home-cream), var(--home-tint));
          border-bottom: 1px solid var(--border);
        }
        .ek-hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          align-items: center;
          gap: clamp(2rem, 5vw, 5rem);
        }
        .ek-hero-copy {
          display: grid;
          gap: 1.3rem;
          min-width: 0;
          animation: ekHeroIn 580ms cubic-bezier(.22, 1, .36, 1) both;
        }
        .ek-hero-title {
          margin: 0;
          max-width: 13ch;
          color: var(--text);
          font: 500 clamp(3.15rem, 5.75vw, 6rem)/.98 var(--home-display);
          letter-spacing: -.05em;
          text-wrap: balance;
        }
        .ek-hero-title span { color: var(--plum-dark); font-style: italic; }
        .ek-hero-sub {
          margin: 0;
          max-width: 44ch;
          color: var(--muted);
          font-size: clamp(.98rem, 1.3vw, 1.14rem);
          line-height: 1.65;
        }
        .ek-search-card {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-items: end;
          gap: .5rem .65rem;
          padding: .7rem .9rem;
          border: 1px solid var(--border);
          border-radius: 14px;
          background: var(--surface);
          box-shadow: var(--shadow);
          transition: box-shadow 200ms ease, border-color 200ms ease;
        }
        .ek-search-card:focus-within {
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-search-field { display: grid; gap: .2rem; min-width: 0; }
        .ek-search-field span { color: var(--text); font-size: .76rem; font-weight: 700; }
        .ek-search-field select, .ek-search-field input {
          width: 100%;
          min-width: 0;
          height: 38px;
          min-height: 38px;
          padding: .3rem .65rem;
          font-size: .9rem;
        }
        .ek-search-btn { height: 38px; min-height: 38px; }
        .ek-popular-row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; color: var(--muted); font-size: .85rem; }
        .ek-popular-row a {
          display: inline-flex;
          align-items: center;
          min-height: 34px;
          padding: .25rem .75rem;
          border: 1px solid var(--border);
          border-radius: 999px;
          background: var(--surface);
          color: var(--text);
          text-decoration: none;
          transition: background 180ms ease, border-color 180ms ease;
        }
        .ek-popular-row a:hover { background: var(--home-tint); border-color: var(--plum-dark); }

        .ek-hero-gallery { min-width: 0; margin: 0; }
        .ek-hero-gallery-frame {
          position: relative;
          isolation: isolate;
          aspect-ratio: 6 / 5;
          overflow: hidden;
          border-radius: 42% 42% 1.4rem 1.4rem / 24% 24% 1.4rem 1.4rem;
          background: var(--plum-dark);
          box-shadow: var(--shadow-hover);
        }
        .ek-hero-gallery-frame::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(transparent 52%, #190e19c9);
        }
        .ek-hero-gallery-frame img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0;
          transition: opacity 650ms ease;
        }
        .ek-hero-gallery-frame img[data-active="true"] {
          opacity: 1;
          animation: ekPhotoIn 5s ease-out both;
        }
        .ek-hero-overlay {
          position: relative;
          isolation: isolate;
          background: var(--hero-tint);
          color: var(--text);
          min-height: clamp(28rem, 48vw, 42rem);
          display: grid;
          align-items: center;
          padding-bottom: 3rem;
        }
        .ek-hero-overlay .ek-hero-grid { display: block; }
        .ek-hero-overlay .ek-hero-copy { max-width: 48rem; }
        .ek-hero-overlay .ek-hero-title { color: var(--text); }
        .ek-hero-overlay .ek-hero-title span { color: var(--hero-accent); }
        .ek-hero-overlay .ek-hero-sub, .ek-hero-overlay .ek-popular-row { color: var(--text); }
        .ek-hero-overlay .ek-hero-gallery-frame {
          position: absolute;
          inset: 0;
          z-index: -1;
          aspect-ratio: auto;
          border-radius: 0;
          box-shadow: none;
        }
        .ek-hero-overlay .ek-hero-gallery-frame::after {
          background: var(--hero-gradient);
        }
        @media (min-width: 60.01rem) {
          .ek-hero.ek-hero-overlay { padding-block: 0.75rem 1.25rem; min-height: auto; align-items: flex-start; }
        }
        @media (max-width: 60rem) {
          .ek-hero.ek-hero-overlay { padding-block: clamp(15.5rem, 56vw, 25.5rem) 2rem; min-height: auto; border-top: 0; }
          .ek-hero-overlay .ek-hero-gallery-frame {
            height: clamp(14rem, 53vw, 24rem);
            border: 0;
            box-shadow: none;
            overflow: hidden;
            -webkit-mask-image: linear-gradient(to bottom, #000 58%, transparent 98%);
            mask-image: linear-gradient(to bottom, #000 58%, transparent 98%);
          }
          .ek-hero-overlay .ek-hero-gallery-frame::after {
            background: none;
          }
        }
        .ek-home .ek-hero-overlay .ek-popular-row a:focus-visible { outline-color: var(--hero-accent); }
        .ek-hero-overlay .ek-popular-row a:hover {
          background: var(--soft-gold);
          color: var(--gold-fg);
        }
        @media (min-width: 54.01rem) {
          .ek-hero-overlay .ek-search-card { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .65rem .75rem; }
        }

        /* 2. VALUE PILLARS STRIP */
        .ek-pillars-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.9rem;
        }
        .ek-pillar {
          position: relative;
          overflow: hidden;
          padding: 1.25rem 1.3rem;
          border-radius: 16px;
          background: linear-gradient(155deg, var(--surface) 0%, var(--soft) 100%);
          border: 1px solid var(--border);
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          gap: 0.95rem;
          box-shadow: var(--shadow);
          transition: transform 220ms cubic-bezier(.22, 1, .36, 1), border-color 220ms ease, box-shadow 220ms ease;
        }
        .ek-pillar:hover {
          transform: translateY(-4px);
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-pillar-icon {
          width: 2.85rem;
          height: 2.85rem;
          border-radius: 12px;
          background: linear-gradient(135deg, var(--primary), var(--plum));
          color: #fff;
          display: grid;
          place-items: center;
          font-weight: 800;
          font-size: 1.2rem;
          flex-shrink: 0;
          box-shadow: 0 6px 14px color-mix(in srgb, var(--primary) 24%, transparent);
          transition: transform 220ms ease;
        }
        .ek-pillar:hover .ek-pillar-icon {
          transform: scale(1.08) rotate(-4deg);
        }
        .ek-pillar h3 { margin: 0; font-size: 1.04rem; }
        .ek-pillar p { margin: 0.3rem 0 0; font-size: 0.86rem; color: var(--muted); line-height: 1.5; }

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
          grid-template-rows: auto 1fr;
          border-radius: 1.25rem;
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
          height: clamp(15rem, 21vw, 22rem);
          background: linear-gradient(145deg, var(--soft), var(--soft-gold));
          display: grid;
          place-items: center;
          color: var(--primary);
          overflow: hidden;
        }
        .ek-cat-media img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-cat-media::before {
          content: "";
          position: absolute;
          top: 0;
          left: 0;
          width: 45%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.32), transparent);
          transform: translateX(-140%) skewX(-18deg);
          z-index: 2;
          pointer-events: none;
        }
        .ek-cat-card:hover .ek-cat-media::before {
          animation: ekSheenSweep 750ms ease;
        }
        .ek-cat-card:hover .ek-cat-media img {
          transform: scale(1.06);
        }
        .ek-cat-badge {
          position: absolute;
          top: 1rem;
          left: 1rem;
          width: 2.55rem;
          height: 2.55rem;
          border-radius: 50%;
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
          padding: 1.25rem;
          min-height: 5.8rem;
          display: grid;
          gap: .3rem .65rem;
        }
        .ek-cat-meta strong { font-size: 1.1rem; line-height: 1.3; }
        .ek-cat-meta span { font-size: .9rem; color: var(--muted); }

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
        .ek-featured .ek-sec-head h2 em { color: var(--primary); }
        .ek-featured .ek-sec-head h2::before {
          content: "";
          display: block;
          width: 3.5rem;
          height: 3px;
          margin-bottom: 1rem;
          background: #ba8a47;
        }
        .ek-featured-controls {
          display: inline-flex;
          flex-direction: row;
          flex-wrap: nowrap;
          align-items: center;
          gap: 0.45rem;
          max-width: 100%;
          background: var(--surface);
          padding: .4rem;
          border-radius: 1rem;
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
        }
        .ek-featured-controls .ek-sselect {
          flex: 0 0 auto;
          width: auto;
          min-width: 10rem;
        }
        @media (max-width: 760px) {
          .ek-featured-controls {
            display: flex;
            flex-wrap: wrap;
            width: 100%;
          }
          .ek-featured-controls .ek-sselect {
            flex: 1 1 9.5rem;
          }
        }
        .ek-featured-controls .ek-sselect-trigger {
          width: 100%;
          min-height: 2.65rem;
          padding: 0.45rem 0.75rem;
          font-size: .88rem;
          font-weight: 600;
          background-color: var(--page);
          border: 1px solid transparent;
          border-radius: .75rem;
          cursor: pointer;
        }
        .ek-featured-controls .ek-sselect-trigger:is(:hover,:focus-visible) { border-color: var(--primary); }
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
          aspect-ratio: 1.45;
          background: linear-gradient(135deg,var(--soft),var(--soft-gold));
          display: grid;
          place-items: center;
          color: var(--primary);
          overflow: hidden;
        }
        .ek-vendor-cover {
          position: absolute;
          inset: 0;
          display: grid;
          place-items: center;
        }
        .ek-vendor-cover::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(transparent 48%, #08192c99);
        }
        .ek-vendor-media img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-vendor-card:hover .ek-vendor-media img {
          transform: scale(1.06);
        }
        .ek-vendor-category {
          position: absolute;
          bottom: 1rem;
          left: 1.3rem;
          color: #fff;
          display: flex;
          align-items: center;
          gap: .55rem;
          font-size: .78rem;
          text-transform: uppercase;
          letter-spacing: .12em;
          font-weight: 700;
          pointer-events: none;
        }
        .ek-heart {
          position: absolute;
          top: 1rem;
          right: 1rem;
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
        .ek-vendor-title { margin: 0; font-size: 1.32rem; line-height: 1.3; letter-spacing: -.025em; overflow-wrap: anywhere; }
        .ek-vendor-location { display: flex; align-items: center; gap: .4rem; margin-top: .45rem; color: var(--muted); font-size: .9rem; }
        .ek-vendor-location span { color: #14684e; font-weight: 600; }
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
          font-size: 1rem;
          overflow-wrap: anywhere;
          color: var(--muted);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .ek-vendor-foot {
          display: grid;
          gap: 1rem;
          padding-top: 1rem;
          border-top: 1px solid var(--border);
        }
        .ek-vendor-rate {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .ek-vendor-rate strong { color: var(--plum-dark); font-size: 1.45rem; letter-spacing: -.03em; }
        .ek-vendor-rate .ek-caption { font-size: .9rem; }
        .ek-vendor-rate button[aria-pressed=false] { background: transparent; border-color: transparent; color: var(--primary); }
        .ek-vendor-rate button:hover { text-decoration: underline; }
        .ek-vendor-actions { display: grid; grid-template-columns: 1fr 1.25fr; gap: .65rem; }
        .ek-vendor-actions .btn { min-height: 3.15rem; border-radius: .8rem; font-size: .92rem; padding-inline: .4rem; white-space: normal; }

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
        .ek-steps-grid {
          position: relative;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1.15rem;
        }
        .ek-steps-grid::before {
          content: "";
          position: absolute;
          top: 2.1rem;
          left: 8%;
          right: 8%;
          height: 3px;
          background: linear-gradient(90deg, var(--primary), var(--plum), var(--primary));
          opacity: 0.28;
          z-index: 0;
          pointer-events: none;
        }
        .ek-step-card {
          position: relative;
          z-index: 1;
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          align-items: center;
          gap: .85rem;
          min-height: 7.5rem;
          padding: 1.5rem 1.25rem;
          border: 1px solid var(--border);
          border-top: 3px solid var(--primary);
          border-radius: 1rem;
          background: var(--surface);
          color: var(--text);
          font: inherit;
          text-align: left;
          cursor: pointer;
          transition: border-color 160ms ease, box-shadow 160ms ease, transform 220ms ease;
        }
        .ek-step-card:hover, .ek-step-card:focus-visible {
          border-color: var(--primary);
        }
        .ek-step-card[aria-pressed="true"] {
          border-color: var(--primary);
          background: linear-gradient(145deg, var(--soft) 0%, var(--surface) 100%);
          box-shadow: 0 12px 26px color-mix(in srgb, var(--primary) 15%, transparent), inset 0 0 0 1px var(--primary);
          transform: translateY(-3px);
        }
        .ek-step-card[aria-pressed="true"] .ek-workflow-number {
          color: #fff;
          background: linear-gradient(135deg, var(--primary), var(--plum));
          padding: 0.4rem 0.58rem;
          border-radius: 12px;
          font-size: 1.15rem;
          box-shadow: 0 6px 14px color-mix(in srgb, var(--primary) 28%, transparent);
        }
        .ek-workflow-number {
          color: var(--primary-dark);
          font-size: 1.55rem;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          line-height: 1;
        }
        .ek-step-copy {
          display: grid;
          gap: .2rem;
          font-size: .95rem;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .ek-step-detail {
          padding: 1.1rem 1.25rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--surface);
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
          animation: ekSwapFade 260ms ease;
        }
        .ek-step-detail h3 { margin: 0; font-size: 1.05rem; }
        .ek-step-detail p { margin: 0.25rem 0 0; font-size: 0.9rem; color: var(--muted); max-width: 62ch; }

        /* 6B. STATS & STORIES */
        .ek-stats-strip {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .ek-stat-box {
          padding: 1.25rem 1.4rem;
          border-radius: 1.25rem;
          background: linear-gradient(135deg, var(--surface) 0%, var(--soft) 100%);
          border: 1px solid var(--border);
          display: grid;
          gap: 0.25rem;
          transition: transform 240ms cubic-bezier(.22, 1, .36, 1), box-shadow 240ms ease, border-color 240ms ease;
        }
        .ek-stat-box:hover {
          transform: translateY(-4px);
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-stat-box strong {
          font-size: clamp(1.65rem, 2.8vw, 2.25rem);
          line-height: 1.1;
          background: linear-gradient(90deg, var(--primary), var(--plum));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .ek-stories-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.15rem;
        }
        .ek-story-card {
          position: relative;
          overflow: hidden;
          padding: 1.35rem;
          border-radius: 1.25rem 1.25rem 1.25rem 0.4rem;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          display: grid;
          gap: 0.85rem;
          transition: transform 240ms cubic-bezier(.22, 1, .36, 1), box-shadow 240ms ease, border-color 240ms ease;
        }
        .ek-story-card::after {
          content: "";
          position: absolute;
          top: 0;
          left: 0;
          width: 0;
          height: 3px;
          background: linear-gradient(90deg, var(--primary), var(--plum));
          transition: width 280ms ease;
        }
        .ek-story-card:hover {
          transform: translateY(-5px);
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-story-card:hover::after {
          width: 100%;
        }
        @media (max-width: 54rem) {
          .ek-stats-strip, .ek-stories-grid { grid-template-columns: minmax(0, 1fr); }
        }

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


        .ek-home > section.container { width: 100%; max-width: none; padding-inline: clamp(1rem, 3.5vw, 4rem); }
        .ek-home .ek-sec-head { margin-bottom: 1.65rem; gap: .85rem 2rem; }
        .ek-home .ek-sec-head h2 {
          font: 500 clamp(2rem, 3.4vw, 3.2rem)/1.08 var(--home-display);
          letter-spacing: -.035em;
        }
        .ek-home .ek-sec-head p { max-width: 58ch; line-height: 1.65; }
        .ek-home .ek-cat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.2rem; }
        .ek-home .ek-vendor-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.35rem; }
        .ek-home .ek-vendor-body { padding: clamp(1rem,1.6vw,1.55rem); gap: 1.15rem; }
        .ek-home .ek-pillar { padding: 1.15rem; background: var(--home-cream); }
        .ek-home .ek-occasion-box { background: var(--home-tint); }
        .ek-home .ek-occasion-box, .ek-home .ek-flow-wrap { padding: clamp(1rem, 3vw, 2.75rem); gap: 1.5rem; }
        .ek-home .ek-faq-list { gap: .75rem; }
        .ek-home :is(a, button, select, input):focus-visible { outline: 2px solid var(--plum-dark); outline-offset: 3px; }

        /* Category photos follow the curved top of each card. */
        .ek-cat-card:focus-visible { outline: 3px solid var(--primary); outline-offset: 3px; }
        .ek-home .ek-cat-meta {
          grid-template-columns: minmax(0, 1fr) auto;
          align-content: center;
          align-items: center;
        }
        .ek-cat-meta strong { grid-column: 1; overflow-wrap: anywhere; }
        .ek-cat-meta .ek-cat-arrow {
          display: grid;
          place-items: center;
          grid-column: 2;
          grid-row: 1 / 3;
          width: 2.35rem;
          height: 2.35rem;
          font-size: 1.25rem;
          border-radius: 50%;
          background: var(--soft);
          color: var(--plum-dark);
          transition: background 200ms ease, color 200ms ease, transform 200ms ease;
        }
        .ek-cat-card:is(:hover, :focus-visible) .ek-cat-arrow {
          transform: translateX(.16rem);
          background: var(--plum-dark);
          color: #fff;
        }
        .ek-cat-card:focus-visible .ek-cat-media img { transform: scale(1.06); }

        .ek-home .ek-vendor-card { border-radius: 1.35rem; }
        .ek-vendor-card:focus-within {
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-home .ek-heart { width: 44px; height: 44px; }
        .ek-heart:active { transform: scale(.9); }
        .ek-heart[aria-pressed="true"] { animation: ekHeartConfirm 260ms ease-out; }
        @keyframes ekHeartConfirm {
          from { scale: .9; }
          55% { scale: 1.13; }
          to { scale: 1; }
        }

        .ek-home .ek-pillar { border-radius: 16px; }
        .ek-home .ek-pillar:nth-child(even) { background: var(--home-tint); }
        .ek-home .ek-pillar-icon { border-radius: 12px; }
        .ek-home .ek-occasion-box { border-radius: clamp(1.25rem, 5vw, 4rem) 1.15rem 1.15rem 1.15rem; }
        .ek-occasion-panel {
          padding: clamp(.85rem, 2vw, 1.4rem);
          border: 1px solid var(--border);
          border-radius: .8rem .8rem 2.2rem .8rem;
          background: var(--surface);
        }
        .ek-home .ek-occasion-tab, .ek-home .ek-city-pill { min-height: 44px; }

        .ek-home .ek-faq-item { border-radius: .75rem 1.75rem 1.75rem .75rem; }
        .ek-faq-item:focus-within { border-color: var(--plum-dark); }
        .ek-faq-btn { min-height: 44px; }
        .ek-home .ek-faq-btn:focus-visible { outline-offset: -4px; border-radius: inherit; }
        .ek-home .ek-concierge { border-radius: 2.5rem 1rem 1rem 1rem; }
        .ek-home .ek-supplier-banner { border-radius: 1rem clamp(2rem, 6vw, 5rem) 1rem 1rem; }

        @media (max-width: 68rem) {
          .ek-home .ek-pillars-grid, .ek-home .ek-steps-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-home .ek-steps-grid::before { display: none; }
          .ek-home .ek-cat-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .ek-home .ek-vendor-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-home .ek-faq-split { grid-template-columns: minmax(0, 1fr); }
        }

        @media (max-width: 54rem) {
          .ek-hero-grid { grid-template-columns: minmax(0, 1fr); }
          .ek-hero-title { font-size: clamp(2.8rem, 8vw, 4.9rem); }
          .ek-home .ek-featured-controls { width: 100%; }
          .ek-home .ek-featured-controls select { flex: 1 1 8rem; }
        }

        @media (max-width: 40rem) {
          .ek-home .ek-cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
          .ek-home .ek-cat-media { height: clamp(12rem, 50vw, 19rem); }
          .ek-home .ek-cat-meta { padding: .85rem; min-height: 5rem; gap: .25rem; }
          .ek-cat-meta strong { font-size: .95rem; }
          .ek-cat-meta .ek-cat-arrow { width: 1.75rem; height: 1.75rem; font-size: 1rem; }
          .ek-cat-badge { top: .65rem; left: .65rem; width: 2.15rem; height: 2.15rem; }
          .ek-home .ek-vendor-grid, .ek-home .ek-steps-grid, .ek-home .ek-pillars-grid { grid-template-columns: minmax(0, 1fr); }
        }

        @media (max-width: 25rem) {
          .ek-cat-meta .ek-cat-arrow { grid-row: 2; }
          .ek-cat-meta strong { grid-column: 1 / -1; }
          .ek-search-card { grid-template-columns: minmax(0, 1fr); }
        }

        .ek-browse-services { color: var(--primary); font-weight: 600; }
        .ek-browse-services:hover { text-decoration: underline; }
        .ek-search-tiles {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1rem;
        }
        .ek-search-tiles a {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: .65rem;
          padding: 0 0 .95rem;
          overflow: hidden;
          border: 1px solid var(--border);
          border-top: 4px solid var(--primary);
          border-radius: 999px 999px .9rem .9rem / 120px 120px .9rem .9rem;
          background: var(--surface);
          color: var(--text);
          font-size: .92rem;
          font-weight: 600;
          box-shadow: var(--shadow);
          transition: transform .22s, border-color .22s, background .22s, box-shadow .22s;
        }
        .ek-search-tiles img {
          display: block;
          width: 100%;
          height: 17rem;
          border-radius: 0;
          object-fit: cover;
          object-position: center 25%;
          flex: none;
          transition: transform 420ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-search-tiles a:is(:hover, :focus-visible) img {
          transform: scale(1.06);
        }
        .ek-search-tiles span {
          margin-left: 0;
          color: var(--primary);
          font-size: 1rem;
          transition: transform .22s;
        }
        .ek-search-tiles a:is(:hover, :focus-visible) {
          transform: translateY(-3px);
          background: var(--soft);
          border-color: var(--primary);
        }
        .ek-search-tiles a:is(:hover, :focus-visible) span { transform: translate(2px,-2px); }
        [data-visible="true"] .ek-search-tiles img { animation: ekHeroIn .45s ease backwards; }

        .ek-home .ek-app-promo {
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          align-items: center;
          gap: 2rem;
          padding: 0 clamp(1.25rem, 6vw, 5rem);
          overflow: hidden;
          border-radius: 2rem;
          background: radial-gradient(circle at 78% 85%, #ffffff26 0 22%, transparent 22.2%),
            linear-gradient(115deg, var(--plum-dark) 25%, var(--plum));
          color: white;
        }
        .ek-app-promo > div:first-child { padding-block: 3rem; }
        .ek-app-status {
          display: inline-block;
          padding: .4rem .85rem;
          border-radius: 2rem;
          border: 1px solid #ffffff55;
          background: #ffffff14;
          font-size: .8rem;
          font-weight: 600;
        }
        .ek-home .ek-app-promo h2 {
          font: 500 clamp(2rem, 3.6vw, 3.4rem)/1.08 var(--home-display);
          color: white;
          margin: 1.2rem 0 1rem;
        }
        .ek-app-promo h2 em { display: block; color: #ffe2ac; }
        .ek-app-promo p { margin: 0; color: #fff; line-height: 1.7; max-width: 46ch; }
        .ek-app-preview {
          position: relative;
          align-self: center;
          justify-self: center;
          width: min(100%, 23rem);
          padding-block: 3rem;
          color: #25192b;
        }
        .ek-app-phone {
          container-type: inline-size;
          position: relative;
          width: min(86%, 16rem);
          aspect-ratio: 9 / 18.6;
          margin: 0 auto;
          border: 7px solid #101014;
          border-radius: 16% / 8%;
          background: #fffaf6;
          transform: rotate(5deg);
          box-shadow: 0 0 0 2px #cac7c5, 0 0 0 4px #595760, 0 1.5rem 3rem #0006;
        }
        .ek-app-phone::before, .ek-app-phone::after {
          content: "";
          position: absolute;
          top: 25%;
          left: -14px;
          width: 4px;
          height: 9%;
          border-radius: 3px;
          background: #bbb9bf;
          box-shadow: 0 12cqw #bbb9bf;
        }
        .ek-app-phone::after { left: auto; right: -14px; top: 31%; height: 15%; box-shadow: none; }
        .ek-phone-screen {
          position: absolute;
          inset: 0;
          overflow: hidden;
          border-radius: inherit;
          padding: 4cqw 6cqw;
          display: flex;
          flex-direction: column;
          gap: 4cqw;
          font: 500 5cqw/1.25 system-ui;
          color: #1e1b2e;
          text-align: left;
        }
        .ek-phone-status, .ek-phone-tabs {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 4.4cqw;
          font-weight: 700;
        }
        .ek-phone-status { padding-inline: 4cqw; }
        .ek-phone-status i {
          position: absolute;
          left: 34%;
          width: 32%;
          height: 9cqw;
          border-radius: 6cqw;
          background: radial-gradient(circle at 86% 50%, #394562 3%, #151720 6%, #050508 8%);
        }
        .ek-phone-status svg { width: 19cqw; }
        .ek-phone-screen strong { margin-top: 4cqw; font: bold 10cqw var(--home-display); color: var(--primary-dark); }
        .ek-phone-screen > img { width: 100%; height: 61cqw; object-fit: cover; border-radius: 6cqw; }
        .ek-phone-screen b { font-size: 7cqw; }
        .ek-phone-row { display: flex; gap: 4cqw; align-items: center; font-weight: 600; }
        .ek-phone-row img { width: 18cqw; height: 18cqw; object-fit: cover; border-radius: 4cqw; }
        .ek-phone-row small { display: block; margin-top: 1cqw; color: #685967; font-weight: 400; }
        .ek-phone-tabs { margin-top: auto; border-top: 1px solid #eadfe0; padding: 5cqw 2cqw 6cqw; }
        .ek-phone-tabs span { color: var(--primary-dark); }
        .ek-phone-screen::after {
          content: "";
          position: absolute;
          inset: auto 32% 2.5cqw;
          height: 1.6cqw;
          border-radius: 2cqw;
          background: #101014;
        }
        .ek-app-alert {
          position: absolute;
          top: 38%;
          left: 0;
          display: flex;
          align-items: center;
          gap: .6rem;
          padding: .8rem 1rem;
          border-radius: 1rem;
          background: white;
          color: #1e1b2e;
          box-shadow: 0 .6rem 2rem #0003;
          font-size: .85rem;
          font-weight: 600;
        }
        .ek-app-alert span {
          background: #dbf7e9;
          color: #11603e;
          border-radius: 50%;
          width: 1.6rem;
          text-align: center;
          line-height: 1.6rem;
        }
        .ek-app-promo[data-visible="true"] .ek-app-preview { animation: ekHeroIn .65s .12s backwards; }
        .ek-app-promo[data-visible="true"] .ek-app-alert { animation: ekHeroIn .5s .55s backwards; }
        @media (max-width: 1100px) {
          .ek-search-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 760px) {
          .ek-home .ek-app-promo { grid-template-columns: 1fr; text-align: center; gap: 0; }
          .ek-app-promo > div:first-child { padding: 2rem 0 0; }
          .ek-app-promo p { margin-inline: auto; }
          .ek-app-phone { text-align: left; }
          .ek-app-preview { padding-top: 2rem; }
        }
        @media (max-width: 560px) {
          .ek-search-tiles { grid-template-columns: minmax(0, 1fr); gap: .65rem; }
          .ek-search-tiles a {
            flex-direction: row;
            align-items: center;
            justify-content: flex-start;
            text-align: left;
            padding: .75rem .9rem;
            min-height: 4.25rem;
            gap: .85rem;
            font-size: .92rem;
            font-weight: 600;
            border-radius: 14px;
            background: var(--surface);
            border: 1px solid var(--border);
            box-shadow: var(--shadow);
          }
          .ek-search-tiles img { width: 3rem; height: 3rem; flex-shrink: 0; object-fit: cover; border-radius: 10px; }
          .ek-search-tiles span { display: inline-flex; margin-left: auto; color: var(--primary); font-weight: 700; }
        }

        .ek-invite-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1.15rem;
        }
        .ek-invite-card {
          position: relative;
          display: grid;
          grid-template-rows: auto 1fr;
          border-radius: 1.5rem 1.5rem 1.5rem 0.5rem;
          overflow: hidden;
          border: 1px solid var(--border);
          background: var(--surface);
          text-decoration: none;
          color: var(--text);
          box-shadow: var(--shadow);
          transition: transform 240ms cubic-bezier(.22, 1, .36, 1), box-shadow 240ms ease, border-color 240ms ease;
        }
        .ek-invite-card:hover {
          transform: translateY(-6px);
          border-color: var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-invite-media {
          position: relative;
          aspect-ratio: 4 / 3;
          min-height: 14rem;
          overflow: hidden;
          background: var(--soft);
        }
        .ek-invite-media::before {
          content: "";
          position: absolute;
          top: 0;
          left: 0;
          width: 45%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
          transform: translateX(-140%) skewX(-18deg);
          z-index: 2;
          pointer-events: none;
        }
        .ek-invite-card:hover .ek-invite-media::before {
          animation: ekSheenSweep 750ms ease;
        }
        .ek-invite-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 440ms cubic-bezier(.22, 1, .36, 1);
        }
        .ek-invite-card:hover .ek-invite-media img {
          transform: scale(1.07);
        }
        .ek-invite-tag {
          position: absolute;
          top: 0.75rem;
          left: 0.75rem;
          z-index: 1;
          padding: 0.24rem 0.65rem;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.92);
          backdrop-filter: blur(8px);
          color: var(--primary-dark);
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.03em;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }
        .ek-invite-body {
          padding: 0.95rem 1.05rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.75rem;
        }
        .ek-invite-body strong { display: block; font-size: 1rem; color: var(--text); }
        .ek-invite-arrow {
          width: 2rem;
          height: 2rem;
          border-radius: 50%;
          background: var(--soft);
          color: var(--primary);
          display: grid;
          place-items: center;
          font-weight: 700;
          flex-shrink: 0;
          transition: transform 200ms ease, background 200ms ease, color 200ms ease;
        }
        .ek-invite-card:hover .ek-invite-arrow {
          transform: translateX(3px);
          background: var(--primary);
          color: #fff;
        }
        .ek-app-promo[data-visible="true"] .ek-app-phone {
          animation: ekFloatSoft 5s ease-in-out infinite;
        }
        .ek-app-promo[data-visible="true"] .ek-app-alert {
          animation: ekHeroIn .5s .55s backwards, ekBadgeFloat 3.6s ease-in-out 1s infinite;
        }
        @media (max-width: 68rem) {
          .ek-invite-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 34rem) {
          .ek-invite-grid { grid-template-columns: minmax(0, 1fr); }
        }

        /* Distinct section surfaces and small interaction cues across the homepage. */
        .ek-home [data-reveal] { position: relative; }
        .ek-home .ek-home-categories .ek-sec-head h2::after,
        .ek-home .ek-home-featured .ek-sec-head h2::after,
        .ek-home .ek-home-invites .ek-sec-head h2::after {
          display: block;
          width: 3.5rem;
          height: 3px;
          margin-top: .65rem;
          border-radius: 99px;
          background: linear-gradient(90deg, var(--primary), color-mix(in srgb, var(--primary) 10%, transparent));
          content: "";
        }
        .ek-home .ek-home-venues > .ek-occasion-box {
          position: relative;
          overflow: hidden;
          border: 1px solid color-mix(in srgb, var(--primary) 18%, var(--border));
          background: radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--primary) 11%, transparent), transparent 34%), var(--home-tint);
          box-shadow: var(--shadow);
        }
        .ek-home .ek-home-venues .ek-search-tiles a { border-radius: 1rem 1rem 2.5rem 1rem; }
        .ek-home .ek-home-venues .ek-search-tiles a:hover { transform: translateY(-5px) rotate(-.4deg); }
        .ek-home .ek-home-pillars .ek-pillar {
          min-height: 0;
          padding: 1.05rem 1.15rem;
          align-items: center;
          border: 1px solid var(--border);
          box-shadow: 0 8px 24px color-mix(in srgb, var(--text) 5%, transparent);
          transition: transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease;
        }
        .ek-home .ek-home-pillars .ek-pillar:hover { transform: translateY(-5px); border-color: color-mix(in srgb, var(--primary) 32%, var(--border)); box-shadow: var(--shadow-hover); }
        .ek-home .ek-home-pillars .ek-pillar-icon { transition: transform 220ms ease; }
        .ek-home .ek-home-pillars .ek-pillar:hover .ek-pillar-icon { transform: rotate(-7deg) scale(1.08); }
        .ek-home .ek-home-featured {
          padding-block: clamp(1.5rem, 3.2vw, 2.75rem);
          border-block: 1px solid color-mix(in srgb, var(--primary) 13%, var(--border));
          background: linear-gradient(110deg, color-mix(in srgb, var(--primary) 4%, var(--page)), var(--page) 48%, color-mix(in srgb, var(--primary) 3%, var(--page)));
        }
        .ek-home .ek-vendor-card { transition: transform 240ms cubic-bezier(.22, 1, .36, 1), box-shadow 240ms ease, border-color 240ms ease; }
        .ek-home .ek-vendor-card:hover { transform: translateY(-6px); box-shadow: var(--shadow-hover); }
        .ek-home .ek-vendor-card .ek-vendor-cover img { transition: transform 450ms cubic-bezier(.22, 1, .36, 1); }
        .ek-home .ek-vendor-card:hover .ek-vendor-cover img { transform: scale(1.055); }
        .ek-home .ek-home-occasion .ek-occasion-box {
          border: 1px solid color-mix(in srgb, var(--primary) 16%, var(--border));
          background: linear-gradient(135deg, color-mix(in srgb, var(--primary) 8%, var(--surface)), var(--surface) 58%, color-mix(in srgb, var(--soft-gold, #f4ead2) 35%, var(--surface)));
        }
        .ek-home .ek-occasion-tab { transition: transform 180ms ease, box-shadow 180ms ease, background 180ms ease; }
        .ek-home .ek-occasion-tab:hover { transform: translateY(-2px); box-shadow: var(--shadow); }
        .ek-home .ek-home-invites .ek-invite-card { transition: transform 230ms ease, box-shadow 230ms ease; }
        .ek-home .ek-home-invites .ek-invite-card:hover { transform: translateY(-6px) rotate(.35deg); box-shadow: var(--shadow-hover); }
        .ek-home .ek-home-popular .ek-search-tiles a { border-top-color: var(--plum-dark); border-radius: 1rem 1rem 1rem 2.6rem; }
        .ek-home .ek-home-popular .ek-search-tiles a:hover { transform: translateY(-5px); border-top-color: var(--primary); }
        .ek-home .ek-home-app { overflow: hidden; border: 1px solid color-mix(in srgb, var(--primary) 16%, var(--border)); border-radius: 1.5rem; }
        .ek-home .ek-home-workflow .ek-flow-wrap { border: 1px solid color-mix(in srgb, var(--primary) 17%, var(--border)); background: radial-gradient(circle at 0 100%, color-mix(in srgb, var(--primary) 8%, transparent), transparent 30%), var(--surface); box-shadow: var(--shadow); }
        .ek-home .ek-step-card { transition: transform 190ms ease, box-shadow 190ms ease, border-color 190ms ease; }
        .ek-home .ek-step-card:hover { transform: translateY(-3px); box-shadow: var(--shadow); }
        .ek-home .ek-step-card[aria-pressed="true"] { border-color: color-mix(in srgb, var(--primary) 50%, var(--border)); box-shadow: 0 8px 24px color-mix(in srgb, var(--primary) 10%, transparent); }
        .ek-home .ek-home-stories .ek-story-card { transition: transform 220ms ease, border-color 220ms ease, box-shadow 220ms ease; }
        .ek-home .ek-home-stories .ek-story-card:nth-child(2) { border-radius: 1rem 2rem 1rem 2rem; }
        .ek-home .ek-home-stories .ek-story-card:hover { transform: translateY(-5px); border-color: color-mix(in srgb, var(--primary) 32%, var(--border)); box-shadow: var(--shadow-hover); }
        .ek-home .ek-home-faq .ek-faq-item { transition: transform 180ms ease, box-shadow 180ms ease; }
        .ek-home .ek-home-faq .ek-faq-item[data-open="true"] { box-shadow: var(--shadow); }
        .ek-home .ek-home-faq .ek-faq-btn:hover { color: var(--primary-dark); }
        .ek-home .ek-home-supplier .ek-supplier-banner { transition: transform 220ms ease, box-shadow 220ms ease; }
        .ek-home .ek-home-supplier .ek-supplier-banner:hover { transform: translateY(-3px); box-shadow: 0 20px 48px color-mix(in srgb, var(--primary) 24%, transparent); }

        .ek-home :is(.ek-home-categories, .ek-home-venues, .ek-home-featured, .ek-home-occasion, .ek-home-workflow, .ek-home-stories, .ek-home-faq) {
          isolation: isolate;
        }
          animation: ekMandapDrift 18s ease-in-out infinite alternate;
        }
        .ek-home :is(.ek-home-categories, .ek-home-venues, .ek-home-featured, .ek-home-occasion, .ek-home-workflow, .ek-home-stories, .ek-home-faq) > * {
          position: relative;
          z-index: 1;
        }
        @keyframes ekMandapDrift {
          from { transform: translateY(-5px) scale(1); }
          to { transform: translateY(5px) scale(1.025); }
        }
        .ek-home .ek-hero-gallery-frame {
          outline: none;
          transition: box-shadow 240ms ease;
        }
        .ek-home .ek-hero-gallery-frame:hover {
          box-shadow: none;
        }
        @media (max-width: 48rem) {
          .ek-home :is(.ek-home-categories, .ek-home-venues, .ek-home-featured, .ek-home-occasion, .ek-home-workflow, .ek-home-stories, .ek-home-faq)::before {
            right: 0;
            width: 58%;
            opacity: .075;
          }
        }

        /* Clean uniform service category boxes */
        .ek-home .ek-cat-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1.1rem;
        }
        @media (max-width: 64rem) {
          .ek-home .ek-cat-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 34rem) {
          .ek-home .ek-cat-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .ek-home .ek-cat-card {
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          border-radius: 12px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
          height: 100%;
        }
        .ek-home .ek-cat-card .ek-cat-media {
          position: relative;
          width: 100%;
          height: 235px;
          aspect-ratio: auto;
          overflow: hidden;
          background: var(--soft);
        }
        .ek-home .ek-cat-card .ek-cat-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .ek-home .ek-cat-card .ek-cat-meta {
          padding: 1.1rem 1.15rem 1.2rem;
          flex: 1;
        }
        .ek-home .ek-cat-card:hover .ek-cat-arrow {
          transform: translateX(5px);
        }
        .ek-home .ek-cat-arrow {
          transition: transform 220ms cubic-bezier(.22, 1, .36, 1);
        }
        @media (prefers-reduced-motion: reduce) {
        .ek-hero-3d-shell {
          perspective: 1100px;
        }
        .ek-hero .ek-search-card {
          transform-style: preserve-3d;
          box-shadow:
            0 20px 48px color-mix(in srgb, var(--header-top-bg) 16%, transparent),
            0 4px 14px rgba(18, 22, 33, 0.07),
            inset 0 1px 0 rgba(255, 255, 255, 0.85);
          border: 1px solid color-mix(in srgb, var(--primary) 18%, var(--border));
          background: color-mix(in srgb, var(--surface) 93%, transparent);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
        }
        .ek-hero .ek-search-btn {
          position: relative;
          overflow: hidden;
          box-shadow: 0 8px 20px color-mix(in srgb, var(--primary) 34%, transparent);
        }
        .ek-hero .ek-search-btn::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(110deg, transparent 25%, rgba(255, 255, 255, 0.28) 50%, transparent 75%);
          transform: translateX(-115%);
          transition: transform 520ms cubic-bezier(.22, 1, .36, 1);
          pointer-events: none;
        }
        .ek-hero .ek-search-btn:hover::after {
          transform: translateX(115%);
        }

        @media (prefers-reduced-motion: reduce) {
          .ek-home * { animation: none !important; transition-duration: 0.01ms !important; }
          .ek-home :is(a, button, article):hover,
          .ek-home .ek-cat-card :is(img, .ek-cat-arrow, .ek-cat-badge),
          .ek-home .ek-vendor-card img,
          .ek-home .ek-pillar-icon { transform: none; }
        }
      `}</style>

      {/* 1. HERO SECTION */}
      <section
        className="ek-hero ek-hero-overlay"
        aria-label="Plan your celebration"
        onMouseMove={handleHeroPointerMove}
        onMouseLeave={handleHeroPointerLeave}
      >
        <div className="container ek-hero-grid">
          <div className="ek-hero-copy ek-hero-3d-shell">
            <motion.h1
              className="ek-hero-title"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{ textShadow: "0 2px 18px color-mix(in srgb, var(--primary) 12%, transparent)" }}
            >
              Make it <span>your celebration.</span>
            </motion.h1>
            <motion.p
              className="ek-hero-sub"
              style={{ marginBottom: "0.65rem" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.44, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              Find verified venues, caterers, photographers, decorators, and ready-made packages across India. Compare pricing, save your favorites, and request quotes in one simple event plan.
            </motion.p>
            <motion.form
              className="ek-search-card"
              onSubmit={handleSearch}
              aria-label="Plan your event"
              onFocus={() => {
                setHeroCardFocused(true);
                heroCardRx.set(0);
                heroCardRy.set(0);
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setHeroCardFocused(false);
                }
              }}
              style={{
                alignItems: "end",
                rotateX: heroCardRx,
                rotateY: heroCardRy,
                transformPerspective: 1100,
              }}
            >
              <label className="ek-search-field">
                <span>Event type</span>
                <select
                  value={heroEventTypeId}
                  onChange={(e) => setHeroEventTypeId(e.target.value)}
                >
                  <option value="">Select event type</option>
                  {eventTypes.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ek-search-field">
                <span>Event date</span>
                <input
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
                {eventDate && eventDate < new Date().toISOString().split("T")[0] && (
                  <small style={{ color: "var(--error, #b91c1c)", fontSize: "0.75rem", fontWeight: 500 }}>
                    Please select today or a future date.
                  </small>
                )}
              </label>

              <label className="ek-search-field">
                <span>People count</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="e.g. 250"
                  value={heroGuestCount}
                  onChange={(e) => setHeroGuestCount(e.target.value.replace(/\D/g, "").replace(/^0+/, ""))}
                />
              </label>

              <label className="ek-search-field">
                <span>Budget (₹)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="e.g. 300000"
                  value={heroBudget}
                  onChange={(e) => setHeroBudget(e.target.value.replace(/\D/g, "").replace(/^0+/, ""))}
                />
              </label>

              <label className="ek-search-field">
                <span>Booking type</span>
                <select
                  value={heroBookingMode}
                  onChange={(e) => setHeroBookingMode(e.target.value as "package" | "manual")}
                >
                  <option value="package">Ready-made Package</option>
                  <option value="manual">Select Manually</option>
                </select>
              </label>

              <label className="ek-search-field">
                <span>Location</span>
                <input
                  type="text"
                  value={heroLocation}
                  onChange={(e) => setHeroLocation(e.target.value)}
                  placeholder="City or area (e.g. Pune)"
                />
              </label>

              <button
                type="submit"
                className="btn btn-primary ek-search-btn"
                style={{ whiteSpace: "nowrap", paddingInline: "1.1rem", gridColumn: "1 / -1", width: "100%", justifyContent: "center" }}
              >
                {heroBookingMode === "package" ? "View Packages →" : "Start Planning →"}
              </button>
            </motion.form>
          </div>

          <figure className="ek-hero-gallery">
            <motion.div
              className="ek-hero-gallery-frame"
              aria-hidden="true"
              style={
                prefersReduced
                  ? undefined
                  : { x: heroPhotoX, y: heroPhotoY, scale: 1.045, willChange: "transform" }
              }
            >
              {heroGalleryTiles.map((tile, index) => (
                <img
                  key={`${index}-${tile.src}`}
                  src={tile.src}
                  alt=""
                  data-active={index === heroSlideIdx}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  style={{ objectPosition: tile.pos }}
                />
              ))}
            </motion.div>
          </figure>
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

      {/* BUSINESS REELS */}
      <BusinessReelsSection />

      {/* READY-MADE PACKAGES */}
      <MotionSection>
      <section className="container" style={{ marginTop: "0.5rem", marginBottom: "2rem", paddingBlock: "0 1rem" }}>
        <div className="ek-sec-head" style={{ marginBottom: "1rem" }}>
          <div>
            <h2>Ready-Made Packages</h2>
            <p>Curated multi-service bundles created by verified suppliers — book everything together.</p>
          </div>
          <Link to="/services?package=1" className="ek-sec-link">
            View all packages →
          </Link>
        </div>
        {loadingPackages ? (
          <SkeletonCardGrid count={4} />
        ) : readyMadePackages.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))",
              gap: "1.35rem",
              alignItems: "stretch",
            }}
          >
            {readyMadePackages.map((pkg, index) => {
              const packageFallback = readyMadePackageImages[index % readyMadePackageImages.length];
              const packageImage = pkg.cover_photo_url || packageFallback;
              const inCart = packageItems.some((item) => item.listingId === pkg.id);
              return (
              <TiltCard key={pkg.id} maxTilt={3.5} style={{ height: "100%" }}>
              <div
                className="card"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                  color: "inherit",
                  overflow: "hidden",
                  padding: 0,
                  borderRadius: "12px",
                  border: "1px solid var(--border)",
                  boxShadow: "var(--shadow)",
                }}
              >
                <Link
                  to={`/services/${pkg.id}`}
                  style={{ height: "250px", background: "var(--soft)", position: "relative", overflow: "hidden", display: "block" }}
                >
                  <img
                    src={packageImage}
                    alt={pkg.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    onError={(event) => {
                      if (event.currentTarget.src !== new URL(packageFallback, window.location.href).href) {
                        event.currentTarget.src = packageFallback;
                      }
                    }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      top: "0.7rem",
                      left: "0.7rem",
                      background: "var(--accent, #a91d52)",
                      color: "#fff",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      padding: "0.24rem 0.62rem",
                      borderRadius: "6px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.22)",
                    }}
                  >
                    Package
                  </span>
                </Link>
                <div style={{ padding: "1.1rem 1.2rem 1.2rem", display: "flex", flexDirection: "column", gap: "0.45rem", flex: 1 }}>
                  <Link
                    to={`/services/${pkg.id}`}
                    style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", gap: "0.3rem" }}
                  >
                    <strong
                      style={{
                        fontSize: "1.06rem",
                        lineHeight: 1.32,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {pkg.title}
                    </strong>
                    <span className="muted" style={{ fontSize: "0.86rem" }}>
                      {pkg.business_name}
                      {pkg.city_name ? ` · ${pkg.city_name}` : ""}
                    </span>
                  </Link>
                  <div
                    style={{
                      marginTop: "auto",
                      paddingTop: "0.75rem",
                      borderTop: "1px solid var(--border)",
                      display: "grid",
                      gap: "0.65rem",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                      <strong style={{ fontSize: "1.12rem", color: "var(--primary)" }}>
                        {formatINR(pkg.price)}
                      </strong>
                      <Link
                        to={`/services/${pkg.id}`}
                        style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--primary-dark)", textDecoration: "none" }}
                      >
                        View package →
                      </Link>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${inCart ? "btn-secondary" : "btn-primary"}`}
                      disabled={inCart}
                      style={{ width: "100%", justifyContent: "center", fontWeight: 600 }}
                      onClick={() => {
                        if (inCart) return;
                        addItem({
                          listingId: pkg.id,
                          ...(pkg.is_package && pkg.package_businesses?.length
                            ? { selected_package_services: pkg.package_businesses }
                            : {}),
                          rating_average: pkg.rating_average,
                          rating_count: pkg.rating_count,
                          categoryId: pkg.category.id,
                          categoryName: pkg.category.name,
                          title: pkg.title,
                          supplierName: pkg.business_name,
                          city: pkg.city_name || pkg.supplier_city || "India",
                          price: Number(pkg.price) || 0,
                          priceUnit: pkg.price_unit,
                          imageUrl: pkg.cover_photo_url ?? pkg.cover?.file_url ?? null,
                        });
                      }}
                    >
                      {inCart ? "✓ In cart" : "+ Add to cart"}
                    </button>
                  </div>
                </div>
              </div>
              </TiltCard>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
              padding: "1.25rem 1.5rem",
              borderRadius: "16px",
              border: "1px solid rgba(169, 29, 82, 0.22)",
              background: "linear-gradient(135deg, rgba(169, 29, 82, 0.08), rgba(169, 29, 82, 0.02))",
            }}
          >
            <div style={{ maxWidth: "640px" }}>
              <strong style={{ fontSize: "1.05rem", color: "var(--text)" }}>
                All-in-one event packages by verified suppliers
              </strong>
              <p className="muted" style={{ margin: "0.3rem 0 0", fontSize: "0.92rem" }}>
                Save time by choosing a ready-made package with bundled services like photography, catering, and decoration, or customize which services you want.
              </p>
            </div>
            <Link to="/services?package=1" className="btn-primary">
              Explore Ready-Made Packages →
            </Link>
          </div>
        )}
      </section>
      </MotionSection>

      {/* 2. CATEGORIES & LIVE CITIES EXPLORER */}
      <section className="container ek-home-categories" data-reveal>
        <div className="ek-sec-head">
          <div>
            <h2>Browse by Service Category</h2>
            <p>Choose a category to browse services and compare listings.</p>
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
            {categories.slice(0, 8).map((cat) => {
              const photo =
                categoryPhotos[cat.name.trim().toLowerCase()] ?? categoryPhotoMap.get(cat.id) ?? sampleImage(cat.name) ?? palace;
              const count = cat.listing_count ?? 0;
              return (
                <Link
                  key={cat.id}
                  to={`/services?category=${cat.id}`}
                  className="ek-cat-card"
                >
                  <div className="ek-cat-media">
                    <img src={cat.image_url || photo} alt={cat.name} loading="eager" decoding="async" />
                    <span className="ek-cat-badge" aria-hidden="true">
                      <CategoryGlyph name={cat.icon || cat.name} size={19} />
                    </span>
                  </div>
                  <div className="ek-cat-meta">
                    <strong>{cat.name}</strong>
                    <span>
                      {count} {count === 1 ? "vendor" : "vendors"}
                    </span>
                    <span className="ek-cat-arrow" aria-hidden="true">&rarr;</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {cities.length > 0 && (() => {
          const preferredNames = [
            "Mumbai", "Pune", "Delhi", "Bengaluru", "Bangalore", "Hyderabad",
            "Jaipur", "Nagpur", "Nashik", "Satara", "Solapur", "Kolhapur",
            "Thane", "Aurangabad", "Ahmedabad", "Chennai", "Kolkata", "Udaipur",
          ];
          const namedCities = cities.filter((c) => !/^\d/.test(c.name.trim()));
          const preferred = preferredNames
            .map((name) => namedCities.find((c) => c.name.trim().toLowerCase() === name.toLowerCase()))
            .filter((c): c is CityItem => Boolean(c));
          const rest = namedCities.filter((c) => !preferred.some((p) => p.id === c.id));
          const quickCities = [...preferred, ...rest].slice(0, 7);
          if (!quickCities.length) return null;
          return (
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
            {quickCities.map((c) => (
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
          );
        })()}
      </section>

      <section className="container ek-home-venues" data-reveal aria-labelledby="home-venues-heading">
        <div className="ek-occasion-box">
          <div className="ek-sec-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 id="home-venues-heading">Find a venue</h2>
              <p>Browse venue listings in your city or search for a style of venue.</p>
            </div>
            <Link className="ek-sec-link" to="/venues">Browse venues &rarr;</Link>
          </div>
          <div className="ek-search-tiles" aria-label="Venue keyword searches">
            {(venueTypes.length > 0
              ? venueTypes.map((vt) => ({ key: String(vt.id), label: vt.name, search: vt.name, imageUrl: vt.image_url || null }))
              : VENUE_SEARCH_TYPES.map((v) => ({ key: v.search, label: v.label, search: v.search, imageUrl: null }))
            ).map(({ key, label, search, imageUrl }, idx) => {
              const venueThumbs = [heroVenueImg, palace, reception, mandap, mountains, heroDecorImg];
              const thumb = imageUrl || venueThumbs[idx % venueThumbs.length];
              return (
                <Link key={key} to={`/venues?search=${encodeURIComponent(search)}`}>
                  <img src={thumb} loading="lazy" alt={label} style={{ animationDelay: `${idx * 50}ms` }} />
                  {label}
                  <span aria-hidden="true">↗</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. VALUE PILLARS */}
      <MotionSection>
      <section className="container ek-home-pillars" data-reveal>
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
      </MotionSection>

      {/* 4. FEATURED SERVICES */}
      <section className="container ek-featured ek-home-featured" data-reveal aria-labelledby="featured-services">
        <div className="ek-sec-head">
          <div>
            <h2 id="featured-services">Featured Services in <em>{placeHeading}</em></h2>
            <p>Compare prices, save favourites and build your event package.</p>
          </div>

          <div className="ek-featured-controls">
            <SearchableSelect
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
            </SearchableSelect>
            <SearchableSelect
              aria-label="Filter by budget"
              value={featuredMaxPrice}
              onChange={(e) => setFeaturedMaxPrice(e.target.value)}
            >
              <option value="">Any budget</option>
              <option value="25000">Under ₹25,000</option>
              <option value="75000">Under ₹75,000</option>
              <option value="200000">Under ₹2 Lakh</option>
            </SearchableSelect>
            <SearchableSelect
              aria-label="Sort services"
              value={featuredSort}
              onChange={(e) =>
                setFeaturedSort(e.target.value as typeof featuredSort)
              }
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </SearchableSelect>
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
            {featuredListings.slice(0, 6).map((item) => {
              const saved = shortlistIds.includes(item.id);
              const inPackage = packageItems.some((p) => p.listingId === item.id);
              return (
                <article key={item.id} className="ek-vendor-card">
                  <div className="ek-vendor-media">
                    <Link className="ek-vendor-cover" to={`/services/${item.id}`} aria-label={`View ${item.title} by ${item.business_name}`}>
                      <img
                        src={item.cover?.file_url && item.cover.media_type !== "VIDEO" ? item.cover.file_url : sampleImage(`${item.category.name} ${item.title}`)}
                        alt=""
                        loading="lazy"
                        onError={(event) => {
                          const fallback = sampleImage(`${item.category.name} ${item.title}`);
                          if (event.currentTarget.src !== new URL(fallback, window.location.href).href) event.currentTarget.src = fallback;
                        }}
                      />
                    </Link>
                    <span className="ek-vendor-category"><CategoryGlyph name={item.category.name} size={19} />{item.category.name}</span>
                    <button
                      type="button"
                      className="ek-heart"
                      aria-label={saved ? "Remove from saved" : "Save service"}
                      aria-pressed={saved}
                      onClick={() => handleToggleSave(item.id, item.business_name)}
                    >
                      <svg width="21" height="21" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M12 21 3.5 12.5C-2 6.8 6.1-.5 12 6c5.9-6.5 14 0.8 8.5 6.5Z" />
                      </svg>
                    </button>
                  </div>

                  <div className="ek-vendor-body">
                    <div>
                      <div className="ek-vendor-top">
                        <div>
                          <h3 className="ek-vendor-title">{item.business_name}</h3>
                          <div className="ek-vendor-location">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                              <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>
                            </svg>
                            {item.supplier_city || "India"} · <span>✓ Verified</span>
                          </div>
                        </div>
                        {item.rating_average != null && (
                          <span className="ek-rating-pill">
                            ★ {Number(item.rating_average).toFixed(1)} ({item.rating_count ?? 0})
                          </span>
                        )}
                      </div>
                      <p className="ek-vendor-sub" style={{ marginTop: ".8rem" }}>
                        {item.title}
                      </p>
                    </div>

                    <div className="ek-vendor-foot">
                      <div className="ek-vendor-rate">
                        <div>
                          <strong>{formatINR(item.price)}</strong>{" "}
                          <span className="ek-caption text-muted">{formatPriceUnit(item.price_unit)}</span>
                        </div>
                        <CompareToggle listing={item} />
                      </div>
                      <div className="ek-vendor-actions">
                        <Link className="btn btn-secondary btn-sm" to={`/services/${item.id}`}>
                          View details
                        </Link>
                        <button
                          type="button"
                          className={`btn btn-sm ${inPackage ? "btn-accent" : "btn-primary"}`}
                          onClick={() => handleQuickAddToPackage(item)}
                        >
                          {inPackage ? "Added ✓" : "+ Add to cart"}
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
        <section className="container ek-home-occasion" data-reveal>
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

            <div className="ek-occasion-tabs" role="group" aria-label="Event occasions">
              {eventTypes.slice(0, 10).map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  aria-pressed={idx === activeOccasionIdx}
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

      {/* 5B. E-INVITES SECTION */}
      <section className="container ek-home-invites" data-reveal>
        <div className="ek-sec-head">
          <div>
            <h2>Digital Wedding E-Invites</h2>
            <p>Create and download custom Indian wedding &amp; save-the-date cards in minutes.</p>
          </div>
          <Link className="btn btn-secondary btn-sm" to="/invitations">
            View All 20+ Designs →
          </Link>
        </div>
        <div className="ek-invite-grid">
          {([
            { title: "Shubh Vivah", tag: "Traditional", sub: "Hindu Kalash & Toran", design: "Shubh Vivah", to: "/invitations" },
            { title: "Mandap", tag: "Sacred", sub: "Temple Pillars & Bells", design: "Mandap", to: "/invitations" },
            { title: "Marigold", tag: "Festive", sub: "Haldi & Mehndi Garlands", design: "Marigold", to: "/invitations" },
            { title: "Palace", tag: "Royal", sub: "Rajasthani Jharokha Arch", design: "Palace", to: "/invitations" },
            { title: "Classic", tag: "Timeless", sub: "Minimalist Lotus Arch", design: "Classic", to: "/invitations" },
            { title: "Garden", tag: "Botanical", sub: "Floral Arch Frame", design: "Garden", to: "/invitations" },
            { title: "Moonlit", tag: "Evening", sub: "Starry Night & Crescent", design: "Moonlit", to: "/invitations" },
            { title: "Neelkanth", tag: "Peacock", sub: "Emerald & Gold Motif", design: "Neelkanth", to: "/invitations" },
            { title: "Royal Udaipur", tag: "Heritage", sub: "Crimson & Rose Arch", design: "Royal Udaipur", to: "/invitations" },
            { title: "Jaipur Pink", tag: "Save the Date", sub: "Pink City Floral Card", design: "Jaipur Pink", to: "/invitations?type=save-date" },
            { title: "Sangeet Night", tag: "Music", sub: "Evening Celebration Card", design: "Sangeet Night", to: "/invitations" },
            { title: "Banaras", tag: "Ghats", sub: "Sacred Riverfront Invite", design: "Banaras", to: "/invitations" },
          ] as { title: string; tag: string; sub: string; design: Design; to: string }[]).map((card) => (
            <Link
              key={card.title}
              to={card.to}
              className="ek-invite-card"
            >
              <div className="ek-invite-media" style={{ aspectRatio: "4 / 5", minHeight: "16rem" }}>
                <span className="ek-invite-tag">{card.tag}</span>
                <img
                  src={backgroundFor(card.design)}
                  alt={card.title}
                  loading="lazy"
                />
              </div>
              <div className="ek-invite-body">
                <div>
                  <strong>{card.title}</strong>
                  <span className="ek-caption text-muted">{card.sub}</span>
                </div>
                <span className="ek-invite-arrow" aria-hidden="true">→</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="container ek-home-popular" data-reveal aria-labelledby="popular-searches">
        <div className="ek-sec-head">
          <h2 id="popular-searches">Popular Searches</h2>
          <Link className="ek-browse-services" to="/services">Browse all <span aria-hidden="true">→</span></Link>
        </div>
        <div className="ek-search-tiles">
          {[
            ["Wedding Venues", heroVenueImg, "center center"],
            ["Bridal Makeup", marathiWedding, "82% 25%"],
            ["Candid Photography", wedding, "78% 20%"],
            ["Mandap & Floral Decor", mandap, "center center"],
            ["Mehndi Artists", mehndi, "center center"],
            ["Wedding Caterers", heroCateringImg, "center center"],
            ["Sangeet DJ & Sound", dj, "center center"],
            ["Birthday Party Venues", birthday, "center center"],
          ].map(([term, photo, pos], index) => (
            <Link key={term} to={`/services?search=${encodeURIComponent(term)}`}>
              <img src={photo} loading="lazy" alt="" style={{ animationDelay: `${index * 55}ms`, objectPosition: pos }} />
              {term}
              <span aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container ek-app-promo ek-home-app" data-reveal aria-labelledby="app-heading">
        <div>
          <span className="ek-app-status">Coming soon on iOS &amp; Android</span>
          <h2 id="app-heading">Plan on the go with the <em>Event Karya App</em></h2>
          <p>Compare packages, chat with verified vendors and get notified as soon as a quote arrives.</p>
        </div>
        <div className="ek-app-preview" aria-hidden="true">
          <div className="ek-app-phone">
            <div className="ek-phone-screen">
              <div className="ek-phone-status">
                9:41<i />
                <svg viewBox="0 0 48 12" fill="currentColor">
                  <path d="M0 11V8h2v3zm4 0V6h2v5zm4 0V3h2v8zm4 0V1h2v10zM16 4q7-7 14 0l-7 8z" />
                  <rect x="32" y="2" width="14" height="8" rx="2" fill="none" stroke="currentColor" />
                  <path d="M34 4h10v4H34zm13 0h1v4h-1z" />
                </svg>
              </div>
              <strong>Event Karya</strong>
              <img src={heroDecorImg} loading="lazy" alt="" />
              <b>My wedding</b>
              <div className="ek-phone-row">
                <img src={heroVenueImg} loading="lazy" alt="" />
                <div>Venues<small>3 saved venues</small></div>
              </div>
              <div className="ek-phone-row">
                <img src={heroCateringImg} loading="lazy" alt="" />
                <div>Catering<small>1 new quote</small></div>
              </div>
              <div className="ek-phone-tabs"><span>Home</span> <div>Saved</div> <div>Messages</div></div>
            </div>
          </div>
          <div className="ek-app-alert"><span>✓</span> New quote received</div>
        </div>
      </section>

      {/* 6. INTERACTIVE HOW IT WORKS TIMELINE */}
      <section id="how-it-works" className="container ek-home-workflow" data-reveal>
        <div className="ek-flow-wrap">
          <div className="ek-sec-head" style={{ marginBottom: 0 }}>
            <div>
              <h2>How Event Karya Works</h2>
              <p>Click or hover any step to preview the full booking flow.</p>
            </div>
            <span className="ek-caption text-muted">
              Step {activeStep + 1} of {WORKFLOW_STEPS.length}
            </span>
          </div>

          <div className="ek-steps-grid">
            {WORKFLOW_STEPS.map((st, idx) => (
              <button
                key={st.title}
                type="button"
                className="ek-step-card"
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
                <span className="ek-workflow-number">{st.num}</span>
                <span className="ek-step-copy">
                  <strong>{st.title}</strong>
                  <span className="ek-caption text-muted">{st.short}</span>
                </span>
              </button>
            ))}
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

      {/* 6B. LIVE PLATFORM HIGHLIGHTS */}
      <section className="container ek-home-stories" data-reveal>
        <div className="ek-sec-head">
          <div>
            <h2>Built for Every Indian Celebration</h2>
            <p>Live categories, cities, and event planning tools ready for your next occasion.</p>
          </div>
          <Link to="/package-builder" className="ek-sec-link">
            Start planning →
          </Link>
        </div>

        <div className="ek-stories-grid">
          {[
            {
              tag: "Package Builder",
              title: "One brief, multiple services",
              body: "Combine venues, catering, decoration, and photography into a single event request with your budget and guest count.",
            },
            {
              tag: "Compare",
              title: "Compare suppliers side by side",
              body: "Review pricing, ratings, and inclusions across suppliers in the same category before requesting quotes.",
            },
            {
              tag: "Direct Connect",
              title: "Unlock contact when you accept",
              body: "Your contact details stay private until you accept a supplier's quote, then connect directly via phone or WhatsApp.",
            },
          ].map((item) => (
            <article key={item.title} className="ek-story-card">
              <span className="badge" style={{ width: "fit-content", fontSize: "0.72rem" }}>{item.tag}</span>
              <strong style={{ fontSize: "1.02rem", color: "var(--primary-dark)" }}>{item.title}</strong>
              <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.6, color: "var(--muted)" }}>
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 7. FAQ + QUICK BRIEF CTA */}
      <section className="container ek-home-faq" data-reveal>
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
              <Link to="/contact" className="btn btn-secondary btn-sm">Contact us</Link>
            </div>
            <span className="ek-caption text-muted">
              Free for customers · KYC-verified partners only
            </span>
          </aside>
        </div>
      </section>

      {/* 8. SUPPLIER BANNER */}
      <section className="container ek-home-supplier" data-reveal>
        <div className="ek-supplier-banner">
          <div>
            <h2>Bring your business to the celebration</h2>
            <p>
              Register as a verified vendor, publish service packages, and connect directly with customers planning events near you.
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap", position: "relative", zIndex: 1 }}>
            <Link
              className="btn"
              style={{
                background: "#fff",
                color: "var(--primary)",
                borderColor: "#fff",
                fontWeight: 700,
              }}
              to={user ? "/account/profile?apply=1" : "/register"}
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

      {/* 4B. EVENT PACKAGES SECTION */}
      <section className="container" data-reveal aria-labelledby="home-packages-heading">
        <div className="ek-sec-head">
          <div>
            <h2 id="home-packages-heading">Event Packages</h2>
            <p>All-in-one multi-service bundles or build your own custom event plan.</p>
          </div>
          <Link to="/package-builder" className="ek-sec-link">
            Make Your Event Plan →
          </Link>
        </div>
        <div className="ek-stories-grid">
          {[
            {
              tag: "Complete Wedding",
              title: "Venue + Catering + Decor + Photo",
              body: "Bundle your venue, multi-cuisine catering, mandap decor, and candid photography in one unified quote.",
              to: "/package-builder",
            },
            {
              tag: "Birthday & Social",
              title: "Decor + DJ + Photography",
              body: "Everything needed for birthdays, anniversaries, and family celebrations with transparent pricing.",
              to: "/package-builder",
            },
            {
              tag: "Custom Bundle",
              title: "Make Your Event Plan",
              body: "Pick your event date, city, and budget, then add only the verified suppliers you need.",
              to: "/package-builder",
            },
          ].map((pkg) => (
            <article key={pkg.title} className="ek-story-card">
              <span className="badge badge-gold" style={{ width: "fit-content", fontSize: "0.72rem" }}>{pkg.tag}</span>
              <strong style={{ fontSize: "1.02rem", color: "var(--primary-dark)" }}>{pkg.title}</strong>
              <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.6, color: "var(--muted)" }}>
                {pkg.body}
              </p>
              <Link to={pkg.to} className="btn btn-secondary btn-sm" style={{ width: "fit-content", marginTop: "auto" }}>
                Make Your Event Plan →
              </Link>
            </article>
          ))}
        </div>
      </section>

      {saveNotice && (
        <div className="ek-save-toast" role="status" aria-live="polite">
          {saveNotice}
        </div>
      )}

      <Link
        to="/package-builder"
        state={{ standaloneBuilder: true }}
        className="btn btn-primary"
        style={{
          position: "fixed",
          bottom: "1.25rem",
          right: "1.25rem",
          zIndex: 40,
          borderRadius: "999px",
          padding: "0.7rem 1.2rem",
          boxShadow: "0 12px 28px color-mix(in srgb, var(--primary) 32%, rgba(0,0,0,0.18))",
          whiteSpace: "nowrap",
        }}
      >
        ✨ Make Your Event Plan →
      </Link>
    </div>
  );
}

export default HomePage;
